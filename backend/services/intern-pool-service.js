const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const { isLeadGenUser } = require('./lead-gen-directory')

const TOTAL_POOL_SIZE = 50
const ASSIGNMENT_DURATION_DAYS = 17
const STANDARD_POOL_CODES = Array.from({ length: TOTAL_POOL_SIZE }, (_, i) => `INT-${String(i + 1).padStart(3, '0')}`)

function getBatchCryptoKey() {
  const secret = process.env.BULK_HISTORY_SECRET || process.env.JWT_SECRET || 'adyapan-dev-pool-secret'
  return crypto.createHash('sha256').update(String(secret)).digest()
}

function encryptBatchPassword(plainText) {
  if (!plainText) return null
  try {
    const key = getBatchCryptoKey()
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    const enc = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`
  } catch {
    return null
  }
}

function decryptBatchPassword(cipherText) {
  if (!cipherText || typeof cipherText !== 'string' || !cipherText.startsWith('v1:')) return null
  try {
    const parts = cipherText.split(':')
    if (parts.length !== 4) return null
    const [, ivHex, tagHex, encHex] = parts
    const decipher = crypto.createDecipheriv('aes-256-gcm', getBatchCryptoKey(), Buffer.from(ivHex, 'hex'))
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
    const dec = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()])
    return dec.toString('utf8')
  } catch {
    return null
  }
}

/**
 * Normalize an intern's CRM track ('SALES' vs 'LEAD_GEN') from explicit role/track input
 * or fallback to the assigned Team / Team Leader department.
 */
function resolveInternTrack({ internRole = null, track = null, crmDepartment = null, role = null, team = null, teamLeader = null } = {}) {
  const explicit = String(internRole || track || crmDepartment || role || '').trim().toLowerCase()
  let leadGen = false
  if (explicit) {
    leadGen = explicit.includes('lead_gen') || explicit.includes('lead gen') || explicit === 'leadgen'
  } else {
    leadGen = isLeadGenUser(teamLeader) || isLeadGenUser(team ? { team: { name: team.name } } : null)
  }

  if (leadGen) {
    return {
      track: 'LEAD_GEN',
      label: 'Lead Gen Intern',
      designation: 'Lead Gen Intern',
      specializationPrefix: 'Lead Gen Intern',
      defaultSpecialization: 'Lead Generation',
      isLeadGen: true,
    }
  }
  return {
    track: 'SALES',
    label: 'Sales Intern',
    designation: 'Sales Intern',
    specializationPrefix: 'Inside Sales Intern',
    defaultSpecialization: 'Inside Sales Intern',
    isLeadGen: false,
  }
}

/**
 * Parse an explicit Role / Track string from single allocation or Excel upload.
 * Returns 'LEAD_GEN', 'SALES', null (empty), or 'INVALID' (unrecognized non-empty value).
 */
function parseExplicitInternRole(rawValue) {
  const raw = String(rawValue || '').trim().toLowerCase()
  if (!raw) return null
  const compact = raw.replace(/[^a-z]/g, '')
  if (
    compact.includes('leadgen') ||
    raw.includes('lead gen') ||
    raw.includes('lead_gen') ||
    compact === 'lg'
  ) {
    return 'LEAD_GEN'
  }
  if (
    compact === 'sales' ||
    compact === 'salesintern' ||
    compact === 'salestrainee' ||
    compact === 'salesmember' ||
    compact === 'insidesales' ||
    raw === 'sales' ||
    raw === 'sales_member'
  ) {
    return 'SALES'
  }
  return 'INVALID'
}

/**
 * Standard Levenshtein edit distance for short fuzzy matching & nearest-match hints.
 */
function levenshteinDistance(a, b) {
  const s = String(a || '').trim().toLowerCase()
  const t = String(b || '').trim().toLowerCase()
  if (!s) return t.length
  if (!t) return s.length
  const m = s.length
  const n = t.length
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const curr = [i]
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[n]
}

/**
 * Return nearest Role suggestion when an uploaded Role value has a typo/mismatch.
 */
function suggestClosestRole(rawValue) {
  const raw = String(rawValue || '').trim().toLowerCase()
  if (!raw) return null
  const candidates = [
    { text: 'sales', value: 'SALES', label: 'Sales Trainee' },
    { text: 'sales intern', value: 'SALES', label: 'Sales Trainee' },
    { text: 'sales trainee', value: 'SALES', label: 'Sales Trainee' },
    { text: 'inside sales', value: 'SALES', label: 'Sales Trainee' },
    { text: 'lead gen', value: 'LEAD_GEN', label: 'Lead Gen Trainee' },
    { text: 'leadgen', value: 'LEAD_GEN', label: 'Lead Gen Trainee' },
    { text: 'lead gen intern', value: 'LEAD_GEN', label: 'Lead Gen Trainee' },
    { text: 'lead gen trainee', value: 'LEAD_GEN', label: 'Lead Gen Trainee' },
    { text: 'lead generation', value: 'LEAD_GEN', label: 'Lead Gen Trainee' },
  ]
  let best = null
  for (const c of candidates) {
    const dist = levenshteinDistance(raw, c.text)
    const maxAllowed = Math.max(2, Math.floor(c.text.length * 0.45))
    if (dist <= maxAllowed && (!best || dist < best.distance)) {
      best = { value: c.value, label: c.label, distance: dist }
    }
  }
  return best
}

/**
 * Suggest nearest active Team Leaders when an Excel TL reference fails to match or has a track conflict.
 */
function suggestTeamLeaders(teams, rawRef, desiredRole = null, excludeLeaderId = null) {
  if (!Array.isArray(teams) || teams.length === 0) return []
  const query = String(rawRef || '').trim().toLowerCase()
  const activeTeams = teams.filter(t => t.teamLeader && t.teamLeader.isActive !== false)
  const pool = activeTeams.length > 0 ? activeTeams : teams.filter(t => t.teamLeader)

  const scored = []
  const seenLeaderIds = new Set()

  for (const t of pool) {
    const tl = t.teamLeader
    if (!tl || !tl.id || tl.id === excludeLeaderId || seenLeaderIds.has(tl.id)) continue
    seenLeaderIds.add(tl.id)

    const tlLeadGen = isTeamLeadGen(t)
    const trackMismatch = desiredRole === 'SALES' || desiredRole === 'LEAD_GEN'
      ? (desiredRole === 'LEAD_GEN' ? !tlLeadGen : tlLeadGen)
      : false

    if (!query) {
      if (!trackMismatch) {
        scored.push({
          teamLeaderId: tl.id,
          name: tl.name,
          email: tl.email,
          teamName: t.name || null,
          isLeadGen: tlLeadGen,
          trackLabel: tlLeadGen ? 'Lead Gen' : 'Sales',
          distance: 0,
          trackConflict: false,
          score: 0,
        })
      }
      continue
    }

    const emailLocal = String(tl.email || '').split('@')[0].toLowerCase()
    const nameTokens = String(tl.name || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
    const targets = [
      String(tl.name || '').trim().toLowerCase(),
      ...nameTokens,
      emailLocal,
      String(tl.email || '').trim().toLowerCase(),
      String(t.name || '').trim().toLowerCase(),
    ].filter(Boolean)

    let minDist = Infinity
    let prefixBonus = false
    for (const target of targets) {
      const dist = levenshteinDistance(query, target)
      if (dist < minDist) minDist = dist
      if (target.startsWith(query.slice(0, 3)) && query.length >= 3) prefixBonus = true
      if (target.includes(query) || query.includes(target)) {
        minDist = Math.min(minDist, Math.abs(target.length - query.length) * 0.5)
      }
    }

    const maxAcceptableDist = Math.max(3, Math.ceil(query.length * 0.55))
    if (minDist <= maxAcceptableDist || prefixBonus) {
      const score = minDist + (trackMismatch ? 4 : 0) - (prefixBonus ? 0.25 : 0)
      scored.push({
        teamLeaderId: tl.id,
        name: tl.name,
        email: tl.email,
        teamName: t.name || null,
        isLeadGen: tlLeadGen,
        trackLabel: tlLeadGen ? 'Lead Gen' : 'Sales',
        distance: Math.round(minDist),
        trackConflict: trackMismatch,
        score,
      })
    }
  }

  scored.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name))

  // If no fuzzy match was found when desiredRole is known, fall back to active TLs on that track
  if (scored.length === 0 && (desiredRole === 'SALES' || desiredRole === 'LEAD_GEN')) {
    return pool
      .filter(t => t.teamLeader && t.teamLeader.id !== excludeLeaderId && (isTeamLeadGen(t) === (desiredRole === 'LEAD_GEN')))
      .slice(0, 3)
      .map(t => ({
        teamLeaderId: t.teamLeader.id,
        name: t.teamLeader.name,
        email: t.teamLeader.email,
        teamName: t.name || null,
        isLeadGen: isTeamLeadGen(t),
        trackLabel: isTeamLeadGen(t) ? 'Lead Gen' : 'Sales',
        distance: null,
        trackConflict: false,
      }))
  }

  return scored.slice(0, 3).map(({ score, ...rest }) => rest)
}

/**
 * Detect common typos in popular personal email domains and suggest a fix.
 */
function suggestEmailDomainFix(email) {
  const clean = String(email || '').trim().toLowerCase()
  const atIdx = clean.indexOf('@')
  if (atIdx <= 0) return null
  const local = clean.slice(0, atIdx)
  const domain = clean.slice(atIdx + 1)
  if (!domain || !domain.includes('.')) return null

  const exactPopular = ['gmail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com', 'icloud.com']
  if (exactPopular.includes(domain)) return null

  const knownTypos = {
    'gmial.com': 'gmail.com',
    'gamil.com': 'gmail.com',
    'gmal.com': 'gmail.com',
    'gnail.com': 'gmail.com',
    'gmaill.com': 'gmail.com',
    'gmail.con': 'gmail.com',
    'gmail.cm': 'gmail.com',
    'gmail.co': 'gmail.com',
    'gmail.om': 'gmail.com',
    'yaho.com': 'yahoo.com',
    'yhoo.com': 'yahoo.com',
    'yahoo.con': 'yahoo.com',
    'outlok.com': 'outlook.com',
    'outllok.com': 'outlook.com',
    'outlook.con': 'outlook.com',
    'hotmal.com': 'hotmail.com',
    'hotmial.com': 'hotmail.com',
    'hotmail.con': 'hotmail.com',
    'iclod.com': 'icloud.com',
  }

  if (knownTypos[domain]) {
    const fixedDomain = knownTypos[domain]
    return {
      suggestedEmail: `${local}@${fixedDomain}`,
      originalDomain: domain,
      suggestedDomain: fixedDomain,
    }
  }

  for (const popular of exactPopular) {
    if (levenshteinDistance(domain, popular) === 1) {
      return {
        suggestedEmail: `${local}@${popular}`,
        originalDomain: domain,
        suggestedDomain: popular,
      }
    }
  }
  return null
}

/**
 * Build canonical locked-state fields when reclaiming or releasing a reusable pool slot.
 */
function buildResetSlotUserData(internCode, lockedHash) {
  return {
    name: `Intern Slot ${internCode}`,
    email: getSystemEmailForCode(internCode),
    isActive: false,
    activeSessionId: null,
    mustChangePassword: false,
    passwordHash: lockedHash,
    teamId: null,
    designation: 'Sales Intern',
    specialization: 'Inside Sales',
  }
}

/**
 * Load teams + their Team Leaders once for fast bulk validation / allocation.
 */
async function loadTeamsWithLeaders(prisma) {
  if (!prisma?.team?.findMany) return []
  try {
    return await prisma.team.findMany({
      include: {
        teamLeader: {
          select: {
            id: true,
            name: true,
            email: true,
            employeeId: true,
            role: true,
            isActive: true,
            designation: true,
            specialization: true,
            employeeProfile: { select: { department: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    })
  } catch {
    return []
  }
}

/**
 * Match a Team + Team Leader from either a Team Leader ID or an Excel reference string
 * (name, email, employee ID, or team name).
 */
function matchTeamByRef(teams, ref) {
  const needle = String(ref || '').trim()
  if (!needle || !Array.isArray(teams) || teams.length === 0) return null
  const lower = needle.toLowerCase()
  const upper = needle.toUpperCase()

  return (
    teams.find(t => t.teamLeader?.id === needle || t.teamLeaderId === needle) ||
    teams.find(t => t.teamLeader?.email && t.teamLeader.email.toLowerCase() === lower) ||
    teams.find(t => t.teamLeader?.employeeId && t.teamLeader.employeeId.toUpperCase() === upper) ||
    teams.find(t => t.teamLeader?.name && t.teamLeader.name.toLowerCase() === lower) ||
    teams.find(t => t.name && t.name.toLowerCase() === lower) ||
    teams.find(t => t.teamLeader?.name && t.teamLeader.name.toLowerCase().includes(lower)) ||
    null
  )
}

function isTeamLeadGen(team) {
  if (!team) return false
  return isLeadGenUser(team.teamLeader) || isLeadGenUser({ team: { name: team.name } })
}

function findDefaultTeamForTrack(teams, isLeadGen) {
  if (!Array.isArray(teams) || teams.length === 0) return null
  const activeTeams = teams.filter(t => t.teamLeader && t.teamLeader.isActive !== false)
  const pool = activeTeams.length > 0 ? activeTeams : teams
  return pool.find(t => isTeamLeadGen(t) === Boolean(isLeadGen)) || pool[0] || null
}

/**
 * Dynamically discover all standard sequential pool codes (INT-001, INT-002, INT-051, etc.)
 * Excludes legacy non-standard formats (e.g. INT-2026-xxxx)
 */
async function getStandardPoolCodes(prisma) {
  if (!prisma?.user?.findMany) return STANDARD_POOL_CODES
  try {
    const poolUsers = await prisma.user.findMany({
      where: { isTemporary: true, internCode: { startsWith: 'INT-' } },
      select: { internCode: true },
    })
    const codes = (poolUsers || [])
      .map(u => u.internCode)
      .filter(c => /^INT-\d{3,4}$/.test(c) && !c.startsWith('INT-20'))

    if (codes.length === 0) return STANDARD_POOL_CODES

    return codes.sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10)
      const numB = parseInt(b.replace(/\D/g, ''), 10)
      return numA - numB
    })
  } catch {
    return STANDARD_POOL_CODES
  }
}

/**
 * Generate a cryptographically secure 10-character temporary password
 * Contains uppercase, lowercase, numbers, and special symbols
 */
function generateTemporaryPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnpqrstuvwxyz'
  const digits = '23456789'
  const symbols = '@#$!&%'

  const all = upper + lower + digits + symbols
  let password = ''

  // Ensure at least one of each category
  password += upper[crypto.randomInt(0, upper.length)]
  password += lower[crypto.randomInt(0, lower.length)]
  password += digits[crypto.randomInt(0, digits.length)]
  password += symbols[crypto.randomInt(0, symbols.length)]

  for (let i = 4; i < 10; i++) {
    password += all[crypto.randomInt(0, all.length)]
  }

  // Shuffle characters securely
  return password.split('').sort(() => crypto.randomInt(-1, 2)).join('')
}

/**
 * Find currently ACTIVE (non-expired) intern slot assignments whose personal email
 * matches any email in `emails`. Permanent staff (`isTemporary: false`) and
 * completed/expired/revoked assignments are ignored.
 */
async function findActiveInternEmailConflicts(prisma, emails, { poolUsers = [], excludeUserId = null, nowMs = Date.now() } = {}) {
  const emailSet = new Set(
    (emails || [])
      .map(e => String(e || '').trim().toLowerCase())
      .filter(Boolean)
  )
  const conflicts = new Map()
  if (emailSet.size === 0) return conflicts

  const recordConflict = (row, fallbackCode = null) => {
    if (!row || row.status !== 'ACTIVE') return
    if (excludeUserId && row.userId === excludeUserId) return
    const expMs = new Date(row.expiresAt).getTime()
    if (!Number.isFinite(expMs) || expMs <= nowMs) return
    const email = String(row.internEmail || '').trim().toLowerCase()
    if (!email || !emailSet.has(email) || conflicts.has(email)) return
    conflicts.set(email, {
      internCode: row.internCode || fallbackCode || 'ACTIVE SLOT',
      internName: row.internName || '',
      internEmail: email,
      expiresAt: row.expiresAt,
      userId: row.userId || null,
    })
  }

  for (const u of poolUsers) {
    for (const asgn of (u?.internAssignments || [])) {
      recordConflict({ ...asgn, userId: asgn.userId || u.id }, u.internCode)
    }
  }

  if (prisma?.internAssignment?.findMany) {
    const activeRows = await prisma.internAssignment.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { gt: new Date(nowMs) },
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      },
      select: {
        id: true,
        userId: true,
        internCode: true,
        internName: true,
        internEmail: true,
        status: true,
        expiresAt: true,
      },
    }).catch(() => [])
    for (const row of activeRows) {
      recordConflict(row)
    }
  } else if (prisma?.internAssignment?.findFirst && emailSet.size === 1) {
    const [targetEmail] = [...emailSet]
    const match = await prisma.internAssignment.findFirst({
      where: {
        status: 'ACTIVE',
        expiresAt: { gt: new Date(nowMs) },
        internEmail: { equals: targetEmail, mode: 'insensitive' },
        ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
      },
      select: {
        id: true,
        userId: true,
        internCode: true,
        internName: true,
        internEmail: true,
        status: true,
        expiresAt: true,
      },
    }).catch(() => null)
    if (match) recordConflict(match)
  }

  return conflicts
}

/**
 * Standardize system login email for a given intern code
 * e.g., 'INT-001' -> 'intern001@adyapan.com'
 */
function getSystemEmailForCode(code) {
  if (!code) return ''
  const num = String(code)
    .replace(/^(INT-?|INTERN-?)/i, '')
    .replace(/@.*$/, '')
    .padStart(3, '0')
    .toLowerCase()
  return `intern${num}@adyapan.com`
}

/**
 * Initialize 50 Reusable Credential Pool (INT-001 to INT-050)
 * Idempotent: Only creates slots that do not exist yet.
 */
async function initializePool(prisma) {
  let createdCount = 0
  let existingCount = 0

  for (let i = 1; i <= TOTAL_POOL_SIZE; i++) {
    const code = `INT-${String(i).padStart(3, '0')}`
    const email = getSystemEmailForCode(code)
    // Deterministic unique placeholder phone for pool slot
    const placeholderMobile = `919000${String(i).padStart(4, '0')}`

    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { internCode: code },
          { email },
          { email: `int-${String(i).padStart(3, '0')}@intern.adyapan.com` },
        ],
      },
    })

    if (existing) {
      existingCount++
      const updateData = {}
      // Ensure existing slot has proper flags
      if (!existing.isTemporary || !existing.internCode) {
        updateData.isTemporary = true
        updateData.internCode = code
        updateData.role = 'SALES_MEMBER'
      }
      // Migrate legacy template email if it still has old domain/format
      if (existing.email && (existing.email.includes('@intern.adyapan.com') || existing.email.startsWith('int-'))) {
        updateData.email = email
      }
      if (Object.keys(updateData).length > 0) {
        await prisma.user.update({
          where: { id: existing.id },
          data: updateData,
        })
      }
      continue
    }

    // Locked password hash for unallocated credential
    const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)

    await prisma.user.create({
      data: {
        name: `Intern Slot ${code}`,
        email,
        mobile: placeholderMobile,
        role: 'SALES_MEMBER',
        isTemporary: true,
        internCode: code,
        isActive: false, // Disabled until allocated
        mustChangePassword: false,
        passwordHash: lockedHash,
        designation: 'Sales Intern',
        specialization: 'Inside Sales',
      },
    })

    createdCount++
  }

  return {
    success: true,
    totalPoolSize: TOTAL_POOL_SIZE,
    total: TOTAL_POOL_SIZE,
    created: createdCount,
    createdCount,
    existing: existingCount,
    existingCount,
    message: `Initialized intern credential pool: ${createdCount} created, ${existingCount} already present.`,
  }
}

/**
 * Create additional reusable intern credential slots beyond 50.
 * e.g., if INT-001 to INT-050 exist and count is 10, creates INT-051 through INT-060.
 */
async function createAdditionalSlots(prisma, count = 10) {
  const numToCreate = Math.max(1, Math.min(200, Number(count) || 10))
  const existingCodes = await getStandardPoolCodes(prisma)

  // Find highest numeric slot index
  let highestIndex = 0
  for (const code of existingCodes) {
    const num = parseInt(code.replace(/\D/g, ''), 10)
    if (!isNaN(num) && num > highestIndex) {
      highestIndex = num
    }
  }

  if (highestIndex === 0) highestIndex = TOTAL_POOL_SIZE

  const createdCodes = []
  const createdSlots = []

  for (let i = 1; i <= numToCreate; i++) {
    const nextNum = highestIndex + i
    const code = `INT-${String(nextNum).padStart(3, '0')}`
    const email = getSystemEmailForCode(code)
    const placeholderMobile = `919000${String(nextNum).padStart(4, '0')}`

    const existing = prisma.user?.findFirst
      ? await prisma.user.findFirst({
          where: {
            OR: [
              { internCode: code },
              { email },
            ],
          },
        })
      : null

    if (existing) {
      if (!existing.isTemporary || !existing.internCode) {
        await prisma.user.update({
          where: { id: existing.id },
          data: { isTemporary: true, internCode: code, role: 'SALES_MEMBER' },
        })
      }
      createdCodes.push(code)
      continue
    }

    const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)

    const newSlot = await prisma.user.create({
      data: {
        name: `Intern Slot ${code}`,
        email,
        mobile: placeholderMobile,
        role: 'SALES_MEMBER',
        isTemporary: true,
        internCode: code,
        isActive: false,
        mustChangePassword: false,
        passwordHash: lockedHash,
        designation: 'Sales Intern',
        specialization: 'Inside Sales',
      },
    })

    createdCodes.push(code)
    createdSlots.push(newSlot)
  }

  const updatedCodes = await getStandardPoolCodes(prisma)
  const newTotal = updatedCodes.length

  return {
    success: true,
    createdCount: createdCodes.length,
    startCode: createdCodes[0] || null,
    endCode: createdCodes[createdCodes.length - 1] || null,
    createdCodes,
    newTotalCapacity: newTotal,
    message: `Successfully created ${createdCodes.length} new intern slots (${createdCodes[0]} to ${createdCodes[createdCodes.length - 1]}). Total pool capacity is now ${newTotal} slots.`,
  }
}

/**
 * Get summary metrics of the reusable credential pool
 */
async function getPoolSummary(prisma) {
  const poolCodes = await getStandardPoolCodes(prisma)
  const users = await prisma.user.findMany({
    where: { isTemporary: true, internCode: { in: poolCodes } },
    include: {
      internAssignments: {
        orderBy: { allocatedAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { internCode: 'asc' },
  })

  const now = Date.now()
  let available = 0
  let active = 0
  let expiringSoon = 0 // < 48 hours
  let expired = 0
  let revoked = 0

  users.forEach(u => {
    const current = u.internAssignments[0]
    if (!current || current.status === 'COMPLETED') {
      available++
    } else if (current.status === 'REVOKED') {
      revoked++
    } else {
      const expiresAt = new Date(current.expiresAt).getTime()
      if (expiresAt <= now || current.status === 'EXPIRED') {
        expired++
      } else {
        active++
        const remainingHours = (expiresAt - now) / (1000 * 60 * 60)
        if (remainingHours <= 48) {
          expiringSoon++
        }
      }
    }
  })

  return {
    success: true,
    summary: {
      total: users.length,
      totalCredentials: users.length,
      maxInternCode: poolCodes[poolCodes.length - 1] || 'INT-050',
      available,
      active,
      expiringSoon,
      expired,
      revoked,
    },
  }
}

/**
 * List all credentials in the pool with live status
 */
async function listPoolCredentials(prisma, { status = null, search = null } = {}) {
  const poolCodes = await getStandardPoolCodes(prisma)
  const users = await prisma.user.findMany({
    where: { isTemporary: true, internCode: { in: poolCodes } },
    include: {
      team: { select: { id: true, name: true, teamLeader: { select: { id: true, name: true, email: true } } } },
      internAssignments: {
        orderBy: { allocatedAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { internCode: 'asc' },
  })

  const now = Date.now()

  const credentials = users.map(u => {
    const assignment = u.internAssignments[0] || null
    let status = 'AVAILABLE'
    let timeRemaining = null

    if (assignment) {
      if (assignment.status === 'REVOKED') {
        status = 'REVOKED'
      } else if (assignment.status === 'COMPLETED') {
        status = 'AVAILABLE'
      } else {
        const expTime = new Date(assignment.expiresAt).getTime()
        const diff = expTime - now
        const isExp = diff <= 0 || assignment.status === 'EXPIRED'

        if (isExp) {
          status = 'EXPIRED'
        } else {
          status = 'ACTIVE'
          const remainingHours = Math.max(0, Math.floor(diff / (1000 * 60 * 60)))
          const remainingDays = Math.floor(remainingHours / 24)
          const hoursLeft = remainingHours % 24
          timeRemaining = {
            remainingDays,
            remainingHours: hoursLeft,
            totalHoursRemaining: remainingHours,
            formatted: `${remainingDays}d ${hoursLeft}h`,
            isExpiringSoon: remainingHours <= 48,
          }
        }
      }
    }

    const slotTrack = resolveInternTrack({
      designation: u.designation,
      specialization: u.specialization,
      role: u.designation,
      team: u.team,
      teamLeader: u.team?.teamLeader,
    })
    const isSlotLeadGen = Boolean(u.designation?.toLowerCase().includes('lead gen') || u.specialization?.toLowerCase().includes('lead gen') || isLeadGenUser(u))

    const visibleAssignment = status === 'AVAILABLE' ? null : assignment

    return {
      id: u.id,
      name: u.name,
      internCode: u.internCode,
      email: u.email,
      systemEmail: u.email,
      isActive: u.isActive,
      designation: u.designation || null,
      specialization: u.specialization || null,
      internRole: isSlotLeadGen ? 'LEAD_GEN' : 'SALES',
      internRoleLabel: isSlotLeadGen ? 'Lead Gen Intern' : 'Sales Intern',
      isLeadGen: isSlotLeadGen,
      poolStatus: status,
      computedStatus: status,
      daysRemaining: timeRemaining?.remainingDays ?? 0,
      hoursRemaining: timeRemaining?.remainingHours ?? 0,
      currentAssignment: visibleAssignment ? {
        id: visibleAssignment.id,
        assignmentCode: visibleAssignment.id,
        internName: visibleAssignment.internName,
        internEmail: visibleAssignment.internEmail,
        internPhone: visibleAssignment.internMobile,
        internMobile: visibleAssignment.internMobile,
        college: visibleAssignment.collegeName,
        collegeName: visibleAssignment.collegeName,
        department: visibleAssignment.department,
        internRole: isSlotLeadGen ? 'LEAD_GEN' : 'SALES',
        internRoleLabel: isSlotLeadGen ? 'Lead Gen Intern' : 'Sales Intern',
        isLeadGen: isSlotLeadGen,
        teamLeaderId: visibleAssignment.teamLeaderId,
        teamName: u.team?.name || null,
        teamLeaderName: u.team?.teamLeader?.name || null,
        teamLeader: u.team?.teamLeader ? {
          id: u.team.teamLeader.id,
          name: u.team.teamLeader.name,
          email: u.team.teamLeader.email,
        } : null,
        team: u.team ? {
          id: u.team.id,
          name: u.team.name,
        } : null,
        allocatedAt: visibleAssignment.allocatedAt,
        expiresAt: visibleAssignment.expiresAt,
        status: visibleAssignment.status,
        revokedAt: visibleAssignment.revokedAt,
        revokedReason: visibleAssignment.revokedReason,
        timeRemaining,
      } : null,
    }
  })

  let filtered = credentials
  if (status && status !== 'ALL') {
    filtered = filtered.filter(c => c.computedStatus === status || c.poolStatus === status)
  }
  if (search && String(search).trim()) {
    const q = String(search).toLowerCase().trim()
    filtered = filtered.filter(c =>
      (c.internCode && c.internCode.toLowerCase().includes(q)) ||
      (c.currentAssignment?.internName && c.currentAssignment.internName.toLowerCase().includes(q)) ||
      (c.currentAssignment?.internEmail && c.currentAssignment.internEmail.toLowerCase().includes(q)) ||
      (c.currentAssignment?.college && c.currentAssignment.college.toLowerCase().includes(q)) ||
      (c.email && c.email.toLowerCase().includes(q))
    )
  }

  return { success: true, credentials: filtered }
}

/**
 * Allocate a credential to a Sales Intern for 15 days
 */
async function allocateCredential(prisma, data) {
  const credentialId = data.credentialId || data.id
  const internCode = data.internCode
  const internName = data.internName
  const internEmail = data.internEmail
  const internMobile = data.internMobile || data.internPhone || ''
  const collegeName = data.collegeName || data.college || ''
  const department = data.department || ''
  const teamLeaderId = data.teamLeaderId
  const explicitTrackInput = data.internRole || data.track || data.crmDepartment || data.role || null

  if ((!credentialId && !internCode) || !internName || !internEmail) {
    const err = new Error('Credential ID (or intern code), intern name, and email are required')
    err.statusCode = 400
    throw err
  }

  const credential = await prisma.user.findFirst({
    where: credentialId ? { id: credentialId } : { internCode },
    include: {
      internAssignments: {
        where: { status: 'ACTIVE' },
      },
    },
  })

  if (!credential || !credential.isTemporary) {
    const err = new Error('Intern credential not found')
    err.statusCode = 404
    throw err
  }

  // Ensure no existing active assignment
  const now = Date.now()
  const activeAssignment = credential.internAssignments.find(a => new Date(a.expiresAt).getTime() > now)
  if (activeAssignment) {
    const err = new Error(`Credential ${credential.internCode} is currently actively assigned to ${activeAssignment.internName}. Reclaim it before reallocating.`)
    err.statusCode = 409
    throw err
  }

  // Ensure personal email is not already active on another intern slot
  const normalizedInternEmail = String(internEmail || '').trim().toLowerCase()
  const activeEmailConflicts = await findActiveInternEmailConflicts(prisma, [normalizedInternEmail], {
    excludeUserId: credential.id,
    nowMs: now,
  })
  const existingActiveConflict = activeEmailConflicts.get(normalizedInternEmail)
  if (existingActiveConflict) {
    const who = existingActiveConflict.internName ? ` (${existingActiveConflict.internName})` : ''
    const err = new Error(
      `Personal email "${normalizedInternEmail}" is already actively assigned to slot ${existingActiveConflict.internCode}${who}. Reclaim that slot first or use another email.`
    )
    err.statusCode = 409
    err.field = 'internEmail'
    err.fieldErrors = { internEmail: err.message }
    throw err
  }

  // Validate team leader and their team if provided
  let team = null
  let selectedTeamLeader = null
  if (teamLeaderId) {
    team = await prisma.team.findFirst({
      where: { teamLeaderId },
      include: {
        teamLeader: {
          select: {
            id: true, name: true, email: true, role: true, designation: true, specialization: true,
            employeeProfile: { select: { department: true } },
          },
        },
      },
    })
    if (!team && prisma.user?.findUnique) {
      selectedTeamLeader = await prisma.user.findUnique({
        where: { id: teamLeaderId },
        select: {
          id: true, name: true, email: true, role: true, designation: true, specialization: true,
          teamId: true, team: { select: { id: true, name: true } },
          employeeProfile: { select: { department: true } },
        },
      }).catch(() => null)
    }
  }
  const initialTrack = resolveInternTrack({
    internRole: explicitTrackInput,
    team,
    teamLeader: team?.teamLeader || selectedTeamLeader,
  })
  if (!team) {
    const allTeams = await loadTeamsWithLeaders(prisma)
    team = findDefaultTeamForTrack(allTeams, initialTrack.isLeadGen)
  }
  if (!team && prisma.team?.findFirst) {
    team = await prisma.team.findFirst({
      where: initialTrack.isLeadGen
        ? { OR: [{ name: { contains: 'Lead Gen', mode: 'insensitive' } }, { teamLeader: { designation: { contains: 'Lead Gen', mode: 'insensitive' } } }] }
        : undefined,
      include: {
        teamLeader: {
          select: {
            id: true, name: true, email: true, role: true, designation: true, specialization: true,
            employeeProfile: { select: { department: true } },
          },
        },
      },
    }).catch(() => prisma.team.findFirst())
  }
  if (!team && prisma.team?.findFirst) {
    team = await prisma.team.findFirst()
  }

  const trackInfo = resolveInternTrack({
    internRole: explicitTrackInput,
    team,
    teamLeader: team?.teamLeader || selectedTeamLeader,
  })

  // Compute 17-day expiry in UTC backend clock
  const allocatedAt = new Date()
  const expiresAt = new Date(allocatedAt.getTime() + ASSIGNMENT_DURATION_DAYS * 24 * 60 * 60 * 1000)

  // Generate secure temporary password
  const tempPassword = generateTemporaryPassword()
  const passwordHash = await bcrypt.hash(tempPassword, 10)

  // Run in transaction
  const result = await prisma.$transaction(async (tx) => {
    // 1. Mark any previous stale assignment as COMPLETED
    await tx.internAssignment.updateMany({
      where: { userId: credential.id, status: 'ACTIVE' },
      data: { status: 'COMPLETED' },
    })

    // 2. Create the new assignment record
    const assignment = await tx.internAssignment.create({
      data: {
        userId: credential.id,
        internCode: credential.internCode,
        internName: internName.trim(),
        internEmail: internEmail.trim().toLowerCase(),
        internMobile: internMobile ? String(internMobile).trim() : null,
        collegeName: collegeName ? collegeName.trim() : null,
        department: department ? department.trim() : null,
        teamLeaderId: teamLeaderId || (team ? team.teamLeaderId : credential.id),
        teamId: team ? team.id : null,
        status: 'ACTIVE',
        allocatedAt,
        expiresAt,
      },
    })

    // 3. Update User credential record with fresh credentials, track designation & activate
    const systemEmail = getSystemEmailForCode(credential.internCode)
    const updatedUser = await tx.user.update({
      where: { id: credential.id },
      data: {
        email: systemEmail,
        name: `${internName.trim()} (${credential.internCode})`,
        teamId: team ? team.id : null,
        isActive: true,
        mustChangePassword: true, // Forces password change on first login
        passwordHash,
        activeSessionId: null, // Clear any prior sessions
        designation: trackInfo.designation,
        specialization: collegeName ? `${trackInfo.specializationPrefix} - ${collegeName.trim()}` : trackInfo.defaultSpecialization,
      },
    })

    return { assignment, updatedUser, systemEmail }
  }, {
    maxWait: 20000,
    timeout: 60000,
  })

  const systemEmail = result.systemEmail || getSystemEmailForCode(credential.internCode)
  const allocation = {
    assignmentId: result.assignment.id,
    id: credential.id,
    internCode: credential.internCode,
    systemEmail,
    loginEmail: systemEmail,
    internName,
    internEmail,
    internRole: trackInfo.track,
    internRoleLabel: trackInfo.label,
    isLeadGen: trackInfo.isLeadGen,
    college: collegeName,
    teamId: team ? team.id : null,
    allocatedAt,
    expiresAt,
    tempPassword,
    temporaryPassword: tempPassword,
    validityDays: ASSIGNMENT_DURATION_DAYS,
  }

  // Dispatch welcome email to intern's registered personal email
  let emailDelivery = { sent: false, message: 'Not sent' }
  try {
    const { sendInternWelcomeEmail } = require('./email-service')
    const mailRes = await sendInternWelcomeEmail({
      toEmail: internEmail,
      internName,
      internCode: credential.internCode,
      loginEmail: systemEmail,
      temporaryPassword: tempPassword,
      expiresAt,
      validityDays: ASSIGNMENT_DURATION_DAYS,
      teamLeaderName: team?.teamLeader?.name || selectedTeamLeader?.name || null,
      collegeName,
      internRole: trackInfo.track,
    })
    emailDelivery = { sent: Boolean(mailRes.success), message: mailRes.message || mailRes.error, mock: Boolean(mailRes.mock) }
  } catch (mailErr) {
    console.error(`[intern-pool] Email delivery error for ${internEmail}:`, mailErr.message)
    emailDelivery = { sent: false, message: mailErr.message }
  }
  allocation.emailDelivery = emailDelivery

  return {
    success: true,
    message: `Allocated ${credential.internCode} to ${internName} for ${ASSIGNMENT_DURATION_DAYS} days.`,
    allocation,
    credential: allocation,
  }
}

/**
 * Validate an array of intern records before bulk allocation (Dry-Run / Preview)
 */
async function bulkValidateCredentials(prisma, { interns, defaultTeamLeaderId = null, defaultInternRole = null }) {
  if (!Array.isArray(interns) || interns.length === 0) {
    const err = new Error('Interns array must not be empty')
    err.statusCode = 400
    throw err
  }

  // Fetch all pool slots + active teams/TLs in parallel
  const [poolCodes, teams] = await Promise.all([
    getStandardPoolCodes(prisma),
    loadTeamsWithLeaders(prisma),
  ])
  const users = await prisma.user.findMany({
    where: { isTemporary: true, internCode: { in: poolCodes } },
    include: {
      internAssignments: {
        orderBy: { allocatedAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { internCode: 'asc' },
  })

  const defaultTeam = defaultTeamLeaderId
    ? (matchTeamByRef(teams, defaultTeamLeaderId) || null)
    : null

  const now = Date.now()
  const availableSlots = users.filter(u => {
    const asgn = u.internAssignments[0]
    if (!asgn || asgn.status === 'COMPLETED') return true
    if (asgn.status === 'REVOKED') return false
    const exp = new Date(asgn.expiresAt).getTime()
    return exp <= now || asgn.status === 'EXPIRED'
  })

  // Extract all personal emails to check against currently active intern slot assignments only
  const rawEmails = interns
    .map(i => String(i.internEmail || i.email || '').trim().toLowerCase())
    .filter(Boolean)

  const activeEmailConflicts = await findActiveInternEmailConflicts(prisma, rawEmails, {
    poolUsers: users,
    nowMs: now,
  })

  const seenEmails = new Set()
  let validSlotIndex = 0
  let validCount = 0
  let errorCount = 0

  const validatedRows = interns.map((item, index) => {
    const rowNumber = index + 1
    const name = String(item.internName || item.name || '').trim()
    const email = String(item.internEmail || item.email || '').trim().toLowerCase()
    const phone = item.internPhone || item.internMobile || item.phone || item.mobile || ''
    const college = String(item.collegeName || item.college || '').trim()
    const department = String(item.department || '').trim()
    const rawRowRole = String(item.internRole || item.role || item.track || item.crmDepartment || '').trim()
    const rawRowTL = String(item.teamLeaderId || item.teamLeader || item.teamLeaderName || item.teamLeaderEmail || '').trim()

    const errors = []

    if (!name) {
      errors.push('Intern name is required')
    }

    if (!email) {
      errors.push('Personal email is required')
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('Invalid email format')
    } else {
      if (activeEmailConflicts.has(email)) {
        const c = activeEmailConflicts.get(email)
        errors.push(`Already actively assigned to slot ${c.internCode}${c.internName ? ` (${c.internName})` : ''}`)
      }
      if (seenEmails.has(email)) {
        errors.push('Duplicate email within uploaded batch')
      }
      seenEmails.add(email)
    }

    if (!college) {
      errors.push('College / University is required')
    }

    const parsedRole = parseExplicitInternRole(rawRowRole)
    let roleHint = null
    if (parsedRole === 'INVALID') {
      errors.push(`Invalid Role "${rawRowRole}" (use Sales or Lead Gen)`)
      roleHint = suggestClosestRole(rawRowRole)
    }

    let matchedTeam = null
    let tlNotFound = false
    let teamLeaderHints = []
    if (rawRowTL && teams.length > 0) {
      matchedTeam = matchTeamByRef(teams, rawRowTL)
      if (!matchedTeam || matchedTeam.teamLeader?.isActive === false) {
        tlNotFound = true
        errors.push(`Team Leader "${rawRowTL}" not found or inactive`)
        teamLeaderHints = suggestTeamLeaders(
          teams,
          rawRowTL,
          parsedRole === 'SALES' || parsedRole === 'LEAD_GEN' ? parsedRole : null
        )
      } else if (parsedRole === 'SALES' || parsedRole === 'LEAD_GEN') {
        const tlLeadGen = isTeamLeadGen(matchedTeam)
        if ((parsedRole === 'LEAD_GEN' && !tlLeadGen) || (parsedRole === 'SALES' && tlLeadGen)) {
          errors.push(`Team Leader "${matchedTeam.teamLeader?.name}" belongs to ${tlLeadGen ? 'Lead Gen' : 'Sales'}, which conflicts with Role "${parsedRole === 'LEAD_GEN' ? 'Lead Gen' : 'Sales'}"`)
          teamLeaderHints = suggestTeamLeaders(teams, rawRowTL, parsedRole, matchedTeam.teamLeaderId)
          if (!roleHint) {
            roleHint = {
              value: tlLeadGen ? 'LEAD_GEN' : 'SALES',
              label: tlLeadGen ? 'Lead Gen Trainee' : 'Sales Trainee',
              distance: 0,
            }
          }
        }
      }
    }

    const emailHint = email && !errors.some(e => e.toLowerCase().includes('email'))
      ? suggestEmailDomainFix(email)
      : null

    const effectiveTrack = resolveInternTrack({
      internRole: parsedRole && parsedRole !== 'INVALID' ? parsedRole : defaultInternRole,
      team: matchedTeam || defaultTeam,
      teamLeader: (matchedTeam || defaultTeam)?.teamLeader,
    })

    const effectiveTeam = tlNotFound
      ? null
      : (matchedTeam ||
        (defaultTeam && (!parsedRole || parsedRole === 'INVALID' || isTeamLeadGen(defaultTeam) === effectiveTrack.isLeadGen) ? defaultTeam : null) ||
        findDefaultTeamForTrack(teams, effectiveTrack.isLeadGen))

    let projectedSlot = null
    const isValid = errors.length === 0

    if (isValid) {
      if (validSlotIndex < availableSlots.length) {
        projectedSlot = availableSlots[validSlotIndex].internCode
        validSlotIndex++
        validCount++
      } else {
        errors.push(`Exceeds available pool capacity (Only ${availableSlots.length} slots available)`)
        errorCount++
      }
    } else {
      errorCount++
    }

    return {
      rowNumber,
      internName: name,
      internEmail: email,
      internPhone: phone ? String(phone).trim() : '',
      collegeName: college,
      department,
      internRole: effectiveTrack.track,
      internRoleLabel: effectiveTrack.label,
      isLeadGen: effectiveTrack.isLeadGen,
      rawRole: rawRowRole,
      rawTeamLeader: rawRowTL,
      teamLeaderId: tlNotFound ? null : (effectiveTeam?.teamLeaderId || effectiveTeam?.teamLeader?.id || (item.teamLeaderId || null)),
      teamLeaderName: tlNotFound ? rawRowTL : (effectiveTeam?.teamLeader?.name || rawRowTL || null),
      teamId: effectiveTeam?.id || null,
      teamName: effectiveTeam?.name || null,
      projectedSlot,
      valid: errors.length === 0,
      errors,
      error: errors.join(', ') || null,
      hints: (roleHint || teamLeaderHints.length > 0 || emailHint)
        ? {
            ...(roleHint ? { roleHint } : {}),
            ...(teamLeaderHints.length > 0 ? { teamLeaderHints } : {}),
            ...(emailHint ? { emailHint } : {}),
          }
        : null,
    }
  })

  return {
    success: true,
    totalAvailable: availableSlots.length,
    totalRequested: interns.length,
    validCount,
    errorCount,
    rows: validatedRows,
    hasCapacity: interns.length <= availableSlots.length,
  }
}

/**
 * Bulk allocate credentials from validated intern records
 */
async function bulkAllocateCredentials(prisma, { interns, defaultTeamLeaderId, defaultInternRole = null, fileName = null, actor = null }) {
  if (!Array.isArray(interns) || interns.length === 0) {
    const err = new Error('Interns array must not be empty')
    err.statusCode = 400
    throw err
  }

  // 1. Fetch available pool slots & active teams with Team Leaders
  const [poolCodes, teams] = await Promise.all([
    getStandardPoolCodes(prisma),
    loadTeamsWithLeaders(prisma),
  ])
  const users = await prisma.user.findMany({
    where: { isTemporary: true, internCode: { in: poolCodes } },
    include: {
      internAssignments: {
        orderBy: { allocatedAt: 'desc' },
        take: 1,
      },
    },
    orderBy: { internCode: 'asc' },
  })

  const now = Date.now()
  const availableSlots = users.filter(u => {
    const asgn = u.internAssignments[0]
    if (!asgn || asgn.status === 'COMPLETED') return true
    if (asgn.status === 'REVOKED') return false
    const exp = new Date(asgn.expiresAt).getTime()
    return exp <= now || asgn.status === 'EXPIRED'
  })

  if (interns.length > availableSlots.length) {
    const err = new Error(
      `Cannot allocate ${interns.length} interns. Only ${availableSlots.length} slots are currently available in the 50-slot pool.`
    )
    err.statusCode = 409
    throw err
  }

  // 2. Validate email uniqueness within incoming batch & against active intern slots
  const seenEmails = new Set()
  const duplicateEmailsInBatch = []
  for (const item of interns) {
    const email = String(item.internEmail || item.email || '').trim().toLowerCase()
    if (!email) continue
    if (seenEmails.has(email)) duplicateEmailsInBatch.push(email)
    seenEmails.add(email)
  }
  if (duplicateEmailsInBatch.length > 0) {
    const err = new Error(`Duplicate emails found in upload: ${duplicateEmailsInBatch.join(', ')}`)
    err.statusCode = 400
    throw err
  }

  const activeEmailConflicts = await findActiveInternEmailConflicts(prisma, [...seenEmails], {
    poolUsers: users,
    nowMs: now,
  })
  if (activeEmailConflicts.size > 0) {
    const conflictSummary = [...activeEmailConflicts.values()]
      .map(c => `${c.internEmail} (${c.internCode})`)
      .join(', ')
    const err = new Error(`Email(s) already actively assigned to intern slots: ${conflictSummary}`)
    err.statusCode = 409
    throw err
  }

  // 3. Resolve fallback team (supports mocked prisma without findMany)
  let fallbackTeam = defaultTeamLeaderId ? matchTeamByRef(teams, defaultTeamLeaderId) : null
  if (!fallbackTeam && defaultTeamLeaderId && prisma.team?.findFirst) {
    fallbackTeam = await prisma.team.findFirst({
      where: { teamLeaderId: defaultTeamLeaderId },
      include: {
        teamLeader: {
          select: {
            id: true, name: true, email: true, role: true, designation: true, specialization: true,
            employeeProfile: { select: { department: true } },
          },
        },
      },
    }).catch(() => null)
  }
  if (!fallbackTeam && teams.length === 0 && prisma.team?.findFirst) {
    fallbackTeam = await prisma.team.findFirst().catch(() => null)
  }

  const allocatedAt = new Date()
  const expiresAt = new Date(allocatedAt.getTime() + ASSIGNMENT_DURATION_DAYS * 24 * 60 * 60 * 1000)

  // Pre-generate temporary passwords and compute bcrypt hashes concurrently outside the transaction
  // This removes heavy CPU load from holding open the database transaction
  const preparedInterns = await Promise.all(
    interns.map(async (item, i) => {
      const internName = String(item.internName || item.name || '').trim()
      const internEmail = String(item.internEmail || item.email || '').trim().toLowerCase()
      if (!internName || !internEmail) {
        throw new Error(`Row ${i + 1}: Name and Email are required.`)
      }

      const parsedRowRole = parseExplicitInternRole(item.internRole || item.role || item.track || item.crmDepartment)
      if (parsedRowRole === 'INVALID') {
        const err = new Error(`Row ${i + 1}: Invalid Role "${item.internRole || item.role}" (must be Sales or Lead Gen).`)
        err.statusCode = 400
        throw err
      }

      const rawTL = String(item.teamLeaderId || item.teamLeader || item.teamLeaderName || item.teamLeaderEmail || '').trim()
      let rowTeam = rawTL && teams.length > 0 ? matchTeamByRef(teams, rawTL) : null
      if (rawTL && teams.length > 0 && (!rowTeam || rowTeam.teamLeader?.isActive === false)) {
        const err = new Error(`Row ${i + 1}: Team Leader "${rawTL}" not found or inactive.`)
        err.statusCode = 400
        throw err
      }

      const rowTrack = resolveInternTrack({
        internRole: parsedRowRole || defaultInternRole,
        team: rowTeam || fallbackTeam,
        teamLeader: (rowTeam || fallbackTeam)?.teamLeader,
      })

      if (!rowTeam) {
        if (fallbackTeam && (!parsedRowRole || isTeamLeadGen(fallbackTeam) === rowTrack.isLeadGen)) {
          rowTeam = fallbackTeam
        } else {
          rowTeam = findDefaultTeamForTrack(teams, rowTrack.isLeadGen) || fallbackTeam
        }
      }

      const tempPassword = generateTemporaryPassword()
      const passwordHash = await bcrypt.hash(tempPassword, 10)
      return {
        item,
        internName,
        internEmail,
        rowTeam,
        rowTrack,
        tempPassword,
        passwordHash,
      }
    })
  )

  const targetSlotIds = availableSlots.slice(0, interns.length).map(s => s.id)

  // 4. Perform atomic bulk generation inside transaction with extended timeout (60s)
  const results = await prisma.$transaction(async (tx) => {
    // Single batch update to complete previous active assignments for targeted slots
    await tx.internAssignment.updateMany({
      where: { userId: { in: targetSlotIds }, status: 'ACTIVE' },
      data: { status: 'COMPLETED' },
    })

    const allocated = []

    for (let i = 0; i < preparedInterns.length; i++) {
      const { item, internName, internEmail, rowTeam, rowTrack, tempPassword, passwordHash } = preparedInterns[i]
      const slot = availableSlots[i]
      const internMobile = item.internPhone || item.internMobile || item.phone || item.mobile || null
      const collegeName = item.collegeName || item.college || 'Unspecified'
      const department = item.department || null
      const systemEmail = getSystemEmailForCode(slot.internCode)
      const resolvedTeamLeaderId = rowTeam?.teamLeaderId || rowTeam?.teamLeader?.id || item.teamLeaderId || defaultTeamLeaderId || slot.id

      // Create new assignment
      const assignment = await tx.internAssignment.create({
        data: {
          userId: slot.id,
          internCode: slot.internCode,
          internName,
          internEmail,
          internMobile: internMobile ? String(internMobile).trim() : null,
          collegeName: collegeName ? String(collegeName).trim() : null,
          department: department ? String(department).trim() : null,
          teamLeaderId: resolvedTeamLeaderId,
          teamId: rowTeam ? rowTeam.id : null,
          status: 'ACTIVE',
          allocatedAt,
          expiresAt,
        },
      })

      // Update slot user
      await tx.user.update({
        where: { id: slot.id },
        data: {
          email: systemEmail,
          name: `${internName} (${slot.internCode})`,
          teamId: rowTeam ? rowTeam.id : null,
          isActive: true,
          mustChangePassword: true,
          passwordHash,
          activeSessionId: null,
          designation: rowTrack.designation,
          specialization: collegeName && collegeName !== 'Unspecified'
            ? `${rowTrack.specializationPrefix} - ${collegeName}`
            : rowTrack.defaultSpecialization,
        },
      })

      allocated.push({
        id: slot.id,
        assignmentId: assignment.id,
        internCode: slot.internCode,
        loginEmail: systemEmail,
        systemEmail,
        temporaryPassword: tempPassword,
        internName,
        internEmail,
        internMobile: internMobile ? String(internMobile).trim() : '',
        college: collegeName,
        internRole: rowTrack.track,
        internRoleLabel: rowTrack.label,
        isLeadGen: rowTrack.isLeadGen,
        teamId: rowTeam ? rowTeam.id : null,
        teamName: rowTeam?.name || null,
        teamLeaderId: resolvedTeamLeaderId,
        teamLeaderName: rowTeam?.teamLeader?.name || null,
        allocatedAt,
        expiresAt,
        validityDays: ASSIGNMENT_DURATION_DAYS,
      })
    }

    return allocated
  }, {
    maxWait: 20000,
    timeout: 60000,
  })

  // 5. Dispatch welcome emails to all allocated interns asynchronously
  try {
    const { sendInternWelcomeEmail } = require('./email-service')
    const emailPromises = results.map(async (c) => {
      try {
        const mailRes = await sendInternWelcomeEmail({
          toEmail: c.internEmail,
          internName: c.internName,
          internCode: c.internCode,
          loginEmail: c.loginEmail || c.systemEmail,
          temporaryPassword: c.temporaryPassword,
          expiresAt: c.expiresAt,
          validityDays: c.validityDays,
          teamLeaderName: c.teamLeaderName || null,
          collegeName: c.college,
          internRole: c.internRole,
        })
        c.emailDelivery = { sent: Boolean(mailRes.success), message: mailRes.message || mailRes.error, mock: Boolean(mailRes.mock) }
      } catch (mErr) {
        c.emailDelivery = { sent: false, message: mErr.message }
      }
    })
    await Promise.allSettled(emailPromises)
  } catch (bulkMailErr) {
    console.error('[bulkAllocate] Bulk welcome email dispatch error:', bulkMailErr.message)
  }

  // 6. Record batch summary in CrmAuditLog (non-blocking; temp password encrypted with AES-256-GCM)
  if (prisma?.crmAuditLog?.create) {
    try {
      const cleanFileName = fileName ? String(fileName).trim() : null
      const meta = {
        fileName: cleanFileName,
        allocatedCount: results.length,
        allocatedAt: allocatedAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        slotCodes: results.map(r => r.internCode),
        rows: results.map(r => ({
          internCode: r.internCode,
          loginEmail: r.loginEmail || r.systemEmail,
          encryptedPassword: encryptBatchPassword(r.temporaryPassword),
          internName: r.internName,
          internEmail: r.internEmail,
          internMobile: r.internMobile || '',
          college: r.college || '',
          internRole: r.internRole,
          internRoleLabel: r.internRoleLabel,
          isLeadGen: Boolean(r.isLeadGen),
          teamLeaderName: r.teamLeaderName || '',
          teamName: r.teamName || '',
          allocatedAt: r.allocatedAt,
          expiresAt: r.expiresAt,
        })),
      }
      await prisma.crmAuditLog.create({
        data: {
          id: `bulk-${crypto.randomUUID()}`,
          action: 'INTERN_BULK_ALLOCATE',
          entityType: 'INTERN_POOL_BATCH',
          entityId: allocatedAt.toISOString(),
          actorId: actor?.id || null,
          actorName: actor?.name || actor?.email || null,
          actorRole: actor?.role ? String(actor.role).toUpperCase() : null,
          reason: cleanFileName,
          metadata: JSON.stringify(meta),
        },
      })
    } catch (auditErr) {
      console.warn('[bulkAllocate] Audit batch log skipped:', auditErr.message)
    }
  }

  return {
    success: true,
    allocatedCount: results.length,
    credentials: results,
    message: `Successfully allocated ${results.length} intern credentials for ${ASSIGNMENT_DURATION_DAYS} days.`,
  }
}

/**
 * Retrieve the last N bulk upload Excel batches (from CrmAuditLog + grouped InternAssignment batches)
 */
async function getBulkUploadHistory(prisma, { limit = 5 } = {}) {
  const safeLimit = Math.min(20, Math.max(1, Number(limit) || 5))
  const batches = []
  const seenAllocatedAt = new Set()

  // 1. Read logged bulk uploads from CrmAuditLog (includes original filename & uploader)
  if (prisma?.crmAuditLog?.findMany) {
    try {
      const logs = await prisma.crmAuditLog.findMany({
        where: { action: 'INTERN_BULK_ALLOCATE' },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
      })
      for (const log of logs) {
        let meta = {}
        try {
          meta = log.metadata ? JSON.parse(log.metadata) : {}
        } catch {
          meta = {}
        }
        const allocIso = meta.allocatedAt || log.entityId || new Date(log.createdAt).toISOString()
        const rows = Array.isArray(meta.rows) ? meta.rows : []
        const slotCodes = rows.length > 0
          ? rows.map(r => r.internCode).filter(Boolean).sort()
          : (Array.isArray(meta.slotCodes) ? [...meta.slotCodes].sort() : [])
        seenAllocatedAt.add(allocIso)
        batches.push({
          id: log.id,
          source: 'audit_log',
          fileName: meta.fileName || log.reason || 'Bulk Upload Spreadsheet',
          uploadedBy: log.actorName || null,
          uploadedByRole: log.actorRole || null,
          allocatedAt: allocIso,
          expiresAt: meta.expiresAt || null,
          count: meta.allocatedCount || rows.length || slotCodes.length,
          slotRange: slotCodes.length > 0
            ? (slotCodes.length === 1 ? slotCodes[0] : `${slotCodes[0]} – ${slotCodes[slotCodes.length - 1]}`)
            : '—',
          rows,
        })
      }
    } catch (err) {
      console.warn('[intern-pool] CrmAuditLog bulk history lookup skipped:', err.message)
    }
  }

  // 2. Backfill / supplement with multi-row InternAssignment batches grouped by exact allocatedAt
  if (batches.length < safeLimit && prisma?.internAssignment?.findMany) {
    try {
      const recentAssignments = await prisma.internAssignment.findMany({
        orderBy: { allocatedAt: 'desc' },
        take: 250,
        include: {
          user: { select: { email: true, designation: true, specialization: true } },
          team: {
            select: {
              name: true,
              teamLeader: { select: { name: true } },
            },
          },
        },
      })

      const grouped = new Map()
      for (const a of recentAssignments) {
        const key = new Date(a.allocatedAt).toISOString()
        if (!grouped.has(key)) grouped.set(key, [])
        grouped.get(key).push(a)
      }

      for (const [allocIso, list] of grouped.entries()) {
        if (batches.length >= safeLimit) break
        if (seenAllocatedAt.has(allocIso)) continue
        // Multi-row bulk uploads share exact transaction allocatedAt; skip single manual allocations
        if (list.length < 2) continue

        const sorted = [...list].sort((x, y) => String(x.internCode).localeCompare(String(y.internCode)))
        const rows = sorted.map(a => {
          const isLeadGen = Boolean(
            a.user?.designation?.toLowerCase().includes('lead gen') ||
            a.user?.specialization?.toLowerCase().includes('lead gen') ||
            a.team?.name?.toLowerCase().includes('lead gen')
          )
          return {
            internCode: a.internCode,
            loginEmail: a.user?.email || getSystemEmailForCode(a.internCode),
            internName: a.internName,
            internEmail: a.internEmail,
            internMobile: a.internMobile || '',
            college: a.collegeName || '',
            department: a.department || '',
            internRole: isLeadGen ? 'LEAD_GEN' : 'SALES',
            internRoleLabel: isLeadGen ? 'Lead Gen Trainee' : 'Sales Trainee',
            isLeadGen,
            teamLeaderName: a.team?.teamLeader?.name || '',
            teamName: a.team?.name || '',
            status: a.status,
            allocatedAt: a.allocatedAt,
            expiresAt: a.expiresAt,
          }
        })
        seenAllocatedAt.add(allocIso)
        batches.push({
          id: `batch-${allocIso}`,
          source: 'assignment_batch',
          fileName: `Excel Batch (${new Date(allocIso).toLocaleDateString()})`,
          uploadedBy: null,
          uploadedByRole: null,
          allocatedAt: allocIso,
          expiresAt: sorted[0]?.expiresAt || null,
          count: rows.length,
          slotRange: `${sorted[0].internCode} – ${sorted[sorted.length - 1].internCode}`,
          rows,
        })
      }
    } catch (err) {
      console.warn('[intern-pool] Assignment batch backfill skipped:', err.message)
    }
  }

  batches.sort((a, b) => new Date(b.allocatedAt).getTime() - new Date(a.allocatedAt).getTime())
  const sliced = batches.slice(0, safeLimit)

  // Fetch live slot status so temporary passwords are only decrypted while first login is pending
  const allCodes = Array.from(new Set(sliced.flatMap(b => (b.rows || []).map(r => r.internCode).filter(Boolean))))
  const slotMap = new Map()
  if (allCodes.length > 0 && prisma?.user?.findMany) {
    try {
      const slotUsers = await prisma.user.findMany({
        where: { isTemporary: true, internCode: { in: allCodes } },
        select: {
          internCode: true,
          isActive: true,
          mustChangePassword: true,
          internAssignments: {
            orderBy: { allocatedAt: 'desc' },
            take: 1,
            select: { allocatedAt: true, status: true },
          },
        },
      })
      for (const u of slotUsers || []) {
        slotMap.set(u.internCode, u)
      }
    } catch {
      // ignore slot lookup failure
    }
  }

  for (const batch of sliced) {
    const batchTs = new Date(batch.allocatedAt).getTime()
    batch.rows = (batch.rows || []).map(row => {
      const { encryptedPassword, ...cleanRow } = row
      if (batch.source !== 'audit_log') {
        return {
          ...cleanRow,
          temporaryPassword: null,
          passwordStatus: 'Not stored (legacy batch)',
        }
      }

      const slotUser = slotMap.get(cleanRow.internCode)
      if (!slotUser) {
        const decrypted = decryptBatchPassword(encryptedPassword)
        return {
          ...cleanRow,
          temporaryPassword: decrypted,
          passwordStatus: decrypted ? 'Active (first login pending)' : 'Not stored',
        }
      }

      const latestAsgn = slotUser.internAssignments?.[0]
      const latestTs = latestAsgn ? new Date(latestAsgn.allocatedAt).getTime() : 0
      const sameAssignment = Boolean(latestAsgn && Math.abs(latestTs - batchTs) < 5000)

      if (!sameAssignment || latestAsgn.status === 'COMPLETED') {
        return { ...cleanRow, temporaryPassword: null, passwordStatus: 'Slot reclaimed / reassigned' }
      }
      if (latestAsgn.status === 'REVOKED' || !slotUser.isActive) {
        return { ...cleanRow, temporaryPassword: null, passwordStatus: 'Revoked / inactive' }
      }
      if (!slotUser.mustChangePassword) {
        return { ...cleanRow, temporaryPassword: null, passwordStatus: 'Changed by trainee' }
      }

      const decrypted = decryptBatchPassword(encryptedPassword)
      return {
        ...cleanRow,
        temporaryPassword: decrypted,
        passwordStatus: decrypted ? 'Active (first login pending)' : 'Not stored',
      }
    })
  }

  return {
    success: true,
    batches: sliced,
    totalReturned: sliced.length,
  }
}

/**
 * Reclaim a credential after expiry or assignment completion
 */
async function reclaimCredential(prisma, credentialId) {
  const credential = prisma.user.findFirst
    ? await prisma.user.findFirst({
        where: {
          OR: [
            { id: credentialId },
            { internCode: credentialId },
          ],
        },
        include: {
          internAssignments: {
            orderBy: { allocatedAt: 'desc' },
            take: 1,
          },
        },
      })
    : await prisma.user.findUnique({
        where: { id: credentialId },
        include: {
          internAssignments: {
            orderBy: { allocatedAt: 'desc' },
            take: 1,
          },
        },
      })

  if (!credential || !credential.isTemporary) {
    const err = new Error('Intern credential not found')
    err.statusCode = 404
    throw err
  }

  const latestAssignment = credential.internAssignments[0] || null

  await prisma.$transaction(async (tx) => {
    // 1. Mark latest non-completed assignment as COMPLETED
    if (latestAssignment && latestAssignment.status !== 'COMPLETED') {
      await tx.internAssignment.update({
        where: { id: latestAssignment.id },
        data: {
          status: 'COMPLETED',
          reclaimedAt: new Date(),
        },
      })

      // 2. Explicitly detach/reassign unfinished open leads back to Team Leader triage
      // Preserves historical CONVERTED and LOST leads attributed to this assignment
      if (latestAssignment.teamLeaderId) {
        await tx.lead.updateMany({
          where: {
            assignedToId: credential.id,
            internAssignmentId: latestAssignment.id,
            status: { in: ['NEW', 'CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED'] },
          },
          data: {
            assignedToId: latestAssignment.teamLeaderId, // Returned to team leader
            internAssignmentId: null,
          },
        })
      }
    }

    // 3. Rotate password to locked state, deactivate user, and reset slot defaults
    const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)
    await tx.user.update({
      where: { id: credential.id },
      data: buildResetSlotUserData(credential.internCode, lockedHash),
    })
  }, {
    maxWait: 20000,
    timeout: 60000,
  })

  return {
    success: true,
    internCode: credential.internCode,
    message: `Credential ${credential.internCode} reclaimed successfully. Available for next allocation.`,
  }
}

/**
 * Revoke intern access immediately
 */
async function revokeAssignment(prisma, assignmentId, reason) {
  const assignment = await prisma.internAssignment.findUnique({
    where: { id: assignmentId },
    include: { user: true },
  })

  if (!assignment) {
    const err = new Error('Assignment not found')
    err.statusCode = 404
    throw err
  }

  await prisma.$transaction(async (tx) => {
    // 1. Mark assignment REVOKED
    await tx.internAssignment.update({
      where: { id: assignmentId },
      data: {
        status: 'REVOKED',
        revokedAt: new Date(),
        revokedReason: reason ? String(reason).trim() : 'Revoked by administrator',
      },
    })

    // 2. Immediately lock user, terminate sessions, and reset email back to template
    const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)
    await tx.user.update({
      where: { id: assignment.userId },
      data: {
        name: `Intern Slot ${assignment.internCode}`,
        email: getSystemEmailForCode(assignment.internCode),
        isActive: false,
        activeSessionId: null,
        passwordHash: lockedHash,
      },
    })
  }, {
    maxWait: 20000,
    timeout: 60000,
  })

  return {
    success: true,
    message: `Access for ${assignment.internName} (${assignment.internCode}) revoked immediately.`,
  }
}

/**
 * Bulk Revoke assignments for multiple slots
 */
async function bulkRevokeAssignments(prisma, { assignmentIds = [], internCodes = [], credentialIds = [], reason = '' }) {
  let targetAssignmentIds = Array.isArray(assignmentIds) ? [...assignmentIds] : []

  if (targetAssignmentIds.length === 0 && ((Array.isArray(internCodes) && internCodes.length > 0) || (Array.isArray(credentialIds) && credentialIds.length > 0))) {
    const users = await prisma.user.findMany({
      where: {
        isTemporary: true,
        OR: [
          ...(internCodes.length > 0 ? [{ internCode: { in: internCodes } }] : []),
          ...(credentialIds.length > 0 ? [{ id: { in: credentialIds } }] : []),
        ],
      },
      include: {
        internAssignments: {
          where: { status: 'ACTIVE' },
          orderBy: { allocatedAt: 'desc' },
          take: 1,
        },
      },
    })

    targetAssignmentIds = users
      .map(u => u.internAssignments[0]?.id)
      .filter(Boolean)
  }

  if (targetAssignmentIds.length === 0) {
    return {
      success: true,
      count: 0,
      revokedCodes: [],
      message: 'No active assignments found to revoke',
    }
  }

  const assignments = await prisma.internAssignment.findMany({
    where: { id: { in: targetAssignmentIds } },
    include: { user: true },
  })

  const revokedCodes = []
  const revokedReason = reason ? String(reason).trim() : 'Bulk revoked by administrator'

  for (const asgn of assignments) {
    await prisma.$transaction(async (tx) => {
      await tx.internAssignment.update({
        where: { id: asgn.id },
        data: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedReason,
        },
      })

      const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)
      await tx.user.update({
        where: { id: asgn.userId },
        data: {
          name: `Intern Slot ${asgn.internCode}`,
          email: getSystemEmailForCode(asgn.internCode),
          isActive: false,
          activeSessionId: null,
          passwordHash: lockedHash,
        },
      })
    }, {
      maxWait: 20000,
      timeout: 60000,
    })
    revokedCodes.push(asgn.internCode)
  }

  return {
    success: true,
    count: revokedCodes.length,
    revokedCodes,
    message: `Successfully revoked access for ${revokedCodes.length} intern(s): ${revokedCodes.join(', ')}`,
  }
}

/**
 * Bulk Reclaim credentials for multiple slots (resets to AVAILABLE)
 */
async function bulkReclaimCredentials(prisma, { credentialIds = [], internCodes = [], reason = '' }) {
  const users = await prisma.user.findMany({
    where: {
      isTemporary: true,
      OR: [
        ...(Array.isArray(internCodes) && internCodes.length > 0 ? [{ internCode: { in: internCodes } }] : []),
        ...(Array.isArray(credentialIds) && credentialIds.length > 0 ? [{ id: { in: credentialIds } }] : []),
      ],
    },
    select: { id: true, internCode: true },
  })

  const reclaimedCodes = []
  for (const u of users) {
    try {
      await reclaimCredential(prisma, u.id)
      reclaimedCodes.push(u.internCode)
    } catch (err) {
      console.warn(`[bulkReclaimCredentials] Failed to reclaim ${u.internCode}:`, err.message)
    }
  }

  return {
    success: true,
    count: reclaimedCodes.length,
    reclaimedCodes,
    message: `Successfully reclaimed ${reclaimedCodes.length} slot(s) for reuse: ${reclaimedCodes.join(', ')}`,
  }
}

/**
 * Extend an active intern's validity
 */
async function extendAssignment(prisma, assignmentId, additionalDays) {
  const days = Math.max(1, parseInt(additionalDays, 10) || 7)

  const assignment = await prisma.internAssignment.findUnique({
    where: { id: assignmentId },
  })

  if (!assignment || assignment.status === 'REVOKED') {
    const err = new Error('Cannot extend a revoked or non-existent assignment')
    err.statusCode = 400
    throw err
  }

  const baseTime = Math.max(Date.now(), new Date(assignment.expiresAt).getTime())
  const newExpiresAt = new Date(baseTime + days * 24 * 60 * 60 * 1000)

  await prisma.$transaction(async (tx) => {
    await tx.internAssignment.update({
      where: { id: assignmentId },
      data: {
        status: 'ACTIVE',
        expiresAt: newExpiresAt,
      },
    })

    await tx.user.update({
      where: { id: assignment.userId },
      data: { isActive: true },
    })
  }, {
    maxWait: 20000,
    timeout: 60000,
  })

  return {
    success: true,
    message: `Extended access by ${days} days until ${newExpiresAt.toISOString()}`,
    assignmentCode: assignment.internCode,
    expiresAt: newExpiresAt,
    newExpiresAt,
    daysAdded: days,
  }
}

/**
 * Reset password for an active intern
 */
async function resetInternPassword(prisma, credentialId) {
  const credential = await prisma.user.findUnique({
    where: { id: credentialId },
    include: {
      internAssignments: { where: { status: 'ACTIVE' } },
    },
  })

  if (!credential || !credential.isTemporary) {
    const err = new Error('Intern credential not found')
    err.statusCode = 404
    throw err
  }

  const tempPassword = generateTemporaryPassword()
  const passwordHash = await bcrypt.hash(tempPassword, 10)

  await prisma.user.update({
    where: { id: credential.id },
    data: {
      passwordHash,
      mustChangePassword: true,
      activeSessionId: null, // Clear active session to force re-login
    },
  })

  // Dispatch email with new temporary credentials if actively assigned
  const activeAssignment = credential.internAssignments?.[0]
  if (activeAssignment && activeAssignment.internEmail) {
    try {
      const { sendInternWelcomeEmail } = require('./email-service')
      await sendInternWelcomeEmail({
        toEmail: activeAssignment.internEmail,
        internName: activeAssignment.internName,
        internCode: credential.internCode,
        loginEmail: getSystemEmailForCode(credential.internCode),
        temporaryPassword: tempPassword,
        expiresAt: activeAssignment.expiresAt,
      })
    } catch (e) {
      console.warn('[resetInternPassword] Failed to email new temporary password:', e.message)
    }
  }

  return {
    success: true,
    internCode: credential.internCode,
    message: `Password reset successfully for ${credential.internCode}`,
    tempPassword,
    temporaryPassword: tempPassword,
  }
}

/**
 * View assignment history for a credential
 */
async function getAssignmentHistory(prisma, credentialId) {
  const assignments = await prisma.internAssignment.findMany({
    where: { userId: credentialId },
    include: {
      team: { select: { id: true, name: true, teamLeader: { select: { id: true, name: true } } } },
    },
    orderBy: { allocatedAt: 'desc' },
  })

  return { success: true, history: assignments }
}

/**
 * Get live access status for logged-in intern
 */
async function getInternAccessStatus(prisma, userId) {
  if (!userId || !prisma || typeof prisma.user?.findUnique !== 'function') {
    return { isTemporary: false }
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      internAssignments: {
        orderBy: { allocatedAt: 'desc' },
        take: 1,
      },
    },
  })

  if (!user || !user.isTemporary) {
    return { isTemporary: false }
  }

  const assignment = user.internAssignments[0]
  if (!assignment) {
    return { isTemporary: true, isExpired: true, message: 'No assignment found' }
  }

  const now = Date.now()
  const expTime = new Date(assignment.expiresAt).getTime()
  const diff = expTime - now
  const isExpired = diff <= 0 || assignment.status === 'EXPIRED' || assignment.status === 'REVOKED'

  const remainingHours = Math.max(0, Math.floor(diff / (1000 * 60 * 60)))
  const remainingDays = Math.floor(remainingHours / 24)
  const hoursLeft = remainingHours % 24

  return {
    isTemporary: true,
    internCode: user.internCode,
    internName: assignment.internName,
    collegeName: assignment.collegeName,
    department: assignment.department,
    accountStatus: assignment.status,
    allocatedAt: assignment.allocatedAt,
    accessExpiresAt: assignment.expiresAt,
    remainingDays,
    remainingHours,
    formattedRemaining: `${remainingDays}d ${hoursLeft}h`,
    isExpired,
  }
}

/**
 * Convert an intern into a permanent full-time employee.
 * 1. Validates unique email and mobile.
 * 2. Generates initial temporary credentials.
 * 3. Creates permanent User record (isTemporary: false, role: SALES_MEMBER or specified).
 * 4. Creates EmployeeProfile with department, base salary, and employment details.
 * 5. Optionally re-assigns active open leads to the newly created employee.
 * 6. Marks the InternAssignment as COMPLETED.
 * 7. Immediately releases and resets the intern pool slot (INT-xxx) back to AVAILABLE.
 * 8. Dispatches employee onboarding/credentials email.
 */
async function convertInternToEmployee(prisma, {
  assignmentId = null,
  credentialId = null,
  internCode = null,
  employeeData = {},
  transferLeads = true,
}) {
  // 1. Resolve assignment
  let assignment = null
  if (assignmentId && prisma.internAssignment?.findUnique) {
    assignment = await prisma.internAssignment.findUnique({
      where: { id: assignmentId },
      include: { user: true, team: true },
    })
  }

  if (!assignment && (credentialId || internCode)) {
    const cred = prisma.user?.findFirst
      ? await prisma.user.findFirst({
          where: {
            OR: [
              ...(credentialId ? [{ id: credentialId }] : []),
              ...(internCode ? [{ internCode }] : []),
            ],
          },
          include: {
            internAssignments: {
              orderBy: { allocatedAt: 'desc' },
              take: 1,
              include: { team: true },
            },
          },
        })
      : null
    assignment = cred?.internAssignments?.[0] || null
    if (assignment && !assignment.user) {
      assignment.user = cred
    }
  }

  // Fallback for mock environments
  if (!assignment && assignmentId && prisma.internAssignment?.findFirst) {
    assignment = await prisma.internAssignment.findFirst({
      where: { id: assignmentId },
      include: { user: true, team: true },
    })
  }

  if (!assignment) {
    const err = new Error('Intern assignment not found for conversion.')
    err.statusCode = 404
    throw err
  }

  const poolUser = assignment.user || (prisma.user?.findUnique ? await prisma.user.findUnique({ where: { id: assignment.userId } }) : null)
  if (!poolUser || !poolUser.isTemporary) {
    const err = new Error('Associated credential is not a temporary intern slot.')
    err.statusCode = 400
    throw err
  }

  // 2. Prepare & validate employee details
  const name = String(employeeData.name || assignment.internName || '').trim()
  if (!name) {
    const err = new Error('Employee name is required.')
    err.statusCode = 400
    err.field = 'name'
    err.fieldErrors = { name: err.message }
    throw err
  }

  const email = (employeeData.email !== undefined ? String(employeeData.email) : String(assignment.internEmail || '')).trim().toLowerCase()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const err = new Error('A valid employee email address is required.')
    err.statusCode = 400
    err.field = 'email'
    err.fieldErrors = { email: err.message }
    throw err
  }

  // Check if an existing active user already uses this email
  if (prisma.user?.findUnique) {
    const existingUserWithEmail = await prisma.user.findUnique({ where: { email } })
    if (existingUserWithEmail && existingUserWithEmail.id !== poolUser.id) {
      const err = new Error(`An account with email "${email}" already exists. Please choose a different work email.`)
      err.statusCode = 409
      err.field = 'email'
      err.fieldErrors = { email: err.message }
      throw err
    }
  }

  const rawPhone = String(employeeData.mobile || employeeData.phone || assignment.internMobile || '').replace(/\D/g, '')
  if (!rawPhone || rawPhone.length < 10) {
    const err = new Error('A valid 10-digit mobile number is mandatory.')
    err.statusCode = 400
    err.field = 'mobile'
    err.fieldErrors = { mobile: err.message }
    throw err
  }
  const mobile = rawPhone.slice(-10)

  // Check if an existing user already uses this mobile
  if (prisma.user?.findUnique) {
    const existingUserWithMobile = await prisma.user.findUnique({ where: { mobile } })
    if (existingUserWithMobile) {
      const err = new Error(`An account with mobile number "${mobile}" already exists in the system. Please use a unique contact number.`)
      err.statusCode = 409
      err.field = 'mobile'
      err.fieldErrors = { mobile: err.message }
      throw err
    }
  }

  const rawRole = String(employeeData.role || 'SALES_MEMBER').trim().toUpperCase()
  const isLeadGenEmp = rawRole === 'LEAD_GEN_EMPLOYEE'
  const isLeadGenTl = rawRole === 'LEAD_GEN_TEAM_LEADER'
  const role = isLeadGenEmp || rawRole === 'EMPLOYEE'
    ? 'SALES_MEMBER'
    : isLeadGenTl
      ? 'TEAM_LEADER'
      : rawRole
  const designation = employeeData.designation || (
    isLeadGenTl ? 'Lead Gen Team Leader'
      : isLeadGenEmp ? 'Lead Gen Specialist'
        : 'Inside Sales Specialist'
  )
  const department = employeeData.department || (
    (isLeadGenEmp || isLeadGenTl) ? 'Lead Generation' : (assignment.department || 'Sales')
  )
  const specialization = employeeData.specialization || designation || department
  const employeeId = String(employeeData.employeeId || `ADY${Date.now().toString().slice(-6)}`).trim()

  const joiningDate = employeeData.joiningDate ? new Date(employeeData.joiningDate) : new Date()
  const baseSalary = typeof employeeData.baseSalary !== 'undefined' && employeeData.baseSalary !== '' ? Number(employeeData.baseSalary) : 0
  const employmentType = employeeData.employmentType || 'FULL_TIME'

  // Resolve team (Team Leaders get their own leadingTeam inside the transaction)
  const isPromotedTeamLeader = role === 'TEAM_LEADER'
  let teamId = isPromotedTeamLeader ? null : (employeeData.teamId || assignment.teamId || null)
  if (!isPromotedTeamLeader && !teamId && assignment.teamLeaderId && prisma.team?.findFirst) {
    const tlTeam = await prisma.team.findFirst({ where: { teamLeaderId: assignment.teamLeaderId } })
    if (tlTeam) teamId = tlTeam.id
  }

  // 3. Generate initial secure credentials
  const tempPassword = employeeData.password || generateTemporaryPassword()
  const passwordHash = await bcrypt.hash(tempPassword, 10)

  let createdUser = null

  // 4. Atomic Transaction: Create Employee, Transfer Leads, Complete Assignment, Release Slot
  const txRunner = prisma.$transaction ? prisma.$transaction.bind(prisma) : async (fn) => fn(prisma)
  await txRunner(async (tx) => {
    // A. Create permanent User record
    createdUser = await tx.user.create({
      data: {
        name,
        email,
        mobile,
        role,
        employeeId,
        designation,
        specialization,
        joiningDate,
        teamId,
        isActive: true,
        isTemporary: false,
        mustChangePassword: true,
        passwordHash,
      },
    })

    // A2. If promoted to Team Leader (Sales or Lead Gen), provision their own Team so they appear in TL directories
    if (isPromotedTeamLeader && tx.team?.create) {
      const ownTeamName = String(
        employeeData.teamName ||
        (isLeadGenTl || isLeadGenUser({ role, designation, specialization, department })
          ? `${name} - Lead Generation`
          : `${name}'s Team`)
      ).trim()
      const ownTeam = await tx.team.create({
        data: {
          id: crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(12).toString('hex'),
          name: ownTeamName,
          teamLeaderId: createdUser.id,
          updatedAt: new Date(),
        },
      })
      teamId = ownTeam.id
      if (tx.user?.update) {
        createdUser = await tx.user.update({
          where: { id: createdUser.id },
          data: { teamId: ownTeam.id },
        })
      }
    }

    // B. Create EmployeeProfile
    if (tx.employeeProfile?.create) {
      await tx.employeeProfile.create({
        data: {
          id: crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(12).toString('hex'),
          userId: createdUser.id,
          department,
          baseSalary,
          employmentType,
          isActive: true,
          notes: `Converted from Sales Intern (Slot ${assignment.internCode}, Assignment ${assignment.id}) on ${new Date().toISOString()}`,
        },
      })
    }

    // C. Re-assign ALL internship records attributed to this assignment to the new employee
    if (transferLeads) {
      // 1. All Leads (open, converted, and lost) assigned to this intern assignment
      if (tx.lead?.updateMany) {
        await tx.lead.updateMany({
          where: {
            internAssignmentId: assignment.id,
            assignedToId: poolUser.id,
          },
          data: {
            assignedToId: createdUser.id,
          },
        })

        // Re-attribute Lead Gen Google Form / referral leads from INT-xxx to the new Employee ID
        const isLeadGenConversion =
          isLeadGenEmp ||
          isLeadGenTl ||
          isLeadGenUser({ role, designation, specialization, department }) ||
          isLeadGenUser({
            designation: poolUser.designation,
            specialization: poolUser.specialization,
            department: assignment.department,
          })
        if (isLeadGenConversion && assignment.internCode) {
          await tx.lead.updateMany({
            where: {
              internAssignmentId: assignment.id,
              referralCode: assignment.internCode,
            },
            data: {
              referralCode: employeeId,
            },
          })
        }
      }

      // 2. Enrollments, Sales, and Payments scoped by internAssignmentId
      if (tx.enrollment?.updateMany) {
        await tx.enrollment.updateMany({
          where: {
            internAssignmentId: assignment.id,
            salespersonId: poolUser.id,
          },
          data: {
            salespersonId: createdUser.id,
            ...(teamId ? { teamId } : {}),
          },
        })
      }

      if (tx.sale?.updateMany) {
        await tx.sale.updateMany({
          where: {
            internAssignmentId: assignment.id,
            salespersonId: poolUser.id,
          },
          data: {
            salespersonId: createdUser.id,
            ...(teamId ? { teamId } : {}),
          },
        })
      }

      if (tx.payment?.updateMany) {
        await tx.payment.updateMany({
          where: {
            internAssignmentId: assignment.id,
            salespersonId: poolUser.id,
          },
          data: {
            salespersonId: createdUser.id,
            ...(teamId ? { teamId } : {}),
          },
        })
      }

      // 3. PaymentLinks & SaleGovernance tied to the assignment's enrollments
      if (tx.enrollment?.findMany && (tx.paymentLink?.updateMany || tx.saleGovernance?.updateMany)) {
        const assignmentEnrollments = await tx.enrollment.findMany({
          where: { internAssignmentId: assignment.id },
          select: { id: true },
        })
        const enrollmentIds = assignmentEnrollments.map(e => e.id).filter(Boolean)
        if (enrollmentIds.length > 0) {
          if (tx.paymentLink?.updateMany) {
            await tx.paymentLink.updateMany({
              where: {
                salespersonId: poolUser.id,
                enrollmentId: { in: enrollmentIds },
              },
              data: {
                salespersonId: createdUser.id,
              },
            })
          }
          if (tx.saleGovernance?.updateMany) {
            await tx.saleGovernance.updateMany({
              where: {
                salespersonId: poolUser.id,
                enrollmentId: { in: enrollmentIds },
              },
              data: {
                salespersonId: createdUser.id,
              },
            })
          }
        }
      }

      // 4. CallbackReminders for leads in this intern assignment
      if (tx.callbackReminder?.updateMany) {
        let assignmentLeadIds = []
        if (tx.lead?.findMany) {
          const assignmentLeads = await tx.lead.findMany({
            where: { internAssignmentId: assignment.id },
            select: { id: true },
          })
          assignmentLeadIds = assignmentLeads.map(l => l.id).filter(Boolean)
        }
        if (assignmentLeadIds.length > 0) {
          await tx.callbackReminder.updateMany({
            where: {
              assignedToId: poolUser.id,
              leadId: { in: assignmentLeadIds },
            },
            data: {
              assignedToId: createdUser.id,
            },
          })
        }
      }

      // 5. Attendance records from this assignment period
      if (tx.attendanceRecord?.updateMany && assignment.allocatedAt) {
        await tx.attendanceRecord.updateMany({
          where: {
            userId: poolUser.id,
            date: { gte: assignment.allocatedAt },
          },
          data: {
            userId: createdUser.id,
          },
        })
      }
    } else if (assignment.teamLeaderId && tx.lead?.updateMany) {
      await tx.lead.updateMany({
        where: {
          internAssignmentId: assignment.id,
          assignedToId: poolUser.id,
          status: { in: ['NEW', 'CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED'] },
        },
        data: {
          assignedToId: assignment.teamLeaderId,
          internAssignmentId: null,
        },
      })
    }

    // D. Mark assignment COMPLETED
    if (tx.internAssignment?.update) {
      await tx.internAssignment.update({
        where: { id: assignment.id },
        data: {
          status: 'COMPLETED',
          reclaimedAt: new Date(),
          revokedReason: `Converted to permanent employee (${employeeId})`,
        },
      })
    }

    // E. Reset the reusable intern slot INT-xxx back to AVAILABLE
    const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)
    await tx.user.update({
      where: { id: poolUser.id },
      data: buildResetSlotUserData(poolUser.internCode, lockedHash),
    })
  }, { maxWait: 15000, timeout: 60000 })

  // 5. Send Employee Onboarding / Credentials Email
  let emailDelivery = { sent: false, mock: false }
  try {
    const { sendEmployeeConversionWelcomeEmail } = require('./email-service')
    const emailResult = await sendEmployeeConversionWelcomeEmail({
      toEmail: email,
      personalEmail: assignment.internEmail,
      employeeName: name,
      employeeId,
      loginEmail: email,
      temporaryPassword: tempPassword,
      designation,
      department,
      internCode: assignment.internCode,
    })
    emailDelivery = emailResult || { sent: true }
  } catch (err) {
    console.error(`[email-service] Failed to send conversion welcome email to ${email}:`, err.message)
    emailDelivery = { sent: false, error: err.message }
  }

  return {
    success: true,
    employee: {
      id: createdUser?.id,
      name: createdUser?.name || name,
      email: createdUser?.email || email,
      mobile: createdUser?.mobile || mobile,
      role: createdUser?.role || role,
      employeeId: createdUser?.employeeId || employeeId,
      designation: createdUser?.designation || designation,
      department,
      teamId: createdUser?.teamId || teamId,
      joiningDate: createdUser?.joiningDate || joiningDate,
      temporaryPassword: tempPassword,
    },
    releasedSlot: {
      internCode: poolUser.internCode,
      status: 'AVAILABLE',
    },
    emailDelivery,
    message: `Intern ${assignment.internName} successfully converted to Employee (${employeeId}). Slot ${poolUser.internCode} is now available for new interns.`,
  }
}

module.exports = {
  TOTAL_POOL_SIZE,
  ASSIGNMENT_DURATION_DAYS,
  generateTemporaryPassword,
  getSystemEmailForCode,
  initializePool,
  getPoolSummary,
  listPoolCredentials,
  allocateCredential,
  bulkValidateCredentials,
  bulkAllocateCredentials,
  getBulkUploadHistory,
  reclaimCredential,
  revokeAssignment,
  bulkRevokeAssignments,
  bulkReclaimCredentials,
  extendAssignment,
  resetInternPassword,
  getAssignmentHistory,
  getInternAccessStatus,
  convertInternToEmployee,
  createAdditionalSlots,
  getStandardPoolCodes,
}
