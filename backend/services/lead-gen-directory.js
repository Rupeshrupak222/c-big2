/**
 * Lead Generation Team Directory & Resolution Service
 * Maps ADP employee codes and names for Lead Gen attribution in Adyapan CRM.
 */

const LEAD_GEN_DIRECTORY = {
  ADP1212: {
    code: 'ADP1212',
    name: 'Aditya Narendra Patil',
    email: 'aditya030904@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP0988: {
    code: 'ADP0988',
    name: 'Nikhil Udapure',
    email: 'udapurenikhil150@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1639: {
    code: 'ADP1639',
    name: 'Mohd Asad Khan',
    email: 'asad56230@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1297: {
    code: 'ADP1297',
    name: 'Harshal Raju Warade',
    email: 'waradeharshal2004@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP0929: {
    code: 'ADP0929',
    name: 'Abhishek Katre',
    email: 'abhishekkatre50@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1423: {
    code: 'ADP1423',
    name: 'Charulata Bhojram Logade',
    email: 'charulogade01@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1537: {
    code: 'ADP1537',
    name: 'Krutik Kongare',
    email: 'krutikkongare@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1245: {
    code: 'ADP1245',
    name: 'Chetan Yadav',
    email: 'Yadavchetan051@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1555: {
    code: 'ADP1555',
    name: 'Debabrata Bhunia',
    email: 'dreamboydebu07@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1329: {
    code: 'ADP1329',
    name: 'Mantasha Khan',
    email: 'mantashakhan7279@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP0921: {
    code: 'ADP0921',
    name: 'Himani Motghare',
    email: 'himanimotghare123@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
  },
  ADP1499: {
    code: 'ADP1499',
    name: 'Hemant Raj',
    email: 'Hemantsingh7004@gmail.com',
    teamLeader: 'Hemant Raj',
    teamLeaderCode: 'ADP1499',
    isTeamLeader: true,
  },
}

/**
 * Determine whether a CRM User record belongs to the Lead Generation team.
 */
function isLeadGenUser(user) {
  if (!user) return false
  if (String(user.role || '').toUpperCase() === 'LEAD_GEN_TEAM_LEADER') return true

  const email = String(user.email || '').trim().toLowerCase()
  const empCode = String(user.employeeId || '').trim().toUpperCase()
  if (empCode && LEAD_GEN_DIRECTORY[empCode]) return true
  if (email && Object.values(LEAD_GEN_DIRECTORY).some(e => e.email.toLowerCase() === email)) return true

  const fields = [
    user.designation,
    user.specialization,
    user.department,
    user.EmployeeProfile?.department,
    user.team?.name,
    user.leadingTeam?.name,
  ]
  return fields.some(f => String(f || '').toLowerCase().includes('lead gen'))
}

/**
 * Resolve a referralCode / name / email against both the static directory and optional extra DB entries.
 */
function resolveLeadGen(input, extraEntries = []) {
  if (!input) return null
  const raw = String(input).trim()
  if (!raw) return null

  const combined = [...Object.values(LEAD_GEN_DIRECTORY), ...(extraEntries || [])]
  const normalizedCode = raw.toUpperCase().replace(/\s+/g, '')

  // 1. Direct code lookup (e.g., ADP1212)
  const byCode = combined.find(e => e.code && e.code.toUpperCase() === normalizedCode)
  if (byCode) return { ...byCode }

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

  // If it explicitly looks like an ADP employee code (e.g., ADP9999) but is not registered yet
  if (/^ADP\d+$/i.test(normalizedCode)) {
    return {
      code: normalizedCode,
      name: raw,
      email: null,
      teamLeader: 'Hemant Raj',
      teamLeaderCode: 'ADP1499',
      isUnregistered: true,
    }
  }

  return null
}

/**
 * Return all Lead Gen employees as an array.
 */
function getAllLeadGen() {
  return Object.values(LEAD_GEN_DIRECTORY)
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
          EmployeeProfile: { select: { department: true } },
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
  LEAD_GEN_DIRECTORY,
  canAccessLeadGenPortal,
  isLeadGenUser,
  resolveLeadGen,
  getAllLeadGen,
}
