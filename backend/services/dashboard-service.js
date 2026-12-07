const { getSaleGovernanceMap } = require('./crm-governance-service')
const { enrichLeadWithSla } = require('./lead-governance-service')

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

function sumDecimal(records, field) {
  return records.reduce((sum, record) => sum + toNumber(record[field]), 0)
}

// ── Simple in-memory cache to avoid repeated DB hits ─────────────────────────
// Caches dashboard results for 30 seconds (prevents N+1 page refresh storms)
const _cache = new Map() // key → { data, expiresAt }
const CACHE_TTL_MS = 0 // disabled temporarily for debugging

function getCached(key) {
  const entry = _cache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    _cache.delete(key)
    return null
  }
  return entry.data
}

function setCache(key, data) {
  _cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS })
  // Prevent unbounded cache growth
  if (_cache.size > 50) {
    const oldest = _cache.keys().next().value
    _cache.delete(oldest)
  }
}

async function getAdminDashboard(prisma, month = null) {
  const cacheKey = month ? `admin_dashboard_${month}` : 'admin_dashboard'
  const cached = getCached(cacheKey)
  if (cached) return cached

  // Build enrollment date filter if month provided
  let enrollmentDateFilter = {}
  if (month) {
    const [yr, mo] = month.split('-').map(Number)
    const start = new Date(yr, mo - 1, 1)
    const end = new Date(yr, mo, 0, 23, 59, 59)
    enrollmentDateFilter = { enrollmentDate: { gte: start, lte: end } }
  }
  const enrollWhere = { isDraft: false, ...enrollmentDateFilter }
  // Split into sequential batches of ≤8 to respect PgBouncer pool_size=10

  // Batch 1 — lightweight counts and aggregates
  const [
    enrollmentAgg,
    overdueAgg,
    salesCount,
    studentsCount,
    employeesCount,
    totalLeadsCount,
    connectedLeadsCount,
    convertedLeadsCount,
  ] = await Promise.all([
    prisma.enrollment.aggregate({ where: enrollWhere, _sum: { paidAmount: true, pendingAmount: true } }),
    prisma.enrollment.findMany({
      where: enrollWhere,
      select: { pendingAmount: true, enrollmentDate: true },
    }).then(rows => {
      const overdue = rows.filter(e => Number(e.pendingAmount) > 0 && Math.floor((Date.now() - new Date(e.enrollmentDate).getTime()) / (1000 * 60 * 60 * 24)) > 10)
      return { count: overdue.length, amount: overdue.reduce((sum, e) => sum + Number(e.pendingAmount), 0) }
    }),
    prisma.sale.count({ where: { saleStatus: { not: 'FAILED' }, enrollment: { isDraft: false } } }),
    prisma.enrollment.groupBy({ by: ['studentId'], where: enrollWhere, _count: { id: true } }).then(r => r.length),
    prisma.user.count({ where: { isActive: true, role: { in: ['SALES_MEMBER', 'TEAM_LEADER', 'HR', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD'] }, email: { notIn: ['demoemployee@gmail.com', 'demoteamleader@gmail.com', 'demohr@gmail.com', 'demomanager@gmail.com', 'demooperation@gmail.com'] } } }),
    prisma.lead.count({ where: { firebaseId: null } }),
    prisma.lead.count({ where: { firebaseId: null, status: 'CONNECTED' } }),
    prisma.lead.count({ where: { firebaseId: null, status: 'CONVERTED' } }),
  ])

  const [unassignedLeadsCount, googleFormsLeadsCount, recentIncomingLeadsRaw] = await Promise.all([
    prisma.lead.count({ where: { firebaseId: null, teamId: null, assignedToId: null } }),
    prisma.lead.count({ where: { firebaseId: null, source: 'google_form' } }),
    prisma.lead.findMany({
      where: { firebaseId: null },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        name: true,
        mobile: true,
        email: true,
        source: true,
        status: true,
        collegeName: true,
        referralCode: true,
        createdAt: true,
        courseInterested: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
    }),
  ])

  const { getLeadGenDirectory, isLeadGenUser, resolveLeadGen } = require('./lead-gen-directory')
  const { getLeadAttributionCode, attachCounselorCodesIfUnmapped } = require('./lead-capture-service')
  const leadGenEntries = await getLeadGenDirectory(prisma)
  const hydratedRecentIncoming = await attachCounselorCodesIfUnmapped(prisma, recentIncomingLeadsRaw)
  const recentIncomingLeads = hydratedRecentIncoming.map(l => {
    const attrCode = getLeadAttributionCode(l)
    return {
      ...l,
      leadGen: attrCode ? resolveLeadGen(attrCode, leadGenEntries) : null,
    }
  })

  // Batch 2 — groupBys + lookups
  const [
    teamEnrollments,
    courseEnrollRaw,
    teams,
    courses,
  ] = await Promise.all([
    prisma.enrollment.groupBy({ by: ['teamId'], where: enrollWhere, _sum: { paidAmount: true, pendingAmount: true }, _count: { id: true } }),
    prisma.enrollment.groupBy({ by: ['courseId'], where: enrollWhere, _count: { id: true }, _sum: { paidAmount: true } }),
    prisma.team.findMany({
      include: {
        teamLeader: { include: { employeeProfile: { select: { department: true } } } },
        users: { where: { isActive: true }, select: { role: true } },
        _count: { select: { users: true } },
      },
    }),
    prisma.course.findMany({ select: { id: true, name: true, category: true } }),
  ])

  // Batch 3 — recent payments + top performers (use enrollments, not sales — payments create duplicate sale records)
  const memberEnrollRaw = (await prisma.enrollment.groupBy({
    by: ['salespersonId'],
    where: enrollWhere,
    _count: { id: true }, _sum: { paidAmount: true },
    orderBy: { _sum: { paidAmount: 'desc' } },
    take: 15,
  })).filter(m => m.salespersonId != null).slice(0, 10)
  const [payments, members, memberTeams] = await Promise.all([
    prisma.payment.findMany({
      include: { student: true, course: true, salesperson: true, team: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    memberEnrollRaw.length
      ? prisma.user.findMany({ where: { id: { in: memberEnrollRaw.map(m => m.salespersonId) } }, select: { id: true, name: true, teamId: true } })
      : Promise.resolve([]),
    Promise.resolve([]),
  ])

  const paidAmount    = toNumber(enrollmentAgg._sum.paidAmount)
  const pendingAmount = toNumber(enrollmentAgg._sum.pendingAmount)
  const overdueCount  = overdueAgg.count
  const overdueAmount = overdueAgg.amount

  const teamEnrollMap = new Map(teamEnrollments.map(t => [t.teamId, t]))
  const teamNameMap   = new Map(teams.map(t => [t.id, t.name]))
  const courseMap     = new Map(courses.map(c => [c.id, c]))
  const memberNameMap = new Map(members.map(m => [m.id, m.name]))
  const memberTeamMap = new Map(members.map(m => [m.id, m.teamId]))

  const NON_SALES_DASHBOARD_ROLES = new Set(['HR', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'LEAD_GEN_TEAM_LEADER', 'LEAD_GEN_EMPLOYEE'])
  const teamWiseRevenue = teams
    .filter(team => {
      const leader = team.teamLeader
      const leaderRole = String(leader?.role || '').toUpperCase()
      if (NON_SALES_DASHBOARD_ROLES.has(leaderRole)) return false
      if (isLeadGenUser({
        role: leader?.role,
        email: leader?.email,
        employeeId: leader?.employeeId,
        designation: leader?.designation,
        department: leader?.employeeProfile?.department || leader?.EmployeeProfile?.department,
        team: { name: team.name },
      })) {
        return false
      }
      const dept = String(leader?.employeeProfile?.department || leader?.EmployeeProfile?.department || leader?.designation || team.name || '').toLowerCase()
      if (['hr', 'human resources', 'tech', 'operations'].some(k => dept === k || dept.includes('tech team'))) {
        return false
      }
      const hasSalesMember = (team.users || []).some(u => u.role === 'SALES_MEMBER')
      const te = teamEnrollMap.get(team.id)
      return hasSalesMember || (te?._count?.id || 0) > 0 || (team.users || []).length > 0
    })
    .map(team => {
    const te = teamEnrollMap.get(team.id)
    return {
      teamId:           team.id,
      teamName:         team.name,
      teamLeader:       team.teamLeader?.name || null,
      revenue:          toNumber(te?._sum?.paidAmount),
      pendingAmount:    toNumber(te?._sum?.pendingAmount),
      totalSales:       te?._count?.id || 0,
      totalEnrollments: te?._count?.id || 0,
    }
  }).sort((a, b) => b.revenue - a.revenue)

  const courseWiseSales = courseEnrollRaw.map(cs => {
    const course = courseMap.get(cs.courseId)
    return {
      courseId:   cs.courseId,
      courseName: course?.name || '',
      category:   course?.category || '',
      revenue:    toNumber(cs._sum?.paidAmount),
      totalSales: cs._count?.id || 0,
    }
  }).sort((a, b) => b.revenue - a.revenue)

  const topSalesMembers = memberEnrollRaw.map(m => ({
    salespersonId: m.salespersonId,
    name:          memberNameMap.get(m.salespersonId) || '',
    teamId:        memberTeamMap.get(m.salespersonId) || null,
    teamName:      memberTeamMap.get(m.salespersonId) ? (teamNameMap.get(memberTeamMap.get(m.salespersonId)) || null) : null,
    revenue:       toNumber(m._sum?.paidAmount),
    salesCount:    m._count?.id || 0,
  }))

  const totalEnrollments = teamEnrollments.reduce((s, t) => s + (t._count?.id || 0), 0)

  const result = {
    success: true,
    summary: {
      totalRevenue:     paidAmount,
      paidAmount,
      pendingAmount,
      overdueAmount,
      overdueCount,
      totalStudents:    studentsCount,
      totalEnrollments,
      totalSales:       totalEnrollments,
      totalTeamLeaders: teams.length,
      totalEmployees:   employeesCount,
      totalLeads:       totalLeadsCount,
      connectedLeads:   connectedLeadsCount,
      convertedLeads:   convertedLeadsCount,
      unassignedLeads:  unassignedLeadsCount,
      googleFormsLeads: googleFormsLeadsCount,
    },
    teamWiseRevenue,
    teamWisePendingAmount: teamWiseRevenue.map(t => ({
      teamId: t.teamId, teamName: t.teamName, pendingAmount: t.pendingAmount,
    })),
    courseWiseSales,
    recentTransactions: payments.map(formatPayment),
    recentIncomingLeads,
    topPerformingTeam:        teamWiseRevenue[0] || null,
    topPerformingSalesMembers: topSalesMembers,
  }
  setCache(cacheKey, result)
  return result
}

async function getAdminTeamsPerformance(prisma) {
  const dashboard = await getAdminDashboard(prisma)
  return { success: true, teams: dashboard.teamWiseRevenue }
}

async function getAdminPayments(prisma, month = null) {
  let dateWhere = {}
  if (month) {
    const [yr, mo] = month.split('-').map(Number)
    dateWhere = { createdAt: { gte: new Date(yr, mo - 1, 1), lte: new Date(yr, mo, 0, 23, 59, 59) } }
  }
  const payments = await prisma.payment.findMany({
    where: dateWhere,
    include: { student: true, course: true, salesperson: true, team: true },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  return { success: true, payments: payments.map(formatPayment) }
}

async function getAdminEnrollments(prisma) {
  const enrollments = await prisma.enrollment.findMany({
    where: { isDraft: false },
    include: {
      student: true,
      course: true,
      salesperson: true,
      team: { include: { teamLeader: true } },
      payments: { select: { paymentMode: true, dueDate: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      Sale: { select: { id: true, saleStatus: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  return { success: true, enrollments: enrollments.map(formatEnrollment) }
}

async function getTeamLeaderDashboard(prisma, teamLeaderId, month = null) {
  // Don't cache month-specific queries
  const cacheKey = month ? null : `tl_dashboard_${teamLeaderId}`
  if (cacheKey) {
    const cached = getCached(cacheKey)
    if (cached) return cached
  }

  const team = await prisma.team.findFirst({
    where: { teamLeaderId },
    include: { teamLeader: true, users: true },
  })
  if (!team) return { success: false, message: 'Team not found for team leader', statusCode: 404 }

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // Build date filter if month provided (format: YYYY-MM)
  let enrollmentDateFilter = {}
  let saleDateFilter = {}
  if (month) {
    const [yr, mo] = month.split('-').map(Number)
    const start = new Date(yr, mo - 1, 1)
    const end = new Date(yr, mo, 0, 23, 59, 59)
    enrollmentDateFilter = { enrollmentDate: { gte: start, lte: end } }
    saleDateFilter = { createdAt: { gte: start, lte: end } }
  }

  const [enrollments, payments, sales, leaderTarget] = await Promise.all([
    prisma.enrollment.findMany({
      where: { teamId: team.id, isDraft: false, ...enrollmentDateFilter },
      include: { student: true, course: true, salesperson: true, team: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.payment.findMany({
      where: { teamId: team.id, paymentStatus: { not: 'FAILED' }, enrollment: { isDraft: false } },
      include: { student: true, course: true, salesperson: true, team: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.sale.findMany({
      where: { teamId: team.id, saleStatus: { not: 'FAILED' }, enrollment: { isDraft: false }, ...saleDateFilter },
      include: { course: true, salesperson: true, team: true },
    }),
    prisma.revenueTarget?.findUnique
      ? prisma.revenueTarget.findUnique({
          where: { userId_month_year: { userId: teamLeaderId, month: currentMonth, year: currentYear } },
        }).catch(() => null)
      : Promise.resolve(null),
  ])

  const teamRevenue = sumDecimal(enrollments, 'paidAmount')
  // Middle drop "lost" amount = fee - discount - paid (paid is already in teamRevenue)
  const middleDropProjected = enrollments
    .filter(e => e.courseMode === 'middle_drop')
    .reduce((sum, e) => sum + Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount) - toNumber(e.paidAmount)), 0)

  // Projected revenue = sum of (fee - discount) across all enrollments (matches students page)
  // For refund students, the total fee is already reduced to the retained amount, so no extra deduction
  const teamProjectedRevenue = enrollments
    .reduce((sum, e) => sum + Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount)), 0)

  const targetAmount = leaderTarget ? Number(leaderTarget.amount) : 0

  const result = {
    success: true,
    team: {
      id: team.id,
      name: team.name,
      teamLeader: {
        id: team.teamLeader.id,
        name: team.teamLeader.name,
        email: team.teamLeader.email,
        mobile: team.teamLeader.mobile,
        employeeId: team.teamLeader.employeeId,
        designation: team.teamLeader.designation,
        specialization: team.teamLeader.specialization,
      },
    },
    summary: {
      teamRevenue,
      teamPendingPayments: enrollments.reduce((sum, e) => {
        if (e.courseMode === 'middle_drop' || e.courseMode === 'refund') return sum // lost, not pending
        const fee = toNumber(e.totalCourseFee)
        const discount = toNumber(e.discount)
        const paid = toNumber(e.paidAmount)
        return sum + Math.max(0, fee - discount - paid)
      }, 0),
      middleDropProjected,
      teamProjectedRevenue,
      teamProjectedRevenue,
      teamStudents: new Set(enrollments.map(enrollment => enrollment.studentId)).size,
      teamEnrollments: enrollments.length,
      teamSales: enrollments.length,
    },
    targetProgress: {
      revenue: teamRevenue,
      target: targetAmount,
      percentage: targetAmount > 0 ? Math.round((teamRevenue / targetAmount) * 100) : 0,
    },
    membersPerformance: buildMembersPerformance(team.users, sales, enrollments),
    courseWiseTeamSales: buildCourseSales(sales),
    recentTeamPayments: payments.map(formatPayment),
    studentEnrollmentList: enrollments.map(formatEnrollment),
  }
  if (cacheKey) setCache(cacheKey, result)
  return result
}

async function getTeamLeaderMembers(prisma, teamLeaderId) {
  const team = await prisma.team.findFirst({
    where: { teamLeaderId },
    include: { users: true },
  })
  if (!team) return { success: false, message: 'Team not found for team leader', statusCode: 404 }
  return { success: true, teamId: team.id, members: team.users.filter(user => ['SALES_MEMBER', 'TECH', 'TECH_LEAD', 'HR'].includes(user.role)) }
}

async function getTeamLeaderPayments(prisma, teamLeaderId) {
  const team = await prisma.team.findFirst({ where: { teamLeaderId } })
  if (!team) return { success: false, message: 'Team not found for team leader', statusCode: 404 }

  const payments = await prisma.payment.findMany({
    where: { teamId: team.id },
    include: { student: true, course: true, salesperson: true, team: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })

  // Build the summary from enrollments (source of truth for fees/paid/pending),
  // so it matches the dashboard's Team Revenue / Pending Payments cards.
  const enrollments = await prisma.enrollment.findMany({
    where: { teamId: team.id, isDraft: false },
    select: { totalCourseFee: true, discount: true, paidAmount: true },
  })

  let collected = 0
  let pending = 0
  for (const e of enrollments) {
    if (e.courseMode === 'middle_drop') continue // exclude middle drop from pending
    const fee = toNumber(e.totalCourseFee)
    const discount = toNumber(e.discount)
    const paid = toNumber(e.paidAmount)
    collected += paid
    pending += Math.max(0, fee - discount - paid)
  }

  return {
    success: true,
    payments: payments.map(formatPayment),
    summary: {
      collected,
      pending,
      total: collected + pending,
    },
  }
}

async function getTeamLeaderPerformance(prisma, teamLeaderId) {
  const dashboard = await getTeamLeaderDashboard(prisma, teamLeaderId)
  if (!dashboard.success) return dashboard
  return { success: true, performance: dashboard.membersPerformance }
}

const ALLOWED_PERSONAL_SALES_ROLES = ['SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'LEAD_GEN_TEAM_LEADER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']

async function getSalesDashboard(prisma, salespersonId) {
  const salesperson = await prisma.user.findUnique({
    where: { id: salespersonId },
    include: {
      team: true,
      internAssignments: {
        where: { status: 'ACTIVE' },
        orderBy: { allocatedAt: 'desc' },
        take: 1,
      },
    },
  })
  if (!salesperson || !ALLOWED_PERSONAL_SALES_ROLES.includes(String(salesperson.role || '').toUpperCase())) {
    return { success: false, message: 'Sales user not found', statusCode: 404 }
  }

  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  // Strict data isolation for temporary intern credentials:
  // Only show records attributed to the current active assignment
  const activeAssignmentId = salesperson.isTemporary ? (salesperson.internAssignments?.[0]?.id || '__none__') : null

  const leadWhere = {
    assignedToId: salespersonId,
    ...(activeAssignmentId && { internAssignmentId: activeAssignmentId }),
  }
  const enrollmentWhere = {
    salespersonId,
    isDraft: false,
    ...(activeAssignmentId && { internAssignmentId: activeAssignmentId }),
  }
  const paymentWhere = {
    salespersonId,
    paymentStatus: { not: 'FAILED' },
    enrollment: { isDraft: false },
    ...(activeAssignmentId && { internAssignmentId: activeAssignmentId }),
  }
  const saleWhere = {
    salespersonId,
    saleStatus: { not: 'FAILED' },
    enrollment: { isDraft: false },
    ...(activeAssignmentId && { internAssignmentId: activeAssignmentId }),
  }

  const [leads, enrollments, cancelledCount, payments, sales, memberTarget] = await Promise.all([
    prisma.lead.findMany({ where: leadWhere, include: { courseInterested: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.enrollment.findMany({ where: enrollmentWhere, include: { student: true, course: true, team: true }, orderBy: { createdAt: 'desc' }, take: 500 }),
    prisma.enrollment.count({ where: { salespersonId, isDraft: true, ...(activeAssignmentId && { internAssignmentId: activeAssignmentId }) } }).catch(() => 0),
    prisma.payment.findMany({ where: paymentWhere, include: { student: true, course: true, team: true, salesperson: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.sale.findMany({ where: saleWhere, include: { student: true, course: true, team: true, salesperson: true, enrollment: { include: { payments: { select: { paymentMode: true }, take: 1 } } } }, orderBy: { createdAt: 'desc' }, take: 500 }),
    prisma.revenueTarget?.findUnique
      ? prisma.revenueTarget.findUnique({
          where: { userId_month_year: { userId: salespersonId, month: currentMonth, year: currentYear } },
        }).catch(() => null)
      : Promise.resolve(null),
  ])

  const govMap = await getSaleGovernanceMap(prisma, enrollments.map(e => e.id))
  const enrichedLeads = leads.map(l => enrichLeadWithSla(l))

  const verifiedSales = sales.filter(s => s.saleStatus === 'SUCCESS')
  const pendingSales = sales.filter(s => s.saleStatus === 'PARTIAL')
  const ownRevenue = sumDecimal(enrollments, 'paidAmount')
  const totalDealValue = sumDecimal(sales, 'amount')
  const targetAmount = memberTarget ? Number(memberTarget.amount) : 0

  // Real month-by-month series for the current calendar year (replaces synthetic chart values)
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const monthlySeries = MONTHS.map((label, idx) => ({ month: label, monthIndex: idx + 1, revenue: 0, salesCount: 0 }))
  for (const sale of verifiedSales) {
    const dt = new Date(sale.createdAt)
    if (dt.getFullYear() === currentYear) {
      const slot = monthlySeries[dt.getMonth()]
      if (slot) {
        slot.revenue += toNumber(sale.amount)
        slot.salesCount += 1
      }
    }
  }

  let payrollPreview = null
  try {
    const { computeBulkSalesPayroll } = require('./sales-payroll-service')
    const map = await computeBulkSalesPayroll(prisma, [salesperson], currentMonth, currentYear)
    payrollPreview = map.get(salesperson.id) || null
  } catch { /* non-blocking if rules table unavailable */ }

  // Calculate pending accounting for discount: pending = (totalCourseFee - discount) - paidAmount
  const ownPendingPayments = enrollments.reduce((sum, e) => {
    const fee = toNumber(e.totalCourseFee)
    const discount = toNumber(e.discount)
    const paid = toNumber(e.paidAmount)
    return sum + Math.max(0, fee - discount - paid)
  }, 0)

  const recentSales = sales.slice(0, 15).map(s => {
    const gov = govMap.get(s.enrollmentId) || null
    return {
      id: s.id,
      enrollmentId: s.enrollmentId,
      courseId: s.courseId,
      studentName: s.student?.name || 'Student',
      studentMobile: s.student?.mobile || '',
      studentEmail: s.student?.email || '',
      courseName: s.course?.name || 'Course',
      totalCourseFee: toNumber(s.enrollment?.totalCourseFee ?? s.amount),
      discount: toNumber(s.enrollment?.discount ?? 0),
      discountPct: gov?.discountPct ?? 0,
      discountApprovalStatus: gov?.discountApprovalStatus || 'NONE',
      paymentMode: s.enrollment?.payments?.[0]?.paymentMode || s.enrollment?.courseMode || 'offline',
      amount: toNumber(s.amount),
      paidAmount: toNumber(s.enrollment?.paidAmount),
      pendingAmount: toNumber(s.enrollment?.pendingAmount),
      saleStatus: s.saleStatus,
      paymentStatus: s.enrollment?.paymentStatus || 'PENDING',
      createdAt: s.createdAt,
    }
  })

  return {
    success: true,
    salesperson: {
      id: salesperson.id,
      name: salesperson.name,
      email: salesperson.email,
      mobile: salesperson.mobile,
      teamId: salesperson.teamId,
      teamName: salesperson.team?.name || null,
    },
    summary: {
      ownRevenue,
      totalDealValue,
      ownPendingPayments,
      ownConvertedStudents: new Set(enrollments.map(enrollment => enrollment.studentId)).size,
      ownLeads: enrichedLeads.length,
      ownSales: sales.length,
      verifiedSalesCount: verifiedSales.length,
      pendingSalesCount: pendingSales.length,
      cancelledSalesCount: cancelledCount,
    },
    leads: enrichedLeads,
    enrolledStudents: enrollments.map(formatEnrollment),
    courseSales: buildCourseSales(verifiedSales.length > 0 ? verifiedSales : sales),
    recentSales,
    recentPayments: payments.map(formatPayment),
    monthlySeries,
    payrollPreview,
    targetProgress: {
      revenue: ownRevenue,
      target: targetAmount,
      percentage: targetAmount > 0 ? Math.round((ownRevenue / targetAmount) * 100) : 0,
    },
  }
}

async function getSalesLeads(prisma, salespersonId, dateFilter) {
  const { getLeadGenDirectory, resolveLeadGen } = require('./lead-gen-directory')
  const user = prisma.user?.findUnique ? await prisma.user.findUnique({
    where: { id: salespersonId },
    include: {
      internAssignments: {
        where: { status: 'ACTIVE' },
        orderBy: { allocatedAt: 'desc' },
        take: 1,
      },
    },
  }) : null

  const activeAssignmentId = user?.isTemporary ? (user.internAssignments?.[0]?.id || '__none__') : null

  const dateWhere = dateFilter
    ? { createdAt: { gte: new Date(dateFilter + 'T00:00:00.000Z'), lte: new Date(dateFilter + 'T23:59:59.999Z') } }
    : {}

  const whereClause = {
    assignedToId: salespersonId,
    firebaseId: null,
    ...dateWhere,
    ...(activeAssignmentId && { internAssignmentId: activeAssignmentId }),
  }

  const [leads, leadGenEntries] = await Promise.all([
    prisma.lead.findMany({
      where: whereClause,
      take: 300,
      include: { assignedTo: true, courseInterested: true, team: { include: { teamLeader: true } } },
      orderBy: { createdAt: 'desc' },
    }),
    getLeadGenDirectory(prisma),
  ])

  const { getLeadAttributionCode, attachCounselorCodesIfUnmapped } = require('./lead-capture-service')
  const hydratedLeads = await attachCounselorCodesIfUnmapped(prisma, leads)

  return {
    success: true,
    leads: hydratedLeads.map(l => {
      const attrCode = getLeadAttributionCode(l)
      return enrichLeadWithSla({
        ...l,
        leadGen: attrCode ? resolveLeadGen(attrCode, leadGenEntries) : null,
      })
    }),
  }
}

async function getSalesStudents(prisma, salespersonId, { middleDrop = false, refund = false } = {}) {
  const where = middleDrop
    ? { salespersonId, isDraft: false, courseMode: 'middle_drop' }
    : refund
    ? { salespersonId, isDraft: false, courseMode: 'refund' }
    : { salespersonId, isDraft: false }
  const enrollments = await prisma.enrollment.findMany({
    where,
    include: { student: true, course: true, team: true, salesperson: true },
    orderBy: { createdAt: 'desc' },
  })
  return { success: true, students: enrollments.map(formatEnrollment) }
}

async function getSalesPayments(prisma, salespersonId) {
  const payments = await prisma.payment.findMany({
    where: { salespersonId },
    include: { student: true, course: true, salesperson: true, team: true },
    orderBy: { createdAt: 'desc' },
  })
  return { success: true, payments: payments.map(formatPayment) }
}

async function getStudentFullDetails(prisma, studentId) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      enrollments: {
        include: {
          course: true,
          salesperson: true,
          team: { include: { teamLeader: true } },
          payments: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  })

  if (!student) return { success: false, message: 'Student not found', statusCode: 404 }

  return {
    success: true,
    student: {
      id: student.id,
      name: student.name,
      email: student.email,
      mobile: student.mobile,
      createdAt: student.createdAt,
      enrollments: student.enrollments.map(enrollment => ({
        enrollmentId: enrollment.id,
        courseBought: enrollment.course.name,
        courseCategory: enrollment.course.category,
        coursePrice: toNumber(enrollment.course.price),
        courseDuration: enrollment.courseDurationDays,
        startDate: enrollment.courseStartDate,
        endDate: enrollment.courseEndDate,
        validTill: enrollment.accessValidTill,
        totalFee: toNumber(enrollment.totalCourseFee),
        paidAmount: toNumber(enrollment.paidAmount),
        pendingAmount: toNumber(enrollment.pendingAmount),
        paymentStatus: enrollment.paymentStatus,
        dueDate: enrollment.payments.find(payment => payment.dueDate)?.dueDate || null,
        salespersonName: enrollment.salesperson.name,
        teamName: enrollment.team?.name || null,
        teamLeaderName: enrollment.team?.teamLeader?.name || null,
        paymentHistory: enrollment.payments.map(payment => ({
          id: payment.id,
          amountPaid: toNumber(payment.amountPaid),
          paymentMode: payment.paymentMode,
          paymentStatus: payment.paymentStatus,
          cashfreeOrderId: payment.cashfreeOrderId,
          cashfreePaymentId: payment.cashfreePaymentId,
          dueAmount: toNumber(payment.dueAmount),
          dueDate: payment.dueDate,
          paidAt: payment.paidAt,
          createdAt: payment.createdAt,
        })),
      })),
    },
  }
}

async function getEnrollmentPaymentHistory(prisma, enrollmentId) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      payments: { orderBy: { createdAt: 'desc' } },
      student: true,
      course: true,
    },
  })
  if (!enrollment) return { success: false, message: 'Enrollment not found', statusCode: 404 }

  return {
    success: true,
    enrollmentId: enrollment.id,
    student: enrollment.student,
    course: enrollment.course,
    totalCourseFee: toNumber(enrollment.totalCourseFee),
    paidAmount: toNumber(enrollment.paidAmount),
    pendingAmount: toNumber(enrollment.pendingAmount),
    paymentStatus: enrollment.paymentStatus,
    payments: enrollment.payments.map(payment => ({
      ...payment,
      amountPaid: toNumber(payment.amountPaid),
      dueAmount: toNumber(payment.dueAmount),
    })),
  }
}

function buildMembersPerformance(users, sales, enrollments) {
  return users
    .filter(user => ['SALES_MEMBER', 'TECH', 'TECH_LEAD', 'HR'].includes(user.role))
    .map(user => {
      const userEnrollments = enrollments.filter(enrollment => enrollment.salespersonId === user.id)
      const revenue = userEnrollments.reduce((sum, enrollment) => sum + toNumber(enrollment.paidAmount), 0)
      const pendingAmount = userEnrollments.reduce((sum, enrollment) => sum + toNumber(enrollment.pendingAmount), 0)
      return {
        salespersonId: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        revenue,
        pendingAmount,
        salesCount: userEnrollments.length,
        students: new Set(userEnrollments.map(enrollment => enrollment.studentId)).size,
      }
    })
    .sort((a, b) => b.revenue - a.revenue)
}

function buildCourseSales(sales) {
  const map = new Map()
  sales.forEach(sale => {
    const current = map.get(sale.courseId) || {
      courseId: sale.courseId,
      courseName: sale.course?.name || '',
      category: sale.course?.category || '',
      revenue: 0,
      totalSales: 0,
    }
    current.revenue += toNumber(sale.amount)
    current.totalSales += 1
    map.set(sale.courseId, current)
  })
  return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue)
}

function formatPayment(payment) {
  return {
    id: payment.id,
    enrollmentId: payment.enrollmentId,
    studentId: payment.studentId,
    studentName: payment.student?.name || null,
    courseId: payment.courseId,
    courseName: payment.course?.name || null,
    salespersonId: payment.salespersonId,
    salespersonName: payment.salesperson?.name || null,
    teamId: payment.teamId,
    teamName: payment.team?.name || null,
    amountPaid: toNumber(payment.amountPaid),
    paymentMode: payment.paymentMode,
    paymentStatus: payment.paymentStatus,
    cashfreeOrderId: payment.cashfreeOrderId,
    cashfreePaymentId: payment.cashfreePaymentId,
    dueAmount: toNumber(payment.dueAmount),
    dueDate: payment.dueDate,
    paidAt: payment.paidAt,
    createdAt: payment.createdAt,
  }
}

function formatEnrollment(enrollment) {
  return {
    id: enrollment.id,
    studentId: enrollment.studentId,
    studentCode: enrollment.student?.studentCode || null,
    studentName: enrollment.student?.name || null,
    studentEmail: enrollment.student?.email || null,
    studentMobile: enrollment.student?.mobile || null,
    courseId: enrollment.courseId,
    courseName: enrollment.course?.name || null,
    courseCategory: enrollment.course?.category || null,
    salespersonId: enrollment.salespersonId,
    salespersonName: enrollment.salesperson?.name || null,
    teamId: enrollment.teamId,
    teamName: enrollment.team?.name || null,
    teamLeaderName: enrollment.team?.teamLeader?.name || null,
    totalCourseFee: toNumber(enrollment.totalCourseFee),
    paidAmount: toNumber(enrollment.paidAmount),
    pendingAmount: toNumber(enrollment.pendingAmount),
    discount: toNumber(enrollment.discount),
    paymentStatus: enrollment.paymentStatus,
    saleStatus: enrollment.Sale?.[0]?.saleStatus || (enrollment.paymentStatus === 'PAID' ? 'SUCCESS' : 'PARTIAL'),
    paymentMode: enrollment.payments?.[0]?.paymentMode || enrollment.courseMode || 'offline',
    courseMode: enrollment.courseMode || 'offline',
    dueDate: enrollment.payments?.[0]?.dueDate || null,
    middleDrop: enrollment.courseMode === 'middle_drop',
    refund: enrollment.courseMode === 'refund',
    refundAmount: enrollment.courseMode === 'refund' ? toNumber(enrollment.extendedAmount) : 0,
    courseStartDate: enrollment.courseStartDate,
    courseEndDate: enrollment.courseEndDate,
    courseDurationDays: enrollment.courseDurationDays,
    accessValidTill: enrollment.accessValidTill,
    enrollmentDate: enrollment.enrollmentDate,
    createdAt: enrollment.createdAt,
  }
}

// ── Employee Analytics (Power BI-style) ─────────────────────────────────────
async function getEmployeeAnalytics(prisma, userId, { period = '30d' } = {}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { team: { include: { teamLeader: true } }, employeeProfile: true },
  })
  if (!user) { const e = new Error('Employee not found'); e.statusCode = 404; throw e }

  // Period filter
  const now = new Date()
  let periodStart
  if (period === '1d') {
    // "Today" = midnight IST (UTC+5:30) for the current day
    const istOffset = 5.5 * 60 * 60 * 1000
    const istNow = new Date(now.getTime() + istOffset)
    const istMidnight = new Date(istNow.getFullYear(), istNow.getMonth(), istNow.getDate())
    periodStart = new Date(istMidnight.getTime() - istOffset) // Convert back to UTC
  }
  else if (period === '7d') periodStart = new Date(now - 7 * 86400000)
  else if (period === '30d') periodStart = new Date(now - 30 * 86400000)
  else if (period === '90d') periodStart = new Date(now - 90 * 86400000)
  else if (period === '6m') periodStart = new Date(now - 180 * 86400000)
  else if (period === '1y') periodStart = new Date(now - 365 * 86400000)
  else periodStart = new Date(now - 30 * 86400000)

  const dateFilter = { gte: periodStart }

  const [leads, enrollments, payments, sales, attendance] = await Promise.all([
    prisma.lead.findMany({
      where: { assignedToId: userId, createdAt: dateFilter },
      select: { id: true, status: true, callDuration: true, createdAt: true, source: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.enrollment.findMany({
      where: { salespersonId: userId, isDraft: false, createdAt: dateFilter },
      include: { student: true, course: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.payment.findMany({
      where: { salespersonId: userId, createdAt: dateFilter },
      select: { id: true, amountPaid: true, paymentMode: true, paymentStatus: true, paidAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.sale.findMany({
      where: { salespersonId: userId, createdAt: dateFilter },
      include: { course: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.attendanceRecord.findMany({
      where: { userId, date: dateFilter },
      select: { id: true, date: true, checkIn: true, checkOut: true, status: true, workMinutes: true },
      orderBy: { date: 'desc' },
    }),
  ])

  // All-time totals for comparison
  const [allTimeEnrollments, allTimeSales] = await Promise.all([
    prisma.enrollment.aggregate({ where: { salespersonId: userId, isDraft: false }, _sum: { paidAmount: true, pendingAmount: true }, _count: { id: true } }),
    prisma.sale.count({ where: { salespersonId: userId } }),
  ])

  // Summary KPIs — fetch call records directly from Firebase /callRecords/{userId}
  // Key format: {userId}_{phone}_{calledAtMs} — every call is permanently stored
  let totalCalls = leads.length
  let connectedCalls = leads.filter(l => l.callDuration && l.callDuration > 0).length
  let totalCallDuration = leads.reduce((s, l) => s + (l.callDuration || 0), 0)
  let firebaseCallRecords = []

  try {
    const { initializeFirebase, hasFirebaseConfig } = require('./firebase-sync-service')
    if (hasFirebaseConfig() && user.firebaseUid) {
      initializeFirebase()
      const { getDatabase } = require('firebase-admin/database')
      const rtdb = getDatabase()
      const snap = await rtdb.ref(`callRecords/${user.firebaseUid}`).get()
      if (snap.exists()) {
        const records = snap.val() || {}
        const periodStartMs = periodStart.getTime()
        for (const [key, record] of Object.entries(records)) {
          if (!record || typeof record !== 'object') continue
          const calledAtMs = Number(record.calledAt) || 0
          if (calledAtMs < periodStartMs) continue // Skip records outside period
          const duration = parseInt(record.duration, 10) || 0
          firebaseCallRecords.push({ calledAtMs, duration, status: record.status })
        }
        // Use Firebase as source of truth for calls
        if (firebaseCallRecords.length > 0 || period === '1d') {
          totalCalls = firebaseCallRecords.length
          connectedCalls = firebaseCallRecords.filter(r => r.duration > 0).length
          totalCallDuration = firebaseCallRecords.reduce((s, r) => s + r.duration, 0)
        }
      }
    }
  } catch (e) { /* fallback to lead-based data */ }

  const avgCallDuration = connectedCalls > 0 ? Math.round(totalCallDuration / connectedCalls) : 0
  const revenue = sumDecimal(enrollments, 'paidAmount')
  const pendingAmount = sumDecimal(enrollments, 'pendingAmount')
  const totalStudents = new Set(enrollments.map(e => e.studentId)).size
  const conversionRate = totalCalls > 0 ? Math.round((sales.length / totalCalls) * 100) : 0

  // Lead status breakdown
  const leadsByStatus = {}
  leads.forEach(l => { leadsByStatus[l.status] = (leadsByStatus[l.status] || 0) + 1 })

  // Lead source breakdown
  const leadsBySource = {}
  leads.forEach(l => { const src = l.source || 'Unknown'; leadsBySource[src] = (leadsBySource[src] || 0) + 1 })

  // Daily activity (calls, sales, revenue by date)
  const dailyMap = {}

  // Use Firebase call records for accurate daily call data
  if (firebaseCallRecords.length > 0) {
    firebaseCallRecords.forEach(r => {
      // Convert calledAtMs to IST date string for grouping
      const istDate = new Date(r.calledAtMs + 5.5 * 60 * 60 * 1000)
      const day = istDate.toISOString().slice(0, 10)
      if (!dailyMap[day]) dailyMap[day] = { date: day, calls: 0, callSeconds: 0, callMinutes: 0, sales: 0, revenue: 0, leads: 0 }
      dailyMap[day].calls++
      dailyMap[day].callSeconds += (r.duration || 0)
    })
  } else {
    // Fallback: use lead-based data
    leads.forEach(l => {
      const day = l.createdAt.toISOString().slice(0, 10)
      if (!dailyMap[day]) dailyMap[day] = { date: day, calls: 0, callSeconds: 0, callMinutes: 0, sales: 0, revenue: 0, leads: 0 }
      dailyMap[day].calls++
      dailyMap[day].callSeconds += (l.callDuration || 0)
    })
  }

  // Add leads count from DB (for leads metric)
  leads.forEach(l => {
    const day = l.createdAt.toISOString().slice(0, 10)
    if (!dailyMap[day]) dailyMap[day] = { date: day, calls: 0, callSeconds: 0, callMinutes: 0, sales: 0, revenue: 0, leads: 0 }
    dailyMap[day].leads++
  })

  sales.forEach(s => {
    const day = s.createdAt.toISOString().slice(0, 10)
    if (!dailyMap[day]) dailyMap[day] = { date: day, calls: 0, callSeconds: 0, callMinutes: 0, sales: 0, revenue: 0, leads: 0 }
    dailyMap[day].sales++
    dailyMap[day].revenue += toNumber(s.amount)
  })
  // Convert accumulated seconds to minutes
  Object.values(dailyMap).forEach(d => { d.callMinutes = Math.round(d.callSeconds / 60) })
  const dailyActivity = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date))

  // Weekly aggregation
  const weeklyMap = {}
  dailyActivity.forEach(d => {
    const date = new Date(d.date)
    const weekStart = new Date(date)
    weekStart.setDate(date.getDate() - date.getDay())
    const weekKey = weekStart.toISOString().slice(0, 10)
    if (!weeklyMap[weekKey]) weeklyMap[weekKey] = { week: weekKey, calls: 0, callMinutes: 0, sales: 0, revenue: 0, leads: 0 }
    weeklyMap[weekKey].calls += d.calls
    weeklyMap[weekKey].callMinutes += d.callMinutes
    weeklyMap[weekKey].sales += d.sales
    weeklyMap[weekKey].revenue += d.revenue
    weeklyMap[weekKey].leads += d.leads
  })
  const weeklyActivity = Object.values(weeklyMap).sort((a, b) => a.week.localeCompare(b.week))

  // Monthly aggregation
  const monthlyMap = {}
  dailyActivity.forEach(d => {
    const monthKey = d.date.slice(0, 7)
    if (!monthlyMap[monthKey]) monthlyMap[monthKey] = { month: monthKey, calls: 0, callMinutes: 0, sales: 0, revenue: 0, leads: 0 }
    monthlyMap[monthKey].calls += d.calls
    monthlyMap[monthKey].callMinutes += d.callMinutes
    monthlyMap[monthKey].sales += d.sales
    monthlyMap[monthKey].revenue += d.revenue
    monthlyMap[monthKey].leads += d.leads
  })
  const monthlyActivity = Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month))

  // Course-wise sales
  const courseBreakdown = {}
  sales.forEach(s => {
    const name = s.course?.name || 'Unknown'
    if (!courseBreakdown[name]) courseBreakdown[name] = { course: name, count: 0, revenue: 0 }
    courseBreakdown[name].count++
    courseBreakdown[name].revenue += toNumber(s.amount)
  })

  // Attendance summary
  const presentDays = attendance.filter(a => a.status === 'PRESENT' || a.status === 'HALF_DAY').length
  const absentDays = attendance.filter(a => a.status === 'ABSENT').length
  const totalWorkMinutes = attendance.reduce((s, a) => s + (a.workMinutes || 0), 0)
  const avgWorkHours = presentDays > 0 ? Math.round((totalWorkMinutes / presentDays / 60) * 10) / 10 : 0

  // Recent enrollments
  const recentEnrollments = enrollments.slice(0, 10).map(e => ({
    id: e.id,
    studentName: e.student?.name || 'Unknown',
    courseName: e.course?.name || 'Unknown',
    paidAmount: toNumber(e.paidAmount),
    pendingAmount: toNumber(e.pendingAmount),
    enrollmentDate: e.enrollmentDate,
    paymentStatus: e.paymentStatus,
  }))

  return {
    success: true,
    employee: {
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      employeeId: user.employeeId,
      designation: user.designation,
      specialization: user.specialization,
      joiningDate: user.joiningDate,
      avatarUrl: user.avatarUrl,
      teamName: user.team?.name || null,
      teamLeader: user.team?.teamLeader?.name || null,
    },
    period,
    summary: {
      totalCalls,
      connectedCalls,
      totalCallDuration,
      avgCallDuration,
      revenue,
      pendingAmount,
      totalStudents,
      totalSales: sales.length,
      totalEnrollments: enrollments.length,
      conversionRate,
      allTimeRevenue: toNumber(allTimeEnrollments._sum.paidAmount),
      allTimePending: toNumber(allTimeEnrollments._sum.pendingAmount),
      allTimeSales: allTimeSales,
      allTimeEnrollments: allTimeEnrollments._count.id,
    },
    leadsByStatus,
    leadsBySource,
    courseBreakdown: Object.values(courseBreakdown).sort((a, b) => b.revenue - a.revenue),
    dailyActivity,
    weeklyActivity,
    monthlyActivity,
    attendance: {
      presentDays,
      absentDays,
      totalDays: attendance.length,
      avgWorkHours,
      records: attendance.slice(0, 30),
    },
    recentEnrollments,
    recentPayments: payments.slice(0, 10).map(p => ({
      id: p.id,
      amountPaid: toNumber(p.amountPaid),
      paymentMode: p.paymentMode,
      paymentStatus: p.paymentStatus,
      paidAt: p.paidAt,
    })),
  }
}

async function getEmployeeList(prisma) {
  const HIDDEN_TEAMS = ['Tech Team', 'HR', 'Team Mounika', 'Demo Team']
  const employees = await prisma.user.findMany({
    where: { isActive: true, role: { in: ['SALES_MEMBER', 'TEAM_LEADER'] } },
    select: { id: true, name: true, email: true, role: true, employeeId: true, designation: true, avatarUrl: true, teamId: true },
    orderBy: { name: 'asc' },
  })
  const teams = await prisma.team.findMany({ select: { id: true, name: true, teamLeaderId: true }, orderBy: { name: 'asc' } })
  const teamMap = new Map(teams.map(t => [t.id, t.name]))
  const filteredTeams = teams.filter(t => !HIDDEN_TEAMS.includes(t.name))
  const hiddenTeamIds = new Set(teams.filter(t => HIDDEN_TEAMS.includes(t.name)).map(t => t.id))
  return {
    success: true,
    teams: filteredTeams.map(t => ({ id: t.id, name: t.name })),
    employees: employees.filter(e => !hiddenTeamIds.has(e.teamId)).map(e => ({ ...e, teamName: teamMap.get(e.teamId) || null })),
  }
}

module.exports = {
  getAdminDashboard,
  getAdminTeamsPerformance,
  getAdminPayments,
  getAdminEnrollments,
  getTeamLeaderDashboard,
  getTeamLeaderMembers,
  getTeamLeaderPayments,
  getTeamLeaderPerformance,
  getSalesDashboard,
  getSalesLeads,
  getSalesStudents,
  getSalesPayments,
  getStudentFullDetails,
  getEnrollmentPaymentHistory,
  getEmployeeAnalytics,
  getEmployeeList,
}
