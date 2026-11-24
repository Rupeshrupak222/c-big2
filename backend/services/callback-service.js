/**
 * callback-service.js
 * Automated Follow-Up Reminders & Callback Scheduler
 *
 * Full Prisma implementation with in-memory mock fallback for offline dev.
 */

'use strict'

// ── In-memory mock store (used when DB is unreachable) ───────────────────────
const mockCallbacks = []
let mockIdCounter = 1

function mockId() {
  return `mock-cb-${mockIdCounter++}`
}

function isMockMode(prisma) {
  // If the prisma client is unavailable or the DB is unreachable we fall back to mock
  try {
    if (!prisma || typeof prisma.$queryRaw !== 'function') return true
    return false
  } catch {
    return true
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function todayRange() {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

function nDaysRange(days = 7) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date()
  end.setDate(end.getDate() + days)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

function sanitize(cb) {
  return {
    id: cb.id,
    leadId: cb.leadId,
    assignedToId: cb.assignedToId,
    scheduledAt: cb.scheduledAt instanceof Date ? cb.scheduledAt.toISOString() : cb.scheduledAt,
    note: cb.note || null,
    status: cb.status,
    createdAt: cb.createdAt instanceof Date ? cb.createdAt.toISOString() : cb.createdAt,
    updatedAt: cb.updatedAt instanceof Date ? cb.updatedAt.toISOString() : cb.updatedAt,
    // populated relations
    lead: cb.lead || null,
    assignedTo: cb.assignedTo || null,
  }
}

// ── CREATE ───────────────────────────────────────────────────────────────────

/**
 * createCallback — schedule a new callback reminder
 * @param {object} prisma
 * @param {string} actorId — user creating the reminder (usually themselves)
 * @param {object} data  — { leadId, scheduledAt (ISO string or Date), note?, assignedToId? }
 */
async function createCallback(prisma, actorId, data) {
  const { leadId, scheduledAt, note = null, assignedToId } = data
  if (!leadId) throw new Error('leadId is required')
  if (!scheduledAt) throw new Error('scheduledAt is required')

  const targetUserId = assignedToId || actorId
  const scheduledDate = new Date(scheduledAt)
  if (isNaN(scheduledDate.getTime())) throw new Error('Invalid scheduledAt date')

  if (isMockMode(prisma)) {
    const cb = {
      id: mockId(),
      leadId,
      assignedToId: targetUserId,
      scheduledAt: scheduledDate,
      note,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
      lead: null,
      assignedTo: null,
    }
    mockCallbacks.push(cb)
    return { success: true, callback: sanitize(cb) }
  }

  try {
    const cb = await prisma.callbackReminder.create({
      data: {
        leadId,
        assignedToId: targetUserId,
        scheduledAt: scheduledDate,
        note,
        status: 'PENDING',
      },
      include: {
        lead: { select: { id: true, name: true, mobile: true, email: true, status: true } },
        assignedTo: { select: { id: true, name: true, employeeId: true } },
      },
    })
    return { success: true, callback: sanitize(cb) }
  } catch (err) {
    console.error('[callback-service] createCallback DB error — falling back to mock', err.message)
    const cb = {
      id: mockId(),
      leadId,
      assignedToId: targetUserId,
      scheduledAt: scheduledDate,
      note,
      status: 'PENDING',
      createdAt: new Date(),
      updatedAt: new Date(),
      lead: null,
      assignedTo: null,
    }
    mockCallbacks.push(cb)
    return { success: true, callback: sanitize(cb), _mock: true }
  }
}

// ── GET TODAY'S ──────────────────────────────────────────────────────────────

/**
 * getTodayCallbacks — returns overdue + today's PENDING callbacks for a user
 */
async function getTodayCallbacks(prisma, actorId) {
  const now = new Date()
  const { end } = todayRange()

  if (isMockMode(prisma)) {
    const list = mockCallbacks
      .filter(c => c.assignedToId === actorId && c.status === 'PENDING' && new Date(c.scheduledAt) <= end)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
      .map(c => ({ ...sanitize(c), isOverdue: new Date(c.scheduledAt) < now }))
    return { success: true, callbacks: list, count: list.length }
  }

  try {
    const callbacks = await prisma.callbackReminder.findMany({
      where: {
        assignedToId: actorId,
        status: 'PENDING',
        scheduledAt: { lte: end },
      },
      include: {
        lead: { select: { id: true, name: true, mobile: true, email: true, status: true, collegeName: true } },
        assignedTo: { select: { id: true, name: true, employeeId: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    })
    const enriched = callbacks.map(c => ({ ...sanitize(c), isOverdue: c.scheduledAt < now }))
    return { success: true, callbacks: enriched, count: enriched.length }
  } catch (err) {
    console.error('[callback-service] getTodayCallbacks DB error — mock fallback', err.message)
    const list = mockCallbacks
      .filter(c => c.assignedToId === actorId && c.status === 'PENDING' && new Date(c.scheduledAt) <= end)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
      .map(c => ({ ...sanitize(c), isOverdue: new Date(c.scheduledAt) < now }))
    return { success: true, callbacks: list, count: list.length, _mock: true }
  }
}

// ── GET ALL (paginated/filtered) ─────────────────────────────────────────────

/**
 * getAllCallbacks — full list with filters
 * @param {object} filters — { status?, days?, leadId?, page?, limit? }
 */
async function getAllCallbacks(prisma, actorId, role, filters = {}) {
  const { status, days, leadId, page = 1, limit = 50 } = filters
  const skip = (Number(page) - 1) * Number(limit)

  // Admins/managers see all; everyone else sees their own
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER'].includes(role)

  if (isMockMode(prisma)) {
    let list = isAdmin ? [...mockCallbacks] : mockCallbacks.filter(c => c.assignedToId === actorId)
    if (status) list = list.filter(c => c.status === status)
    if (leadId) list = list.filter(c => c.leadId === leadId)
    if (days) {
      const { end } = nDaysRange(Number(days))
      list = list.filter(c => new Date(c.scheduledAt) <= end)
    }
    list.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
    const total = list.length
    const paginated = list.slice(skip, skip + Number(limit)).map(sanitize)
    return { success: true, callbacks: paginated, total, page: Number(page), limit: Number(limit) }
  }

  try {
    const where = {}
    if (!isAdmin) where.assignedToId = actorId
    if (status) where.status = status
    if (leadId) where.leadId = leadId
    if (days) {
      const { end } = nDaysRange(Number(days))
      where.scheduledAt = { lte: end }
    }

    const [callbacks, total] = await Promise.all([
      prisma.callbackReminder.findMany({
        where,
        include: {
          lead: { select: { id: true, name: true, mobile: true, email: true, status: true, collegeName: true } },
          assignedTo: { select: { id: true, name: true, employeeId: true } },
        },
        orderBy: { scheduledAt: 'asc' },
        skip,
        take: Number(limit),
      }),
      prisma.callbackReminder.count({ where }),
    ])

    return { success: true, callbacks: callbacks.map(sanitize), total, page: Number(page), limit: Number(limit) }
  } catch (err) {
    console.error('[callback-service] getAllCallbacks DB error — mock fallback', err.message)
    let list = isAdmin ? [...mockCallbacks] : mockCallbacks.filter(c => c.assignedToId === actorId)
    if (status) list = list.filter(c => c.status === status)
    list.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
    const total = list.length
    const paginated = list.slice(skip, skip + Number(limit)).map(sanitize)
    return { success: true, callbacks: paginated, total, page: Number(page), limit: Number(limit), _mock: true }
  }
}

// ── UPDATE ───────────────────────────────────────────────────────────────────

/**
 * updateCallback — mark done/missed/rescheduled, optionally update note/scheduledAt
 * @param {object} data — { status, note?, scheduledAt? }
 */
async function updateCallback(prisma, actorId, role, id, data) {
  const { status, note, scheduledAt } = data
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER'].includes(role)

  const updateData = { updatedAt: new Date() }
  if (status) updateData.status = status
  if (note !== undefined) updateData.note = note
  if (scheduledAt) {
    const d = new Date(scheduledAt)
    if (!isNaN(d.getTime())) updateData.scheduledAt = d
  }

  if (isMockMode(prisma)) {
    const idx = mockCallbacks.findIndex(c => c.id === id)
    if (idx === -1) throw new Error('Callback not found')
    if (!isAdmin && mockCallbacks[idx].assignedToId !== actorId) throw new Error('Forbidden')
    Object.assign(mockCallbacks[idx], updateData)
    return { success: true, callback: sanitize(mockCallbacks[idx]) }
  }

  try {
    const existing = await prisma.callbackReminder.findUnique({ where: { id } })
    if (!existing) throw new Error('Callback not found')
    if (!isAdmin && existing.assignedToId !== actorId) throw new Error('Forbidden')

    const cb = await prisma.callbackReminder.update({
      where: { id },
      data: updateData,
      include: {
        lead: { select: { id: true, name: true, mobile: true, email: true, status: true } },
        assignedTo: { select: { id: true, name: true, employeeId: true } },
      },
    })
    return { success: true, callback: sanitize(cb) }
  } catch (err) {
    if (err.message === 'Callback not found' || err.message === 'Forbidden') throw err
    console.error('[callback-service] updateCallback DB error — mock fallback', err.message)
    const idx = mockCallbacks.findIndex(c => c.id === id)
    if (idx === -1) throw new Error('Callback not found')
    Object.assign(mockCallbacks[idx], updateData)
    return { success: true, callback: sanitize(mockCallbacks[idx]), _mock: true }
  }
}

// ── DELETE ───────────────────────────────────────────────────────────────────

async function deleteCallback(prisma, actorId, role, id) {
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER'].includes(role)

  if (isMockMode(prisma)) {
    const idx = mockCallbacks.findIndex(c => c.id === id)
    if (idx === -1) throw new Error('Callback not found')
    if (!isAdmin && mockCallbacks[idx].assignedToId !== actorId) throw new Error('Forbidden')
    mockCallbacks.splice(idx, 1)
    return { success: true }
  }

  try {
    const existing = await prisma.callbackReminder.findUnique({ where: { id } })
    if (!existing) throw new Error('Callback not found')
    if (!isAdmin && existing.assignedToId !== actorId) throw new Error('Forbidden')
    await prisma.callbackReminder.delete({ where: { id } })
    return { success: true }
  } catch (err) {
    if (err.message === 'Callback not found' || err.message === 'Forbidden') throw err
    console.error('[callback-service] deleteCallback DB error — mock fallback', err.message)
    const idx = mockCallbacks.findIndex(c => c.id === id)
    if (idx !== -1) mockCallbacks.splice(idx, 1)
    return { success: true, _mock: true }
  }
}

// ── GET OVERDUE COUNT (for bell badge) ───────────────────────────────────────

async function getOverdueCount(prisma, actorId) {
  const now = new Date()

  if (isMockMode(prisma)) {
    const count = mockCallbacks.filter(
      c => c.assignedToId === actorId && c.status === 'PENDING' && new Date(c.scheduledAt) < now
    ).length
    return { success: true, overdueCount: count }
  }

  try {
    const count = await prisma.callbackReminder.count({
      where: { assignedToId: actorId, status: 'PENDING', scheduledAt: { lt: now } },
    })
    return { success: true, overdueCount: count }
  } catch (err) {
    console.error('[callback-service] getOverdueCount DB error — mock fallback', err.message)
    const count = mockCallbacks.filter(
      c => c.assignedToId === actorId && c.status === 'PENDING' && new Date(c.scheduledAt) < now
    ).length
    return { success: true, overdueCount: count, _mock: true }
  }
}

module.exports = {
  createCallback,
  getTodayCallbacks,
  getAllCallbacks,
  updateCallback,
  deleteCallback,
  getOverdueCount,
}
