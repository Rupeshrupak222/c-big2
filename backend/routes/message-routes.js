const { prisma } = require('../db/prisma')

async function handleMessageRequest(req, res, path, url, dbPrisma, actor, io, helpers) {
  const { sendJson, sendError, readJsonBody } = helpers
  const currentUserId = actor.id

  try {
    // 1. GET /api/messages/inbox
    if (req.method === 'GET' && path === '/api/messages/inbox') {
      const messages = await dbPrisma.message.findMany({
        where: {
          OR: [
            { senderId: currentUserId },
            { receiverId: currentUserId }
          ]
        },
        orderBy: {
          createdAt: 'desc'
        },
        include: {
          sender: { select: { id: true, name: true, email: true, avatarUrl: true, role: true } },
          receiver: { select: { id: true, name: true, email: true, avatarUrl: true, role: true } }
        }
      })

      // Group by conversation partner
      const conversationsMap = {}
      for (const msg of messages) {
        const partner = msg.senderId === currentUserId ? msg.receiver : msg.sender
        if (!partner) continue

        if (!conversationsMap[partner.id]) {
          conversationsMap[partner.id] = {
            id: msg.id,
            partnerId: partner.id,
            from_name: partner.name,
            partnerEmail: partner.email,
            avatarUrl: partner.avatarUrl,
            role: partner.role,
            message: msg.message,
            created_at: msg.createdAt.toISOString(),
            read: msg.senderId === currentUserId ? true : msg.isRead,
            unreadCount: 0
          }
        }

        if (msg.receiverId === currentUserId && !msg.isRead) {
          conversationsMap[partner.id].unreadCount++
        }
      }

      const inbox = Object.values(conversationsMap).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      sendJson(res, 200, inbox)
      return
    }

    // 2. GET /api/messages/sent
    if (req.method === 'GET' && path === '/api/messages/sent') {
      const messages = await dbPrisma.message.findMany({
        where: { senderId: currentUserId },
        orderBy: { createdAt: 'desc' },
        include: {
          receiver: { select: { id: true, name: true, email: true, avatarUrl: true, role: true } }
        }
      })

      // Group by receiver to get the latest message sent to each recipient
      const sentMap = {}
      for (const msg of messages) {
        const recipient = msg.receiver
        if (!recipient) continue

        if (!sentMap[recipient.id]) {
          sentMap[recipient.id] = {
            id: msg.id,
            to_email: recipient.email,
            to_name: recipient.name,
            message: msg.message,
            created_at: msg.createdAt.toISOString(),
            read: msg.isRead
          }
        }
      }

      const sent = Object.values(sentMap).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      sendJson(res, 200, sent)
      return
    }

    // 3. GET /api/messages/conversation/:userId
    const convMatch = path.match(/^\/api\/messages\/conversation\/([^/]+)$/)
    if (req.method === 'GET' && convMatch) {
      const partnerId = decodeURIComponent(convMatch[1])

      const messages = await dbPrisma.message.findMany({
        where: {
          OR: [
            { senderId: currentUserId, receiverId: partnerId },
            { senderId: partnerId, receiverId: currentUserId }
          ]
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 50,
        include: {
          sender: { select: { id: true, name: true, email: true, avatarUrl: true } },
          receiver: { select: { id: true, name: true, email: true, avatarUrl: true } }
        }
      })

      sendJson(res, 200, messages.reverse())
      return
    }

    // 4. POST /api/messages/send
    if (req.method === 'POST' && path === '/api/messages/send') {
      const body = await readJsonBody(req)
      const { receiverId, receiverEmail, message } = body
      const cleanMessage = String(message || '').trim()

      if (!cleanMessage) {
        sendJson(res, 400, { success: false, message: 'Message content cannot be empty' })
        return
      }

      let targetUser = null
      if (receiverId) {
        targetUser = await dbPrisma.user.findUnique({ where: { id: receiverId } })
      } else if (receiverEmail) {
        targetUser = await dbPrisma.user.findUnique({ where: { email: receiverEmail.trim().toLowerCase() } })
      }

      if (!targetUser) {
        sendJson(res, 404, { success: false, message: 'Recipient user not found' })
        return
      }

      if (targetUser.id === currentUserId) {
        sendJson(res, 400, { success: false, message: 'Cannot send message to yourself' })
        return
      }

      const newMessage = await dbPrisma.message.create({
        data: {
          senderId: currentUserId,
          receiverId: targetUser.id,
          message: cleanMessage
        },
        include: {
          sender: { select: { id: true, name: true, email: true, avatarUrl: true, role: true } },
          receiver: { select: { id: true, name: true, email: true, avatarUrl: true, role: true } }
        }
      })

      if (io) {
        io.to(targetUser.id).emit('receive_message', newMessage)
        io.to(currentUserId).emit('message_sent', newMessage)
      }

      sendJson(res, 201, { success: true, message: newMessage })
      return
    }

    // 5. PATCH /api/messages/read/:id
    const readMatch = path.match(/^\/api\/messages\/read\/([^/]+)$/)
    if (req.method === 'PATCH' && readMatch) {
      const messageId = decodeURIComponent(readMatch[1])

      const msg = await dbPrisma.message.findUnique({ where: { id: messageId } })
      if (!msg) {
        sendJson(res, 404, { success: false, message: 'Message not found' })
        return
      }

      if (msg.receiverId !== currentUserId) {
        sendJson(res, 403, { success: false, message: 'Unauthorized to mark this message as read' })
        return
      }

      const updated = await dbPrisma.message.update({
        where: { id: messageId },
        data: { isRead: true }
      })

      if (io) {
        io.to(msg.senderId).emit('message_read', updated)
      }

      sendJson(res, 200, { success: true, message: updated })
      return
    }

    // PATCH /api/messages/read-all/:partnerId
    const readAllMatch = path.match(/^\/api\/messages\/read-all\/([^/]+)$/)
    if (req.method === 'PATCH' && readAllMatch) {
      const partnerId = decodeURIComponent(readAllMatch[1])

      const updateResult = await dbPrisma.message.updateMany({
        where: {
          senderId: partnerId,
          receiverId: currentUserId,
          isRead: false
        },
        data: { isRead: true }
      })

      if (io && updateResult.count > 0) {
        io.to(partnerId).emit('messages_read_all', { readerId: currentUserId, count: updateResult.count })
      }

      sendJson(res, 200, { success: true, count: updateResult.count })
      return
    }

    // 6. GET /api/team/members
    if (req.method === 'GET' && path === '/api/team/members') {
      const members = await dbPrisma.user.findMany({
        where: {
          isActive: true,
          role: { in: ['TECH', 'TECH_LEAD'] }
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatarUrl: true
        },
        orderBy: {
          name: 'asc'
        }
      })
      
      const filtered = members.filter(m => m.id !== currentUserId)
      sendJson(res, 200, filtered)
      return
    }

    sendJson(res, 404, { success: false, message: 'Messaging endpoint not found' })
  } catch (err) {
    console.error('[message-routes] Request error:', err.message)
    sendError(res, err)
  }
}

module.exports = {
  handleMessageRequest
}
