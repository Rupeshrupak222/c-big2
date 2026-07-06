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

async function getAdminDashboard(prisma) {
  const cached = getCached('admin_dashboard')
  if (cached) return cached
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
    prisma.enrollment.aggregate({ where: { isDraft: false }, _sum: { paidAmount: true, pendingAmount: true } }),
    prisma.enrollment.aggregate({ where: { paymentStatus: 'OVERDUE', isDraft: false }, _sum: { pendingAmount: true } }),
    prisma.sale.count(),
    prisma.enrollment.groupBy({ by: ['studentId'], where: { isDraft: false }, _count: { id: true } }).then(r => r.length), // distinct students with enrollments
    prisma.user.count({ where: { isActive: true, role: { in: ['SALES_MEMBER', 'TEAM_LEADER', 'HR', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD'] } } }),
    prisma.lead.count(),
    prisma.lead.count({ where: { status: 'CONNECTED' } }),
    prisma.lead.count({ where: { status: 'CONVERTED' } }),
  ])

  // Batch 2 — groupBys + lookups
  const [
    teamEnrollments,
    teamSalesRaw,
    courseSalesRaw,
    teams,
    courses,
  ] = await Promise.all([
    prisma.enrollment.groupBy({ by: ['teamId'], where: { isDraft: false }, _sum: { paidAmount: true, pendingAmount: true }, _count: { id: true } }),
    prisma.sale.groupBy({ by: ['teamId'], _count: { id: true }, _sum: { amount: true } }),
    prisma.sale.groupBy({ by: ['courseId'], _count: { id: true }, _sum: { amount: true } }),
    prisma.team.findMany({ include: { teamLeader: true, _count: { select: { users: true } } } }),
    prisma.course.findMany({ select: { id: true, name: true, category: true } }),
  ])

  // Batch 3 — recent payments + top performers
  const memberSalesRaw = await prisma.sale.groupBy({
    by: ['salespersonId', 'teamId'],
    _count: { id: true }, _sum: { amount: true },
    orderBy: { _sum: { amount: 'desc' } },
    take: 10,
  })
  const [payments, members] = await Promise.all([
    prisma.payment.findMany({
      include: { student: true, course: true, salesperson: true, team: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    memberSalesRaw.length
      ? prisma.user.findMany({ where: { id: { in: memberSalesRaw.map(m => m.salespersonId) } }, select: { id: true, name: true } })
      : Promise.resolve([]),
  ])

  const paidAmount    = toNumber(enrollmentAgg._sum.paidAmount)
  const pendingAmount = toNumber(enrollmentAgg._sum.pendingAmount)
  const overdueAmount = toNumber(overdueAgg._sum.pendingAmount)

  const teamEnrollMap = new Map(teamEnrollments.map(t => [t.teamId, t]))
  const teamSalesMap  = new Map(teamSalesRaw.map(t => [t.teamId, t]))
  const teamNameMap   = new Map(teams.map(t => [t.id, t.name]))
  const courseMap     = new Map(courses.map(c => [c.id, c]))
  const memberNameMap = new Map(members.map(m => [m.id, m.name]))

  const teamWiseRevenue = teams
    .filter(team => {
      const name = (team.name || '').toLowerCase()
      // Exclude non-sales teams
      return !['hr', 'tech team', 'team mounika'].includes(name)
    })
    .map(team => {
    const te = teamEnrollMap.get(team.id)
    const ts = teamSalesMap.get(team.id)
    return {
      teamId:           team.id,
      teamName:         team.name,
      teamLeader:       team.teamLeader?.name || null,
      revenue:          toNumber(te?._sum?.paidAmount),
      pendingAmount:    toNumber(te?._sum?.pendingAmount),
      totalSales:       ts?._count?.id || 0,
      totalEnrollments: te?._count?.id || 0,
    }
  }).sort((a, b) => b.revenue - a.revenue)

  const courseWiseSales = courseSalesRaw.map(cs => {
    const course = courseMap.get(cs.courseId)
    return {
      courseId:   cs.courseId,
      courseName: course?.name || '',
      category:   course?.category || '',
      revenue:    toNumber(cs._sum?.amount),
      totalSales: cs._count?.id || 0,
    }
  }).sort((a, b) => b.revenue - a.revenue)

  const topSalesMembers = memberSalesRaw.map(m => ({
    salespersonId: m.salespersonId,
    name:          memberNameMap.get(m.salespersonId) || '',
    teamId:        m.teamId,
    teamName:      m.teamId ? (teamNameMap.get(m.teamId) || null) : null,
    revenue:       toNumber(m._sum?.amount),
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
      totalStudents:    studentsCount,
      totalEnrollments,
      totalSales:       salesCount || convertedLeadsCount,
      totalTeamLeaders: teams.length,
      totalEmployees:   employeesCount,
      totalLeads:       totalLeadsCount,
      connectedLeads:   connectedLeadsCount,
      convertedLeads:   convertedLeadsCount,
    },
    teamWiseRevenue,
    teamWisePendingAmount: teamWiseRevenue.map(t => ({
      teamId: t.teamId, teamName: t.teamName, pendingAmount: t.pendingAmount,
    })),
    courseWiseSales,
    recentTransactions: payments.map(formatPayment),
    topPerformingTeam:        teamWiseRevenue[0] || null,
    topPerformingSalesMembers: topSalesMembers,
  }
  setCache('admin_dashboard', result)
  return result
}

async function getAdminTeamsPerformance(prisma) {
  const dashboard = await getAdminDashboard(prisma)
  return { success: true, teams: dashboard.teamWiseRevenue }
}

async function getAdminPayments(prisma) {
  const payments = await prisma.payment.findMany({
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
    },
    orderBy: { createdAt: 'desc' },
    take: 500,
  })
  return { success: true, enrollments: enrollments.map(formatEnrollment) }
}

async function getTeamLeaderDashboard(prisma, teamLeaderId) {
  const cacheKey = `tl_dashboard_${teamLeaderId}`
  const cached = getCached(cacheKey)
  if (cached) return cached

  const team = await prisma.team.findFirst({
    where: { teamLeaderId },
    include: { teamLeader: true, users: true },
  })
  if (!team) return { success: false, message: 'Team not found for team leader', statusCode: 404 }

  const [enrollments, payments, sales] = await Promise.all([
    prisma.enrollment.findMany({
      where: { teamId: team.id, isDraft: false },
      include: { student: true, course: true, salesperson: true, team: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.payment.findMany({
      where: { teamId: team.id },
      include: { student: true, course: true, salesperson: true, team: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.sale.findMany({
      where: { teamId: team.id },
      include: { course: true, salesperson: true, team: true },
    }),
  ])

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
      teamRevenue: sumDecimal(enrollments, 'paidAmount'),
      teamPendingPayments: sumDecimal(enrollments, 'pendingAmount'),
      teamStudents: new Set(enrollments.map(enrollment => enrollment.studentId)).size,
      teamEnrollments: enrollments.length,
      teamSales: sales.length,
    },
    membersPerformance: buildMembersPerformance(team.users, sales, enrollments),
    courseWiseTeamSales: buildCourseSales(sales),
    recentTeamPayments: payments.map(formatPayment),
    studentEnrollmentList: enrollments.map(formatEnrollment),
  }
  setCache(cacheKey, result)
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
  return { success: true, payments: payments.map(formatPayment) }
}

async function getTeamLeaderPerformance(prisma, teamLeaderId) {
  const dashboard = await getTeamLeaderDashboard(prisma, teamLeaderId)
  if (!dashboard.success) return dashboard
  return { success: true, performance: dashboard.membersPerformance }
}

async function getSalesDashboard(prisma, salespersonId) {
  const salesperson = await prisma.user.findUnique({ where: { id: salespersonId }, include: { team: true } })
  if (!salesperson || salesperson.role !== 'SALES_MEMBER') return { success: false, message: 'Sales member not found', statusCode: 404 }

  const [leads, enrollments, payments, sales] = await Promise.all([
    prisma.lead.findMany({ where: { assignedToId: salespersonId }, include: { courseInterested: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.enrollment.findMany({ where: { salespersonId }, include: { student: true, course: true, team: true }, orderBy: { createdAt: 'desc' }, take: 500 }),
    prisma.payment.findMany({ where: { salespersonId }, include: { student: true, course: true, team: true, salesperson: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
    prisma.sale.findMany({ where: { salespersonId }, include: { course: true, team: true, salesperson: true }, take: 500 }),
  ])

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
      ownRevenue: sumDecimal(enrollments, 'paidAmount'),
      ownPendingPayments: sumDecimal(enrollments, 'pendingAmount'),
      ownConvertedStudents: new Set(enrollments.map(enrollment => enrollment.studentId)).size,
      ownLeads: leads.length,
      ownSales: sales.length,
    },
    leads,
    enrolledStudents: enrollments.map(formatEnrollment),
    courseSales: buildCourseSales(sales),
    recentPayments: payments.map(formatPayment),
    targetProgress: {
      revenue: sumDecimal(enrollments, 'paidAmount'),
      target: 0,
      percentage: 0,
    },
  }
}

async function getSalesLeads(prisma, salespersonId, dateFilter) {
  const dateWhere = dateFilter
    ? { createdAt: { gte: new Date(dateFilter + 'T00:00:00.000Z'), lte: new Date(dateFilter + 'T23:59:59.999Z') } }
    : { createdAt: { gte: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) } }
  const leads = await prisma.lead.findMany({
    where: { assignedToId: salespersonId, ...dateWhere },
    include: { assignedTo: true, courseInterested: true, team: { include: { teamLeader: true } } },
    orderBy: { createdAt: 'desc' },
  })
  return { success: true, leads }
}

async function getSalesStudents(prisma, salespersonId) {
  const enrollments = await prisma.enrollment.findMany({
    where: { salespersonId, isDraft: false },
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
      const userSales = sales.filter(sale => sale.salespersonId === user.id)
      const userEnrollments = enrollments.filter(enrollment => enrollment.salespersonId === user.id)
      const revenue = userSales.reduce((sum, sale) => sum + toNumber(sale.amount), 0)
      const pendingAmount = userEnrollments.reduce((sum, enrollment) => sum + toNumber(enrollment.pendingAmount), 0)
      return {
        salespersonId: user.id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        revenue,
        pendingAmount,
        salesCount: userSales.length,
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
    paymentStatus: enrollment.paymentStatus,
    courseStartDate: enrollment.courseStartDate,
    courseEndDate: enrollment.courseEndDate,
    courseDurationDays: enrollment.courseDurationDays,
    accessValidTill: enrollment.accessValidTill,
    enrollmentDate: enrollment.enrollmentDate,
    createdAt: enrollment.createdAt,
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
}
