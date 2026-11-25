/**
 * Lead Generation Service — handles metrics, team leader overviews,
 * employee-level performance tracking, and live lead feeds.
 */

const { LEAD_GEN_DIRECTORY, resolveLeadGen, getAllLeadGen } = require('./lead-gen-directory')

const DAILY_TARGET_PER_EMPLOYEE = 50

/**
 * Get IST day and month boundaries for accurate daily lead counts in India.
 */
function getIstDateBoundaries(customDate = null) {
  const istOffsetMs = 5.5 * 60 * 60 * 1000
  const base = customDate ? new Date(customDate) : new Date()
  const istTime = new Date(base.getTime() + istOffsetMs)

  const yr = istTime.getUTCFullYear()
  const mo = istTime.getUTCMonth()
  const da = istTime.getUTCDate()

  const todayStart = new Date(Date.UTC(yr, mo, da) - istOffsetMs)
  const todayEnd = new Date(Date.UTC(yr, mo, da, 23, 59, 59, 999) - istOffsetMs)
  const monthStart = new Date(Date.UTC(yr, mo, 1) - istOffsetMs)

  return { todayStart, todayEnd, monthStart }
}

/**
 * Retrieve full Lead Gen Dashboard data:
 * - Top KPI stats (total, today, month, target progress)
 * - Per-employee breakdown with Name, Employee ID (ADPxxxx), today's count, target bar
 * - Recent leads stream
 */
async function getLeadGenDashboard(prisma, actor, options = {}) {
  const { date } = options
  const { todayStart, todayEnd, monthStart } = getIstDateBoundaries(date)

  // Fetch all leads that have a referral code or were submitted via Google Forms
  let allLeads = []
  try {
    allLeads = await prisma.lead.findMany({
      where: {
        OR: [
          { referralCode: { not: null } },
          { source: 'google_form' },
        ],
      },
      select: {
        id: true,
        name: true,
        mobile: true,
        email: true,
        collegeName: true,
        branchDepartment: true,
        yearOfStudy: true,
        referralCode: true,
        source: true,
        status: true,
        createdAt: true,
        courseInterested: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
  } catch (err) {
    console.error('[lead-gen-service] Error querying leads:', err.message)
  }

  // Pre-calculate counts per employee code
  const codeStats = {}
  for (const entry of getAllLeadGen()) {
    codeStats[entry.code] = { today: 0, month: 0, total: 0 }
  }

  let totalTeamLeads = 0
  let todayTeamLeads = 0
  let monthTeamLeads = 0

  const teamRecentLeads = []

  for (const lead of allLeads) {
    if (!lead.referralCode) continue

    const resolved = resolveLeadGen(lead.referralCode)
    if (!resolved) continue

    const code = resolved.code
    if (codeStats[code]) {
      const createdAt = new Date(lead.createdAt)
      const isToday = createdAt >= todayStart && createdAt <= todayEnd
      const isThisMonth = createdAt >= monthStart

      codeStats[code].total += 1
      totalTeamLeads += 1

      if (isToday) {
        codeStats[code].today += 1
        todayTeamLeads += 1
      }
      if (isThisMonth) {
        codeStats[code].month += 1
        monthTeamLeads += 1
      }

      if (teamRecentLeads.length < 30) {
        teamRecentLeads.push({
          ...lead,
          leadGen: resolved,
        })
      }
    }
  }

  // Build structured list for all 11 team members (excluding Team Leader from individual target table)
  const allMembers = getAllLeadGen().filter(m => !m.isTeamLeader)
  const memberPerformance = allMembers.map(member => {
    const stats = codeStats[member.code] || { today: 0, month: 0, total: 0 }
    const targetPercent = Math.min(100, Math.round((stats.today / DAILY_TARGET_PER_EMPLOYEE) * 100))
    let performanceStatus = 'PENDING'
    if (stats.today >= DAILY_TARGET_PER_EMPLOYEE) performanceStatus = 'EXCEEDED'
    else if (stats.today >= 25) performanceStatus = 'ON_TRACK'
    else if (stats.today > 0) performanceStatus = 'IN_PROGRESS'

    return {
      name: member.name,
      employeeId: member.code,
      email: member.email,
      teamLeader: member.teamLeader,
      todayCount: stats.today,
      monthCount: stats.month,
      totalCount: stats.total,
      dailyTarget: DAILY_TARGET_PER_EMPLOYEE,
      targetPercent,
      performanceStatus,
    }
  }).sort((a, b) => b.todayCount - a.todayCount)

  const teamDailyTarget = allMembers.length * DAILY_TARGET_PER_EMPLOYEE
  const overallTargetPercent = teamDailyTarget > 0 ? Math.min(100, Math.round((todayTeamLeads / teamDailyTarget) * 100)) : 0

  // Identify if caller is a specific Lead Gen employee
  const employeeParam = String(options.employee || '').trim()
  const actorEmployeeId = String(actor?.employeeId || '').toUpperCase().trim()
  const actorEmail = String(actor?.email || '').trim().toLowerCase()

  let matchedMember = null

  // 1. Check by explicit employee query param from frontend (code, email, or name)
  if (employeeParam && employeeParam.toLowerCase() !== 'all') {
    matchedMember = resolveLeadGen(employeeParam)
  }

  // 2. Check by authenticated actor's employeeId
  if (!matchedMember && actorEmployeeId) {
    matchedMember = resolveLeadGen(actorEmployeeId)
  }

  // 3. Check by authenticated actor's email
  if (!matchedMember && actorEmail) {
    matchedMember = resolveLeadGen(actorEmail)
  }

  // 4. Fallback: check by authenticated actor's name
  if (!matchedMember && actor?.name) {
    matchedMember = resolveLeadGen(actor.name)
  }

  const isIndividualEmployee = Boolean(matchedMember && !matchedMember.isTeamLeader)
  const currentMember = isIndividualEmployee ? matchedMember : null

  const myStats = currentMember ? (codeStats[currentMember.code] || { today: 0, month: 0, total: 0 }) : null
  const myRecentLeads = currentMember
    ? allLeads.filter(l => {
        if (!l.referralCode) return false
        const r = resolveLeadGen(l.referralCode)
        return r && r.code === currentMember.code
      }).slice(0, 50).map(l => ({ ...l, leadGen: currentMember }))
    : []

  return {
    success: true,
    teamLeader: {
      name: 'Hemant Raj',
      employeeId: 'ADP1499',
      email: 'Hemantsingh7004@gmail.com',
      teamName: 'Team Hemant (Lead Generation)',
    },
    summary: {
      totalLeads: totalTeamLeads,
      todayLeads: todayTeamLeads,
      monthLeads: monthTeamLeads,
      teamDailyTarget,
      overallTargetPercent,
      activeMembersCount: memberPerformance.filter(m => m.todayCount > 0).length,
      totalMembersCount: allMembers.length,
    },
    members: memberPerformance,
    recentLeads: teamRecentLeads,
    isIndividualEmployee,
    currentEmployee: currentMember ? {
      name: currentMember.name,
      employeeId: currentMember.code,
      email: currentMember.email,
      teamLeader: currentMember.teamLeader,
      teamLeaderCode: currentMember.teamLeaderCode,
      stats: {
        todayCount: myStats?.today || 0,
        monthCount: myStats?.month || 0,
        totalCount: myStats?.total || 0,
        dailyTarget: DAILY_TARGET_PER_EMPLOYEE,
        remainingToday: Math.max(0, DAILY_TARGET_PER_EMPLOYEE - (myStats?.today || 0)),
        targetPercent: Math.min(100, Math.round(((myStats?.today || 0) / DAILY_TARGET_PER_EMPLOYEE) * 100)),
      },
    } : null,
    myRecentLeads,
  }
}

/**
 * Get paginated and filtered leads list for the Lead Gen Hub
 */
async function getLeadGenLeads(prisma, actor, options = {}) {
  const { date, search, employeeCode, employee, limit = 200 } = options

  const where = {
    referralCode: { not: null },
  }

  const targetCode = employeeCode || employee || ''
  if (targetCode && targetCode !== 'all') {
    const resolved = resolveLeadGen(targetCode)
    const codeMatch = resolved?.code || targetCode
    where.referralCode = { contains: codeMatch, mode: 'insensitive' }
  }

  if (date) {
    const dayStart = new Date(date + 'T00:00:00.000Z')
    const dayEnd = new Date(date + 'T23:59:59.999Z')
    where.createdAt = { gte: dayStart, lte: dayEnd }
  }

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
      courseInterested: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      team: { select: { id: true, name: true } },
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
    leadGenList: getAllLeadGen().filter(m => !m.isTeamLeader),
  }
}

module.exports = {
  getLeadGenDashboard,
  getLeadGenLeads,
}
