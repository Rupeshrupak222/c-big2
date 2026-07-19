const { prisma } = require('../db/prisma')

async function ensureTechWorkUpdatesTable(dbPrisma) {
  try {
    await dbPrisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS public.tech_work_updates (
        id SERIAL PRIMARY KEY,
        email text NOT NULL,
        name text NOT NULL,
        update_text text NOT NULL,
        project text NOT NULL,
        status text NOT NULL,
        work_date date NOT NULL,
        progress integer,
        replies jsonb DEFAULT '[]'::jsonb,
        submitted_for_review boolean DEFAULT false,
        created_at timestamp with time zone DEFAULT NOW() NOT NULL
      );
    `)
    // Alter table to add any missing columns in production / live DB
    await dbPrisma.$executeRawUnsafe(`ALTER TABLE public.tech_work_updates ADD COLUMN IF NOT EXISTS progress integer DEFAULT 0`)
    await dbPrisma.$executeRawUnsafe(`ALTER TABLE public.tech_work_updates ADD COLUMN IF NOT EXISTS replies jsonb DEFAULT '[]'::jsonb`)
    await dbPrisma.$executeRawUnsafe(`ALTER TABLE public.tech_work_updates ADD COLUMN IF NOT EXISTS submitted_for_review boolean DEFAULT false`)
    await dbPrisma.$executeRawUnsafe(`ALTER TABLE public.tech_work_updates ADD COLUMN IF NOT EXISTS photo_url text`)
    await dbPrisma.$executeRawUnsafe(`ALTER TABLE public.tech_work_updates ADD COLUMN IF NOT EXISTS photo_urls jsonb`)
    await dbPrisma.$executeRawUnsafe(`ALTER TABLE public.tech_work_updates ADD COLUMN IF NOT EXISTS progress_photo_url text`)
    await dbPrisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_tech_updates_date ON public.tech_work_updates (work_date DESC);
    `)
    await dbPrisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS idx_tech_updates_email ON public.tech_work_updates (email);
    `)
  } catch (err) {
    console.error('Error ensuring tech_work_updates table exists:', err)
  }
}

async function ensureTechProjectsTable(dbPrisma) {
  try {
    await dbPrisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS public.tech_projects (
        id text PRIMARY KEY,
        name text NOT NULL UNIQUE,
        description text,
        status text NOT NULL,
        progress integer NOT NULL DEFAULT 0,
        tech jsonb DEFAULT '[]'::jsonb,
        url text,
        created_at timestamp with time zone DEFAULT NOW() NOT NULL
      );
    `)
  } catch (err) {
    console.error('Error ensuring tech_projects table exists:', err)
  }
}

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
      // Strip HTML tags to prevent stored XSS
      const cleanMessage = String(message || '').replace(/<[^>]*>/g, '').trim()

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

    // GET /api/messages/project-overrides
    if (req.method === 'GET' && path === '/api/messages/project-overrides') {
      try {
        await ensureTechWorkUpdatesTable(dbPrisma)
        
        // Get the latest status for each project (most recent update wins)
        const rows = await dbPrisma.$queryRaw`
          SELECT DISTINCT ON (project) 
            project, progress, status 
          FROM public.tech_work_updates 
          WHERE progress IS NOT NULL 
            AND update_text LIKE '[PROJECT UPDATE]%'
          ORDER BY project, created_at DESC
        `
        sendJson(res, 200, { success: true, data: rows })
      } catch (err) {
        console.error('Error fetching project overrides:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // POST /api/messages/save-project-edit
    if (req.method === 'POST' && path === '/api/messages/save-project-edit') {
      try {
        await ensureTechWorkUpdatesTable(dbPrisma)
        const body = await readJsonBody(req)
        const { projectName, progress, status, note } = body
        
        // Validate inputs
        if (!projectName) {
          sendJson(res, 400, { success: false, message: 'Project name is required' })
          return
        }

        // Validate and sanitize progress
        const newProgress = Math.min(100, Math.max(0, Number(progress) || 0))
        const cleanNote = String(note || '').trim()
        
        // Validate status - must be one of the allowed values
        const allowedStatuses = ['planning', 'in-progress', 'live']
        const projectStatus = allowedStatuses.includes(status) 
          ? status 
          : 'in-progress' // Default fallback
        
        // Progress completion is independent of status
        const isComplete = newProgress >= 100

        // Find the sender user (leader)
        const sender = await dbPrisma.user.findUnique({ where: { id: currentUserId } })
        if (!sender) {
          sendJson(res, 404, { success: false, message: 'User not found' })
          return
        }

        // Build update text based on status and progress
        let statusEmoji = ''
        if (projectStatus === 'live') statusEmoji = '🟢'
        else if (projectStatus === 'in-progress') statusEmoji = '🔵'
        else if (projectStatus === 'planning') statusEmoji = '⚪'

        const updateText = `[PROJECT UPDATE] ${projectName} — Status: ${statusEmoji} ${projectStatus.charAt(0).toUpperCase() + projectStatus.slice(1)} | Progress: ${newProgress}%${cleanNote ? ` | Note: ${cleanNote}` : ''}`
        const workDateStr = new Date().toISOString().slice(0, 10)

        // Insert into public.tech_work_updates table
        await dbPrisma.$executeRaw`
          INSERT INTO public.tech_work_updates (
            email, name, update_text, project, status, work_date, progress, submitted_for_review, replies
          ) VALUES (
            ${sender.email}, 
            ${sender.name}, 
            ${updateText}, 
            ${projectName}, 
            ${projectStatus}, 
            CAST(${workDateStr} AS date), 
            ${newProgress}, 
            ${projectStatus === 'live' && isComplete}, 
            CAST('[]' AS jsonb)
          )
        `

        // If project is marked as live, create a congratulatory message for admin
        if (projectStatus === 'live' && isComplete) {
          const congratsText = `🎉 Congratulations! Project "${projectName}" has gone live!`
          await dbPrisma.$executeRaw`
            INSERT INTO public.tech_work_updates (
              email, name, update_text, project, status, work_date, progress, submitted_for_review, replies
            ) VALUES (
              ${sender.email}, 
              ${sender.name}, 
              ${congratsText}, 
              ${projectName}, 
              'completed', 
              CAST(${workDateStr} AS date), 
              ${newProgress}, 
              ${true}, 
              CAST('[]' AS jsonb)
            )
          `
        }
        
        // Upsert the project status in tech_projects table (works for both built-in and custom projects)
        if (projectName) {
          await ensureTechProjectsTable(dbPrisma)
          
          // Generate stable ID for the project
          const projectId = projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
          
          await dbPrisma.$executeRaw`
            INSERT INTO public.tech_projects (id, name, progress, status)
            VALUES (${projectId}, ${projectName}, ${newProgress}, ${projectStatus})
            ON CONFLICT (name) DO UPDATE 
            SET progress = EXCLUDED.progress, 
                status = EXCLUDED.status
          `
        }

        sendJson(res, 200, { 
          success: true, 
          message: 'Project updated successfully',
          data: {
            projectName,
            status: projectStatus,
            progress: newProgress
          }
        })
      } catch (err) {
        console.error('Error saving project edit:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // GET /api/messages/custom-projects
    if (req.method === 'GET' && path === '/api/messages/custom-projects') {
      try {
        await ensureTechProjectsTable(dbPrisma)
        const rows = await dbPrisma.$queryRaw`
          SELECT id, name, description, status, progress, tech, url 
          FROM public.tech_projects 
          ORDER BY created_at ASC
        `
        sendJson(res, 200, { success: true, data: rows })
      } catch (err) {
        console.error('Error fetching custom projects:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // POST /api/messages/custom-projects
    if (req.method === 'POST' && path === '/api/messages/custom-projects') {
      try {
        await ensureTechProjectsTable(dbPrisma)
        const body = await readJsonBody(req)
        const { id, name, description, status, progress, tech, url } = body
        if (!id || !name) {
          sendJson(res, 400, { success: false, message: 'Project id and name are required' })
          return
        }

        const techJson = Array.isArray(tech) ? JSON.stringify(tech) : '[]'

        await dbPrisma.$executeRaw`
          INSERT INTO public.tech_projects (id, name, description, status, progress, tech, url)
          VALUES (${id}, ${name}, ${description || ''}, ${status || 'in-progress'}, ${Number(progress) || 0}, CAST(${techJson} AS jsonb), ${url || null})
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            description = EXCLUDED.description,
            status = EXCLUDED.status,
            progress = EXCLUDED.progress,
            tech = EXCLUDED.tech,
            url = EXCLUDED.url
        `
        sendJson(res, 200, { success: true })
      } catch (err) {
        console.error('Error saving custom project:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // DELETE /api/messages/custom-projects/:projectId
    if (req.method === 'DELETE' && path.startsWith('/api/messages/custom-projects/')) {
      try {
        const projectId = path.split('/').pop()
        
        if (!projectId) {
          sendJson(res, 400, { success: false, message: 'Project ID is required' })
          return
        }

        // Authorization: Only Rupesh can delete projects
        const user = await dbPrisma.user.findUnique({ 
          where: { id: currentUserId },
          select: { role: true, email: true, name: true }
        })

        if (!user) {
          sendJson(res, 401, { success: false, message: 'User not found' })
          return
        }

        // Only allow Rupesh to delete projects
        const AUTHORIZED_EMAIL = 'rupeshrupak@adyapan.com'
        if (user.email !== AUTHORIZED_EMAIL) {
          sendJson(res, 403, { success: false, message: 'Unauthorized: Only authorized personnel can delete projects' })
          return
        }

        await ensureTechProjectsTable(dbPrisma)

        // Check if project exists
        const project = await dbPrisma.$queryRaw`
          SELECT id, name, status FROM public.tech_projects WHERE id = ${projectId}
        `

        if (!project || project.length === 0) {
          sendJson(res, 404, { success: false, message: 'Project not found' })
          return
        }

        const projectName = project[0].name

        // Check if this is a built-in project (IDs starting with 'p-')
        const isBuiltIn = projectId.startsWith('p-')

        // Execute deletion in a transaction
        await dbPrisma.$transaction(async (tx) => {
          if (isBuiltIn) {
            // Soft delete for built-in projects - mark as deleted
            await tx.$executeRaw`
              UPDATE public.tech_projects 
              SET status = 'deleted'
              WHERE id = ${projectId}
            `
          } else {
            // Hard delete for custom projects
            
            // 1. Delete all project updates from tech_work_updates
            await tx.$executeRaw`
              DELETE FROM public.tech_work_updates 
              WHERE project = ${projectName}
            `

            // 2. Delete the project itself
            await tx.$executeRaw`
              DELETE FROM public.tech_projects 
              WHERE id = ${projectId}
            `
          }

          // 3. Create audit log entry
          const auditMessage = isBuiltIn 
            ? `[PROJECT DELETED - SOFT] ${projectName} marked as deleted by ${user.name}`
            : `[PROJECT DELETED] ${projectName} permanently deleted by ${user.name}`
          
          await tx.$executeRaw`
            INSERT INTO public.tech_work_updates (
              email, name, update_text, project, status, work_date, progress, submitted_for_review, replies
            ) VALUES (
              ${user.email},
              ${user.name},
              ${auditMessage},
              ${projectName},
              'deleted',
              CAST(${new Date().toISOString().slice(0, 10)} AS date),
              0,
              false,
              CAST('[]' AS jsonb)
            )
          `
        })

        console.log(`Project deleted: ${projectName} (ID: ${projectId}) by ${user.email}`)
        
        sendJson(res, 200, { 
          success: true, 
          message: `Project "${projectName}" deleted successfully`,
          deletionType: isBuiltIn ? 'soft' : 'hard'
        })
        
      } catch (err) {
        console.error('Error deleting project:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // POST /api/messages/send-project-note
    if (req.method === 'POST' && path === '/api/messages/send-project-note') {
      const body = await readJsonBody(req)
      const { projectName, progress, note } = body
      const cleanNote = String(note || '').trim()

      if (!projectName) {
        sendJson(res, 400, { success: false, message: 'Project name is required' })
        return
      }

      // Find all admins and super admins
      const admins = await dbPrisma.user.findMany({
        where: {
          role: { in: ['ADMIN', 'SUPER_ADMIN'] },
          isActive: true
        }
      })

      const sender = await dbPrisma.user.findUnique({ where: { id: currentUserId } })
      const senderName = sender ? sender.name : 'Tech Lead'
      
      const messageText = `[PROJECT UPDATE: ${projectName} (${progress}%)] ${cleanNote ? `Note: ${cleanNote}` : 'Progress updated'}`

      const createdMessages = []
      for (const admin of admins) {
        if (admin.id === currentUserId) continue

        const msg = await dbPrisma.message.create({
          data: {
            senderId: currentUserId,
            receiverId: admin.id,
            message: messageText
          }
        })
        createdMessages.push(msg)

        if (io) {
          io.to(admin.id).emit('receive_message', msg)
        }
      }

      sendJson(res, 200, { success: true, count: createdMessages.length })
      return
    }

    // GET /api/messages/tech-updates
    if (req.method === 'GET' && path === '/api/messages/tech-updates') {
      try {
        await ensureTechWorkUpdatesTable(dbPrisma)
        const dateStr = url.searchParams.get('date') || new Date().toISOString().slice(0, 10)
        
        // Filter by user if it's a tech member
        const isTechMember = actor.role === 'TECH' && actor.email !== 'rupeshrupak@adyapan.com'
        
        let rows
        if (isTechMember) {
          rows = await dbPrisma.$queryRaw`
            SELECT id, email, name, update_text, project, status, work_date, progress, replies, submitted_for_review, photo_url, photo_urls, progress_photo_url, created_at
            FROM public.tech_work_updates 
            WHERE work_date = CAST(${dateStr} AS date) AND email = ${actor.email}
            ORDER BY created_at DESC
          `
        } else {
          rows = await dbPrisma.$queryRaw`
            SELECT id, email, name, update_text, project, status, work_date, progress, replies, submitted_for_review, photo_url, photo_urls, progress_photo_url, created_at
            FROM public.tech_work_updates 
            WHERE work_date = CAST(${dateStr} AS date)
            ORDER BY created_at DESC
          `
        }
        
        // Formatter to match Supabase expectations
        const formattedRows = rows.map(r => ({
          ...r,
          id: String(r.id),
          replies: typeof r.replies === 'string' ? JSON.parse(r.replies) : (Array.isArray(r.replies) ? r.replies : []),
          photo_urls: typeof r.photo_urls === 'string' ? JSON.parse(r.photo_urls) : (Array.isArray(r.photo_urls) ? r.photo_urls : null)
        }))

        sendJson(res, 200, { success: true, data: formattedRows })
      } catch (err) {
        console.error('Error fetching tech updates:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // POST /api/messages/tech-updates
    if (req.method === 'POST' && path === '/api/messages/tech-updates') {
      try {
        await ensureTechWorkUpdatesTable(dbPrisma)
        const body = await readJsonBody(req)
        const { email, name, update_text, project, status, work_date, progress, replies, photo_url, photo_urls } = body

        const progressVal = Number(progress) || 0
        const repliesJson = replies ? JSON.stringify(replies) : '[]'
        const photoUrlsJson = photo_urls ? JSON.stringify(photo_urls) : null

        await dbPrisma.$executeRaw`
          INSERT INTO public.tech_work_updates (
            email, name, update_text, project, status, work_date, progress, replies, photo_url, photo_urls
          ) VALUES (
            ${email || actor.email},
            ${name || actor.name},
            ${update_text || ''},
            ${project || 'General'},
            ${status || 'in-progress'},
            CAST(${work_date || new Date().toISOString().slice(0, 10)} AS date),
            ${progressVal},
            CAST(${repliesJson} AS jsonb),
            ${photo_url || null},
            CAST(${photoUrlsJson} AS jsonb)
          )
        `

        if (io) {
          io.emit('tech_update_changed')
        }

        sendJson(res, 200, { success: true })
      } catch (err) {
        console.error('Error creating tech update:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // DELETE /api/messages/tech-updates/:id
    const deleteUpdateMatch = path.match(/^\/api\/messages\/tech-updates\/([^/]+)$/)
    if (req.method === 'DELETE' && deleteUpdateMatch) {
      try {
        const updateId = deleteUpdateMatch[1]
        const isNumeric = /^\d+$/.test(updateId)
        
        if (isNumeric) {
          await dbPrisma.$executeRaw`
            DELETE FROM public.tech_work_updates WHERE id = ${parseInt(updateId)}
          `
        } else {
          await dbPrisma.$executeRaw`
            DELETE FROM public.tech_work_updates WHERE id = CAST(${updateId} AS uuid)
          `
        }

        if (io) {
          io.emit('tech_update_changed')
        }

        sendJson(res, 200, { success: true })
      } catch (err) {
        console.error('Error deleting tech update:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // POST /api/messages/tech-updates/reply
    if (req.method === 'POST' && path === '/api/messages/tech-updates/reply') {
      try {
        const body = await readJsonBody(req)
        const { updateId, replyText } = body
        if (!updateId || !replyText) {
          sendJson(res, 400, { success: false, message: 'updateId and replyText are required' })
          return
        }

        const isNumeric = /^\d+$/.test(updateId)
        
        let rows
        if (isNumeric) {
          rows = await dbPrisma.$queryRaw`
            SELECT replies FROM public.tech_work_updates WHERE id = ${parseInt(updateId)}
          `
        } else {
          rows = await dbPrisma.$queryRaw`
            SELECT replies FROM public.tech_work_updates WHERE id = CAST(${updateId} AS uuid)
          `
        }

        if (!rows || rows.length === 0) {
          sendJson(res, 404, { success: false, message: 'Update not found' })
          return
        }

        const repliesObj = rows[0].replies
        const existingReplies = typeof repliesObj === 'string' ? JSON.parse(repliesObj) : (Array.isArray(repliesObj) ? repliesObj : [])
        
        const newReply = {
          by: actor.name,
          text: replyText.trim(),
          at: new Date().toISOString()
        }

        const updatedRepliesJson = JSON.stringify([...existingReplies, newReply])

        if (isNumeric) {
          await dbPrisma.$executeRaw`
            UPDATE public.tech_work_updates 
            SET replies = CAST(${updatedRepliesJson} AS jsonb) 
            WHERE id = ${parseInt(updateId)}
          `
        } else {
          await dbPrisma.$executeRaw`
            UPDATE public.tech_work_updates 
            SET replies = CAST(${updatedRepliesJson} AS jsonb) 
            WHERE id = CAST(${updateId} AS uuid)
          `
        }

        if (io) {
          io.emit('tech_update_changed')
        }

        sendJson(res, 200, { success: true })
      } catch (err) {
        console.error('Error replying to tech update:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
      return
    }

    // POST /api/messages/tech-updates/progress
    if (req.method === 'POST' && path === '/api/messages/tech-updates/progress') {
      try {
        const body = await readJsonBody(req)
        const { updateId, progress, status, progress_photo_url, submitted_for_review } = body
        if (!updateId) {
          sendJson(res, 400, { success: false, message: 'updateId is required' })
          return
        }

        const isNumeric = /^\d+$/.test(updateId)
        const progressVal = Number(progress) || 0
        const submitVal = Boolean(submitted_for_review)

        if (isNumeric) {
          if (progress_photo_url) {
            await dbPrisma.$executeRaw`
              UPDATE public.tech_work_updates 
              SET progress = ${progressVal}, status = ${status}, progress_photo_url = ${progress_photo_url}, submitted_for_review = ${submitVal}
              WHERE id = ${parseInt(updateId)}
            `
          } else {
            await dbPrisma.$executeRaw`
              UPDATE public.tech_work_updates 
              SET progress = ${progressVal}, status = ${status}, submitted_for_review = ${submitVal}
              WHERE id = ${parseInt(updateId)}
            `
          }
        } else {
          if (progress_photo_url) {
            await dbPrisma.$executeRaw`
              UPDATE public.tech_work_updates 
              SET progress = ${progressVal}, status = ${status}, progress_photo_url = ${progress_photo_url}, submitted_for_review = ${submitVal}
              WHERE id = CAST(${updateId} AS uuid)
            `
          } else {
            await dbPrisma.$executeRaw`
              UPDATE public.tech_work_updates 
              SET progress = ${progressVal}, status = ${status}, submitted_for_review = ${submitVal}
              WHERE id = CAST(${updateId} AS uuid)
            `
          }
        }

        if (io) {
          io.emit('tech_update_changed')
        }

        sendJson(res, 200, { success: true })
      } catch (err) {
        console.error('Error updating progress on tech update:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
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
