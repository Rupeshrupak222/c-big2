/**
 * Manager Service — handles dashboard and team data for MANAGER role
 */

const { resolveLeadGen, getAllLeadGen } = require('./lead-gen-directory')

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

async function getManagerDashboard(prisma, managerId, month = null) {
  let teams = await prisma.$queryRawUnsafe(`
    SELECT t.id, t.name, t."teamLeaderId", u.name as "teamLeaderName"
    FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
    WHERE t."managerId" = $1
  `, managerId)

  // Fallback: if no teams explicitly assigned to this manager, list all active teams so manager is not blocked
  if (teams.length === 0) {
    teams = await prisma.$queryRawUnsafe(`
      SELECT t.id, t.name, t."teamLeaderId", u.name as "teamLeaderName"
      FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
      ORDER BY u.name
    `)
  }

  // Leads summary for Manager Dashboard
  let leadsSummary = {
    total: 0,
    unassigned: 0,
    googleForms: 0,
    recent: [],
  }
  try {
    const totalLeads = await prisma.lead.count().catch(() => 0)
    const unassignedLeads = await prisma.lead.count({
      where: { teamId: null, assignedToId: null },
    }).catch(() => 0)
    const googleFormsLeads = await prisma.lead.count({
      where: { source: 'google_form' },
    }).catch(() => 0)
    const recentLeads = await prisma.lead.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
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
    }).catch(() => [])

    const enrichedRecent = (recentLeads || []).map(l => ({
      ...l,
      leadGen: l.referralCode ? resolveLeadGen(l.referralCode) : null,
    }))

    leadsSummary = {
      total: totalLeads || 0,
      unassigned: unassignedLeads || 0,
      googleForms: googleFormsLeads || 0,
      recent: enrichedRecent,
      leadGenList: getAllLeadGen(),
    }
  } catch (leadErr) {
    console.error('[getManagerDashboard] leads summary error:', leadErr.message)
  }

  if (teams.length === 0) {
    return {
      success: true,
      summary: { totalRevenue: 0, totalPending: 0, totalStudents: 0, totalTeamLeaders: 0, totalMembers: 0, totalEnrollments: 0 },
      leadsSummary,
      teams: [],
      teamLeaders: [],
    }
  }

  const teamIds = teams.map(t => t.id)

  let dateFilter = ''
  let dateParams = [teamIds]
  if (month) {
    const [yr, mo] = month.split('-').map(Number)
    const start = new Date(yr, mo - 1, 1)
    const end = new Date(yr, mo, 0, 23, 59, 59)
    dateFilter = ` AND "createdAt" >= $2 AND "createdAt" <= $3`
    dateParams = [teamIds, start, end]
  }

  const enrollments = await prisma.$queryRawUnsafe(`
    SELECT "teamId", "totalCourseFee", "paidAmount", "pendingAmount", "studentId", "salespersonId", "createdAt"
    FROM "Enrollment" WHERE "teamId" = ANY($1) AND "isDraft" = false${dateFilter}
  `, ...dateParams)

  const totalRevenue = enrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0)
  const totalPending = enrollments.reduce((sum, e) => {
    return sum + (e.pendingAmount !== undefined && e.pendingAmount !== null ? toNumber(e.pendingAmount) : Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.paidAmount)))
  }, 0)
  const totalStudents = new Set(enrollments.map(e => e.studentId)).size

  const members = await prisma.$queryRawUnsafe(`
    SELECT id, name, "teamId", role FROM "User" WHERE "teamId" = ANY($1) AND "isActive" = true
  `, teamIds)
  const totalMembers = members.filter(m => m.role !== 'TEAM_LEADER' && m.role !== 'MANAGER').length

  const teamBreakdown = teams.map(team => {
    const teamEnrollments = enrollments.filter(e => e.teamId === team.id)
    const revenue = teamEnrollments.reduce((sum, e) => sum + toNumber(e.paidAmount), 0)
    const pending = teamEnrollments.reduce((sum, e) => sum + (e.pendingAmount !== undefined && e.pendingAmount !== null ? toNumber(e.pendingAmount) : Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.paidAmount))), 0)
    const teamMembers = members.filter(m => m.teamId === team.id && m.role !== 'TEAM_LEADER' && m.role !== 'MANAGER')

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
    }
  }).sort((a, b) => b.revenue - a.revenue)

  return {
    success: true,
    summary: { totalRevenue, totalPending, totalStudents, totalTeamLeaders: teams.length, totalMembers, totalEnrollments: enrollments.length },
    leadsSummary,
    teams: teamBreakdown,
    teamLeaders: teams.map(t => ({ id: t.teamLeaderId, name: t.teamLeaderName, teamId: t.id, teamName: t.name })),
  }
}

async function getManagerTeamLeaders(prisma, actorOrId) {
  const managerId = typeof actorOrId === 'object' ? actorOrId.id : actorOrId
  const isAdmin = typeof actorOrId === 'object' && actorOrId.role === 'ADMIN'

  let teams = []
  if (isAdmin) {
    teams = await prisma.$queryRawUnsafe(`
      SELECT t.id as "teamId", t.name as "teamName", u.id, u.name, u.email, u.mobile, u."employeeId", u.designation, u."joiningDate"
      FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
      ORDER BY u.name
    `)
  } else {
    teams = await prisma.$queryRawUnsafe(`
      SELECT t.id as "teamId", t.name as "teamName", u.id, u.name, u.email, u.mobile, u."employeeId", u.designation, u."joiningDate"
      FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
      WHERE t."managerId" = $1 ORDER BY u.name
    `, managerId)

    // Fallback: if no teams explicitly assigned to this manager, list all active teams so manager is not blocked
    if (teams.length === 0) {
      teams = await prisma.$queryRawUnsafe(`
        SELECT t.id as "teamId", t.name as "teamName", u.id, u.name, u.email, u.mobile, u."employeeId", u.designation, u."joiningDate"
        FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
        ORDER BY u.name
      `)
    }
  }

  const teamIds = teams.map(t => t.teamId)
  const allMembers = teamIds.length > 0 ? await prisma.$queryRawUnsafe(`
    SELECT id, name, email, mobile, role, "teamId", "employeeId", designation FROM "User"
    WHERE "teamId" = ANY($1) AND "isActive" = true AND role NOT IN ('TEAM_LEADER', 'MANAGER')
  `, teamIds) : []

  const allEnrollments = teamIds.length > 0 ? await prisma.$queryRawUnsafe(`
    SELECT "teamId", "salespersonId", "paidAmount", "studentId"
    FROM "Enrollment" WHERE "teamId" = ANY($1) AND "isDraft" = false
  `, teamIds) : []

  const teamLeaders = teams.map(tl => {
    const teamMembers = allMembers.filter(m => m.teamId === tl.teamId)
    const teamEnrollments = allEnrollments.filter(e => e.teamId === tl.teamId)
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

/**
 * Get leads for Manager portal:
 * - Unassigned leads waiting for distribution (from Google Forms, imports, etc.)
 * - Leads assigned to teams under this manager
 */
async function getManagerLeads(prisma, actor, options = {}) {
  const { date, status, search, referralCode, limit = 200 } = options

  let managedTeamIds = []
  if (actor.role === 'ADMIN') {
    const allTeams = await prisma.team.findMany({ select: { id: true } })
    managedTeamIds = allTeams.map(t => t.id)
  } else {
    const teams = await prisma.team.findMany({
      where: { managerId: actor.id },
      select: { id: true },
    })
    managedTeamIds = teams.map(t => t.id)
  }

  // Base where condition
  const where = {
    firebaseId: null, // Exclude raw Firebase call logs
  }

  // Filter by assignment status or specific status
  if (status === 'UNASSIGNED') {
    where.teamId = null
    where.assignedToId = null
  } else if (status === 'ASSIGNED') {
    where.teamId = managedTeamIds.length > 0 ? { in: managedTeamIds } : { not: null }
  } else if (status && status !== 'all') {
    where.status = status
    where.OR = [
      { teamId: null, assignedToId: null },
      ...(managedTeamIds.length > 0 ? [{ teamId: { in: managedTeamIds } }] : []),
    ]
  } else {
    // 'all': Show unassigned leads plus leads for this manager's teams
    where.OR = [
      { teamId: null, assignedToId: null },
      ...(managedTeamIds.length > 0 ? [{ teamId: { in: managedTeamIds } }] : []),
    ]
  }

  // Date filter (YYYY-MM-DD)
  if (date) {
    const dayStart = new Date(date + 'T00:00:00.000Z')
    const dayEnd = new Date(date + 'T23:59:59.999Z')
    where.createdAt = { gte: dayStart, lte: dayEnd }
  }

  // Specific Lead Gen employee filter (ADP code or keyword)
  if (referralCode && referralCode !== 'all') {
    const resolved = resolveLeadGen(referralCode)
    const codeMatch = resolved?.code || referralCode
    where.referralCode = { contains: codeMatch, mode: 'insensitive' }
  }

  // Search filter
  if (search) {
    const s = String(search).trim()
    where.AND = [
      {
        OR: [
          { name: { contains: s, mode: 'insensitive' } },
          { mobile: { contains: s } },
          { email: { contains: s, mode: 'insensitive' } },
          { collegeName: { contains: s, mode: 'insensitive' } },
          { referralCode: { contains: s, mode: 'insensitive' } },
        ],
      },
    ]
  }

  const leads = await prisma.lead.findMany({
    where,
    take: limit,
    include: {
      assignedTo: { select: { id: true, name: true, email: true, role: true } },
      team: { select: { id: true, name: true, teamLeader: { select: { id: true, name: true, email: true } } } },
      courseInterested: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const enrichedLeads = leads.map(l => ({
    ...l,
    leadGen: l.referralCode ? resolveLeadGen(l.referralCode) : null,
  }))

  return {
    success: true,
    count: enrichedLeads.length,
    leads: enrichedLeads,
    leadGenList: getAllLeadGen(),
  }
}

/**
 * Assign leads to a Team Leader by Manager:
 * Sets lead.teamId = team.id and lead.assignedToId = teamLeader.id
 */
async function assignLeadsToTeamLeader(prisma, actor, { leadIds, teamLeaderId }) {
  if (!Array.isArray(leadIds) || leadIds.length === 0) {
    throw new Error('leadIds array is required')
  }
  if (!teamLeaderId) {
    throw new Error('teamLeaderId is required')
  }

  const team = await prisma.team.findFirst({
    where: { teamLeaderId },
    include: { teamLeader: true },
  })

  if (!team) {
    throw new Error('No team found for the selected Team Leader')
  }

  // If actor is MANAGER (not ADMIN), verify the team belongs to this manager
  if (actor.role === 'MANAGER' && team.managerId !== actor.id) {
    throw new Error('You can only assign leads to Team Leaders under your management')
  }

  const result = await prisma.lead.updateMany({
    where: { id: { in: leadIds } },
    data: {
      teamId: team.id,
      assignedToId: teamLeaderId,
    },
  })

  return {
    success: true,
    message: `Successfully assigned ${result.count} lead(s) to ${team.teamLeader?.name || 'Team Leader'} (${team.name})`,
    assignedCount: result.count,
    teamLeaderName: team.teamLeader?.name,
    teamName: team.name,
  }
}

module.exports = {
  getManagerDashboard,
  getManagerTeamLeaders,
  getManagerLeads,
  assignLeadsToTeamLeader,
}
