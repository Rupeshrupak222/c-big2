const crypto = require('crypto')

const ALLOWED_RULE_ROLES = ['SALES_MEMBER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'ALL']
const REVENUE_BASES = ['PAID_COLLECTION', 'BOOKED_SALE_VALUE']
const SLAB_BASES = ['TARGET_PERCENT', 'REVENUE_AMOUNT']
const SLAB_EVAL_MODES = ['HIGHEST_TIER', 'PROGRESSIVE']
const BASE_SALARY_MODES = ['FIXED_WITH_ATTENDANCE', 'TARGET_GATED', 'COMMISSION_ONLY']

let schemaReadyPromise = null

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100
}

function makeError(message, statusCode = 400) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function monthWindow(month, year) {
  const m = Number(month)
  const y = Number(year)
  if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y < 2000) {
    throw makeError('Valid month (1-12) and year are required')
  }
  const start = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0))
  const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999))
  return { start, end, month: m, year: y }
}

/**
 * Idempotently ensure SalesPayrollRule / SalesCommissionSlab tables and
 * PayrollRecord sales breakdown columns exist even before a manual migration.
 */
async function ensureSalesPayrollSchema(prisma) {
  if (!prisma || typeof prisma.$executeRawUnsafe !== 'function') return
  if (schemaReadyPromise) return schemaReadyPromise

  schemaReadyPromise = (async () => {
    const ddl = [
      `CREATE TABLE IF NOT EXISTS "SalesPayrollRule" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "appliesToRole" TEXT NOT NULL DEFAULT 'SALES_MEMBER',
        "revenueBasis" TEXT NOT NULL DEFAULT 'PAID_COLLECTION',
        "slabBasis" TEXT NOT NULL DEFAULT 'TARGET_PERCENT',
        "slabEvaluationMode" TEXT NOT NULL DEFAULT 'HIGHEST_TIER',
        "baseSalaryMode" TEXT NOT NULL DEFAULT 'FIXED_WITH_ATTENDANCE',
        "minTargetPctForFullBase" DECIMAL(6, 2) NOT NULL DEFAULT 0,
        "belowTargetBaseFactorPct" DECIMAL(6, 2) NOT NULL DEFAULT 100,
        "excludeRefunded" BOOLEAN NOT NULL DEFAULT true,
        "excludeMiddleDrop" BOOLEAN NOT NULL DEFAULT true,
        "internTdsAmount" DECIMAL(12, 2),
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "SalesPayrollRule_pkey" PRIMARY KEY ("id")
      )`,
      `CREATE INDEX IF NOT EXISTS "SalesPayrollRule_appliesToRole_isActive_idx" ON "SalesPayrollRule"("appliesToRole", "isActive")`,
      `CREATE TABLE IF NOT EXISTS "SalesCommissionSlab" (
        "id" TEXT NOT NULL,
        "ruleId" TEXT NOT NULL,
        "tierLabel" TEXT NOT NULL,
        "minValue" DECIMAL(12, 2) NOT NULL,
        "maxValue" DECIMAL(12, 2),
        "commissionPct" DECIMAL(6, 2) NOT NULL DEFAULT 0,
        "flatBonus" DECIMAL(12, 2) NOT NULL DEFAULT 0,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        CONSTRAINT "SalesCommissionSlab_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "SalesCommissionSlab_ruleId_fkey"
          FOREIGN KEY ("ruleId") REFERENCES "SalesPayrollRule"("id") ON DELETE CASCADE ON UPDATE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS "SalesCommissionSlab_ruleId_minValue_idx" ON "SalesCommissionSlab"("ruleId", "minValue")`,
      `ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "salesCount" INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "verifiedSalesRevenue" DECIMAL(12, 2) NOT NULL DEFAULT 0`,
      `ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "targetAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0`,
      `ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "salesCommission" DECIMAL(12, 2) NOT NULL DEFAULT 0`,
      `ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "salesMilestoneBonus" DECIMAL(12, 2) NOT NULL DEFAULT 0`,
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

function serializeRule(rule) {
  if (!rule) return null
  return {
    id: rule.id,
    name: rule.name,
    appliesToRole: rule.appliesToRole,
    revenueBasis: rule.revenueBasis,
    slabBasis: rule.slabBasis,
    slabEvaluationMode: rule.slabEvaluationMode,
    baseSalaryMode: rule.baseSalaryMode,
    minTargetPctForFullBase: Number(rule.minTargetPctForFullBase || 0),
    belowTargetBaseFactorPct: Number(rule.belowTargetBaseFactorPct ?? 100),
    excludeRefunded: rule.excludeRefunded !== false,
    excludeMiddleDrop: rule.excludeMiddleDrop !== false,
    internTdsAmount: rule.internTdsAmount !== null && rule.internTdsAmount !== undefined ? Number(rule.internTdsAmount) : null,
    isActive: rule.isActive !== false,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt,
    slabs: (rule.slabs || [])
      .map(s => ({
        id: s.id,
        ruleId: s.ruleId,
        tierLabel: s.tierLabel,
        minValue: Number(s.minValue || 0),
        maxValue: s.maxValue !== null && s.maxValue !== undefined ? Number(s.maxValue) : null,
        commissionPct: Number(s.commissionPct || 0),
        flatBonus: Number(s.flatBonus || 0),
        sortOrder: Number(s.sortOrder || 0),
      }))
      .sort((a, b) => a.minValue - b.minValue || a.sortOrder - b.sortOrder),
  }
}

async function listSalesPayrollRules(prisma) {
  if (!prisma?.salesPayrollRule || typeof prisma.salesPayrollRule.findMany !== 'function') {
    return { success: true, rules: [] }
  }
  await ensureSalesPayrollSchema(prisma).catch(() => {})
  const rows = await prisma.salesPayrollRule.findMany({
    include: { slabs: { orderBy: [{ minValue: 'asc' }, { sortOrder: 'asc' }] } },
    orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
  })
  return { success: true, rules: rows.map(serializeRule) }
}

async function saveSalesPayrollRule(prisma, input) {
  await ensureSalesPayrollSchema(prisma)

  const name = String(input.name || '').trim()
  if (!name) throw makeError('Rule name is required')

  const appliesToRole = String(input.appliesToRole || 'SALES_MEMBER').trim().toUpperCase()
  if (!ALLOWED_RULE_ROLES.includes(appliesToRole)) throw makeError('appliesToRole is invalid')

  const revenueBasis = String(input.revenueBasis || 'PAID_COLLECTION').trim().toUpperCase()
  if (!REVENUE_BASES.includes(revenueBasis)) throw makeError('revenueBasis is invalid')

  const slabBasis = String(input.slabBasis || 'TARGET_PERCENT').trim().toUpperCase()
  if (!SLAB_BASES.includes(slabBasis)) throw makeError('slabBasis is invalid')

  const slabEvaluationMode = String(input.slabEvaluationMode || 'HIGHEST_TIER').trim().toUpperCase()
  if (!SLAB_EVAL_MODES.includes(slabEvaluationMode)) throw makeError('slabEvaluationMode is invalid')

  const baseSalaryMode = String(input.baseSalaryMode || 'FIXED_WITH_ATTENDANCE').trim().toUpperCase()
  if (!BASE_SALARY_MODES.includes(baseSalaryMode)) throw makeError('baseSalaryMode is invalid')

  const minTargetPctForFullBase = Number(input.minTargetPctForFullBase ?? 0)
  const belowTargetBaseFactorPct = Number(input.belowTargetBaseFactorPct ?? 100)
  if (!Number.isFinite(minTargetPctForFullBase) || minTargetPctForFullBase < 0) {
    throw makeError('minTargetPctForFullBase must be 0 or greater')
  }
  if (!Number.isFinite(belowTargetBaseFactorPct) || belowTargetBaseFactorPct < 0 || belowTargetBaseFactorPct > 100) {
    throw makeError('belowTargetBaseFactorPct must be between 0 and 100')
  }

  const internTdsAmount =
    input.internTdsAmount === '' || input.internTdsAmount === null || input.internTdsAmount === undefined
      ? null
      : Number(input.internTdsAmount)
  if (internTdsAmount !== null && (!Number.isFinite(internTdsAmount) || internTdsAmount < 0)) {
    throw makeError('internTdsAmount must be 0 or greater')
  }

  const rawSlabs = Array.isArray(input.slabs) ? input.slabs : []
  if (rawSlabs.length === 0) throw makeError('At least one commission slab tier is required')

  const slabs = rawSlabs.map((s, idx) => {
    const tierLabel = String(s.tierLabel || `Tier ${idx + 1}`).trim()
    const minValue = Number(s.minValue ?? 0)
    const maxValue = s.maxValue === '' || s.maxValue === null || s.maxValue === undefined ? null : Number(s.maxValue)
    const commissionPct = Number(s.commissionPct ?? 0)
    const flatBonus = Number(s.flatBonus ?? 0)
    if (!Number.isFinite(minValue) || minValue < 0) throw makeError(`Slab "${tierLabel}" minValue must be >= 0`)
    if (maxValue !== null && (!Number.isFinite(maxValue) || maxValue <= minValue)) {
      throw makeError(`Slab "${tierLabel}" maxValue must be greater than minValue`)
    }
    if (!Number.isFinite(commissionPct) || commissionPct < 0 || commissionPct > 100) {
      throw makeError(`Slab "${tierLabel}" commissionPct must be between 0 and 100`)
    }
    if (!Number.isFinite(flatBonus) || flatBonus < 0) {
      throw makeError(`Slab "${tierLabel}" flatBonus must be >= 0`)
    }
    return {
      id: s.id && String(s.id).trim() ? String(s.id).trim() : crypto.randomUUID(),
      tierLabel,
      minValue,
      maxValue,
      commissionPct,
      flatBonus,
      sortOrder: idx,
    }
  })

  const ruleId = input.id ? String(input.id).trim() : crypto.randomUUID()
  const isActive = input.isActive !== false

  const saved = await prisma.$transaction(async tx => {
    if (isActive) {
      await tx.salesPayrollRule.updateMany({
        where: { appliesToRole, id: { not: ruleId } },
        data: { isActive: false },
      })
    }

    const exists = await tx.salesPayrollRule.findUnique({ where: { id: ruleId } })
    const payload = {
      name,
      appliesToRole,
      revenueBasis,
      slabBasis,
      slabEvaluationMode,
      baseSalaryMode,
      minTargetPctForFullBase,
      belowTargetBaseFactorPct,
      excludeRefunded: input.excludeRefunded !== false,
      excludeMiddleDrop: input.excludeMiddleDrop !== false,
      internTdsAmount,
      isActive,
      updatedAt: new Date(),
    }

    if (exists) {
      await tx.salesCommissionSlab.deleteMany({ where: { ruleId } })
      return tx.salesPayrollRule.update({
        where: { id: ruleId },
        data: {
          ...payload,
          slabs: { create: slabs },
        },
        include: { slabs: { orderBy: [{ minValue: 'asc' }, { sortOrder: 'asc' }] } },
      })
    }

    return tx.salesPayrollRule.create({
      data: {
        id: ruleId,
        ...payload,
        slabs: { create: slabs },
      },
      include: { slabs: { orderBy: [{ minValue: 'asc' }, { sortOrder: 'asc' }] } },
    })
  })

  return { success: true, rule: serializeRule(saved) }
}

async function deleteSalesPayrollRule(prisma, id) {
  await ensureSalesPayrollSchema(prisma)
  await prisma.salesPayrollRule.delete({ where: { id } }).catch(() => {
    throw makeError('Sales payroll rule not found', 404)
  })
  return { success: true, deletedId: id }
}

function selectActiveRuleForRole(rules, role) {
  const active = (rules || []).filter(r => r.isActive)
  const normRole = String(role || '').toUpperCase()
  return (
    active.find(r => r.appliesToRole === normRole) ||
    active.find(r => r.appliesToRole === 'ALL') ||
    null
  )
}

/**
 * Pure calculation function: evaluates a DB-configured SalesPayrollRule against
 * verified monthly sales revenue and monthly RevenueTarget.
 * Returns zero commission if no active DB rule is configured (no hardcoding).
 */
function evaluateSalesRuleForMetrics({ rule, verifiedRevenue = 0, targetAmount = 0 }) {
  const rev = Math.max(0, Number(verifiedRevenue || 0))
  const target = Math.max(0, Number(targetAmount || 0))
  const achievementPct = target > 0 ? round2((rev / target) * 100) : 0

  if (!rule) {
    return {
      ruleApplied: false,
      ruleId: null,
      ruleName: null,
      revenueBasis: 'PAID_COLLECTION',
      slabBasis: 'TARGET_PERCENT',
      baseSalaryMode: 'FIXED_WITH_ATTENDANCE',
      targetAmount: target,
      targetAchievementPct: achievementPct,
      matchedTierLabel: null,
      commissionPct: 0,
      salesCommission: 0,
      milestoneBonus: 0,
      totalSalesIncentive: 0,
      baseFactorPct: 100,
    }
  }

  let baseFactorPct = 100
  if (rule.baseSalaryMode === 'COMMISSION_ONLY') {
    baseFactorPct = 0
  } else if (
    rule.baseSalaryMode === 'TARGET_GATED' &&
    Number(rule.minTargetPctForFullBase || 0) > 0 &&
    achievementPct < Number(rule.minTargetPctForFullBase)
  ) {
    baseFactorPct = Number(rule.belowTargetBaseFactorPct ?? 100)
  }

  const slabs = [...(rule.slabs || [])].sort((a, b) => a.minValue - b.minValue)
  if (slabs.length === 0 || rev <= 0) {
    return {
      ruleApplied: true,
      ruleId: rule.id,
      ruleName: rule.name,
      revenueBasis: rule.revenueBasis,
      slabBasis: rule.slabBasis,
      baseSalaryMode: rule.baseSalaryMode,
      targetAmount: target,
      targetAchievementPct: achievementPct,
      matchedTierLabel: null,
      commissionPct: 0,
      salesCommission: 0,
      milestoneBonus: 0,
      totalSalesIncentive: 0,
      baseFactorPct,
    }
  }

  if (rule.slabBasis === 'TARGET_PERCENT' && target <= 0) {
    // Cannot match % of target when employee has no monthly RevenueTarget configured yet
    return {
      ruleApplied: true,
      ruleId: rule.id,
      ruleName: rule.name,
      revenueBasis: rule.revenueBasis,
      slabBasis: rule.slabBasis,
      baseSalaryMode: rule.baseSalaryMode,
      targetAmount: 0,
      targetAchievementPct: 0,
      matchedTierLabel: 'No monthly target set',
      commissionPct: 0,
      salesCommission: 0,
      milestoneBonus: 0,
      totalSalesIncentive: 0,
      baseFactorPct,
    }
  }

  const metricValue = rule.slabBasis === 'REVENUE_AMOUNT' ? rev : achievementPct

  let salesCommission = 0
  let milestoneBonus = 0
  let matchedTierLabel = null
  let commissionPct = 0

  if (rule.slabEvaluationMode === 'PROGRESSIVE') {
    for (const slab of slabs) {
      const minRev = rule.slabBasis === 'REVENUE_AMOUNT' ? slab.minValue : (slab.minValue / 100) * target
      const maxRev =
        slab.maxValue === null || slab.maxValue === undefined
          ? Infinity
          : rule.slabBasis === 'REVENUE_AMOUNT'
            ? slab.maxValue
            : (slab.maxValue / 100) * target

      if (rev <= minRev) continue
      const upper = Math.min(rev, maxRev)
      const sliceRev = Math.max(0, upper - minRev)
      salesCommission += sliceRev * (slab.commissionPct / 100)
      milestoneBonus += slab.flatBonus
      matchedTierLabel = slab.tierLabel
      commissionPct = slab.commissionPct
    }
  } else {
    const matched = slabs.filter(
      slab => metricValue >= slab.minValue && (slab.maxValue === null || slab.maxValue === undefined || metricValue <= slab.maxValue),
    )
    const best = matched.length > 0 ? matched[matched.length - 1] : null
    if (best) {
      salesCommission = rev * (best.commissionPct / 100)
      milestoneBonus = best.flatBonus
      matchedTierLabel = best.tierLabel
      commissionPct = best.commissionPct
    }
  }

  salesCommission = round2(salesCommission)
  milestoneBonus = round2(milestoneBonus)

  return {
    ruleApplied: true,
    ruleId: rule.id,
    ruleName: rule.name,
    revenueBasis: rule.revenueBasis,
    slabBasis: rule.slabBasis,
    baseSalaryMode: rule.baseSalaryMode,
    targetAmount: target,
    targetAchievementPct: achievementPct,
    matchedTierLabel,
    commissionPct,
    salesCommission,
    milestoneBonus,
    totalSalesIncentive: round2(salesCommission + milestoneBonus),
    baseFactorPct,
  }
}

/**
 * Compute monthly sales totals + payroll incentives in batch across userIds
 * (zero N+1 queries).
 */
async function computeBulkSalesPayroll(prisma, users, month, year) {
  const { start, end, month: m, year: y } = monthWindow(month, year)
  const userIds = (users || []).map(u => u.id).filter(Boolean)
  const resultMap = new Map()
  if (userIds.length === 0) return resultMap

  const [{ rules }, sales, payments, targets] = await Promise.all([
    listSalesPayrollRules(prisma),
    prisma.sale.findMany({
      where: { salespersonId: { in: userIds }, createdAt: { gte: start, lte: end } },
      select: {
        id: true,
        salespersonId: true,
        amount: true,
        saleStatus: true,
        enrollment: { select: { courseMode: true, isDraft: true, paymentStatus: true } },
      },
    }),
    prisma.payment.findMany({
      where: {
        salespersonId: { in: userIds },
        OR: [
          { paidAt: { gte: start, lte: end } },
          { AND: [{ paidAt: null }, { createdAt: { gte: start, lte: end } }] },
        ],
      },
      select: {
        id: true,
        salespersonId: true,
        amountPaid: true,
        paymentStatus: true,
        enrollment: { select: { courseMode: true, isDraft: true } },
      },
    }),
    prisma.revenueTarget.findMany({
      where: { userId: { in: userIds }, month: m, year: y },
      select: { userId: true, amount: true },
    }).catch(() => []),
  ])

  const targetByUser = new Map(targets.map(t => [t.userId, Number(t.amount || 0)]))

  for (const user of users) {
    const rule = selectActiveRuleForRole(rules, user.role)
    const excludeRefunded = rule ? rule.excludeRefunded : true
    const excludeMiddleDrop = rule ? rule.excludeMiddleDrop : true
    const isExcludedEnrollment = enr => {
      if (!enr || enr.isDraft) return true
      if (excludeRefunded && enr.courseMode === 'refund') return true
      if (excludeMiddleDrop && enr.courseMode === 'middle_drop') return true
      return false
    }

    const userSales = sales.filter(s => s.salespersonId === user.id)
    const verifiedSales = userSales.filter(
      s => s.saleStatus === 'SUCCESS' && !isExcludedEnrollment(s.enrollment),
    )
    const pendingSales = userSales.filter(
      s => s.saleStatus === 'PARTIAL' && !isExcludedEnrollment(s.enrollment),
    )
    const paidPayments = payments.filter(
      p => p.salespersonId === user.id && p.paymentStatus === 'PAID' && !isExcludedEnrollment(p.enrollment),
    )

    const paidRevenue = round2(paidPayments.reduce((sum, p) => sum + Number(p.amountPaid || 0), 0))
    const bookedRevenue = round2(verifiedSales.reduce((sum, s) => sum + Number(s.amount || 0), 0))
    const verifiedRevenue = rule?.revenueBasis === 'BOOKED_SALE_VALUE' ? bookedRevenue : paidRevenue
    const targetAmount = targetByUser.get(user.id) || 0

    const evaluated = evaluateSalesRuleForMetrics({ rule, verifiedRevenue, targetAmount })
    resultMap.set(user.id, {
      ...evaluated,
      verifiedRevenue,
      paidRevenue,
      bookedRevenue,
      salesCount: verifiedSales.length,
      pendingSalesCount: pendingSales.length,
      internTdsAmount: rule?.internTdsAmount ?? null,
    })
  }

  return resultMap
}

module.exports = {
  ensureSalesPayrollSchema,
  listSalesPayrollRules,
  saveSalesPayrollRule,
  deleteSalesPayrollRule,
  selectActiveRuleForRole,
  evaluateSalesRuleForMetrics,
  computeBulkSalesPayroll,
}
