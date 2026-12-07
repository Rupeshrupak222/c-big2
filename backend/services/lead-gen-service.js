/**
 * Lead Generation Service — handles metrics, team leader overviews,
 * employee-level performance tracking, and live lead feeds.
 */

const {
  isLeadGenUser,
  mapUserToLeadGenEntry,
  getLeadGenDirectory,
  resolveLeadGen,
} = require('./lead-gen-directory')
const {
  hasLeadCounselorField,
  ensureLeadCounselorColumn,
  getLeadAttributionCode,
  attachCounselorCodesIfUnmapped,
  SOURCE_CRM_LEAD_FORM,
} = require('./lead-capture-service')

function getLeadGenConfig() {
  const dailyTarget = Math.max(0, Number(process.env.LEAD_GEN_DAILY_TARGET) || 0)
  const monthlyTarget = Math.max(0, Number(process.env.LEAD_GEN_MONTHLY_TARGET) || 0)
  const onTrackThreshold = Number(process.env.LEAD_GEN_ON_TRACK_THRESHOLD) || Math.ceil(dailyTarget / 2)
  return {
    googleFormUrl: String(process.env.GOOGLE_FORM_URL || '').trim(),
    referralEntryParam: String(process.env.GOOGLE_FORM_REFERRAL_ENTRY || '').trim(),
    dailyTarget,
    monthlyTarget,
    onTrackThreshold,
  }
}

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
 * Build dynamic Lead Gen directory strictly from PostgreSQL active users.
 */
async function buildUnifiedLeadGenDirectory(prisma) {
  const entries = await getLeadGenDirectory(prisma)
  return { allEntries: entries, extraEntries: entries }
}

/**
 * Retrieve full Lead Gen Dashboard data:
 * - Top KPI stats (total, today, month, target progress)
 * - Per-employee breakdown with Name, Employee ID (ADPxxxx), today's count, target bar
 * - Recent leads stream
 */
async function getLeadGenDashboard(prisma, actor, options = {}) {
  const { date } = options
  const config = getLeadGenConfig()
  const { todayStart, todayEnd, monthStart } = getIstDateBoundaries(date)
  const { allEntries } = await buildUnifiedLeadGenDirectory(prisma)

  // If actor is a Lead Gen user in session/DB not yet listed (e.g., partial mock), include cleanly
  if (actor && isLeadGenUser(actor)) {
    const actorEntry = mapUserToLeadGenEntry(actor)
    const exists = allEntries.some(e =>
      (actorEntry.code && e.code.toUpperCase() === actorEntry.code) ||
      (actorEntry.email && e.email && e.email.toLowerCase() === actorEntry.email.toLowerCase())
    )
    if (!exists && actorEntry.code) {
      allEntries.push(actorEntry)
    }
  }

  await ensureLeadCounselorColumn(prisma)
  const useNativeCounselorField = hasLeadCounselorField(prisma)

  // Fetch all leads that have a counselor/referral code or were submitted via Google Forms / CRM Lead Form
  let allLeads = []
  try {
    allLeads = await prisma.lead.findMany({
      where: {
        OR: [
          ...(useNativeCounselorField ? [{ counselorCode: { not: null } }] : []),
          { referralCode: { not: null } },
          { source: { in: ['google_form', SOURCE_CRM_LEAD_FORM] } },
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
        ...(useNativeCounselorField ? { counselorCode: true } : {}),
        internAssignmentId: true,
        source: true,
        status: true,
        createdAt: true,
        courseInterested: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    allLeads = await attachCounselorCodesIfUnmapped(prisma, allLeads)
  } catch (err) {
    console.error('[lead-gen-service] Error querying leads:', err.message)
  }

  // Pre-calculate counts per employee code
  const codeStats = {}
  for (const entry of allEntries) {
    codeStats[entry.code] = { today: 0, month: 0, total: 0 }
  }

  let totalTeamLeads = 0
  let todayTeamLeads = 0
  let monthTeamLeads = 0
  let directFormLeads = 0

  const teamRecentLeads = []

  for (const lead of allLeads) {
    const attrCode = getLeadAttributionCode(lead)
    const resolved = attrCode ? resolveLeadGen(attrCode, allEntries) : null
    const createdAt = new Date(lead.createdAt)
    const isToday = createdAt >= todayStart && createdAt <= todayEnd
    const isThisMonth = createdAt >= monthStart
    const isFormLead = lead.source === 'google_form' || lead.source === SOURCE_CRM_LEAD_FORM

    if (resolved && codeStats[resolved.code]) {
      codeStats[resolved.code].total += 1
      if (isToday) codeStats[resolved.code].today += 1
      if (isThisMonth) codeStats[resolved.code].month += 1
    } else if (!isFormLead) {
      continue
    } else {
      directFormLeads += 1
    }

    totalTeamLeads += 1
    if (isToday) todayTeamLeads += 1
    if (isThisMonth) monthTeamLeads += 1

    if (teamRecentLeads.length < 30) {
      teamRecentLeads.push({
        ...lead,
        leadGen: resolved,
      })
    }
  }

  // Build structured list for all non-TL specialists from DB
  const allMembers = allEntries.filter(m => !m.isTeamLeader)
  const memberPerformance = allMembers.map(member => {
    const stats = codeStats[member.code] || { today: 0, month: 0, total: 0 }
    const targetPercent = config.dailyTarget > 0
      ? Math.min(100, Math.round((stats.today / config.dailyTarget) * 100))
      : 0
    let performanceStatus = 'PENDING'
    if (config.dailyTarget > 0 && stats.today >= config.dailyTarget) performanceStatus = 'EXCEEDED'
    else if (config.onTrackThreshold > 0 && stats.today >= config.onTrackThreshold) performanceStatus = 'ON_TRACK'
    else if (stats.today > 0) performanceStatus = 'IN_PROGRESS'

    return {
      name: member.name,
      employeeId: member.code,
      email: member.email,
      teamLeader: member.teamLeader,
      todayCount: stats.today,
      monthCount: stats.month,
      totalCount: stats.total,
      dailyTarget: config.dailyTarget,
      targetPercent,
      performanceStatus,
    }
  }).sort((a, b) => b.todayCount - a.todayCount)

  const teamDailyTarget = allMembers.length * config.dailyTarget
  const overallTargetPercent = teamDailyTarget > 0 ? Math.min(100, Math.round((todayTeamLeads / teamDailyTarget) * 100)) : 0

  // Identify if caller is a specific Lead Gen employee
  const employeeParam = String(options.employee || '').trim()
  const actorEmployeeId = String(actor?.employeeId || actor?.internCode || '').toUpperCase().trim()
  const actorEmail = String(actor?.email || '').trim().toLowerCase()
  const isTempIntern = Boolean(actor?.isTemporary)
  const activeAssignmentId = isTempIntern ? (actor?.activeAssignmentId || '__none__') : null

  let matchedMember = null

  // 1. Temporary interns are locked to their own slot/profile (cannot view team or other members via query param)
  if (!isTempIntern && employeeParam && employeeParam.toLowerCase() !== 'all') {
    matchedMember = resolveLeadGen(employeeParam, allEntries)
  }

  // 2. Check by authenticated actor's employeeId or internCode
  if (!matchedMember && actorEmployeeId) {
    matchedMember = resolveLeadGen(actorEmployeeId, allEntries)
  }

  // 3. Check by authenticated actor's email
  if (!matchedMember && actorEmail) {
    matchedMember = resolveLeadGen(actorEmail, allEntries)
  }

  // 4. Fallback: check by authenticated actor's name
  if (!matchedMember && actor?.name) {
    matchedMember = resolveLeadGen(actor.name, allEntries)
  }

  const isIndividualEmployee = Boolean(matchedMember && !matchedMember.isTeamLeader)
  const currentMember = isIndividualEmployee ? matchedMember : null

  const activeTeamLeader = (matchedMember && matchedMember.isTeamLeader)
    ? matchedMember
    : (allEntries.find(e => e.isTeamLeader) || null)
  const tlCodeStats = activeTeamLeader ? (codeStats[activeTeamLeader.code] || { today: 0, month: 0, total: 0 }) : { today: 0, month: 0, total: 0 }

  let myStats = currentMember ? (codeStats[currentMember.code] || { today: 0, month: 0, total: 0 }) : null
  const myMatchedLeads = currentMember
    ? allLeads.filter(l => {
        if (activeAssignmentId && l.internAssignmentId !== activeAssignmentId) return false
        const attrCode = getLeadAttributionCode(l)
        if (!attrCode) return false
        const r = resolveLeadGen(attrCode, allEntries)
        return r && r.code === currentMember.code
      })
    : []

  if (currentMember && activeAssignmentId) {
    myStats = { today: 0, month: 0, total: myMatchedLeads.length }
    for (const l of myMatchedLeads) {
      const createdAt = new Date(l.createdAt)
      if (createdAt >= todayStart && createdAt <= todayEnd) myStats.today += 1
      if (createdAt >= monthStart && createdAt <= todayEnd) myStats.month += 1
    }
  }

  const myRecentLeads = myMatchedLeads.slice(0, 50).map(l => ({ ...l, leadGen: currentMember }))

  return {
    success: true,
    config,
    teamLeader: activeTeamLeader ? {
      name: activeTeamLeader.name,
      employeeId: activeTeamLeader.code,
      email: activeTeamLeader.email,
      teamName: activeTeamLeader.teamName || 'Lead Generation',
      stats: {
        todayCount: tlCodeStats.today,
        monthCount: tlCodeStats.month,
        totalCount: tlCodeStats.total,
      },
    } : null,
    summary: {
      totalLeads: totalTeamLeads,
      todayLeads: todayTeamLeads,
      monthLeads: monthTeamLeads,
      directFormLeads,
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
        dailyTarget: config.dailyTarget,
        monthlyTarget: config.monthlyTarget,
        remainingToday: config.dailyTarget > 0 ? Math.max(0, config.dailyTarget - (myStats?.today || 0)) : 0,
        targetPercent: config.dailyTarget > 0 ? Math.min(100, Math.round(((myStats?.today || 0) / config.dailyTarget) * 100)) : 0,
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
  await ensureLeadCounselorColumn(prisma)
  const useNativeCounselorField = hasLeadCounselorField(prisma)
  const { allEntries } = await buildUnifiedLeadGenDirectory(prisma)

  const andClauses = []
  const isTempIntern = Boolean(actor?.isTemporary)
  const targetCode = employeeCode || employee || ''

  if (isTempIntern) {
    const internCode = String(actor.internCode || actor.employeeId || '').trim()
    andClauses.push({ internAssignmentId: actor.activeAssignmentId || '__none__' })
    if (internCode && useNativeCounselorField) {
      andClauses.push({
        OR: [
          { counselorCode: { contains: internCode, mode: 'insensitive' } },
          { referralCode: { contains: internCode, mode: 'insensitive' } },
        ],
      })
    } else if (internCode) {
      andClauses.push({
        OR: [
          { source: SOURCE_CRM_LEAD_FORM },
          { referralCode: { contains: internCode, mode: 'insensitive' } },
        ],
      })
    }
  } else if (targetCode === '__direct__') {
    andClauses.push({
      source: { in: ['google_form', SOURCE_CRM_LEAD_FORM] },
    })
  } else if (targetCode && targetCode !== 'all') {
    const resolved = resolveLeadGen(targetCode, allEntries)
    const codeMatch = resolved?.code || targetCode
    if (useNativeCounselorField) {
      andClauses.push({
        OR: [
          { counselorCode: { contains: codeMatch, mode: 'insensitive' } },
          { AND: [{ counselorCode: null }, { referralCode: { contains: codeMatch, mode: 'insensitive' } }] },
        ],
      })
    } else {
      andClauses.push({
        OR: [
          { source: SOURCE_CRM_LEAD_FORM },
          { referralCode: { contains: codeMatch, mode: 'insensitive' } },
        ],
      })
    }
  } else {
    andClauses.push({
      OR: [
        ...(useNativeCounselorField ? [{ counselorCode: { not: null } }] : []),
        { referralCode: { not: null } },
        { source: { in: ['google_form', SOURCE_CRM_LEAD_FORM] } },
      ],
    })
  }

  const where = { AND: andClauses }

  if (date) {
    const dayStart = new Date(date + 'T00:00:00.000Z')
    const dayEnd = new Date(date + 'T23:59:59.999Z')
    where.createdAt = { gte: dayStart, lte: dayEnd }
  }

  if (search) {
    const s = String(search).trim()
    andClauses.push({
      OR: [
        { name: { contains: s, mode: 'insensitive' } },
        { mobile: { contains: s } },
        { email: { contains: s, mode: 'insensitive' } },
        { collegeName: { contains: s, mode: 'insensitive' } },
        { referralCode: { contains: s, mode: 'insensitive' } },
        ...(useNativeCounselorField ? [{ counselorCode: { contains: s, mode: 'insensitive' } }] : []),
      ],
    })
  }

  let leads = await prisma.lead.findMany({
    where,
    take: limit,
    include: {
      courseInterested: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      team: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  leads = await attachCounselorCodesIfUnmapped(prisma, leads)

  let enrichedLeads = leads.map(l => {
    const attrCode = getLeadAttributionCode(l)
    return {
      ...l,
      leadGen: attrCode ? resolveLeadGen(attrCode, allEntries) : null,
    }
  })

  if (!isTempIntern && targetCode === '__direct__') {
    enrichedLeads = enrichedLeads.filter(l => !l.leadGen && !l.counselorCode)
  } else if (!isTempIntern && targetCode && targetCode !== 'all') {
    const resolved = resolveLeadGen(targetCode, allEntries)
    const codeUpper = (resolved?.code || targetCode).toUpperCase()
    enrichedLeads = enrichedLeads.filter(l => {
      const code = (l.leadGen?.code || getLeadAttributionCode(l) || '').toUpperCase()
      return code.includes(codeUpper)
    })
  } else if (isTempIntern) {
    const internCode = String(actor.internCode || actor.employeeId || '').trim().toUpperCase()
    if (internCode) {
      enrichedLeads = enrichedLeads.filter(l => {
        const code = (getLeadAttributionCode(l) || '').toUpperCase()
        return code.includes(internCode)
      })
    }
  }

  return {
    success: true,
    count: enrichedLeads.length,
    leads: enrichedLeads,
    leadGenList: allEntries.filter(m => !m.isTeamLeader),
  }
}

module.exports = {
  getLeadGenConfig,
  getLeadGenDashboard,
  getLeadGenLeads,
}
