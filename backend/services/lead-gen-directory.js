/**
 * Lead Generation Team Directory & Resolution Service
 * Resolves Lead Gen specialists and Team Leaders dynamically from database records.
 */

/**
 * Determine whether a CRM User record belongs to the Lead Generation team.
 */
function isLeadGenUser(user) {
  if (!user) return false
  if (user.isLeadGen === true) return true
  const role = String(user.role || '').trim().toUpperCase()
  if (role === 'LEAD_GEN_TEAM_LEADER' || role === 'LEAD_GEN_EMPLOYEE') return true

  const fields = [
    user.designation,
    user.specialization,
    user.department,
    user.employeeProfile?.department || user.EmployeeProfile?.department,
    user.team?.name,
    user.leadingTeam?.name,
    user.teamName,
  ]
  return fields.some(f => String(f || '').toLowerCase().includes('lead gen'))
}

/**
 * Map a DB User record to a normalized Lead Gen directory entry.
 */
function mapUserToLeadGenEntry(u) {
  const code = String(u.employeeId || u.internCode || u.id || '').trim().toUpperCase()
  const isTl = u.role === 'TEAM_LEADER' || u.role === 'LEAD_GEN_TEAM_LEADER'
  return {
    id: u.id,
    code,
    internCode: u.internCode || null,
    isTemporary: Boolean(u.isTemporary),
    name: u.name,
    email: u.email,
    teamLeader: isTl ? u.name : (u.team?.teamLeader?.name || null),
    teamLeaderCode: isTl ? code : (u.team?.teamLeader?.employeeId || null),
    teamName: u.leadingTeam?.name || u.team?.name || 'Lead Generation',
    isTeamLeader: isTl,
  }
}

/**
 * Load all active Lead Gen staff and Team Leaders dynamically from PostgreSQL.
 */
async function getLeadGenDirectory(prisma) {
  if (!prisma || typeof prisma.user?.findMany !== 'function') {
    return []
  }

  try {
    const dbUsers = await prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        employeeId: true,
        internCode: true,
        isTemporary: true,
        role: true,
        designation: true,
        specialization: true,
        employeeProfile: { select: { department: true } },
        team: { select: { name: true, teamLeader: { select: { name: true, employeeId: true } } } },
        leadingTeam: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    })
    return dbUsers.filter(isLeadGenUser).map(mapUserToLeadGenEntry)
  } catch (err) {
    console.warn('[lead-gen-directory] DB lookup failed:', err.message)
    return []
  }
}

/**
 * Resolve a referralCode / name / email against a dynamically provided directory list.
 */
function resolveLeadGen(input, entries = []) {
  if (!input) return null
  const raw = String(input).trim()
  if (!raw) return null

  const combined = Array.isArray(entries) ? entries : []
  const normalizedCode = raw.toUpperCase().replace(/\s+/g, '')

  // 1. Direct code lookup (e.g., ADP1212 or INT-001)
  const byCode = combined.find(e => e.code && e.code.toUpperCase() === normalizedCode)
  if (byCode) return { ...byCode }

  // 1b. Dashless intern code lookup (e.g., INT001 -> INT-001)
  if (/^INT\d{3,4}$/i.test(normalizedCode)) {
    const dashedInternCode = `INT-${normalizedCode.slice(3)}`
    const byInternCode = combined.find(e => e.code && e.code.toUpperCase() === dashedInternCode)
    if (byInternCode) return { ...byInternCode }
  }

  // 2. Numeric lookup (e.g., "1212" -> "ADP1212", "0988" -> "ADP0988")
  const withPrefix = `ADP${normalizedCode.replace(/^ADP/i, '')}`
  const byPrefixed = combined.find(e => e.code && e.code.toUpperCase() === withPrefix)
  if (byPrefixed) return { ...byPrefixed }

  // 3. Email lookup
  const lowerInput = raw.toLowerCase()
  const byEmail = combined.find(e => e.email && e.email.toLowerCase() === lowerInput)
  if (byEmail) return { ...byEmail }

  // 4. Name match (exact or contains first name / full name)
  const byName = combined.find(e => {
    const entryName = String(e.name || '').toLowerCase()
    return entryName && (entryName === lowerInput || lowerInput.includes(entryName) || entryName.includes(lowerInput))
  })
  if (byName) return { ...byName }

  // Ignore scholarship / promo / discount coupon codes (e.g., ADYADI30, SCHOLAR, DISCOUNT)
  if (/^(ADY|SCHOLAR|DISCOUNT|COUPON|OFFER)/i.test(normalizedCode) || /%\d*/.test(normalizedCode)) {
    return null
  }

  // Unregistered ADP-format code: keep code without hardcoding any team leader name
  if (/^ADP\d+$/i.test(normalizedCode)) {
    return {
      code: normalizedCode,
      name: raw,
      email: null,
      teamLeader: null,
      teamLeaderCode: null,
      isUnregistered: true,
    }
  }

  return null
}

/**
 * Async helper: resolve a referralCode against live database Lead Gen users.
 */
async function resolveLeadGenAsync(prisma, input) {
  if (!input) return null
  const entries = await getLeadGenDirectory(prisma)
  return resolveLeadGen(input, entries)
}

/**
 * Determine whether an authenticated actor can access the Lead Gen portal & APIs.
 * Allowed: ADMIN, SUPER_ADMIN, MANAGER, LEAD_GEN_TEAM_LEADER, and Lead Gen staff.
 */
async function canAccessLeadGenPortal(prisma, actor) {
  if (!actor) return false
  const role = String(actor.role || '').trim().toUpperCase()
  if (['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'LEAD_GEN_TEAM_LEADER'].includes(role)) {
    return true
  }
  if (role !== 'TEAM_LEADER' && role !== 'SALES_MEMBER') {
    return false
  }
  if (isLeadGenUser(actor)) return true

  if (prisma && typeof prisma.user?.findUnique === 'function' && !String(actor.id || '').startsWith('mock-')) {
    try {
      const fullUser = await prisma.user.findUnique({
        where: { id: actor.id },
        select: {
          role: true,
          email: true,
          employeeId: true,
          designation: true,
          specialization: true,
          employeeProfile: { select: { department: true } },
          team: { select: { name: true } },
          leadingTeam: { select: { name: true } },
        },
      })
      if (fullUser) return isLeadGenUser(fullUser)
    } catch {
      return false
    }
  }
  return false
}

module.exports = {
  canAccessLeadGenPortal,
  isLeadGenUser,
  mapUserToLeadGenEntry,
  getLeadGenDirectory,
  resolveLeadGen,
  resolveLeadGenAsync,
}
