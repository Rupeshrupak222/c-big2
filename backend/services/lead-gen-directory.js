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
 * Resolve a referralCode (or name/email) to a known Lead Gen employee.
 * Handles uppercase, trimmed, code variants (e.g. ADP1212 or 1212), and partial name matches.
 *
 * @param {string} input - Raw referralCode or employee identifier
 * @returns {object|null} Enriched Lead Gen profile or null
 */
function resolveLeadGen(input) {
  if (!input) return null
  const raw = String(input).trim()
  if (!raw) return null

  // 1. Direct code lookup (e.g., ADP1212)
  const normalizedCode = raw.toUpperCase().replace(/\s+/g, '')
  if (LEAD_GEN_DIRECTORY[normalizedCode]) {
    return { ...LEAD_GEN_DIRECTORY[normalizedCode] }
  }

  // 2. Numeric lookup (e.g., "1212" -> "ADP1212", "0988" -> "ADP0988")
  const withPrefix = `ADP${normalizedCode.replace(/^ADP/i, '')}`
  if (LEAD_GEN_DIRECTORY[withPrefix]) {
    return { ...LEAD_GEN_DIRECTORY[withPrefix] }
  }

  // 3. Email lookup
  const lowerInput = raw.toLowerCase()
  for (const entry of Object.values(LEAD_GEN_DIRECTORY)) {
    if (entry.email.toLowerCase() === lowerInput) {
      return { ...entry }
    }
  }

  // 4. Name match (exact or contains first name / full name)
  for (const entry of Object.values(LEAD_GEN_DIRECTORY)) {
    const entryName = entry.name.toLowerCase()
    if (entryName === lowerInput || lowerInput.includes(entryName) || entryName.includes(lowerInput)) {
      return { ...entry }
    }
  }

  // Ignore scholarship / promo / discount coupon codes (e.g., ADYADI30, SCHOLAR, DISCOUNT)
  if (/^(ADY|SCHOLAR|DISCOUNT|COUPON|OFFER)/i.test(normalizedCode) || /%\d*/.test(normalizedCode)) {
    return null
  }

  // If it explicitly looks like an ADP employee code (e.g., ADP9999) but is not in directory yet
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

module.exports = {
  LEAD_GEN_DIRECTORY,
  resolveLeadGen,
  getAllLeadGen,
}
