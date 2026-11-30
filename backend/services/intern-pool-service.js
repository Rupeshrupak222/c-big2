const crypto = require('crypto')
const bcrypt = require('bcryptjs')

const TOTAL_POOL_SIZE = 50
const ASSIGNMENT_DURATION_DAYS = 17
const STANDARD_POOL_CODES = Array.from({ length: TOTAL_POOL_SIZE }, (_, i) => `INT-${String(i + 1).padStart(3, '0')}`)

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

    return {
      id: u.id,
      name: u.name,
      internCode: u.internCode,
      email: u.email,
      systemEmail: u.email,
      isActive: u.isActive,
      poolStatus: status,
      computedStatus: status,
      daysRemaining: timeRemaining?.remainingDays ?? 0,
      hoursRemaining: timeRemaining?.remainingHours ?? 0,
      currentAssignment: assignment ? {
        id: assignment.id,
        assignmentCode: assignment.id,
        internName: assignment.internName,
        internEmail: assignment.internEmail,
        internPhone: assignment.internMobile,
        internMobile: assignment.internMobile,
        college: assignment.collegeName,
        collegeName: assignment.collegeName,
        department: assignment.department,
        teamLeaderId: assignment.teamLeaderId,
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
        allocatedAt: assignment.allocatedAt,
        expiresAt: assignment.expiresAt,
        status: assignment.status,
        revokedAt: assignment.revokedAt,
        revokedReason: assignment.revokedReason,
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

  // Validate team leader and their team if provided
  let team = null
  if (teamLeaderId) {
    team = await prisma.team.findFirst({
      where: { teamLeaderId },
    })
  }
  if (!team) {
    team = await prisma.team.findFirst()
  }

  // Compute 15-day expiry in UTC backend clock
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

    // 3. Update User credential record with fresh credentials & activate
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
        designation: 'Sales Intern',
        specialization: collegeName ? `Intern - ${collegeName.trim()}` : 'Inside Sales Intern',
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
      teamLeaderName: team?.teamLeader?.name || null,
      collegeName,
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
async function bulkValidateCredentials(prisma, { interns }) {
  if (!Array.isArray(interns) || interns.length === 0) {
    const err = new Error('Interns array must not be empty')
    err.statusCode = 400
    throw err
  }

  // Fetch all pool slots with latest assignment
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
  const availableSlots = users.filter(u => {
    const asgn = u.internAssignments[0]
    if (!asgn || asgn.status === 'COMPLETED') return true
    if (asgn.status === 'REVOKED') return false
    const exp = new Date(asgn.expiresAt).getTime()
    return exp <= now || asgn.status === 'EXPIRED'
  })

  // Extract all personal emails to check for DB duplicates
  const rawEmails = interns
    .map(i => String(i.internEmail || i.email || '').trim().toLowerCase())
    .filter(Boolean)

  const existingStaff = await prisma.user.findMany({
    where: { email: { in: rawEmails }, isTemporary: false },
    select: { email: true, name: true },
  })
  const staffEmailSet = new Set(existingStaff.map(s => s.email.toLowerCase()))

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

    const errors = []

    if (!name) {
      errors.push('Intern name is required')
    }

    if (!email) {
      errors.push('Personal email is required')
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('Invalid email format')
    } else if (staffEmailSet.has(email)) {
      errors.push('Email is already registered to a staff account')
    } else if (seenEmails.has(email)) {
      errors.push('Duplicate email within uploaded batch')
    } else {
      seenEmails.add(email)
    }

    if (!college) {
      errors.push('College / University is required')
    }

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
      projectedSlot,
      valid: errors.length === 0,
      errors,
      error: errors.join(', ') || null,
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
async function bulkAllocateCredentials(prisma, { interns, defaultTeamLeaderId }) {
  if (!Array.isArray(interns) || interns.length === 0) {
    const err = new Error('Interns array must not be empty')
    err.statusCode = 400
    throw err
  }

  // 1. Fetch available pool slots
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

  // 2. Validate email uniqueness within incoming batch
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

  // 3. Resolve team
  let team = null
  if (defaultTeamLeaderId) {
    team = await prisma.team.findFirst({ where: { teamLeaderId: defaultTeamLeaderId } })
  }
  if (!team) {
    team = await prisma.team.findFirst()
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
      const tempPassword = generateTemporaryPassword()
      const passwordHash = await bcrypt.hash(tempPassword, 10)
      return {
        item,
        internName,
        internEmail,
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
      const { item, internName, internEmail, tempPassword, passwordHash } = preparedInterns[i]
      const slot = availableSlots[i]
      const internMobile = item.internPhone || item.internMobile || item.phone || item.mobile || null
      const collegeName = item.collegeName || item.college || 'Unspecified'
      const department = item.department || null
      const systemEmail = getSystemEmailForCode(slot.internCode)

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
          teamLeaderId: item.teamLeaderId || (team ? team.teamLeaderId : slot.id),
          teamId: team ? team.id : null,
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
          teamId: team ? team.id : null,
          isActive: true,
          mustChangePassword: true,
          passwordHash,
          activeSessionId: null,
          designation: 'Sales Intern',
          specialization: collegeName ? `Intern - ${collegeName}` : 'Inside Sales Intern',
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
          collegeName: c.college,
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

  return {
    success: true,
    allocatedCount: results.length,
    credentials: results,
    message: `Successfully allocated ${results.length} intern credentials for ${ASSIGNMENT_DURATION_DAYS} days.`,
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

    // 3. Rotate password to locked state, deactivate user, and reset email back to pool template
    const lockedHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)
    await tx.user.update({
      where: { id: credential.id },
      data: {
        name: `Intern Slot ${credential.internCode}`,
        email: getSystemEmailForCode(credential.internCode),
        isActive: false,
        activeSessionId: null,
        mustChangePassword: false,
        passwordHash: lockedHash,
        teamId: null,
      },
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
    throw err
  }

  const email = (employeeData.email !== undefined ? String(employeeData.email) : String(assignment.internEmail || '')).trim().toLowerCase()
  if (!email || !email.includes('@')) {
    const err = new Error('A valid employee email address is required.')
    err.statusCode = 400
    throw err
  }

  // Check if an existing active user already uses this email
  if (prisma.user?.findUnique) {
    const existingUserWithEmail = await prisma.user.findUnique({ where: { email } })
    if (existingUserWithEmail && existingUserWithEmail.id !== poolUser.id) {
      const err = new Error(`A user with email "${email}" already exists. Please choose a different work email.`)
      err.statusCode = 409
      throw err
    }
  }

  const rawPhone = String(employeeData.mobile || employeeData.phone || assignment.internMobile || '').replace(/\D/g, '')
  if (!rawPhone || rawPhone.length < 10) {
    const err = new Error('A valid 10-digit mobile number is mandatory to create an employee account.')
    err.statusCode = 400
    throw err
  }
  const mobile = rawPhone.slice(-10)

  // Check if an existing user already uses this mobile
  if (prisma.user?.findUnique) {
    const existingUserWithMobile = await prisma.user.findUnique({ where: { mobile } })
    if (existingUserWithMobile) {
      const err = new Error(`A user with phone number "${mobile}" already exists in the system. Please use a unique contact number.`)
      err.statusCode = 409
      throw err
    }
  }

  const role = employeeData.role || 'SALES_MEMBER'
  const designation = employeeData.designation || 'Inside Sales Specialist'
  const department = employeeData.department || assignment.department || 'Sales'
  const specialization = employeeData.specialization || designation || department
  const employeeId = String(employeeData.employeeId || `ADY${Date.now().toString().slice(-6)}`).trim()

  const joiningDate = employeeData.joiningDate ? new Date(employeeData.joiningDate) : new Date()
  const baseSalary = typeof employeeData.baseSalary !== 'undefined' && employeeData.baseSalary !== '' ? Number(employeeData.baseSalary) : 0
  const employmentType = employeeData.employmentType || 'FULL_TIME'

  // Resolve team
  let teamId = employeeData.teamId || assignment.teamId || null
  if (!teamId && assignment.teamLeaderId && prisma.team?.findFirst) {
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

    // C. Re-assign open leads if requested
    if (tx.lead?.updateMany) {
      if (transferLeads) {
        await tx.lead.updateMany({
          where: {
            internAssignmentId: assignment.id,
            assignedToId: poolUser.id,
            status: { in: ['NEW', 'CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED'] },
          },
          data: {
            assignedToId: createdUser.id,
          },
        })
      } else if (assignment.teamLeaderId) {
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
      data: {
        name: `Intern Slot ${poolUser.internCode}`,
        email: getSystemEmailForCode(poolUser.internCode),
        isActive: false,
        activeSessionId: null,
        mustChangePassword: false,
        passwordHash: lockedHash,
        teamId: null,
      },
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
