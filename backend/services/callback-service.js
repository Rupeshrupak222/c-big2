/**
 * callback-service.js
 * Automated Follow-Up Reminders & Callback Scheduler
 *
 * Full Prisma implementation with in-memory mock fallback for non-production offline dev.
 */

'use strict'

const { getMockLeads, findMockUserById } = require('./mock-store')
const { recordLeadActivity } = require('./lead-governance-service')

const ACTIVE_STATUSES = ['PENDING', 'RESCHEDULED']
const VALID_STATUSES = ['PENDING', 'DONE', 'MISSED', 'RESCHEDULED']

// ── In-memory mock store (used only when NODE_ENV !== 'production' and DB is unreachable) ──
const mockCallbacks = []
let mockIdCounter = 1
let loggedOfflineWarning = false

function mockId() {
  return `mock-cb-${mockIdCounter++}`
}

function allowMockFallback() {
  return process.env.NODE_ENV !== 'production'
}

function isMockMode(prisma) {
  if (!allowMockFallback()) return false
  try {
    return !prisma || typeof prisma.$queryRaw !== 'function'
  } catch {
    return true
  }
}

function logOfflineFallback(err) {
  if (!loggedOfflineWarning) {
    loggedOfflineWarning = true
    const detail = String(err?.message || '').trim().split('\n').pop() || 'DB unreachable'
    console.warn(`[callback-service] Database unavailable — using offline mock callbacks (${detail})`)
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

function enrichMockCallback(cb) {
  let lead = cb.lead || null
  if (!lead && cb.leadId) {
    const foundLead = getMockLeads().find(l => l.id === cb.leadId)
    if (foundLead) {
      lead = {
        id: foundLead.id,
        name: foundLead.name,
        mobile: foundLead.mobile,
        email: foundLead.email || null,
        status: foundLead.status || 'NEW',
        collegeName: foundLead.collegeName || null,
      }
    }
  }

  let assignedTo = cb.assignedTo || null
  if (!assignedTo && cb.assignedToId) {
    const foundUser = findMockUserById(cb.assignedToId)
    if (foundUser) {
      assignedTo = {
        id: foundUser.id,
        name: foundUser.name,
        employeeId: foundUser.employeeId || null,
      }
    }
  }

  return { ...cb, lead, assignedTo }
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
    lead: cb.lead || null,
    assignedTo: cb.assignedTo || null,
  }
}

// ── Unified Mock Operations ──────────────────────────────────────────────────

function mockCreate(leadId, targetUserId, scheduledDate, note) {
  const cb = enrichMockCallback({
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
  })
  mockCallbacks.push(cb)
  return { success: true, callback: sanitize(cb), _mock: true }
}

function mockGetToday(actorId) {
  const now = new Date()
  const { end } = todayRange()
  const list = mockCallbacks
    .filter(c => c.assignedToId === actorId && ACTIVE_STATUSES.includes(c.status) && new Date(c.scheduledAt) <= end)
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
    .map(c => ({ ...sanitize(enrichMockCallback(c)), isOverdue: new Date(c.scheduledAt) < now }))
  return { success: true, callbacks: list, count: list.length, _mock: true }
}

function mockGetAll(actorId, role, filters = {}) {
  const { status, days, leadId, page = 1, limit = 50 } = filters
  const skip = (Number(page) - 1) * Number(limit)
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(role)

  let list = isAdmin ? [...mockCallbacks] : mockCallbacks.filter(c => c.assignedToId === actorId)
  if (status) list = list.filter(c => c.status === status)
  if (leadId) list = list.filter(c => c.leadId === leadId)
  if (days) {
    const { end } = nDaysRange(Number(days))
    list = list.filter(c => new Date(c.scheduledAt) <= end)
  }
  list.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
  const total = list.length
  const paginated = list.slice(skip, skip + Number(limit)).map(c => sanitize(enrichMockCallback(c)))
  return { success: true, callbacks: paginated, total, page: Number(page), limit: Number(limit), _mock: true }
}

function mockUpdate(actorId, role, id, updateData) {
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(role)
  const idx = mockCallbacks.findIndex(c => c.id === id)
  if (idx === -1) throw new Error('Callback not found')
  if (!isAdmin && mockCallbacks[idx].assignedToId !== actorId) throw new Error('Forbidden')
  Object.assign(mockCallbacks[idx], updateData)
  return { success: true, callback: sanitize(enrichMockCallback(mockCallbacks[idx])), _mock: true }
}

function mockDelete(actorId, role, id) {
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(role)
  const idx = mockCallbacks.findIndex(c => c.id === id)
  if (idx === -1) throw new Error('Callback not found')
  if (!isAdmin && mockCallbacks[idx].assignedToId !== actorId) throw new Error('Forbidden')
  mockCallbacks.splice(idx, 1)
  return { success: true, _mock: true }
}

function mockOverdueCount(actorId) {
  const now = new Date()
  const count = mockCallbacks.filter(
    c => c.assignedToId === actorId && ACTIVE_STATUSES.includes(c.status) && new Date(c.scheduledAt) < now
  ).length
  return { success: true, overdueCount: count, _mock: true }
}

// ── CREATE ───────────────────────────────────────────────────────────────────

async function createCallback(prisma, actorId, data) {
  const { leadId, scheduledAt, note = null, assignedToId } = data
  if (!leadId) throw new Error('leadId is required')
  if (!scheduledAt) throw new Error('scheduledAt is required')

  const targetUserId = assignedToId || actorId
  const scheduledDate = new Date(scheduledAt)
  if (isNaN(scheduledDate.getTime())) throw new Error('Invalid scheduledAt date')

  if (isMockMode(prisma)) {
    return mockCreate(leadId, targetUserId, scheduledDate, note)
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
    await recordLeadActivity(prisma, {
      leadId,
      type: 'CALLBACK_SCHEDULED',
      title: 'Callback Reminder Scheduled',
      description: note || `Scheduled for ${scheduledDate.toLocaleString()}`,
      actor: { id: actorId },
      metadata: { callbackId: cb.id, scheduledAt: scheduledDate.toISOString() },
    })
    return { success: true, callback: sanitize(cb) }
  } catch (err) {
    if (!allowMockFallback()) throw err
    logOfflineFallback(err)
    return mockCreate(leadId, targetUserId, scheduledDate, note)
  }
}

// ── GET TODAY'S ──────────────────────────────────────────────────────────────

async function getTodayCallbacks(prisma, actorId) {
  const now = new Date()
  const { end } = todayRange()

  if (isMockMode(prisma)) {
    return mockGetToday(actorId)
  }

  try {
    const callbacks = await prisma.callbackReminder.findMany({
      where: {
        assignedToId: actorId,
        status: { in: ACTIVE_STATUSES },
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
    if (!allowMockFallback()) throw err
    logOfflineFallback(err)
    return mockGetToday(actorId)
  }
}

// ── GET ALL (paginated/filtered) ─────────────────────────────────────────────

async function getAllCallbacks(prisma, actorId, role, filters = {}) {
  const { status, days, leadId, page = 1, limit = 50 } = filters
  const skip = (Number(page) - 1) * Number(limit)
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(role)

  if (isMockMode(prisma)) {
    return mockGetAll(actorId, role, filters)
  }

  try {
    const where = {}
    if (!isAdmin) where.assignedToId = actorId
    if (status && VALID_STATUSES.includes(status)) where.status = status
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
    if (!allowMockFallback()) throw err
    logOfflineFallback(err)
    return mockGetAll(actorId, role, filters)
  }
}

// ── UPDATE ───────────────────────────────────────────────────────────────────

async function updateCallback(prisma, actorId, role, id, data) {
  const { status, note, scheduledAt } = data
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(role)

  if (status && !VALID_STATUSES.includes(status)) {
    throw new Error('Invalid callback status')
  }

  const updateData = { updatedAt: new Date() }
  if (status) updateData.status = status
  if (note !== undefined) updateData.note = note
  if (scheduledAt) {
    const d = new Date(scheduledAt)
    if (isNaN(d.getTime())) throw new Error('Invalid scheduledAt date')
    updateData.scheduledAt = d
  }

  if (isMockMode(prisma)) {
    return mockUpdate(actorId, role, id, updateData)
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
    if (err.message === 'Callback not found' || err.message === 'Forbidden' || err.message === 'Invalid callback status' || err.message === 'Invalid scheduledAt date') throw err
    if (!allowMockFallback()) throw err
    logOfflineFallback(err)
    return mockUpdate(actorId, role, id, updateData)
  }
}

// ── DELETE ───────────────────────────────────────────────────────────────────

async function deleteCallback(prisma, actorId, role, id) {
  const isAdmin = ['ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(role)

  if (isMockMode(prisma)) {
    return mockDelete(actorId, role, id)
  }

  try {
    const existing = await prisma.callbackReminder.findUnique({ where: { id } })
    if (!existing) throw new Error('Callback not found')
    if (!isAdmin && existing.assignedToId !== actorId) throw new Error('Forbidden')
    await prisma.callbackReminder.delete({ where: { id } })
    return { success: true }
  } catch (err) {
    if (err.message === 'Callback not found' || err.message === 'Forbidden') throw err
    if (!allowMockFallback()) throw err
    logOfflineFallback(err)
    return mockDelete(actorId, role, id)
  }
}

// ── GET OVERDUE COUNT (for bell badge) ───────────────────────────────────────

async function getOverdueCount(prisma, actorId) {
  const now = new Date()

  if (isMockMode(prisma)) {
    return mockOverdueCount(actorId)
  }

  try {
    const count = await prisma.callbackReminder.count({
      where: { assignedToId: actorId, status: { in: ACTIVE_STATUSES }, scheduledAt: { lt: now } },
    })
    return { success: true, overdueCount: count }
  } catch (err) {
    if (!allowMockFallback()) throw err
    logOfflineFallback(err)
    return mockOverdueCount(actorId)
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
