/**
 * Manager Service — handles dashboard and team data for MANAGER role
 */

const { isLeadGenUser, getLeadGenDirectory, resolveLeadGen } = require('./lead-gen-directory')
const { enrichLeadWithSla, recordLeadActivity } = require('./lead-governance-service')
const { writeCrmAuditLog, createCrmNotification } = require('./crm-governance-service')
const { ensureUserArchiveSchema } = require('./user-management-service')

const NON_SALES_ROLES = new Set(['LEAD_GEN_TEAM_LEADER', 'LEAD_GEN_EMPLOYEE', 'HR', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'])
const NON_SALES_DEPT_KEYWORDS = ['hr', 'human resources', 'tech', 'technology', 'engineering', 'operations', 'management', 'lead gen']

function isSalesTeamForLeadAssignment(row) {
  if (!row) return false
  const role = String(row.role || '').trim().toUpperCase()
  if (NON_SALES_ROLES.has(role)) return false
  if (isLeadGenUser({
    role: row.role,
    email: row.email,
    employeeId: row.employeeId,
    designation: row.designation,
    department: row.department,
    team: { name: row.teamName || row.name },
  })) {
    return false
  }
  const deptText = `${row.department || ''} ${row.designation || ''}`.toLowerCase()
  if (NON_SALES_DEPT_KEYWORDS.some(k => deptText.includes(k))) return false
  return true
}

async function resolveManagedSalesTeams(prisma, actorOrId) {
  await ensureUserArchiveSchema(prisma).catch(() => {})
  const managerId = typeof actorOrId === 'object' ? actorOrId.id : actorOrId
  const role = typeof actorOrId === 'object' ? String(actorOrId.role || '').toUpperCase() : 'MANAGER'
  const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN'

  let teams = []
  let usedFallback = false
  if (isAdmin) {
    teams = await prisma.$queryRawUnsafe(`
      SELECT t.id as "teamId", t.name as "teamName", t."managerId", u.id, u.name, u.email, u.mobile, u.role, u."employeeId", u.designation, u."joiningDate", ep.department
      FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
      LEFT JOIN "EmployeeProfile" ep ON ep."userId" = u.id
      WHERE u."deletedAt" IS NULL
      ORDER BY u.name
    `)
  } else {
    teams = await prisma.$queryRawUnsafe(`
      SELECT t.id as "teamId", t.name as "teamName", t."managerId", u.id, u.name, u.email, u.mobile, u.role, u."employeeId", u.designation, u."joiningDate", ep.department
      FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
      LEFT JOIN "EmployeeProfile" ep ON ep."userId" = u.id
      WHERE t."managerId" = $1 AND u."deletedAt" IS NULL ORDER BY u.name
    `, managerId)

    if (teams.length === 0) {
      usedFallback = true
      teams = await prisma.$queryRawUnsafe(`
        SELECT t.id as "teamId", t.name as "teamName", t."managerId", u.id, u.name, u.email, u.mobile, u.role, u."employeeId", u.designation, u."joiningDate", ep.department
        FROM "Team" t JOIN "User" u ON t."teamLeaderId" = u.id
        LEFT JOIN "EmployeeProfile" ep ON ep."userId" = u.id
        WHERE u."deletedAt" IS NULL
        ORDER BY u.name
      `)
    }
  }

  return {
    teams: teams.filter(isSalesTeamForLeadAssignment),
    usedFallback,
  }
}

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

async function getManagerDashboard(prisma, managerId, month = null) {
  const { teams: resolvedTeams } = await resolveManagedSalesTeams(prisma, { id: managerId, role: 'MANAGER' })
  const teams = resolvedTeams.map(t => ({
    id: t.teamId,
    name: t.teamName,
    teamLeaderId: t.id,
    teamLeaderName: t.name,
  }))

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

    const leadGenEntries = await getLeadGenDirectory(prisma)
    const { getLeadAttributionCode, attachCounselorCodesIfUnmapped } = require('./lead-capture-service')
    const hydratedRecent = await attachCounselorCodesIfUnmapped(prisma, recentLeads || [])
    const enrichedRecent = hydratedRecent.map(l => {
      const attrCode = getLeadAttributionCode(l)
      return {
        ...l,
        leadGen: attrCode ? resolveLeadGen(attrCode, leadGenEntries) : null,
      }
    })

    leadsSummary = {
      total: totalLeads || 0,
      unassigned: unassignedLeads || 0,
      googleForms: googleFormsLeads || 0,
      recent: enrichedRecent,
      leadGenList: leadGenEntries,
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
  const { teams } = await resolveManagedSalesTeams(prisma, actorOrId)

  const teamIds = teams.map(t => t.teamId)
  const allMembers = teamIds.length > 0 ? await prisma.$queryRawUnsafe(`
    SELECT id, name, email, mobile, role, "teamId", "employeeId", designation FROM "User"
    WHERE "teamId" = ANY($1) AND "isActive" = true AND "deletedAt" IS NULL AND role NOT IN ('TEAM_LEADER', 'MANAGER')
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

  const { teams: managedSalesTeams } = await resolveManagedSalesTeams(prisma, actor)
  const managedTeamIds = managedSalesTeams.map(t => t.teamId)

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

  const leadGenEntries = await getLeadGenDirectory(prisma)
  const {
    hasLeadCounselorField,
    getLeadAttributionCode,
    attachCounselorCodesIfUnmapped,
  } = require('./lead-capture-service')
  const useNativeCounselorField = hasLeadCounselorField(prisma)

  // Specific Lead Gen employee filter (ADP code or keyword)
  if (referralCode && referralCode !== 'all') {
    const resolved = resolveLeadGen(referralCode, leadGenEntries)
    const codeMatch = resolved?.code || referralCode
    if (useNativeCounselorField) {
      where.AND = [
        ...(where.AND || []),
        {
          OR: [
            { counselorCode: { contains: codeMatch, mode: 'insensitive' } },
            { referralCode: { contains: codeMatch, mode: 'insensitive' } },
          ],
        },
      ]
    } else {
      where.referralCode = { contains: codeMatch, mode: 'insensitive' }
    }
  }

  // Search filter
  if (search) {
    const s = String(search).trim()
    where.AND = [
      ...(where.AND || []),
      {
        OR: [
          { name: { contains: s, mode: 'insensitive' } },
          { mobile: { contains: s } },
          { email: { contains: s, mode: 'insensitive' } },
          { collegeName: { contains: s, mode: 'insensitive' } },
          { referralCode: { contains: s, mode: 'insensitive' } },
          ...(useNativeCounselorField ? [{ counselorCode: { contains: s, mode: 'insensitive' } }] : []),
        ],
      },
    ]
  }

  const rawLeads = await prisma.lead.findMany({
    where,
    take: limit,
    include: {
      assignedTo: { select: { id: true, name: true, email: true, role: true } },
      team: { select: { id: true, name: true, teamLeader: { select: { id: true, name: true, email: true } } } },
      courseInterested: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  const leads = await attachCounselorCodesIfUnmapped(prisma, rawLeads)

  const enrichedLeads = leads.map(l => {
    const attrCode = getLeadAttributionCode(l)
    return enrichLeadWithSla({
      ...l,
      leadGen: attrCode ? resolveLeadGen(attrCode, leadGenEntries) : null,
    })
  })

  return {
    success: true,
    count: enrichedLeads.length,
    leads: enrichedLeads,
    leadGenList: leadGenEntries,
    slaSummary: {
      breached: enrichedLeads.filter(l => l.slaStatus === 'BREACHED').length,
      atRisk: enrichedLeads.filter(l => l.slaStatus === 'AT_RISK').length,
    },
  }
}

/**
 * Assign leads to a Team Leader by Manager:
 * Sets lead.teamId = team.id and lead.assignedToId = teamLeader.id
 */
async function assignLeadsToTeamLeader(prisma, actor, { leadIds, teamLeaderId }, io = null) {
  if (!Array.isArray(leadIds) || leadIds.length === 0) {
    throw new Error('leadIds array is required')
  }
  if (!teamLeaderId) {
    throw new Error('teamLeaderId is required')
  }

  const team = await prisma.team.findFirst({
    where: { teamLeaderId },
    include: {
      teamLeader: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          employeeId: true,
          designation: true,
          employeeProfile: { select: { department: true } },
        },
      },
    },
  })

  if (!team) {
    throw new Error('No team found for the selected Team Leader')
  }

  if (!isSalesTeamForLeadAssignment({
    role: team.teamLeader?.role,
    email: team.teamLeader?.email,
    employeeId: team.teamLeader?.employeeId,
    designation: team.teamLeader?.designation,
    department: team.teamLeader?.employeeProfile?.department || team.teamLeader?.EmployeeProfile?.department,
    teamName: team.name,
  })) {
    throw new Error('Incoming leads can only be assigned to Sales Team Leaders')
  }

  // If actor is MANAGER (not ADMIN), verify the team belongs to this manager (unless manager uses the unlinked fallback pool)
  if (actor.role === 'MANAGER' && team.managerId !== actor.id) {
    const explicitCount = await prisma.team.count({ where: { managerId: actor.id } })
    if (explicitCount > 0) {
      throw new Error('You can only assign leads to Team Leaders under your management')
    }
  }

  const result = await prisma.lead.updateMany({
    where: { id: { in: leadIds } },
    data: {
      teamId: team.id,
      assignedToId: teamLeaderId,
      updatedAt: new Date(),
    },
  })

  for (const leadId of leadIds) {
    await recordLeadActivity(prisma, {
      leadId,
      type: 'ASSIGNED_TO_TL',
      title: `Assigned to Sales TL: ${team.teamLeader?.name || 'Team Leader'} (${team.name})`,
      actor,
      metadata: { teamId: team.id, teamLeaderId },
    })
  }

  await writeCrmAuditLog(prisma, {
    action: 'ASSIGN_LEAD_TO_TL',
    entityType: 'LEAD',
    entityId: leadIds.length === 1 ? leadIds[0] : `${leadIds.length}-leads`,
    actor,
    reason: `Assigned ${result.count} lead(s) to ${team.teamLeader?.name || 'Team Leader'}`,
    metadata: { leadIds, teamLeaderId, teamId: team.id },
  })

  await createCrmNotification(prisma, io, {
    userId: teamLeaderId,
    type: 'LEAD_ASSIGNED',
    title: 'New Leads Assigned to Your Team',
    message: `${actor?.name || 'Manager'} assigned ${result.count} lead(s) to ${team.name}.`,
    linkUrl: '/leads',
    metadata: { count: result.count, teamId: team.id },
    recipientEmail: team.teamLeader?.email || null,
    recipientName: team.teamLeader?.name || null,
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
