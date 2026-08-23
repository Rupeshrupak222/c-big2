/**
 * Manager Service — handles dashboard and team data for MANAGER role
 * A Manager oversees multiple Team Leaders and their teams.
 */

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

/**
 * Get manager dashboard — aggregated stats across all teams managed
 */

async function getManagerDashboard(prisma, managerId, month = null) {
  // Get all teams managed by this manager
  const teams = await prisma.$queryRawUnsafe(`
    SELECT t.id, t.name, t."teamLeaderId", u.name as "teamLeaderName"
    FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
    WHERE t."managerId" = $1
  `, managerId)
async function getManagerDashboard(prisma, managerId) {
  // Get all teams managed by this manager
  const teams = await prisma.team.findMany({
    where: { managerId },
    include: {
      teamLeader: true,
      users: { where: { isActive: true } },
    },
  })

  if (teams.length === 0) {
    return { success: true, summary: { totalRevenue: 0, totalPending: 0, totalStudents: 0, totalTeamLeaders: 0, totalMembers: 0, totalEnrollments: 0 }, teams: [], teamLeaders: [] }
  }

  const teamIds = teams.map(t => t.id)

  // Build date filter for month
  let dateFilter = ''
  let dateParams = [teamIds]
  if (month) {
    const [yr, mo] = month.split('-').map(Number)
    const start = new Date(yr, mo - 1, 1).toISOString()
    const end = new Date(yr, mo, 0, 23, 59, 59).toISOString()
    dateFilter = ` AND "createdAt" >= $2 AND "createdAt" <= $3`
    dateParams = [teamIds, start, end]
  }

  const enrollments = await prisma.$queryRawUnsafe(`
    SELECT "teamId", "totalCourseFee", "paidAmount", "discount", "studentId", "salespersonId", "createdAt"
    FROM "Enrollment" WHERE "teamId" = ANY($1) AND "isDraft" = false${dateFilter}
  `, ...dateParams)

  const totalRevenue = enrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0)
  const totalPending = enrollments.reduce((sum, e) => {
    return sum + Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount) - toNumber(e.paidAmount))
  }, 0)
  const totalStudents = new Set(enrollments.map(e => e.studentId)).size

  const members = await prisma.$queryRawUnsafe(`
    SELECT id, name, "teamId", role FROM "User" WHERE "teamId" = ANY($1) AND "isActive" = true
  `, teamIds)
  const totalMembers = members.filter(m => m.role !== 'TEAM_LEADER' && m.role !== 'MANAGER').length
  // Fetch all enrollments for managed teams
  const enrollments = await prisma.enrollment.findMany({
    where: { teamId: { in: teamIds }, isDraft: false },
    include: { student: true, course: true, salesperson: true, team: true },
  })

  const totalRevenue = enrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0)
  const totalPending = enrollments.reduce((sum, e) => {
    const fee = toNumber(e.totalCourseFee)
    const discount = toNumber(e.discount)
    const paid = toNumber(e.paidAmount)
    return sum + Math.max(0, fee - discount - paid)
  }, 0)
  const totalStudents = new Set(enrollments.map(e => e.studentId)).size
  const totalMembers = teams.reduce((sum, t) => sum + t.users.length, 0)

  // Per-team breakdown
  const teamBreakdown = teams.map(team => {
    const teamEnrollments = enrollments.filter(e => e.teamId === team.id)
    const revenue = teamEnrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0)
    const pending = teamEnrollments.reduce((sum, e) => sum + Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount) - toNumber(e.paidAmount)), 0)
    const teamMembers = members.filter(m => m.teamId === team.id && m.role !== 'TEAM_LEADER' && m.role !== 'MANAGER')

    // Per-member revenue within this team
    const membersPerformance = teamMembers.map(member => {
      const memberEnrollments = teamEnrollments.filter(e => e.salespersonId === member.id)
      return {
        id: member.id,
        name: member.name,
        revenue: memberEnrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0),
        sales: memberEnrollments.length,
        students: new Set(memberEnrollments.map(e => e.studentId)).size,
      }
    }).sort((a, b) => b.revenue - a.revenue)

    return {
      id: team.id, teamName: team.name, teamLeaderId: team.teamLeaderId,
      teamLeaderName: team.teamLeaderName, revenue, pending,
      enrollments: teamEnrollments.length,
      students: new Set(teamEnrollments.map(e => e.studentId)).size,
      members: membersPerformance,
    const pending = teamEnrollments.reduce((sum, e) => {
      return sum + Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount) - toNumber(e.paidAmount))
    }, 0)
    return {
      teamId: team.id,
      teamName: team.name,
      teamLeaderId: team.teamLeaderId,
      teamLeaderName: team.teamLeader.name,
      members: team.users.filter(u => u.role !== 'TEAM_LEADER').length,
      revenue,
      pending,
      enrollments: teamEnrollments.length,
      students: new Set(teamEnrollments.map(e => e.studentId)).size,
    }
  }).sort((a, b) => b.revenue - a.revenue)

  return {
    success: true,
    summary: { totalRevenue, totalPending, totalStudents, totalTeamLeaders: teams.length, totalMembers, totalEnrollments: enrollments.length },
    teams: teamBreakdown,
    teamLeaders: teams.map(t => ({ id: t.teamLeaderId, name: t.teamLeaderName, teamId: t.id, teamName: t.name })),
  }
}

/**
 * Get team leaders under this manager with their team members and performance
 */
async function getManagerTeamLeaders(prisma, managerId) {
  const teams = await prisma.$queryRawUnsafe(`
    SELECT t.id as "teamId", t.name as "teamName", u.id, u.name, u.email, u.mobile, u."employeeId", u.designation, u."joiningDate"
    FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
    WHERE t."managerId" = $1 ORDER BY u.name
  `, managerId)

  const teamIds = teams.map(t => t.teamId)
  const allMembers = teamIds.length > 0 ? await prisma.$queryRawUnsafe(`
    SELECT id, name, email, mobile, role, "teamId", "employeeId", designation FROM "User"
    WHERE "teamId" = ANY($1) AND "isActive" = true AND role NOT IN ('TEAM_LEADER', 'MANAGER')
  `, teamIds) : []

  // Get enrollment data for revenue
  const enrollments = teamIds.length > 0 ? await prisma.$queryRawUnsafe(`
    SELECT "teamId", "salespersonId", "paidAmount", "studentId"
    FROM "Enrollment" WHERE "teamId" = ANY($1) AND "isDraft" = false
  `, teamIds) : []

  const teamLeaders = teams.map(tl => {
    const teamMembers = allMembers.filter(m => m.teamId === tl.teamId)
    const teamEnrollments = enrollments.filter(e => e.teamId === tl.teamId)
    const teamRevenue = teamEnrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0)

    return {
      id: tl.id, name: tl.name, email: tl.email, mobile: tl.mobile,
      employeeId: tl.employeeId, designation: tl.designation,
      joiningDate: tl.joiningDate,
      teamId: tl.teamId, teamName: tl.teamName,
      memberCount: teamMembers.length,
      revenue: teamRevenue,
      sales: teamEnrollments.length,
      members: teamMembers.map(m => {
        const memberEnrollments = teamEnrollments.filter(e => e.salespersonId === m.id)
        return {
          id: m.id, name: m.name, email: m.email, mobile: m.mobile,
          role: m.role, employeeId: m.employeeId, designation: m.designation,
          revenue: memberEnrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0),
          sales: memberEnrollments.length,
        }
      }).sort((a, b) => b.revenue - a.revenue),
    }
  })

  return { success: true, teamLeaders }
}

module.exports = { getManagerDashboard, getManagerTeamLeaders }
    summary: {
      totalRevenue,
      totalPending,
      totalStudents,
      totalTeamLeaders: teams.length,
      totalMembers,
      totalEnrollments: enrollments.length,
    },
    teams: teamBreakdown,
    teamLeaders: teams.map(t => ({
      id: t.teamLeader.id,
      name: t.teamLeader.name,
      email: t.teamLeader.email,
      teamId: t.id,
      teamName: t.name,
      membersCount: t.users.filter(u => u.role !== 'TEAM_LEADER').length,
    })),
  }
}

/**
 * Get team leaders under this manager with their team members
 */
async function getManagerTeamLeaders(prisma, managerId) {
  const teams = await prisma.team.findMany({
    where: { managerId },
    include: {
      teamLeader: true,
      users: {
        where: { isActive: true },
        include: { EmployeeProfile: true },
      },
    },
    orderBy: { name: 'asc' },
  })

  const teamLeaders = teams.map(team => ({
    id: team.teamLeader.id,
    name: team.teamLeader.name,
    email: team.teamLeader.email,
    mobile: team.teamLeader.mobile,
    employeeId: team.teamLeader.employeeId,
    designation: team.teamLeader.designation,
    teamId: team.id,
    teamName: team.name,
    members: team.users
      .filter(u => u.id !== team.teamLeaderId)
      .map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        mobile: u.mobile,
        employeeId: u.employeeId,
        designation: u.designation,
        role: u.role,
        isActive: u.isActive,
      })),
  }))

  return { success: true, teamLeaders }
}

/**
 * Get team leader detail with their team's performance
 */
async function getManagerTeamLeaderDetail(prisma, managerId, teamLeaderId) {
  const team = await prisma.team.findFirst({
    where: { managerId, teamLeaderId },
    include: {
      teamLeader: true,
      users: { where: { isActive: true } },
    },
  })

  if (!team) return { success: false, message: 'Team leader not found under your management', statusCode: 404 }

  const enrollments = await prisma.enrollment.findMany({
    where: { teamId: team.id, isDraft: false },
    include: { student: true, course: true, salesperson: true },
    orderBy: { createdAt: 'desc' },
  })

  const membersPerformance = team.users
    .filter(u => u.role !== 'TEAM_LEADER' && u.role !== 'MANAGER')
    .map(member => {
      const memberEnrollments = enrollments.filter(e => e.salespersonId === member.id)
      return {
        id: member.id,
        name: member.name,
        email: member.email,
        revenue: memberEnrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0),
        enrollments: memberEnrollments.length,
        students: new Set(memberEnrollments.map(e => e.studentId)).size,
      }
    })
    .sort((a, b) => b.revenue - a.revenue)

  return {
    success: true,
    team: {
      id: team.id,
      name: team.name,
      teamLeader: {
        id: team.teamLeader.id,
        name: team.teamLeader.name,
        email: team.teamLeader.email,
      },
      totalRevenue: enrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0),
      totalEnrollments: enrollments.length,
      totalStudents: new Set(enrollments.map(e => e.studentId)).size,
    },
    members: membersPerformance,
    recentEnrollments: enrollments.slice(0, 20).map(e => ({
      id: e.id,
      studentName: e.student?.name || 'Unknown',
      courseName: e.course?.name || 'Unknown',
      amount: toNumber(e.totalCourseFee),
      paid: toNumber(e.paidAmount),
      discount: toNumber(e.discount),
      salesperson: e.salesperson?.name || '',
      date: e.createdAt,
    })),
  }
}

module.exports = {
  getManagerDashboard,
  getManagerTeamLeaders,
  getManagerTeamLeaderDetail,
}
