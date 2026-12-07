const crypto = require('crypto')
const { sendCrmNotificationEmail } = require('./email-service')

const ALLOWED_AUDIT_ROLES = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'TEAM_LEADER']
const ALLOWED_APPROVAL_ROLES = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'TEAM_LEADER']

let schemaReadyPromise = null

function makeError(message, statusCode = 400) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function toNumber(v) {
  return v === null || v === undefined ? 0 : Number(v)
}

function normalizeRole(actor) {
  return String(actor?.role || '').trim().toUpperCase()
}

function getDiscountApprovalThresholdPct() {
  const raw = Number(process.env.SALES_DISCOUNT_APPROVAL_THRESHOLD_PCT ?? 15)
  if (!Number.isFinite(raw) || raw < 0) return 15
  return Math.min(100, raw)
}

function computeDiscountPct(totalFee, discount) {
  const gross = toNumber(totalFee)
  const disc = Math.max(0, toNumber(discount))
  if (gross <= 0 || disc <= 0) return 0
  return Math.round(((Math.min(gross, disc) / gross) * 100 + Number.EPSILON) * 100) / 100
}

/**
 * Idempotently ensure Option 1 & Option 2 governance tables exist before querying.
 */
async function ensureCrmGovernanceSchema(prisma) {
  if (!prisma || typeof prisma.$executeRawUnsafe !== 'function') return
  if (schemaReadyPromise) return schemaReadyPromise

  schemaReadyPromise = (async () => {
    const ddl = [
      `CREATE TABLE IF NOT EXISTS "CrmAuditLog" (
        "id" TEXT NOT NULL,
        "action" TEXT NOT NULL,
        "entityType" TEXT NOT NULL,
        "entityId" TEXT NOT NULL,
        "actorId" TEXT,
        "actorName" TEXT,
        "actorRole" TEXT,
        "reason" TEXT,
        "metadata" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "CrmAuditLog_pkey" PRIMARY KEY ("id")
      )`,
      `CREATE INDEX IF NOT EXISTS "CrmAuditLog_entityType_entityId_idx" ON "CrmAuditLog"("entityType", "entityId")`,
      `CREATE INDEX IF NOT EXISTS "CrmAuditLog_action_idx" ON "CrmAuditLog"("action")`,
      `CREATE INDEX IF NOT EXISTS "CrmAuditLog_actorId_idx" ON "CrmAuditLog"("actorId")`,
      `CREATE INDEX IF NOT EXISTS "CrmAuditLog_createdAt_idx" ON "CrmAuditLog"("createdAt")`,
      `CREATE TABLE IF NOT EXISTS "SaleGovernance" (
        "id" TEXT NOT NULL,
        "enrollmentId" TEXT NOT NULL,
        "saleId" TEXT,
        "salespersonId" TEXT,
        "cancelledAt" TIMESTAMP(3),
        "cancelledById" TEXT,
        "cancelledByName" TEXT,
        "cancellationReason" TEXT,
        "cancellationNotes" TEXT,
        "restoredAt" TIMESTAMP(3),
        "discountPct" DECIMAL(6, 2) NOT NULL DEFAULT 0,
        "discountApprovalStatus" TEXT NOT NULL DEFAULT 'NONE',
        "discountReviewedById" TEXT,
        "discountReviewedByName" TEXT,
        "discountReviewedAt" TIMESTAMP(3),
        "discountReviewNote" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "SaleGovernance_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "SaleGovernance_enrollmentId_key" UNIQUE ("enrollmentId")
      )`,
      `CREATE INDEX IF NOT EXISTS "SaleGovernance_salespersonId_idx" ON "SaleGovernance"("salespersonId")`,
      `CREATE INDEX IF NOT EXISTS "SaleGovernance_cancelledAt_idx" ON "SaleGovernance"("cancelledAt")`,
      `CREATE INDEX IF NOT EXISTS "SaleGovernance_discountApprovalStatus_idx" ON "SaleGovernance"("discountApprovalStatus")`,
      `CREATE TABLE IF NOT EXISTS "LeadActivity" (
        "id" TEXT NOT NULL,
        "leadId" TEXT NOT NULL,
        "type" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT,
        "actorId" TEXT,
        "actorName" TEXT,
        "actorRole" TEXT,
        "metadata" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "LeadActivity_pkey" PRIMARY KEY ("id")
      )`,
      `CREATE INDEX IF NOT EXISTS "LeadActivity_leadId_createdAt_idx" ON "LeadActivity"("leadId", "createdAt")`,
      `CREATE INDEX IF NOT EXISTS "LeadActivity_type_idx" ON "LeadActivity"("type")`,
      `CREATE TABLE IF NOT EXISTS "CrmNotification" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "type" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "message" TEXT NOT NULL,
        "linkUrl" TEXT,
        "isRead" BOOLEAN NOT NULL DEFAULT false,
        "metadata" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "CrmNotification_pkey" PRIMARY KEY ("id")
      )`,
      `CREATE INDEX IF NOT EXISTS "CrmNotification_userId_isRead_createdAt_idx" ON "CrmNotification"("userId", "isRead", "createdAt")`,
    ]

    for (const stmt of ddl) {
      await prisma.$executeRawUnsafe(stmt)
    }
  })().catch(err => {
    schemaReadyPromise = null
    throw err
  })

  return schemaReadyPromise
}

async function resolveScopeTeamIds(prisma, actor, allowedRoles = ALLOWED_APPROVAL_ROLES) {
  const role = normalizeRole(actor)
  if (!allowedRoles.includes(role)) {
    throw makeError('Forbidden: insufficient role permissions', 403)
  }
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return null
  if (role === 'TEAM_LEADER' || role === 'LEAD_GEN_TEAM_LEADER') {
    const team = await prisma.team?.findFirst?.({ where: { teamLeaderId: actor.id }, select: { id: true } })
    return team ? [team.id] : []
  }
  if (role === 'MANAGER') {
    const rows = (await prisma.team?.findMany?.({ where: { managerId: actor.id }, select: { id: true } }).catch(() => [])) || []
    return rows.map(t => t.id)
  }
  return []
}

async function writeCrmAuditLog(prisma, { action, entityType, entityId, actor = null, reason = null, metadata = null }) {
  if (!prisma || !action || !entityType || !entityId) return null
  const id = `audit-${crypto.randomUUID()}`
  const metaJson = metadata ? JSON.stringify(metadata) : null
  const record = {
    id,
    action: String(action).trim().toUpperCase(),
    entityType: String(entityType).trim().toUpperCase(),
    entityId: String(entityId).trim(),
    actorId: actor?.id || null,
    actorName: actor?.name || null,
    actorRole: actor?.role ? String(actor.role).toUpperCase() : null,
    reason: reason ? String(reason).trim() : null,
    metadata: metaJson,
  }

  try {
    await ensureCrmGovernanceSchema(prisma)
    if (prisma.crmAuditLog && typeof prisma.crmAuditLog.create === 'function') {
      return await prisma.crmAuditLog.create({ data: record })
    }
    if (typeof prisma.$executeRawUnsafe === 'function') {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "CrmAuditLog" ("id","action","entityType","entityId","actorId","actorName","actorRole","reason","metadata","createdAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_TIMESTAMP)`,
        record.id, record.action, record.entityType, record.entityId,
        record.actorId, record.actorName, record.actorRole, record.reason, record.metadata
      )
      return { ...record, createdAt: new Date() }
    }
  } catch (err) {
    console.warn('[crm-governance] Audit log write skipped:', err.message)
  }
  return null
}

async function listCrmAuditLogs(prisma, actor, options = {}) {
  const role = normalizeRole(actor)
  if (!ALLOWED_AUDIT_ROLES.includes(role)) {
    throw makeError('Forbidden: audit log access is restricted to Admin, Manager, and Team Leader', 403)
  }
  await ensureCrmGovernanceSchema(prisma)

  const limit = Math.min(200, Math.max(10, Number(options.limit || 80)))
  const actionFilter = options.action ? String(options.action).trim().toUpperCase() : null
  const entityFilter = options.entityType ? String(options.entityType).trim().toUpperCase() : null
  const search = options.search ? String(options.search).trim().toLowerCase() : ''

  let rows = []
  if (prisma.crmAuditLog && typeof prisma.crmAuditLog.findMany === 'function') {
    rows = await prisma.crmAuditLog.findMany({
      where: {
        ...(actionFilter && actionFilter !== 'ALL' ? { action: actionFilter } : {}),
        ...(entityFilter && entityFilter !== 'ALL' ? { entityType: entityFilter } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
  } else if (typeof prisma.$queryRawUnsafe === 'function') {
    const clauses = []
    const params = []
    if (actionFilter && actionFilter !== 'ALL') {
      params.push(actionFilter)
      clauses.push(`"action" = $${params.length}`)
    }
    if (entityFilter && entityFilter !== 'ALL') {
      params.push(entityFilter)
      clauses.push(`"entityType" = $${params.length}`)
    }
    params.push(limit)
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    rows = await prisma.$queryRawUnsafe(
      `SELECT id, action, "entityType", "entityId", "actorId", "actorName", "actorRole", reason, metadata, "createdAt"
       FROM "CrmAuditLog" ${whereSql} ORDER BY "createdAt" DESC LIMIT $${params.length}`,
      ...params
    )
  }

  let scopedTeamMemberIds = null
  if (role === 'TEAM_LEADER' || role === 'MANAGER') {
    const teamIds = await resolveScopeTeamIds(prisma, actor, ALLOWED_AUDIT_ROLES)
    const members = teamIds.length
      ? await prisma.user.findMany({ where: { teamId: { in: teamIds } }, select: { id: true } }).catch(() => [])
      : []
    scopedTeamMemberIds = new Set([actor.id, ...members.map(m => m.id)])
  }

  const parsed = rows
    .filter(r => !scopedTeamMemberIds || !r.actorId || scopedTeamMemberIds.has(r.actorId))
    .map(r => {
      let parsedMeta = null
      try { parsedMeta = r.metadata ? JSON.parse(r.metadata) : null } catch { parsedMeta = null }
      return {
        id: r.id,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        actorId: r.actorId,
        actorName: r.actorName,
        actorRole: r.actorRole,
        reason: r.reason,
        metadata: parsedMeta,
        createdAt: r.createdAt,
      }
    })
    .filter(r => {
      if (!search) return true
      const hay = `${r.action} ${r.entityType} ${r.actorName || ''} ${r.reason || ''} ${JSON.stringify(r.metadata || {})}`.toLowerCase()
      return hay.includes(search)
    })

  return { success: true, logs: parsed }
}

async function createCrmNotification(prisma, io, { userId, type, title, message, linkUrl = null, metadata = null, recipientEmail = null, recipientName = null }) {
  if (!prisma || !userId || !title || !message) return null
  const id = `notif-${crypto.randomUUID()}`
  const metaJson = metadata ? JSON.stringify(metadata) : null
  const createdAt = new Date()
  const notifObj = { id, userId, type: String(type || 'INFO'), title, message, linkUrl, isRead: false, metadata, createdAt }

  try {
    await ensureCrmGovernanceSchema(prisma)
    if (prisma.crmNotification && typeof prisma.crmNotification.create === 'function') {
      await prisma.crmNotification.create({
        data: { id, userId, type: notifObj.type, title, message, linkUrl, isRead: false, metadata: metaJson, createdAt },
      })
    } else if (typeof prisma.$executeRawUnsafe === 'function') {
      await prisma.$executeRawUnsafe(
        `INSERT INTO "CrmNotification" ("id","userId","type","title","message","linkUrl","isRead","metadata","createdAt")
         VALUES ($1,$2,$3,$4,$5,$6,false,$7,$8)`,
        id, userId, notifObj.type, title, message, linkUrl, metaJson, createdAt
      )
    }

    if (io && typeof io.to === 'function') {
      io.to(userId).emit('CRM_NOTIFICATION', notifObj)
    }
    if (recipientEmail) {
      void sendCrmNotificationEmail({
        toEmail: recipientEmail,
        recipientName,
        subject: `[Adyapan CRM] ${title}`,
        heading: title,
        message,
        actionUrl: linkUrl ? `${process.env.FRONTEND_URL || ''}${linkUrl}` : null,
      })
    }
    return notifObj
  } catch (err) {
    console.warn('[crm-governance] Notification error:', err.message)
    return null
  }
}

async function notifyLeadersAndAdmins(prisma, io, { teamId = null, excludeUserId = null, type, title, message, linkUrl = null, metadata = null }) {
  if (!prisma || typeof prisma.user?.findMany !== 'function') return
  try {
    const orScopes = [{ role: { in: ['ADMIN', 'SUPER_ADMIN', 'MANAGER'] } }]
    if (teamId) {
      const team = await prisma.team.findUnique({ where: { id: teamId }, select: { teamLeaderId: true } }).catch(() => null)
      if (team?.teamLeaderId) orScopes.push({ id: team.teamLeaderId })
    }
    const recipients = await prisma.user.findMany({
      where: { isActive: true, OR: orScopes },
      select: { id: true, name: true, email: true },
    }).catch(() => [])

    const seen = new Set()
    for (const u of recipients) {
      if (!u.id || u.id === excludeUserId || seen.has(u.id)) continue
      seen.add(u.id)
      await createCrmNotification(prisma, io, {
        userId: u.id,
        type,
        title,
        message,
        linkUrl,
        metadata,
        recipientEmail: u.email,
        recipientName: u.name,
      })
    }
  } catch (err) {
    console.warn('[crm-governance] notifyLeadersAndAdmins skipped:', err.message)
  }
}

async function listCrmNotifications(prisma, actor, options = {}) {
  await ensureCrmGovernanceSchema(prisma)
  const limit = Math.min(100, Math.max(5, Number(options.limit || 40)))
  let rows = []
  if (prisma.crmNotification && typeof prisma.crmNotification.findMany === 'function') {
    rows = await prisma.crmNotification.findMany({
      where: { userId: actor.id },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
  } else if (typeof prisma.$queryRawUnsafe === 'function') {
    rows = await prisma.$queryRawUnsafe(
      `SELECT id, "userId", type, title, message, "linkUrl", "isRead", metadata, "createdAt"
       FROM "CrmNotification" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT $2`,
      actor.id, limit
    )
  }
  const notifications = rows.map(r => {
    let parsedMeta = null
    try { parsedMeta = r.metadata ? JSON.parse(r.metadata) : null } catch { parsedMeta = null }
    return { ...r, metadata: parsedMeta }
  })
  return {
    success: true,
    notifications,
    unreadCount: notifications.filter(n => !n.isRead).length,
  }
}

async function markCrmNotificationsRead(prisma, actor, notificationId = null) {
  await ensureCrmGovernanceSchema(prisma)
  if (prisma.crmNotification && typeof prisma.crmNotification.updateMany === 'function') {
    await prisma.crmNotification.updateMany({
      where: { userId: actor.id, ...(notificationId ? { id: notificationId } : {}) },
      data: { isRead: true },
    })
  } else if (typeof prisma.$executeRawUnsafe === 'function') {
    if (notificationId) {
      await prisma.$executeRawUnsafe(
        `UPDATE "CrmNotification" SET "isRead" = true WHERE "userId" = $1 AND id = $2`,
        actor.id, notificationId
      )
    } else {
      await prisma.$executeRawUnsafe(
        `UPDATE "CrmNotification" SET "isRead" = true WHERE "userId" = $1`,
        actor.id
      )
    }
  }
  return { success: true }
}

async function getSaleGovernanceMap(prisma, enrollmentIds = []) {
  const cleanIds = [...new Set((enrollmentIds || []).filter(Boolean))]
  const map = new Map()
  if (!prisma || cleanIds.length === 0) return map
  try {
    await ensureCrmGovernanceSchema(prisma)
    let rows = []
    if (prisma.saleGovernance && typeof prisma.saleGovernance.findMany === 'function') {
      rows = await prisma.saleGovernance.findMany({
        where: { enrollmentId: { in: cleanIds } },
      })
    } else if (typeof prisma.$queryRawUnsafe === 'function') {
      rows = await prisma.$queryRawUnsafe(
        `SELECT * FROM "SaleGovernance" WHERE "enrollmentId" = ANY($1)`,
        cleanIds
      )
    }
    for (const row of rows) {
      map.set(row.enrollmentId, {
        ...row,
        discountPct: toNumber(row.discountPct),
      })
    }
  } catch (err) {
    console.warn('[crm-governance] getSaleGovernanceMap skipped:', err.message)
  }
  return map
}

async function upsertSaleGovernanceRecord(prisma, enrollmentId, patch) {
  if (!prisma || !enrollmentId) return null
  await ensureCrmGovernanceSchema(prisma)
  const now = new Date()

  if (prisma.saleGovernance && typeof prisma.saleGovernance.upsert === 'function') {
    return prisma.saleGovernance.upsert({
      where: { enrollmentId },
      create: {
        id: `gov-${crypto.randomUUID()}`,
        enrollmentId,
        ...patch,
        createdAt: now,
        updatedAt: now,
      },
      update: {
        ...patch,
        updatedAt: now,
      },
    })
  }

  if (typeof prisma.$executeRawUnsafe === 'function') {
    const id = `gov-${crypto.randomUUID()}`
    const discountPct = toNumber(patch.discountPct)
    const approvalStatus = patch.discountApprovalStatus || 'NONE'
    await prisma.$executeRawUnsafe(
      `INSERT INTO "SaleGovernance" (
        "id","enrollmentId","saleId","salespersonId","cancelledAt","cancelledById","cancelledByName",
        "cancellationReason","cancellationNotes","restoredAt","discountPct","discountApprovalStatus",
        "discountReviewedById","discountReviewedByName","discountReviewedAt","discountReviewNote","createdAt","updatedAt"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$17)
      ON CONFLICT ("enrollmentId") DO UPDATE SET
        "saleId" = COALESCE(EXCLUDED."saleId", "SaleGovernance"."saleId"),
        "salespersonId" = COALESCE(EXCLUDED."salespersonId", "SaleGovernance"."salespersonId"),
        "cancelledAt" = EXCLUDED."cancelledAt",
        "cancelledById" = EXCLUDED."cancelledById",
        "cancelledByName" = EXCLUDED."cancelledByName",
        "cancellationReason" = EXCLUDED."cancellationReason",
        "cancellationNotes" = EXCLUDED."cancellationNotes",
        "restoredAt" = EXCLUDED."restoredAt",
        "discountPct" = EXCLUDED."discountPct",
        "discountApprovalStatus" = EXCLUDED."discountApprovalStatus",
        "discountReviewedById" = EXCLUDED."discountReviewedById",
        "discountReviewedByName" = EXCLUDED."discountReviewedByName",
        "discountReviewedAt" = EXCLUDED."discountReviewedAt",
        "discountReviewNote" = EXCLUDED."discountReviewNote",
        "updatedAt" = EXCLUDED."updatedAt"`,
      id,
      enrollmentId,
      patch.saleId ?? null,
      patch.salespersonId ?? null,
      patch.cancelledAt ?? null,
      patch.cancelledById ?? null,
      patch.cancelledByName ?? null,
      patch.cancellationReason ?? null,
      patch.cancellationNotes ?? null,
      patch.restoredAt ?? null,
      discountPct,
      approvalStatus,
      patch.discountReviewedById ?? null,
      patch.discountReviewedByName ?? null,
      patch.discountReviewedAt ?? null,
      patch.discountReviewNote ?? null,
      now
    )
    return { enrollmentId, ...patch }
  }
  return null
}

/**
 * Shared target lookup accepting either a Sale ID or an Enrollment ID.
 */
async function resolveSaleTarget(prisma, recordId) {
  const cleanId = String(recordId || '').trim()
  if (!cleanId) throw makeError('Sale record id is required', 400)

  const sale = await prisma.sale.findUnique({
    where: { id: cleanId },
    select: { id: true, enrollmentId: true, salespersonId: true, saleStatus: true, amount: true, courseId: true, studentId: true },
  })

  const targetEnrollmentId = sale?.enrollmentId || cleanId
  const enrollment = targetEnrollmentId
    ? await prisma.enrollment.findUnique({
        where: { id: targetEnrollmentId },
        include: {
          student: true,
          course: true,
          salesperson: { select: { id: true, name: true, email: true } },
          team: { select: { id: true, name: true, teamLeaderId: true } },
        },
      })
    : null

  if (!sale && !enrollment) {
    throw makeError('Sale record not found', 404)
  }

  const linkedSales = enrollment
    ? await prisma.sale.findMany({
        where: { enrollmentId: enrollment.id },
        select: { id: true, salespersonId: true, saleStatus: true, amount: true, courseId: true },
      })
    : [sale]

  const linkedPayments = enrollment
    ? await prisma.payment.findMany({
        where: { enrollmentId: enrollment.id },
        select: { id: true, paymentStatus: true, amountPaid: true, dueAmount: true, paymentMode: true },
      })
    : []

  return { cleanId, sale, enrollment, linkedSales, linkedPayments }
}

async function assertSaleMutableByActor(prisma, actor, { enrollment, sale, linkedSales, linkedPayments }, { allowAdminsWhenPaid = true, allowLeadershipWhenPaid = false } = {}) {
  const role = normalizeRole(actor)
  const allowed = ['SALES_MEMBER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']
  if (!allowed.includes(role)) {
    throw makeError('Forbidden: insufficient role to modify sale record', 403)
  }

  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const isLeadership = isAdmin || role === 'TEAM_LEADER' || role === 'MANAGER'
  const ownerId = enrollment?.salespersonId || sale?.salespersonId || linkedSales[0]?.salespersonId
  if (role === 'SALES_MEMBER' && ownerId !== actor?.id) {
    throw makeError('Forbidden: you can only modify your own sales', 403)
  }

  if (role === 'TEAM_LEADER' || role === 'MANAGER') {
    const teamIds = await resolveScopeTeamIds(prisma, actor, allowed)
    const inScope = (enrollment?.teamId && teamIds.includes(enrollment.teamId)) || ownerId === actor?.id
    if (!inScope) {
      throw makeError('Forbidden: sale is outside your team scope', 403)
    }
  }

  const paidAmount = toNumber(enrollment?.paidAmount)
  const isPaidOrVerified =
    paidAmount > 0 ||
    String(enrollment?.paymentStatus || '').toUpperCase() === 'PAID' ||
    linkedSales.some(s => String(s?.saleStatus || '').toUpperCase() === 'SUCCESS') ||
    linkedPayments.some(p => String(p?.paymentStatus || '').toUpperCase() === 'PAID')

  const canModifyPaid = allowLeadershipWhenPaid ? isLeadership : (isAdmin && allowAdminsWhenPaid)
  if (!canModifyPaid && isPaidOrVerified) {
    throw makeError('Verified or paid sales cannot be modified or cancelled. Contact Admin or Operations.', 400)
  }
}

async function evaluateDiscountGovernance(prisma, io, { enrollment, sale, actor }) {
  if (!prisma || !enrollment) return { discountPct: 0, discountApprovalStatus: 'NONE' }
  const discountPct = computeDiscountPct(enrollment.totalCourseFee, enrollment.discount)
  const threshold = getDiscountApprovalThresholdPct()
  const actorRole = normalizeRole(actor)
  const needsApproval = discountPct > threshold && actorRole === 'SALES_MEMBER'
  const status = discountPct <= 0 ? 'NONE' : needsApproval ? 'PENDING' : 'APPROVED'

  await upsertSaleGovernanceRecord(prisma, enrollment.id, {
    saleId: sale?.id || null,
    salespersonId: enrollment.salespersonId,
    discountPct,
    discountApprovalStatus: status,
    ...(status === 'APPROVED' ? {
      discountReviewedById: actor?.id || null,
      discountReviewedByName: actor?.name || null,
      discountReviewedAt: new Date(),
      discountReviewNote: discountPct > threshold ? 'Auto-approved by leadership role' : null,
    } : {
      discountReviewedById: null,
      discountReviewedByName: null,
      discountReviewedAt: null,
      discountReviewNote: null,
    }),
  })

  if (status === 'PENDING') {
    await writeCrmAuditLog(prisma, {
      action: 'DISCOUNT_APPROVAL_REQUESTED',
      entityType: 'ENROLLMENT',
      entityId: enrollment.id,
      actor,
      reason: `Discount ${discountPct}% exceeds ${threshold}% threshold`,
      metadata: {
        saleId: sale?.id || null,
        totalCourseFee: toNumber(enrollment.totalCourseFee),
        discount: toNumber(enrollment.discount),
        discountPct,
        thresholdPct: threshold,
      },
    })
    await notifyLeadersAndAdmins(prisma, io, {
      teamId: enrollment.teamId || null,
      excludeUserId: actor?.id || null,
      type: 'DISCOUNT_APPROVAL',
      title: 'High Discount Approval Required',
      message: `${actor?.name || 'Sales Executive'} applied a ${discountPct}% discount (above ${threshold}%) on enrollment ${enrollment.id}.`,
      linkUrl: '/payments',
      metadata: { enrollmentId: enrollment.id, discountPct },
    })
  }

  return { discountPct, discountApprovalStatus: status, thresholdPct: threshold }
}

/**
 * Soft-cancel an unpaid/pending sale with reason & audit trail instead of permanent deletion.
 */
async function cancelSalesMemberSale(prisma, io, actor, recordId, { reason = '', notes = '' } = {}) {
  if (!['SALES_MEMBER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(normalizeRole(actor))) {
    throw makeError('Forbidden: insufficient role to modify sale record', 403)
  }
  const target = await resolveSaleTarget(prisma, recordId)
  await assertSaleMutableByActor(prisma, actor, target, { allowAdminsWhenPaid: true })

  const { cleanId, sale, enrollment, linkedSales } = target
  const cleanReason = String(reason || '').trim() || 'Cancelled by user'
  const cleanNotes = notes ? String(notes).trim() : null
  const now = new Date()

  if (enrollment?.isDraft) {
    throw makeError('Sale record is already cancelled', 400)
  }

  const existingGov = enrollment ? (await getSaleGovernanceMap(prisma, [enrollment.id])).get(enrollment.id) : null

  await prisma.$transaction(async tx => {
    if (enrollment) {
      await tx.enrollment.update({
        where: { id: enrollment.id },
        data: { isDraft: true, updatedAt: now },
      })
      await tx.sale.updateMany({
        where: { enrollmentId: enrollment.id },
        data: { saleStatus: 'FAILED', updatedAt: now },
      })
      await tx.payment.updateMany({
        where: { enrollmentId: enrollment.id, paymentStatus: { not: 'PAID' } },
        data: { paymentStatus: 'FAILED', updatedAt: now },
      })
    } else if (sale) {
      await tx.sale.update({
        where: { id: sale.id },
        data: { saleStatus: 'FAILED', updatedAt: now },
      })
    }
  })

  if (enrollment) {
    await upsertSaleGovernanceRecord(prisma, enrollment.id, {
      saleId: sale?.id || linkedSales[0]?.id || null,
      salespersonId: enrollment.salespersonId,
      cancelledAt: now,
      cancelledById: actor?.id || null,
      cancelledByName: actor?.name || null,
      cancellationReason: cleanReason,
      cancellationNotes: cleanNotes,
      restoredAt: null,
      discountPct: existingGov?.discountPct ?? computeDiscountPct(enrollment.totalCourseFee, enrollment.discount),
      discountApprovalStatus: existingGov?.discountApprovalStatus || 'NONE',
    })
  }

  await writeCrmAuditLog(prisma, {
    action: 'CANCEL_SALE',
    entityType: 'ENROLLMENT',
    entityId: enrollment?.id || cleanId,
    actor,
    reason: cleanReason,
    metadata: {
      saleId: sale?.id || linkedSales[0]?.id || cleanId,
      studentName: enrollment?.student?.name || null,
      courseName: enrollment?.course?.name || null,
      amount: enrollment ? Math.max(0, toNumber(enrollment.totalCourseFee) - toNumber(enrollment.discount)) : toNumber(sale?.amount),
      notes: cleanNotes,
    },
  })

  if (normalizeRole(actor) === 'SALES_MEMBER' && enrollment) {
    await notifyLeadersAndAdmins(prisma, io, {
      teamId: enrollment.teamId || null,
      excludeUserId: actor.id,
      type: 'SALE_CANCELLED',
      title: 'Pending Sale Cancelled',
      message: `${actor.name || 'Sales Member'} cancelled pending sale for ${enrollment.student?.name || 'student'} (${cleanReason}).`,
      linkUrl: '/sales',
      metadata: { enrollmentId: enrollment.id, reason: cleanReason },
    })
  }

  return {
    success: true,
    cancelledSaleId: sale?.id || linkedSales[0]?.id || cleanId,
    cancelledEnrollmentId: enrollment?.id || null,
    reason: cleanReason,
    message: 'Sale record moved to Cancelled Deals with audit log',
  }
}

/**
 * Restore a previously soft-cancelled pending sale back into active queues.
 */
async function restoreCancelledSale(prisma, io, actor, recordId) {
  if (!['SALES_MEMBER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(normalizeRole(actor))) {
    throw makeError('Forbidden: insufficient role to restore sale record', 403)
  }
  const target = await resolveSaleTarget(prisma, recordId)
  await assertSaleMutableByActor(prisma, actor, target, { allowAdminsWhenPaid: true })

  const { cleanId, sale, enrollment, linkedSales } = target
  if (!enrollment) throw makeError('Enrollment not found for restore', 404)
  if (!enrollment.isDraft) {
    throw makeError('Sale record is already active', 400)
  }

  const netFee = Math.max(0, toNumber(enrollment.totalCourseFee) - toNumber(enrollment.discount))
  const isZero = netFee === 0
  const now = new Date()
  const existingGov = (await getSaleGovernanceMap(prisma, [enrollment.id])).get(enrollment.id)

  await prisma.$transaction(async tx => {
    await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        isDraft: false,
        paymentStatus: isZero ? 'PAID' : 'PENDING',
        updatedAt: now,
      },
    })
    await tx.sale.updateMany({
      where: { enrollmentId: enrollment.id },
      data: { saleStatus: isZero ? 'SUCCESS' : 'PARTIAL', updatedAt: now },
    })
    await tx.payment.updateMany({
      where: { enrollmentId: enrollment.id, paymentStatus: 'FAILED' },
      data: { paymentStatus: isZero ? 'PAID' : 'CREATED', updatedAt: now },
    })
  })

  await upsertSaleGovernanceRecord(prisma, enrollment.id, {
    saleId: sale?.id || linkedSales[0]?.id || null,
    salespersonId: enrollment.salespersonId,
    cancelledAt: null,
    cancelledById: null,
    cancelledByName: null,
    cancellationReason: null,
    cancellationNotes: null,
    restoredAt: now,
    discountPct: existingGov?.discountPct ?? computeDiscountPct(enrollment.totalCourseFee, enrollment.discount),
    discountApprovalStatus: existingGov?.discountApprovalStatus || 'NONE',
  })

  await writeCrmAuditLog(prisma, {
    action: 'RESTORE_SALE',
    entityType: 'ENROLLMENT',
    entityId: enrollment.id,
    actor,
    reason: 'Restored cancelled pending sale',
    metadata: {
      saleId: sale?.id || linkedSales[0]?.id || cleanId,
      studentName: enrollment.student?.name || null,
      courseName: enrollment.course?.name || null,
    },
  })

  return {
    success: true,
    restoredEnrollmentId: enrollment.id,
    message: 'Sale record restored successfully',
  }
}

async function listSalesRecordsForActor(prisma, actor, options = {}) {
  const role = normalizeRole(actor)
  const allowed = ['SALES_MEMBER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']
  if (!allowed.includes(role)) {
    throw makeError('Forbidden: insufficient role permissions', 403)
  }

  let where = { isDraft: false }
  if (options.month) {
    const m = String(options.month).match(/^(\d{4})-(\d{2})/)
    if (m) {
      const yr = Number(m[1])
      const mo = Number(m[2])
      where.createdAt = {
        gte: new Date(Date.UTC(yr, mo - 1, 1)),
        lte: new Date(Date.UTC(yr, mo, 0, 23, 59, 59, 999)),
      }
    }
  }

  if (role === 'SALES_MEMBER') {
    where.salespersonId = actor.id
  } else if (role === 'TEAM_LEADER' || role === 'MANAGER') {
    const teamIds = await resolveScopeTeamIds(prisma, actor, allowed)
    where = teamIds.length
      ? { ...where, OR: [{ teamId: { in: teamIds } }, { salespersonId: actor.id }] }
      : { ...where, salespersonId: actor.id }
  }

  const limit = Math.min(200, Math.max(10, Number(options.limit) || 100))
  const enrollments = await prisma.enrollment.findMany({
    where,
    include: {
      student: true,
      course: true,
      salesperson: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
      payments: { select: { id: true, paymentMode: true, paymentStatus: true, dueDate: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 3 },
      Sale: { select: { id: true, amount: true, saleStatus: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })

  const govMap = await getSaleGovernanceMap(prisma, enrollments.map(e => e.id))
  const salesRecords = enrollments.map(e => {
    const gov = govMap.get(e.id) || null
    return {
      id: e.Sale?.[0]?.id || e.id,
      enrollmentId: e.id,
      courseId: e.courseId,
      studentCode: e.student?.studentCode || null,
      studentName: e.student?.name || 'Student',
      studentMobile: e.student?.mobile || '',
      studentEmail: e.student?.email || '',
      courseName: e.course?.name || 'Course',
      program: e.course?.category || '',
      duration: e.courseDurationDays,
      courseStartDate: e.courseStartDate,
      courseMode: e.courseMode || 'offline',
      salespersonId: e.salespersonId,
      salespersonName: e.salesperson?.name || 'Sales Executive',
      teamId: e.teamId || null,
      teamName: e.team?.name || null,
      totalCourseFee: toNumber(e.totalCourseFee),
      discount: toNumber(e.discount),
      discountPct: gov?.discountPct ?? 0,
      discountApprovalStatus: gov?.discountApprovalStatus || 'NONE',
      paymentMode: e.payments?.[0]?.paymentMode || e.courseMode || 'offline',
      dueDate: e.payments?.[0]?.dueDate || null,
      amount: Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount)),
      paidAmount: toNumber(e.paidAmount),
      pendingAmount: toNumber(e.pendingAmount),
      saleStatus: e.Sale?.[0]?.saleStatus || (e.paymentStatus === 'PAID' ? 'SUCCESS' : 'PARTIAL'),
      paymentStatus: e.paymentStatus || 'PENDING',
      enrollmentDate: e.enrollmentDate || e.createdAt,
      createdAt: e.createdAt,
    }
  })

  return { success: true, salesRecords }
}

async function listCancelledSalesForActor(prisma, actor) {
  const role = normalizeRole(actor)
  const allowed = ['SALES_MEMBER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']
  if (!allowed.includes(role)) {
    throw makeError('Forbidden: insufficient role permissions', 403)
  }

  let where = { isDraft: true }
  if (role === 'SALES_MEMBER') {
    where.salespersonId = actor.id
  } else if (role === 'TEAM_LEADER' || role === 'MANAGER') {
    const teamIds = await resolveScopeTeamIds(prisma, actor, allowed)
    where = teamIds.length
      ? { isDraft: true, OR: [{ teamId: { in: teamIds } }, { salespersonId: actor.id }] }
      : { isDraft: true, salespersonId: actor.id }
  }

  const enrollments = await prisma.enrollment.findMany({
    where,
    include: {
      student: true,
      course: true,
      salesperson: { select: { id: true, name: true } },
      Sale: { select: { id: true, amount: true, saleStatus: true } },
    },
    orderBy: { updatedAt: 'desc' },
    take: 100,
  })

  const govMap = await getSaleGovernanceMap(prisma, enrollments.map(e => e.id))
  const cancelled = enrollments
    .map(e => {
      const gov = govMap.get(e.id)
      if (!gov || !gov.cancelledAt) return null
      return {
        id: e.Sale?.[0]?.id || e.id,
        enrollmentId: e.id,
        studentName: e.student?.name || 'Student',
        studentMobile: e.student?.mobile || '',
        courseName: e.course?.name || 'Course',
        totalCourseFee: toNumber(e.totalCourseFee),
        discount: toNumber(e.discount),
        amount: Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount)),
        salespersonName: e.salesperson?.name || 'Sales Executive',
        cancelledAt: gov.cancelledAt,
        cancelledByName: gov.cancelledByName || 'User',
        cancellationReason: gov.cancellationReason || 'Cancelled',
        cancellationNotes: gov.cancellationNotes || '',
      }
    })
    .filter(Boolean)

  return { success: true, cancelledSales: cancelled }
}

/**
 * Edit a sale / student enrollment record.
 * Sales members can only edit their own unpaid pending deals; TL, Manager, and Admin can edit fee, course,
 * registration date, and payment/verification status within their scope.
 */
async function editSalesMemberSale(prisma, io, actor, recordId, body, { resolveCourseForPayment, normalizePaymentMode }) {
  const role = normalizeRole(actor)
  if (!['SALES_MEMBER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(role)) {
    throw makeError('Forbidden: insufficient role to edit sale record', 403)
  }
  const isLeadership = ['TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'].includes(role)
  const target = await resolveSaleTarget(prisma, recordId)
  await assertSaleMutableByActor(prisma, actor, target, { allowLeadershipWhenPaid: true })

  const { sale, enrollment, linkedSales, linkedPayments } = target
  if (!enrollment) throw makeError('Enrollment record not found', 404)
  if (enrollment.isDraft) throw makeError('Cancelled sales must be restored before editing', 400)

  const nextName = String(body.name || body.studentName || enrollment.student?.name || '').trim()
  const rawMobile = String(body.phone || body.mobile || enrollment.student?.mobile || '').replace(/\D/g, '')
  const nextMobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile
  const nextEmail = body.email !== undefined
    ? (String(body.email || '').trim().toLowerCase() || null)
    : (enrollment.student?.email || null)

  if (!nextName) throw makeError('Student name is required', 400)
  if (!/^\d{10}$/.test(nextMobile)) throw makeError('A valid 10-digit student mobile number is required', 400)

  const course = (body.courseId || body.courseName)
    ? await resolveCourseForPayment(prisma, {
        courseIdInput: String(body.courseId || '').trim(),
        courseNameInput: String(body.courseName || '').trim(),
        fallbackPrice: body.amount,
        program: body.program,
        durationDays: body.duration,
      })
    : enrollment.course

  const totalFee = body.amount !== undefined && body.amount !== '' ? Number(body.amount) : toNumber(enrollment.totalCourseFee)
  if (!Number.isFinite(totalFee) || totalFee <= 0) throw makeError('Sale amount must be greater than 0', 400)
  const discount = body.discount !== undefined && body.discount !== '' ? Math.max(0, Number(body.discount)) : toNumber(enrollment.discount)
  if (discount > totalFee) throw makeError('Discount cannot exceed total course fee', 400)

  const nextDuration = body.duration !== undefined && body.duration !== ''
    ? Math.max(1, Number(body.duration))
    : (Number(enrollment.courseDurationDays) || Number(course?.durationDays) || 30)
  if (!Number.isFinite(nextDuration) || nextDuration < 1) {
    throw makeError('Duration must be at least 1 day', 400)
  }

  let nextEnrollmentDate = enrollment.enrollmentDate || enrollment.createdAt || new Date()
  const rawDate = body.enrollmentDate ?? body.registrationDate
  if (rawDate !== undefined && String(rawDate).trim() !== '') {
    const str = String(rawDate).trim()
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(str) ? new Date(`${str}T00:00:00.000Z`) : new Date(str)
    if (Number.isNaN(parsedDate.getTime())) {
      throw makeError('Invalid registration date', 400)
    }
    nextEnrollmentDate = parsedDate
  }

  let nextCourseStartDate = enrollment.courseStartDate || nextEnrollmentDate
  const rawBatchOrStart = body.batch ?? body.courseStartDate
  if (rawBatchOrStart !== undefined && String(rawBatchOrStart).trim() !== '') {
    const str = String(rawBatchOrStart).trim()
    const normalized = /^\d{4}-\d{2}$/.test(str) ? `${str}-01T00:00:00.000Z` : (/^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T00:00:00.000Z` : str)
    const parsedStart = new Date(normalized)
    if (Number.isNaN(parsedStart.getTime())) {
      throw makeError('Invalid batch / course start date', 400)
    }
    nextCourseStartDate = parsedStart
  }
  const nextCourseEndDate = new Date(nextCourseStartDate.getTime() + nextDuration * 86400000)

  let nextDueDate = undefined
  if (body.dueDate !== undefined) {
    const str = String(body.dueDate || '').trim()
    if (!str) {
      nextDueDate = null
    } else {
      const parsedDue = /^\d{4}-\d{2}-\d{2}$/.test(str) ? new Date(`${str}T00:00:00.000Z`) : new Date(str)
      if (Number.isNaN(parsedDue.getTime())) throw makeError('Invalid due date', 400)
      nextDueDate = parsedDue
    }
  }

  let nextSalespersonId = enrollment.salespersonId
  let nextTeamId = enrollment.teamId || null
  if (isLeadership && body.salespersonId && String(body.salespersonId).trim() && String(body.salespersonId).trim() !== enrollment.salespersonId) {
    const candidateId = String(body.salespersonId).trim()
    if (typeof prisma.user?.findUnique === 'function') {
      const candidate = await prisma.user.findUnique({
        where: { id: candidateId },
        select: { id: true, name: true, teamId: true, isActive: true },
      })
      if (!candidate || candidate.isActive === false) {
        throw makeError('Selected POC / salesperson was not found or is inactive', 404)
      }
      if (role === 'TEAM_LEADER' || role === 'MANAGER') {
        const teamIds = await resolveScopeTeamIds(prisma, actor, ['TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'])
        const inScope = candidate.id === actor.id || (candidate.teamId && teamIds.includes(candidate.teamId))
        if (!inScope) {
          throw makeError('Forbidden: selected POC is outside your team scope', 403)
        }
      }
      nextSalespersonId = candidate.id
      if (candidate.teamId) nextTeamId = candidate.teamId
    } else {
      nextSalespersonId = candidateId
    }
  }

  const nextCourseMode = body.courseMode !== undefined && String(body.courseMode).trim() !== ''
    ? String(body.courseMode).trim()
    : (enrollment.courseMode === 'middle_drop' || enrollment.courseMode === 'refund'
        ? enrollment.courseMode
        : (String(body.paymentMode || enrollment.courseMode || 'offline').trim() || 'offline'))

  const netFee = Math.max(0, totalFee - discount)
  const isZeroFee = netFee === 0
  const nextMode = normalizePaymentMode(body.paymentMode, linkedPayments[0]?.paymentMode || 'CASH')
  const now = new Date()

  let nextPaid = Math.min(toNumber(enrollment.paidAmount), netFee)
  let nextPending = Math.max(0, netFee - nextPaid)
  let nextEnrollmentStatus = isZeroFee ? 'PAID' : (nextPending <= 0 ? 'PAID' : nextPaid > 0 ? 'PARTIAL' : 'PENDING')
  let nextSaleStatus = isZeroFee ? 'SUCCESS' : (
    linkedSales.some(s => String(s?.saleStatus || '').toUpperCase() === 'SUCCESS') && nextPending <= 0
      ? 'SUCCESS'
      : 'PARTIAL'
  )
  let nextPaymentRowStatus = nextPaid > 0 || isZeroFee ? 'PAID' : 'CREATED'

  const rawStatus = String(body.paymentStatus || body.status || '').trim().toUpperCase().replace(/\s+/g, '_')
  if (rawStatus) {
    if (!isLeadership) {
      throw makeError('Forbidden: only Team Leader, Manager, or Admin can change payment status', 403)
    }
    if (rawStatus === 'PENDING') {
      nextPaid = 0
      nextPending = netFee
      nextEnrollmentStatus = isZeroFee ? 'PAID' : 'PENDING'
      nextSaleStatus = isZeroFee ? 'SUCCESS' : 'PARTIAL'
      nextPaymentRowStatus = isZeroFee ? 'PAID' : 'CREATED'
    } else if (rawStatus === 'PARTIAL' || rawStatus === 'PARTIALLY_COMPLETED') {
      const requestedPaid = body.paidAmount !== undefined && body.paidAmount !== '' ? Number(body.paidAmount) : toNumber(enrollment.paidAmount)
      if (netFee <= 0) {
        throw makeError('Partially Completed is not valid when net fee is 0', 400)
      }
      if (!Number.isFinite(requestedPaid) || requestedPaid <= 0 || requestedPaid >= netFee) {
        throw makeError('Paid amount must be greater than 0 and less than net deal amount for Partially Completed', 400)
      }
      nextPaid = requestedPaid
      nextPending = Math.max(0, netFee - requestedPaid)
      nextEnrollmentStatus = 'PARTIAL'
      nextSaleStatus = 'PARTIAL'
      nextPaymentRowStatus = 'PAID'
    } else if (rawStatus === 'COMPLETED' || rawStatus === 'PAID') {
      nextPaid = netFee
      nextPending = 0
      nextEnrollmentStatus = 'PAID'
      nextSaleStatus = 'PARTIAL'
      nextPaymentRowStatus = 'PAID'
    } else if (rawStatus === 'VERIFIED' || rawStatus === 'SUCCESS') {
      nextPaid = netFee
      nextPending = 0
      nextEnrollmentStatus = 'PAID'
      nextSaleStatus = 'SUCCESS'
      nextPaymentRowStatus = 'PAID'
    } else {
      throw makeError('Invalid payment status. Use PENDING, PARTIAL, COMPLETED, or VERIFIED', 400)
    }
  }

  const beforeSnapshot = {
    studentName: enrollment.student?.name,
    studentMobile: enrollment.student?.mobile,
    studentEmail: enrollment.student?.email,
    courseName: enrollment.course?.name,
    totalCourseFee: toNumber(enrollment.totalCourseFee),
    discount: toNumber(enrollment.discount),
    netAmount: Math.max(0, toNumber(enrollment.totalCourseFee) - toNumber(enrollment.discount)),
    paidAmount: toNumber(enrollment.paidAmount),
    paymentStatus: enrollment.paymentStatus,
    saleStatus: sale?.saleStatus || linkedSales[0]?.saleStatus || null,
    enrollmentDate: enrollment.enrollmentDate,
  }

  const updated = await prisma.$transaction(async tx => {
    let targetStudentId = enrollment.studentId
    if (enrollment.student && enrollment.student.mobile !== nextMobile) {
      const mobileOwner = await tx.student.findUnique({ where: { mobile: nextMobile } })
      if (mobileOwner) {
        targetStudentId = mobileOwner.id
        await tx.student.update({
          where: { id: mobileOwner.id },
          data: { name: nextName, ...(nextEmail ? { email: nextEmail } : {}), updatedAt: now },
        })
      } else {
        await tx.student.update({
          where: { id: enrollment.studentId },
          data: { name: nextName, mobile: nextMobile, ...(nextEmail ? { email: nextEmail } : {}), updatedAt: now },
        })
      }
    } else if (enrollment.studentId) {
      await tx.student.update({
        where: { id: enrollment.studentId },
        data: { name: nextName, ...(nextEmail ? { email: nextEmail } : {}), updatedAt: now },
      })
    }

    const updatedEnrollment = await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        studentId: targetStudentId,
        courseId: course.id,
        salespersonId: nextSalespersonId,
        teamId: nextTeamId,
        totalCourseFee: totalFee,
        discount,
        paidAmount: nextPaid,
        pendingAmount: nextPending,
        paymentStatus: nextEnrollmentStatus,
        enrollmentDate: nextEnrollmentDate,
        courseStartDate: nextCourseStartDate,
        courseEndDate: nextCourseEndDate,
        courseDurationDays: nextDuration,
        accessValidTill: nextCourseEndDate,
        courseMode: nextCourseMode,
        updatedAt: now,
      },
    })

    if (typeof tx.payment?.findMany === 'function' && typeof tx.payment?.update === 'function') {
      const existingPayments = await tx.payment.findMany({
        where: { enrollmentId: enrollment.id, paymentStatus: { not: 'FAILED' } },
        orderBy: { createdAt: 'desc' },
      })
      if (existingPayments.length > 0) {
        const [primaryPayment, ...otherPayments] = existingPayments
        await tx.payment.update({
          where: { id: primaryPayment.id },
          data: {
            studentId: targetStudentId,
            courseId: course.id,
            salespersonId: nextSalespersonId,
            teamId: nextTeamId,
            amountPaid: nextPaid,
            dueAmount: nextPending,
            ...(nextDueDate !== undefined ? { dueDate: nextDueDate } : {}),
            paymentMode: nextMode,
            paymentStatus: nextPaymentRowStatus,
            paidAt: nextPaymentRowStatus === 'PAID' ? (primaryPayment.paidAt || now) : null,
            updatedAt: now,
          },
        })
        if (otherPayments.length > 0) {
          await tx.payment.updateMany({
            where: { id: { in: otherPayments.map(p => p.id) } },
            data: nextPaymentRowStatus === 'CREATED'
              ? { studentId: targetStudentId, courseId: course.id, salespersonId: nextSalespersonId, teamId: nextTeamId, amountPaid: 0, dueAmount: nextPending, ...(nextDueDate !== undefined ? { dueDate: nextDueDate } : {}), paymentStatus: 'CREATED', paidAt: null, updatedAt: now }
              : { studentId: targetStudentId, courseId: course.id, salespersonId: nextSalespersonId, teamId: nextTeamId, dueAmount: nextPending, ...(nextDueDate !== undefined ? { dueDate: nextDueDate } : {}), updatedAt: now },
          })
        }
      } else if (typeof tx.payment?.create === 'function') {
        await tx.payment.create({
          data: {
            enrollmentId: enrollment.id,
            studentId: targetStudentId,
            courseId: course.id,
            salespersonId: nextSalespersonId,
            teamId: nextTeamId,
            amountPaid: nextPaid,
            dueAmount: nextPending,
            paymentMode: nextMode,
            paymentStatus: nextPaymentRowStatus,
            dueDate: nextDueDate !== undefined ? nextDueDate : nextEnrollmentDate,
            paidAt: nextPaymentRowStatus === 'PAID' ? now : null,
            updatedAt: now,
          },
        })
      }
    } else if (tx.payment?.updateMany) {
      await tx.payment.updateMany({
        where: { enrollmentId: enrollment.id, ...(rawStatus ? {} : { paymentStatus: { not: 'PAID' } }) },
        data: {
          studentId: targetStudentId,
          courseId: course.id,
          salespersonId: nextSalespersonId,
          teamId: nextTeamId,
          amountPaid: nextPaid,
          dueAmount: nextPending,
          ...(nextDueDate !== undefined ? { dueDate: nextDueDate } : {}),
          paymentMode: nextMode,
          paymentStatus: nextPaymentRowStatus,
          paidAt: nextPaymentRowStatus === 'PAID' ? now : null,
          updatedAt: now,
        },
      })
    }

    await tx.sale.updateMany({
      where: { enrollmentId: enrollment.id },
      data: {
        studentId: targetStudentId,
        courseId: course.id,
        salespersonId: nextSalespersonId,
        teamId: nextTeamId,
        amount: netFee,
        saleStatus: nextSaleStatus,
        updatedAt: now,
      },
    })

    return updatedEnrollment
  })

  const gov = await evaluateDiscountGovernance(prisma, io, {
    enrollment: { ...updated, salespersonId: nextSalespersonId, teamId: nextTeamId },
    sale: sale || linkedSales[0] || null,
    actor,
  })

  await writeCrmAuditLog(prisma, {
    action: 'EDIT_SALE',
    entityType: 'ENROLLMENT',
    entityId: enrollment.id,
    actor,
    reason: body.editReason || 'Updated sale / registration details',
    metadata: {
      before: beforeSnapshot,
      after: {
        studentName: nextName,
        studentMobile: nextMobile,
        studentEmail: nextEmail,
        courseName: course.name,
        totalCourseFee: totalFee,
        discount,
        netAmount: netFee,
        paidAmount: nextPaid,
        paymentStatus: nextEnrollmentStatus,
        saleStatus: nextSaleStatus,
        enrollmentDate: nextEnrollmentDate,
        discountApprovalStatus: gov.discountApprovalStatus,
      },
    },
  })

  return {
    success: true,
    enrollmentId: enrollment.id,
    saleId: sale?.id || linkedSales[0]?.id || enrollment.id,
    studentName: nextName,
    courseName: course.name,
    amount: netFee,
    discount,
    paidAmount: nextPaid,
    pendingAmount: nextPending,
    paymentStatus: nextEnrollmentStatus,
    saleStatus: nextSaleStatus,
    enrollmentDate: nextEnrollmentDate,
    discountPct: gov.discountPct,
    discountApprovalStatus: gov.discountApprovalStatus,
    message: 'Record updated successfully',
  }
}

async function listSaleDiscountApprovals(prisma, actor) {
  const teamIds = await resolveScopeTeamIds(prisma, actor, ALLOWED_APPROVAL_ROLES)
  await ensureCrmGovernanceSchema(prisma)

  let govRows = []
  if (prisma.saleGovernance && typeof prisma.saleGovernance.findMany === 'function') {
    govRows = await prisma.saleGovernance.findMany({
      where: {
        cancelledAt: null,
        discountApprovalStatus: { in: ['PENDING', 'REJECTED', 'APPROVED'] },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    })
  } else if (typeof prisma.$queryRawUnsafe === 'function') {
    govRows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "SaleGovernance"
       WHERE "cancelledAt" IS NULL AND "discountApprovalStatus" IN ('PENDING','REJECTED','APPROVED')
       ORDER BY "updatedAt" DESC LIMIT 100`
    )
  }

  const enrollmentIds = govRows.map(g => g.enrollmentId).filter(Boolean)
  if (enrollmentIds.length === 0) return { success: true, approvals: [], thresholdPct: getDiscountApprovalThresholdPct() }

  const enrollments = await prisma.enrollment.findMany({
    where: {
      id: { in: enrollmentIds },
      isDraft: false,
      ...(teamIds !== null ? (teamIds.length ? { OR: [{ teamId: { in: teamIds } }, { salespersonId: actor.id }] } : { salespersonId: actor.id }) : {}),
    },
    include: {
      student: { select: { name: true, mobile: true, email: true } },
      course: { select: { name: true } },
      salesperson: { select: { id: true, name: true } },
      team: { select: { id: true, name: true } },
    },
  })
  const enrollMap = new Map(enrollments.map(e => [e.id, e]))

  const approvals = govRows
    .map(g => {
      const e = enrollMap.get(g.enrollmentId)
      if (!e) return null
      const pct = toNumber(g.discountPct)
      if (g.discountApprovalStatus === 'APPROVED' && pct <= getDiscountApprovalThresholdPct()) return null
      return {
        enrollmentId: e.id,
        saleId: g.saleId || e.id,
        studentName: e.student?.name || 'Student',
        studentMobile: e.student?.mobile || '',
        courseName: e.course?.name || 'Course',
        salespersonId: e.salespersonId,
        salespersonName: e.salesperson?.name || 'Sales Executive',
        teamName: e.team?.name || null,
        totalCourseFee: toNumber(e.totalCourseFee),
        discount: toNumber(e.discount),
        netAmount: Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount)),
        discountPct: pct,
        discountApprovalStatus: g.discountApprovalStatus,
        discountReviewNote: g.discountReviewNote || null,
        discountReviewedByName: g.discountReviewedByName || null,
        discountReviewedAt: g.discountReviewedAt || null,
        updatedAt: g.updatedAt,
      }
    })
    .filter(Boolean)

  return {
    success: true,
    thresholdPct: getDiscountApprovalThresholdPct(),
    approvals,
  }
}

async function reviewSaleDiscountDecision(prisma, io, actor, recordId, { decision, note = '' } = {}) {
  const role = normalizeRole(actor)
  if (!ALLOWED_APPROVAL_ROLES.includes(role)) {
    throw makeError('Forbidden: only Team Leader, Manager, or Admin can review discount approvals', 403)
  }

  const normalizedDecision = String(decision || '').trim().toUpperCase()
  if (!['APPROVED', 'REJECTED'].includes(normalizedDecision)) {
    throw makeError('decision must be APPROVED or REJECTED', 400)
  }

  const target = await resolveSaleTarget(prisma, recordId)
  const { enrollment, sale } = target
  if (!enrollment) throw makeError('Enrollment not found', 404)

  const teamIds = await resolveScopeTeamIds(prisma, actor, ALLOWED_APPROVAL_ROLES)
  if (teamIds !== null) {
    const inScope = (enrollment.teamId && teamIds.includes(enrollment.teamId)) || enrollment.salespersonId === actor.id
    if (!inScope) throw makeError('Forbidden: enrollment is outside your team scope', 403)
  }

  const discountPct = computeDiscountPct(enrollment.totalCourseFee, enrollment.discount)
  const cleanNote = note ? String(note).trim() : null
  const now = new Date()

  await upsertSaleGovernanceRecord(prisma, enrollment.id, {
    saleId: sale?.id || null,
    salespersonId: enrollment.salespersonId,
    discountPct,
    discountApprovalStatus: normalizedDecision,
    discountReviewedById: actor.id,
    discountReviewedByName: actor.name || role,
    discountReviewedAt: now,
    discountReviewNote: cleanNote,
  })

  await writeCrmAuditLog(prisma, {
    action: normalizedDecision === 'APPROVED' ? 'DISCOUNT_APPROVED' : 'DISCOUNT_REJECTED',
    entityType: 'ENROLLMENT',
    entityId: enrollment.id,
    actor,
    reason: cleanNote || `Discount ${discountPct}% ${normalizedDecision.toLowerCase()}`,
    metadata: {
      studentName: enrollment.student?.name || null,
      discountPct,
      decision: normalizedDecision,
    },
  })

  if (enrollment.salespersonId) {
    await createCrmNotification(prisma, io, {
      userId: enrollment.salespersonId,
      type: 'DISCOUNT_APPROVAL',
      title: `Discount ${normalizedDecision === 'APPROVED' ? 'Approved' : 'Rejected'}`,
      message: `${actor.name || role} ${normalizedDecision.toLowerCase()} the ${discountPct}% discount for ${enrollment.student?.name || 'student'}.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
      linkUrl: '/sales',
      metadata: { enrollmentId: enrollment.id, decision: normalizedDecision },
      recipientEmail: enrollment.salesperson?.email || null,
      recipientName: enrollment.salesperson?.name || null,
    })
  }

  return {
    success: true,
    enrollmentId: enrollment.id,
    discountApprovalStatus: normalizedDecision,
    discountPct,
    message: `Discount ${normalizedDecision.toLowerCase()}`,
  }
}

module.exports = {
  ALLOWED_AUDIT_ROLES,
  ALLOWED_APPROVAL_ROLES,
  ensureCrmGovernanceSchema,
  getDiscountApprovalThresholdPct,
  computeDiscountPct,
  writeCrmAuditLog,
  listCrmAuditLogs,
  createCrmNotification,
  notifyLeadersAndAdmins,
  listCrmNotifications,
  markCrmNotificationsRead,
  getSaleGovernanceMap,
  upsertSaleGovernanceRecord,
  resolveSaleTarget,
  assertSaleMutableByActor,
  evaluateDiscountGovernance,
  cancelSalesMemberSale,
  restoreCancelledSale,
  listCancelledSalesForActor,
  listSalesRecordsForActor,
  editSalesMemberSale,
  listSaleDiscountApprovals,
  reviewSaleDiscountDecision,
}
