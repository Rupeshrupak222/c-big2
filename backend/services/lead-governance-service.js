const crypto = require('crypto')
const { ensureCrmGovernanceSchema, writeCrmAuditLog, createCrmNotification } = require('./crm-governance-service')

const VALID_LEAD_STATUSES = ['NEW', 'CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED', 'LOST']

const CALL_RESPONSE_OPTIONS = [
  { key: 'CALL_PICKED', label: 'Call Picked' },
  { key: 'NOT_PICKED', label: 'Not Picked' },
  { key: 'BUSY', label: 'Busy' },
  { key: 'CALL_BACK_LATER', label: 'Call Back Later', requiresCallback: true },
  { key: 'PAID', label: 'Paid' },
  { key: 'HOLD', label: 'Hold', requiresNote: true },
  { key: 'WRONG_NUMBER', label: 'Wrong Number' },
  { key: 'UNAVAILABLE', label: 'Unavailable' },
  { key: 'NOT_INTERESTED', label: 'Not Interested' },
  { key: 'REPEAT_LEAD', label: 'Repeat Lead' },
  { key: 'JUNK_LEAD', label: 'Junk Lead' },
  { key: 'FOLLOWUP', label: 'Followup' },
  { key: 'INTERESTED', label: 'Interested' },
]

function normalizeCallResponseMeta(rawInput) {
  const cleaned = String(rawInput || '').trim()
  if (!cleaned) return null
  const upperKey = cleaned.toUpperCase().replace(/[\s-]+/g, '_')
  return (
    CALL_RESPONSE_OPTIONS.find(o => o.key === upperKey) ||
    CALL_RESPONSE_OPTIONS.find(o => o.label.toLowerCase() === cleaned.toLowerCase()) ||
    null
  )
}

function makeError(message, statusCode = 400) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function normalizePhone10(raw) {
  if (!raw) return ''
  let digits = String(raw).replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  return digits.length > 10 ? digits.slice(-10) : digits
}

function normalizeEmailClean(raw) {
  const trimmed = String(raw || '').trim().toLowerCase()
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null
  return trimmed
}

function getLeadSlaThresholds() {
  const unassignedHours = Math.max(0.5, Number(process.env.LEAD_SLA_UNASSIGNED_HOURS ?? 4))
  const newLeadHours = Math.max(0.5, Number(process.env.LEAD_SLA_NEW_HOURS ?? 2))
  const followUpHours = Math.max(1, Number(process.env.LEAD_SLA_FOLLOWUP_HOURS ?? 48))
  return { unassignedHours, newLeadHours, followUpHours }
}

function getDuplicateWindowDays() {
  return Math.max(1, Number(process.env.LEAD_DUPLICATE_WINDOW_DAYS ?? 30))
}

/**
 * Evaluate untouched/overdue SLA state for a single lead using configurable env thresholds.
 */
function evaluateLeadSla(lead, now = new Date()) {
  if (!lead) return { slaStatus: 'OK', slaHoursElapsed: 0, slaThresholdHours: null, slaReason: null }
  const status = String(lead.status || 'NEW').toUpperCase()
  if (status === 'CONVERTED' || status === 'LOST') {
    return { slaStatus: 'OK', slaHoursElapsed: 0, slaThresholdHours: null, slaReason: null }
  }

  const { unassignedHours, newLeadHours, followUpHours } = getLeadSlaThresholds()
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime()
  const createdMs = new Date(lead.createdAt || nowMs).getTime()
  const updatedMs = new Date(lead.updatedAt || lead.createdAt || nowMs).getTime()
  const isUnassigned = !lead.assignedToId && !lead.assignedTo?.id && !lead.teamId && !lead.team?.id

  let thresholdHours = followUpHours
  let refMs = updatedMs
  let reasonLabel = 'Follow-up overdue'

  if (isUnassigned) {
    thresholdHours = unassignedHours
    refMs = createdMs
    reasonLabel = `Unassigned > ${unassignedHours}h`
  } else if (status === 'NEW') {
    thresholdHours = newLeadHours
    refMs = updatedMs || createdMs
    reasonLabel = `Untouched NEW lead > ${newLeadHours}h`
  }

  const elapsedHours = Math.max(0, Math.round((((nowMs - refMs) / 3600000) + Number.EPSILON) * 10) / 10)
  let slaStatus = 'OK'
  if (elapsedHours >= thresholdHours) slaStatus = 'BREACHED'
  else if (elapsedHours >= thresholdHours * 0.75) slaStatus = 'AT_RISK'

  return {
    slaStatus,
    slaHoursElapsed: elapsedHours,
    slaThresholdHours: thresholdHours,
    slaReason: slaStatus === 'OK' ? null : reasonLabel,
  }
}

function enrichLeadWithSla(lead, now = new Date()) {
  return {
    ...lead,
    ...evaluateLeadSla(lead, now),
  }
}

async function recordLeadActivity(prisma, { leadId, type, title, description = null, actor = null, metadata = null }) {
  if (!prisma || !leadId || !title) return null
  const id = `lact-${crypto.randomUUID()}`
  const metaJson = metadata ? JSON.stringify(metadata) : null
  const createdAt = new Date()
  const row = {
    id,
    leadId: String(leadId),
    type: String(type || 'NOTE').toUpperCase(),
    title: String(title),
    description: description ? String(description) : null,
    actorId: actor?.id || null,
    actorName: actor?.name || null,
    actorRole: actor?.role ? String(actor.role).toUpperCase() : null,
    metadata: metaJson,
    createdAt,
  }

  try {
    await ensureCrmGovernanceSchema(prisma)
    if (prisma.leadActivity && typeof prisma.leadActivity.create === 'function') {
      return await prisma.leadActivity.create({ data: row })
    }
    if (typeof prisma.$executeRawUnsafe === 'function') {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "LeadActivity" ("id","leadId","type","title","description","actorId","actorName","actorRole","metadata","createdAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        row.id, row.leadId, row.type, row.title, row.description,
        row.actorId, row.actorName, row.actorRole, row.metadata, row.createdAt
      )
      return row
    }
  } catch (err) {
    console.warn('[lead-governance] recordLeadActivity skipped:', err.message)
  }
  return null
}

async function assertLeadAccessScope(prisma, actor, lead) {
  const role = String(actor?.role || '').trim().toUpperCase()
  if (['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'LEAD_GEN_TEAM_LEADER'].includes(role)) return
  if (role === 'TEAM_LEADER') {
    const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id }, select: { id: true } })
    const inScope = lead.assignedToId === actor.id || (team && lead.teamId === team.id)
    if (!inScope) throw makeError('Forbidden: lead is outside your team scope', 403)
    return
  }
  if (role === 'SALES_MEMBER') {
    if (lead.assignedToId !== actor.id) {
      throw makeError('Forbidden: lead is not assigned to you', 403)
    }
    return
  }
  throw makeError('Forbidden', 403)
}

async function listLeadActivities(prisma, actor, leadId) {
  const cleanId = String(leadId || '').trim()
  if (!cleanId) throw makeError('leadId is required', 400)

  const lead = await prisma.lead.findUnique({
    where: { id: cleanId },
    include: {
      assignedTo: { select: { id: true, name: true, role: true } },
      team: { select: { id: true, name: true, teamLeader: { select: { id: true, name: true } } } },
      courseInterested: { select: { id: true, name: true } },
    },
  })
  if (!lead) throw makeError('Lead not found', 404)
  await assertLeadAccessScope(prisma, actor, lead)
  await ensureCrmGovernanceSchema(prisma)

  let rows = []
  if (prisma.leadActivity && typeof prisma.leadActivity.findMany === 'function') {
    rows = await prisma.leadActivity.findMany({
      where: { leadId: cleanId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  } else if (typeof prisma.$queryRawUnsafe === 'function') {
    rows = await prisma.$queryRawUnsafe(
      `SELECT id, "leadId", type, title, description, "actorId", "actorName", "actorRole", metadata, "createdAt"
       FROM "LeadActivity" WHERE "leadId" = $1 ORDER BY "createdAt" DESC LIMIT 100`,
      cleanId
    )
  }

  const callbacks = await prisma.callbackReminder?.findMany?.({
    where: { leadId: cleanId },
    orderBy: { scheduledAt: 'desc' },
    take: 20,
  }).catch(() => []) || []

  const activities = rows.map(r => {
    let parsedMeta = null
    try { parsedMeta = r.metadata ? JSON.parse(r.metadata) : null } catch { parsedMeta = null }
    return { ...r, metadata: parsedMeta }
  })

  if (!activities.some(a => a.type === 'CREATED')) {
    activities.push({
      id: `baseline-created-${lead.id}`,
      leadId: lead.id,
      type: 'CREATED',
      title: `Lead captured (${lead.source || 'direct'})`,
      description: lead.referralCode ? `Attribution code: ${lead.referralCode}` : null,
      actorId: null,
      actorName: lead.referralCode ? `Lead Gen (${lead.referralCode})` : 'System',
      actorRole: null,
      metadata: null,
      createdAt: lead.createdAt,
    })
  }

  activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

  return {
    success: true,
    lead: enrichLeadWithSla(lead),
    activities,
    callbacks,
  }
}

async function addLeadNoteActivity(prisma, io, actor, leadId, { note, outcome = '', nextStatus = '' } = {}) {
  const cleanId = String(leadId || '').trim()
  const cleanNote = String(note || '').trim()
  const cleanOutcome = String(outcome || '').trim()
  const requestedStatus = String(nextStatus || '').trim().toUpperCase()

  if (!cleanNote && !requestedStatus) {
    throw makeError('Please enter a call note or select a new status', 400)
  }

  const lead = await prisma.lead.findUnique({ where: { id: cleanId } })
  if (!lead) throw makeError('Lead not found', 404)
  await assertLeadAccessScope(prisma, actor, lead)

  let updatedLead = lead
  if (requestedStatus && requestedStatus !== lead.status) {
    if (!VALID_LEAD_STATUSES.includes(requestedStatus)) {
      throw makeError(`Invalid lead status. Must be one of: ${VALID_LEAD_STATUSES.join(', ')}`, 400)
    }
    updatedLead = await prisma.lead.update({
      where: { id: cleanId },
      data: { status: requestedStatus, updatedAt: new Date() },
      include: { assignedTo: true, courseInterested: true, team: { include: { teamLeader: true } } },
    })
    await recordLeadActivity(prisma, {
      leadId: cleanId,
      type: 'STATUS_CHANGE',
      title: `Status updated: ${lead.status} → ${requestedStatus}`,
      description: cleanNote || null,
      actor,
      metadata: { fromStatus: lead.status, toStatus: requestedStatus, outcome: cleanOutcome || null },
    })
    await writeCrmAuditLog(prisma, {
      action: 'UPDATE_LEAD_STATUS',
      entityType: 'LEAD',
      entityId: cleanId,
      actor,
      reason: cleanNote || `Status ${lead.status} → ${requestedStatus}`,
      metadata: { fromStatus: lead.status, toStatus: requestedStatus },
    })
  } else {
    updatedLead = await prisma.lead.update({
      where: { id: cleanId },
      data: { updatedAt: new Date() },
      include: { assignedTo: true, courseInterested: true, team: { include: { teamLeader: true } } },
    })
  }

  if (cleanNote || cleanOutcome) {
    await recordLeadActivity(prisma, {
      leadId: cleanId,
      type: 'CALL_NOTE',
      title: cleanOutcome ? `Call / Follow-Up (${cleanOutcome})` : 'Call / Follow-Up Note',
      description: cleanNote || cleanOutcome,
      actor,
      metadata: cleanOutcome ? { outcome: cleanOutcome } : null,
    })
  }

  if (lead.assignedToId && lead.assignedToId !== actor?.id) {
    await createCrmNotification(prisma, io, {
      userId: lead.assignedToId,
      type: 'LEAD_NOTE',
      title: 'New Note on Assigned Lead',
      message: `${actor?.name || 'Supervisor'} logged a note on ${lead.name}: ${cleanNote || requestedStatus}`,
      linkUrl: '/leads',
      metadata: { leadId: cleanId },
    })
  }

  const timeline = await listLeadActivities(prisma, actor, cleanId)
  return {
    success: true,
    lead: enrichLeadWithSla(updatedLead),
    activities: timeline.activities,
  }
}

/**
 * Find an existing active CRM lead matching phone (normalized 10-digit) or email within duplicate window.
 */
async function findDuplicateLead(prisma, { mobile, email, excludeId = null, windowDays = getDuplicateWindowDays() }) {
  if (!prisma?.lead?.findFirst) return null
  const cleanPhone = normalizePhone10(mobile)
  const cleanEmail = normalizeEmailClean(email)
  if (!cleanPhone && !cleanEmail) return null

  const cutoff = new Date(Date.now() - windowDays * 86400000)
  const orMatchers = []
  if (cleanPhone) {
    orMatchers.push({ mobile: cleanPhone })
    orMatchers.push({ mobile: { endsWith: cleanPhone } })
  }
  if (cleanEmail) {
    orMatchers.push({ email: { equals: cleanEmail, mode: 'insensitive' } })
  }

  return prisma.lead.findFirst({
    where: {
      firebaseId: null,
      createdAt: { gte: cutoff },
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: orMatchers,
    },
    orderBy: { createdAt: 'desc' },
  }).catch(() => null)
}

/**
 * Merge new inquiry metadata onto an existing lead and record visible timeline + notification.
 */
async function handleDuplicateInquiryOnLead(prisma, io, existingLead, incoming = {}, actor = null) {
  if (!existingLead) return existingLead
  const patch = { updatedAt: new Date() }
  if ((!existingLead.name || existingLead.name === 'Unknown') && incoming.name && incoming.name !== 'Unknown') {
    patch.name = String(incoming.name).trim()
  }
  if (!existingLead.email && normalizeEmailClean(incoming.email)) {
    patch.email = normalizeEmailClean(incoming.email)
  }
  if (!existingLead.collegeName && incoming.collegeName) {
    patch.collegeName = String(incoming.collegeName).trim()
  }
  if (!existingLead.branchDepartment && incoming.branchDepartment) {
    patch.branchDepartment = String(incoming.branchDepartment).trim()
  }
  if (!existingLead.yearOfStudy && incoming.yearOfStudy) {
    patch.yearOfStudy = String(incoming.yearOfStudy).trim()
  }
  if (!existingLead.courseInterestedId && incoming.courseInterestedId) {
    patch.courseInterestedId = incoming.courseInterestedId
  }

  const updated = typeof prisma.lead?.update === 'function'
    ? await prisma.lead.update({
        where: { id: existingLead.id },
        data: patch,
      }).catch(() => existingLead)
    : Object.assign(existingLead, patch)

  const sourceLabel = incoming.source || 'repeat inquiry'
  await recordLeadActivity(prisma, {
    leadId: existingLead.id,
    type: 'DUPLICATE_INQUIRY',
    title: `Repeat enquiry merged (${sourceLabel})`,
    description: incoming.courseName
      ? `Matched phone/email. Re-enquired for ${incoming.courseName}.`
      : 'Matched phone/email from repeat submission; existing owner preserved.',
    actor,
    metadata: {
      source: incoming.source || null,
      mobile: normalizePhone10(incoming.mobile || incoming.phone) || null,
      email: normalizeEmailClean(incoming.email),
    },
  })

  await writeCrmAuditLog(prisma, {
    action: 'DUPLICATE_LEAD_MERGED',
    entityType: 'LEAD',
    entityId: existingLead.id,
    actor,
    reason: `Matched existing lead by phone/email (${sourceLabel})`,
    metadata: { leadName: updated.name, mobile: updated.mobile },
  })

  if (existingLead.assignedToId) {
    await createCrmNotification(prisma, io, {
      userId: existingLead.assignedToId,
      type: 'DUPLICATE_INQUIRY',
      title: 'Repeat Enquiry on Your Lead',
      message: `${updated.name || 'Student'} (${updated.mobile}) submitted a repeat enquiry via ${sourceLabel}.`,
      linkUrl: '/leads',
      metadata: { leadId: existingLead.id },
    })
  }

  return updated
}

async function listDuplicateLeadGroups(prisma) {
  const leads = await prisma.lead.findMany({
    where: { firebaseId: null },
    take: 1000,
    orderBy: { createdAt: 'desc' },
    include: {
      assignedTo: { select: { id: true, name: true, role: true } },
      team: { select: { id: true, name: true } },
      courseInterested: { select: { id: true, name: true } },
    },
  })

  const byKey = new Map()
  for (const lead of leads) {
    const phone = normalizePhone10(lead.mobile)
    const email = normalizeEmailClean(lead.email)
    const key = phone ? `phone:${phone}` : email ? `email:${email}` : null
    if (!key) continue
    if (!byKey.has(key)) byKey.set(key, [])
    byKey.get(key).push(lead)
  }

  const groups = []
  for (const [key, list] of byKey.entries()) {
    if (list.length < 2) continue
    groups.push({
      key,
      matchValue: key.replace(/^(phone|email):/, ''),
      count: list.length,
      leads: list.map(l => enrichLeadWithSla(l)),
    })
  }

  return { success: true, groups }
}

async function mergeLeadRecords(prisma, io, actor, { primaryLeadId, duplicateLeadIds = [] } = {}) {
  const role = String(actor?.role || '').trim().toUpperCase()
  if (!['ADMIN', 'SUPER_ADMIN', 'MANAGER'].includes(role)) {
    throw makeError('Forbidden: only Admin or Manager can merge duplicate leads', 403)
  }

  const primaryId = String(primaryLeadId || '').trim()
  const dupIds = [...new Set((duplicateLeadIds || []).map(id => String(id || '').trim()).filter(id => id && id !== primaryId))]
  if (!primaryId || dupIds.length === 0) {
    throw makeError('primaryLeadId and at least one duplicateLeadId are required', 400)
  }

  const primary = await prisma.lead.findUnique({ where: { id: primaryId } })
  if (!primary) throw makeError('Primary lead not found', 404)

  const duplicates = await prisma.lead.findMany({ where: { id: { in: dupIds } } })
  if (duplicates.length === 0) throw makeError('No duplicate leads found', 404)

  const patch = { updatedAt: new Date() }
  for (const dup of duplicates) {
    if (!primary.email && dup.email) patch.email = dup.email
    if (!primary.collegeName && dup.collegeName) patch.collegeName = dup.collegeName
    if (!primary.branchDepartment && dup.branchDepartment) patch.branchDepartment = dup.branchDepartment
    if (!primary.yearOfStudy && dup.yearOfStudy) patch.yearOfStudy = dup.yearOfStudy
    if (!primary.courseInterestedId && dup.courseInterestedId) patch.courseInterestedId = dup.courseInterestedId
    if (!primary.referralCode && dup.referralCode) patch.referralCode = dup.referralCode
  }

  await prisma.$transaction(async tx => {
    await tx.lead.update({ where: { id: primary.id }, data: patch })
    if (tx.callbackReminder) {
      await tx.callbackReminder.updateMany({
        where: { leadId: { in: dupIds } },
        data: { leadId: primary.id },
      })
    }
    if (tx.googleFormsLeadLog) {
      await tx.googleFormsLeadLog.updateMany({
        where: { leadId: { in: dupIds } },
        data: { leadId: null },
      })
    }
    if (tx.student) {
      if (typeof tx.student.findUnique === 'function' && typeof tx.student.findMany === 'function') {
        const primaryStudent = await tx.student.findUnique({
          where: { createdFromLeadId: primary.id },
          select: { id: true },
        })
        const dupStudents = await tx.student.findMany({
          where: { createdFromLeadId: { in: dupIds } },
          select: { id: true },
          orderBy: { createdAt: 'asc' },
        })
        if (dupStudents.length > 0) {
          const [firstDup, ...restDups] = dupStudents
          if (!primaryStudent) {
            await tx.student.update({
              where: { id: firstDup.id },
              data: { createdFromLeadId: primary.id },
            })
            if (restDups.length > 0) {
              await tx.student.updateMany({
                where: { id: { in: restDups.map(s => s.id) } },
                data: { createdFromLeadId: null },
              })
            }
          } else {
            await tx.student.updateMany({
              where: { id: { in: dupStudents.map(s => s.id) } },
              data: { createdFromLeadId: null },
            })
          }
        }
      } else {
        await tx.student.updateMany({
          where: { createdFromLeadId: { in: dupIds } },
          data: { createdFromLeadId: primary.id },
        })
      }
    }
    if (tx.leadActivity) {
      await tx.leadActivity.updateMany({
        where: { leadId: { in: dupIds } },
        data: { leadId: primary.id },
      })
    } else if (typeof tx.$executeRawUnsafe === 'function') {
      await tx.$executeRawUnsafe(
        `UPDATE "LeadActivity" SET "leadId" = $1 WHERE "leadId" = ANY($2)`,
        primary.id,
        dupIds
      ).catch(() => {})
    }
    await tx.lead.deleteMany({ where: { id: { in: dupIds } } })
  })

  await recordLeadActivity(prisma, {
    leadId: primary.id,
    type: 'DUPLICATE_INQUIRY',
    title: `Merged ${duplicates.length} duplicate lead(s)`,
    description: `Merged sources: ${duplicates.map(d => d.source || 'manual').join(', ')}`,
    actor,
    metadata: { mergedIds: dupIds },
  })

  await writeCrmAuditLog(prisma, {
    action: 'DUPLICATE_LEAD_MERGED',
    entityType: 'LEAD',
    entityId: primary.id,
    actor,
    reason: `Manual merge of ${duplicates.length} duplicate record(s)`,
    metadata: { primaryLeadId: primary.id, mergedIds: dupIds },
  })

  if (primary.assignedToId && primary.assignedToId !== actor?.id) {
    await createCrmNotification(prisma, io, {
      userId: primary.assignedToId,
      type: 'DUPLICATE_INQUIRY',
      title: 'Duplicate Lead Records Merged',
      message: `${duplicates.length} duplicate record(s) were merged into lead ${primary.name}.`,
      linkUrl: '/leads',
      metadata: { leadId: primary.id },
    })
  }

  return {
    success: true,
    primaryLeadId: primary.id,
    mergedCount: duplicates.length,
    message: `Merged ${duplicates.length} duplicate lead(s) into ${primary.name}`,
  }
}

/**
 * Record a structured call disposition/response on a Lead, incrementing attempt count,
 * updating status only for positive/qualified signals (leaving Wrong Number / Lost unchanged),
 * validating required Hold note or Call Back Later date/time, and syncing Timeline + Callbacks.
 */
async function recordLeadCallResponse(prisma, io, actor, leadId, { callResponse, note = '', callbackScheduledAt = null } = {}) {
  const cleanId = String(leadId || '').trim()
  if (!cleanId) throw makeError('leadId is required', 400)

  const meta = normalizeCallResponseMeta(callResponse)
  if (!meta) {
    throw makeError(
      `Invalid call response. Must be one of: ${CALL_RESPONSE_OPTIONS.map(o => o.label).join(', ')}`,
      400
    )
  }

  const cleanNote = String(note || '').trim()
  if (meta.requiresNote && !cleanNote) {
    throw makeError(`Please enter a short note/reason when marking "${meta.label}".`, 400)
  }

  let parsedCallbackDate = null
  if (meta.requiresCallback) {
    if (!callbackScheduledAt) {
      throw makeError('Please select a callback Date & Time for "Call Back Later".', 400)
    }
    parsedCallbackDate = new Date(callbackScheduledAt)
    if (Number.isNaN(parsedCallbackDate.getTime())) {
      throw makeError('Invalid callback Date & Time format.', 400)
    }
  }

  const { ensureLeadCounselorColumn, hasLeadField, attachCounselorCodesIfUnmapped } = require('./lead-capture-service')
  await ensureLeadCounselorColumn(prisma)

  const rawLead = await prisma.lead.findUnique({
    where: { id: cleanId },
    include: {
      assignedTo: true,
      courseInterested: true,
      team: { include: { teamLeader: true } },
    },
  })
  if (!rawLead) throw makeError('Lead not found', 404)
  const [lead] = await attachCounselorCodesIfUnmapped(prisma, [rawLead])
  await assertLeadAccessScope(prisma, actor, lead)

  const now = new Date()
  const nextAttempts = Number(lead.callAttempts || 0) + 1

  // Wrong Number & negative dispositions intentionally do NOT overwrite Lead.status automatically
  let nextStatus = lead.status
  if (meta.key === 'CALL_PICKED' && lead.status === 'NEW') {
    nextStatus = 'CONNECTED'
  } else if (meta.key === 'INTERESTED' && (lead.status === 'NEW' || lead.status === 'CONNECTED')) {
    nextStatus = 'INTERESTED'
  } else if (meta.key === 'PAID') {
    nextStatus = 'CONVERTED'
  }

  const useNativeCallResponse = hasLeadField(prisma, 'callResponse')
  const updated = await prisma.lead.update({
    where: { id: cleanId },
    data: {
      status: nextStatus,
      updatedAt: now,
      ...(useNativeCallResponse
        ? {
            callResponse: meta.key,
            lastCallAt: now,
            callAttempts: nextAttempts,
            lastCallNote: cleanNote || lead.lastCallNote || null,
          }
        : {}),
    },
    include: {
      assignedTo: true,
      courseInterested: true,
      team: { include: { teamLeader: true } },
    },
  })

  if (!useNativeCallResponse && typeof prisma.$executeRawUnsafe === 'function') {
    await prisma.$executeRawUnsafe(
      `UPDATE "Lead" SET "callResponse" = $1, "lastCallAt" = $2, "callAttempts" = $3, "lastCallNote" = $4 WHERE "id" = $5`,
      meta.key,
      now,
      nextAttempts,
      cleanNote || lead.lastCallNote || null,
      cleanId
    ).catch(() => {})
  }

  let createdCallback = null
  if (meta.key === 'CALL_BACK_LATER' && parsedCallbackDate) {
    try {
      const { createCallback } = require('./callback-service')
      const targetUserId = lead.assignedToId || actor?.id
      if (targetUserId) {
        const cbRes = await createCallback(prisma, targetUserId, {
          leadId: cleanId,
          scheduledAt: parsedCallbackDate.toISOString(),
          note: cleanNote || `Call Back Later (${actor?.name || 'Counselor'})`,
        })
        createdCallback = cbRes?.callback || null
      }
    } catch (cbErr) {
      console.warn('[lead-governance] Failed to auto-create callback reminder:', cbErr?.message || cbErr)
    }
  }

  const descParts = []
  if (cleanNote) descParts.push(cleanNote)
  if (parsedCallbackDate) {
    descParts.push(`Callback scheduled for ${parsedCallbackDate.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`)
  }
  if (nextStatus !== lead.status) {
    descParts.push(`Status: ${lead.status} → ${nextStatus}`)
  }

  await recordLeadActivity(prisma, {
    leadId: cleanId,
    type: 'CALL_RESPONSE',
    title: `Attempt #${nextAttempts} — ${meta.label}`,
    description: descParts.join(' • ') || null,
    actor,
    metadata: {
      callResponse: meta.key,
      callResponseLabel: meta.label,
      attempt: nextAttempts,
      fromStatus: lead.status,
      toStatus: nextStatus,
      callbackScheduledAt: parsedCallbackDate ? parsedCallbackDate.toISOString() : null,
    },
  })

  await writeCrmAuditLog(prisma, {
    action: 'LEAD_CALL_RESPONSE',
    entityType: 'LEAD',
    entityId: cleanId,
    actor,
    reason: cleanNote || meta.label,
    metadata: {
      callResponse: meta.key,
      attempt: nextAttempts,
      fromStatus: lead.status,
      toStatus: nextStatus,
    },
  })

  const enrichedLead = enrichLeadWithSla({
    ...updated,
    callResponse: meta.key,
    lastCallAt: now.toISOString(),
    callAttempts: nextAttempts,
    lastCallNote: cleanNote || lead.lastCallNote || null,
  })

  if (io) {
    try {
      io.to('leads-room').emit('LEAD_UPDATED', enrichedLead)
      io.emit('LEAD_UPDATED', enrichedLead)
    } catch {
      // ignore socket failure
    }
  }

  const timeline = await listLeadActivities(prisma, actor, cleanId).catch(() => ({ activities: [] }))
  return {
    success: true,
    lead: enrichedLead,
    callback: createdCallback,
    activities: timeline.activities || [],
  }
}

module.exports = {
  VALID_LEAD_STATUSES,
  CALL_RESPONSE_OPTIONS,
  normalizeCallResponseMeta,
  normalizePhone10,
  normalizeEmailClean,
  getLeadSlaThresholds,
  getDuplicateWindowDays,
  evaluateLeadSla,
  enrichLeadWithSla,
  recordLeadActivity,
  listLeadActivities,
  addLeadNoteActivity,
  recordLeadCallResponse,
  findDuplicateLead,
  handleDuplicateInquiryOnLead,
  listDuplicateLeadGroups,
  mergeLeadRecords,
}
