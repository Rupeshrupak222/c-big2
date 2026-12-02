/**
 * HRMS Sync Service
 *
 * Provides API endpoints for hrms.adyapan.com to pull employee data,
 * and fires webhooks to HRMS when employee data changes in the CRM.
 *
 * Security: API Key-based authentication (shared secret between CRM & HRMS)
 */

const crypto = require('crypto')
const http = require('http')
const https = require('https')

const HRMS_SYNC_API_KEY = process.env.HRMS_SYNC_API_KEY || ''
const HRMS_WEBHOOK_URL = process.env.HRMS_WEBHOOK_URL || '' // e.g. https://hrms.adyapan.com/api/sync/employee
const HRMS_WEBHOOK_SECRET = process.env.HRMS_WEBHOOK_SECRET || ''
const HRMS_ALLOWED_IPS = (process.env.HRMS_ALLOWED_IPS || '').split(',').map(s => s.trim()).filter(Boolean)

// ── Auth ─────────────────────────────────────────────────────────────────────

// Rate limiter for HRMS sync endpoints (separate from main rate limiter)
const _hrmsSyncAttempts = new Map() // ip → { count, resetAt, blocked }
const HRMS_RATE_LIMIT_MAX = 100 // max 100 requests per minute
const HRMS_RATE_LIMIT_WINDOW = 60 * 1000
const HRMS_BLOCK_AFTER_FAILURES = 5 // block IP after 5 failed auth attempts
const HRMS_BLOCK_DURATION = 15 * 60 * 1000 // 15 minutes block

function getRequestIp(req) {
  return String(
    req.headers['x-forwarded-for']?.split(',')[0] ||
    req.socket?.remoteAddress ||
    'unknown'
  ).trim()
}

function validateHrmsSyncApiKey(req) {
  const ip = getRequestIp(req)
  const apiKey = req.headers['x-hrms-api-key'] || ''
  const now = Date.now()

  // Check if IP is blocked due to too many failed attempts
  const attempt = _hrmsSyncAttempts.get(ip)
  if (attempt?.blocked && attempt.blockedUntil > now) {
    console.warn(`[hrms-sync] BLOCKED IP ${ip} tried to access sync API (blocked until ${new Date(attempt.blockedUntil).toISOString()})`)
    const err = new Error('Too many failed attempts. Access temporarily blocked.')
    err.statusCode = 429
    throw err
  }

  // Reset block if expired
  if (attempt?.blocked && attempt.blockedUntil <= now) {
    _hrmsSyncAttempts.delete(ip)
  }

  if (!HRMS_SYNC_API_KEY) {
    const err = new Error('HRMS sync is not configured on this server (missing HRMS_SYNC_API_KEY)')
    err.statusCode = 503
    throw err
  }

  // IP whitelist check (if configured)
  if (HRMS_ALLOWED_IPS.length > 0 && !HRMS_ALLOWED_IPS.includes(ip)) {
    console.warn(`[hrms-sync] UNAUTHORIZED IP ${ip} attempted HRMS sync access`)
    const err = new Error('Access denied: IP not whitelisted')
    err.statusCode = 403
    throw err
  }

  // API key validation
  if (!apiKey || apiKey !== HRMS_SYNC_API_KEY) {
    // Track failed attempts
    const entry = _hrmsSyncAttempts.get(ip) || { failures: 0, count: 0, resetAt: now + HRMS_RATE_LIMIT_WINDOW }
    entry.failures = (entry.failures || 0) + 1
    console.warn(`[hrms-sync] FAILED AUTH from IP ${ip} (attempt ${entry.failures}/${HRMS_BLOCK_AFTER_FAILURES})`)

    if (entry.failures >= HRMS_BLOCK_AFTER_FAILURES) {
      entry.blocked = true
      entry.blockedUntil = now + HRMS_BLOCK_DURATION
      _hrmsSyncAttempts.set(ip, entry)
      console.error(`[hrms-sync] IP ${ip} BLOCKED for 15 minutes after ${HRMS_BLOCK_AFTER_FAILURES} failed auth attempts`)
      const err = new Error('Too many failed attempts. Access temporarily blocked.')
      err.statusCode = 429
      throw err
    }

    _hrmsSyncAttempts.set(ip, entry)
    const err = new Error('Invalid or missing API key')
    err.statusCode = 401
    throw err
  }

  // Successful auth — reset failure count for this IP
  if (attempt) {
    attempt.failures = 0
    _hrmsSyncAttempts.set(ip, attempt)
  }

  // Rate limiting for authenticated requests
  const rateEntry = _hrmsSyncAttempts.get(ip) || { count: 0, resetAt: now + HRMS_RATE_LIMIT_WINDOW, failures: 0 }
  if (now > rateEntry.resetAt) {
    rateEntry.count = 1
    rateEntry.resetAt = now + HRMS_RATE_LIMIT_WINDOW
  } else {
    rateEntry.count += 1
  }
  _hrmsSyncAttempts.set(ip, rateEntry)

  if (rateEntry.count > HRMS_RATE_LIMIT_MAX) {
    console.warn(`[hrms-sync] RATE LIMITED IP ${ip} (${rateEntry.count} requests/min)`)
    const err = new Error('Rate limit exceeded. Please slow down.')
    err.statusCode = 429
    throw err
  }

  // Log successful access
  console.log(`[hrms-sync] Authenticated access from IP ${ip} — ${req.method} ${req.url}`)
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function employeeFullShape(user) {
  const profile = user.employeeProfile || user.EmployeeProfile
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    mobile: user.mobile,
    employeeId: user.employeeId,
    designation: user.designation,
    specialization: user.specialization,
    joiningDate: user.joiningDate,
    role: user.role,
    isActive: user.isActive,
    avatarUrl: user.avatarUrl || null,
    teamId: user.leadingTeam?.id || user.teamId,
    teamName: user.leadingTeam?.name || user.team?.name || '',
    reportingManager: user.role === 'TEAM_LEADER' ? '' : user.team?.teamLeader?.name || '',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,

    // Profile / HR details
    department: profile?.department || user.specialization || user.designation || 'General',
    dateOfBirth: profile?.dateOfBirth || null,
    gender: profile?.gender || '',
    address: profile?.address || '',
    emergencyContactName: profile?.emergencyContactName || '',
    emergencyContactPhone: profile?.emergencyContactPhone || '',
    employmentType: profile?.employmentType || 'FULL_TIME',
    baseSalary: Number(profile?.baseSalary || 0),
    hra: Number(profile?.hra || 0),
    conveyance: Number(profile?.conveyance || 0),
    specialAllow: Number(profile?.specialAllow || 0),
    performPay: Number(profile?.performPay || 0),
    pfDeduction: Number(profile?.pfDeduction || 0),
    profTax: Number(profile?.profTax || 0),
    weekOff: profile?.weekOff || 'TUESDAY',
    bankName: profile?.bankName || '',
    bankAccountNumber: profile?.bankAccountNumber || '',
    bankIfsc: profile?.bankIfsc || '',
    panNumber: profile?.panNumber || '',
    uanNumber: profile?.uanNumber || '',
    notes: profile?.notes || '',

    // Documents
    documents: (user.EmployeeDocument || []).map(doc => ({
      id: doc.id,
      name: doc.name,
      documentType: doc.documentType,
      fileUrl: doc.fileUrl,
      issuedAt: doc.issuedAt,
      expiresAt: doc.expiresAt,
      status: doc.status,
      notes: doc.notes,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    })),

    // Attendance summary (last 30 days)
    recentAttendance: (user.AttendanceRecord || []).map(rec => ({
      date: rec.date,
      status: rec.status,
      checkIn: rec.checkIn,
      checkOut: rec.checkOut,
      workMinutes: rec.workMinutes,
      notes: rec.notes,
    })),
  }
}

// ── API Handlers ─────────────────────────────────────────────────────────────

/**
 * GET /api/hrms-sync/employees
 * Returns all employees with full details, profiles, documents
 * Query params: ?updatedSince=ISO_DATE (optional - for incremental sync)
 */
async function getHrmsSyncEmployees(prisma, req) {
  validateHrmsSyncApiKey(req)

  const url = new URL(req.url, 'http://localhost')
  const updatedSince = url.searchParams.get('updatedSince')
  const includeInactive = url.searchParams.get('includeInactive') === 'true'

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

  const where = {
    role: { in: ['HR', 'TEAM_LEADER', 'SALES_MEMBER', 'TECH_LEAD', 'TECH', 'OPERATIONAL_HEAD'] },
    ...(updatedSince ? { updatedAt: { gte: new Date(updatedSince) } } : {}),
  }

  const employees = await prisma.user.findMany({
    where,
    include: {
      employeeProfile: true,
      employeeDocuments: true,
      leadingTeam: true,
      team: { include: { teamLeader: true } },
      attendanceRecords: {
        where: { date: { gte: thirtyDaysAgo } },
        orderBy: { date: 'desc' },
      },
    },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  })

  return {
    success: true,
    syncedAt: new Date().toISOString(),
    count: employees.length,
    employees: employees.map(employeeFullShape),
  }
}

/**
 * GET /api/hrms-sync/employees/:id
 * Returns single employee full details
 */
async function getHrmsSyncEmployeeById(prisma, req, employeeId) {
  validateHrmsSyncApiKey(req)

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

  const user = await prisma.user.findUnique({
    where: { id: employeeId },
    include: {
      employeeProfile: true,
      employeeDocuments: true,
      leadingTeam: true,
      team: { include: { teamLeader: true } },
      attendanceRecords: {
        where: { date: { gte: thirtyDaysAgo } },
        orderBy: { date: 'desc' },
      },
    },
  })

  if (!user) {
    const err = new Error('Employee not found')
    err.statusCode = 404
    throw err
  }

  return {
    success: true,
    syncedAt: new Date().toISOString(),
    employee: employeeFullShape(user),
  }
}

/**
 * GET /api/hrms-sync/documents
 * Returns all employee documents (for bulk document sync)
 */
async function getHrmsSyncDocuments(prisma, req) {
  validateHrmsSyncApiKey(req)

  const url = new URL(req.url, 'http://localhost')
  const employeeId = url.searchParams.get('employeeId')

  const where = employeeId ? { userId: employeeId } : {}

  const documents = await prisma.employeeDocument.findMany({
    where,
    include: {
      User: { select: { id: true, name: true, email: true, employeeId: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return {
    success: true,
    count: documents.length,
    documents: documents.map(doc => ({
      id: doc.id,
      userId: doc.userId,
      employeeName: doc.User?.name || '',
      employeeEmail: doc.User?.email || '',
      employeeCode: doc.User?.employeeId || '',
      name: doc.name,
      documentType: doc.documentType,
      fileUrl: doc.fileUrl,
      issuedAt: doc.issuedAt,
      expiresAt: doc.expiresAt,
      status: doc.status,
      notes: doc.notes,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    })),
  }
}

/**
 * GET /api/hrms-sync/attendance
 * Returns attendance records for HRMS sync
 * Query params: ?from=YYYY-MM-DD&to=YYYY-MM-DD&employeeId=xxx
 */
async function getHrmsSyncAttendance(prisma, req) {
  validateHrmsSyncApiKey(req)

  const url = new URL(req.url, 'http://localhost')
  const fromDate = url.searchParams.get('from')
  const toDate = url.searchParams.get('to')
  const employeeId = url.searchParams.get('employeeId')

  const where = {}
  if (fromDate) where.date = { ...(where.date || {}), gte: new Date(fromDate) }
  if (toDate) where.date = { ...(where.date || {}), lte: new Date(toDate) }
  if (employeeId) where.userId = employeeId

  const records = await prisma.attendanceRecord.findMany({
    where,
    include: {
      User: { select: { id: true, name: true, email: true, employeeId: true } },
    },
    orderBy: { date: 'desc' },
    take: 5000, // Safety limit
  })

  return {
    success: true,
    count: records.length,
    attendance: records.map(rec => ({
      id: rec.id,
      userId: rec.userId,
      employeeName: rec.User?.name || '',
      employeeCode: rec.User?.employeeId || '',
      date: rec.date,
      checkIn: rec.checkIn,
      checkOut: rec.checkOut,
      status: rec.status,
      workMinutes: rec.workMinutes,
      notes: rec.notes,
    })),
  }
}

// ── Webhook: Push changes to HRMS ───────────────────────────────────────────

/**
 * Fire a webhook to HRMS when employee data changes
 * Called internally after employee create/update/deactivate
 */
async function fireHrmsWebhook(event, payload) {
  if (!HRMS_WEBHOOK_URL || !HRMS_WEBHOOK_SECRET) {
    console.log(`[hrms-sync] Webhook not configured, skipping ${event}`)
    return { skipped: true }
  }

  const body = JSON.stringify({
    event,
    timestamp: new Date().toISOString(),
    data: payload,
  })

  // Create HMAC signature for webhook verification
  const signature = crypto
    .createHmac('sha256', HRMS_WEBHOOK_SECRET)
    .update(body)
    .digest('hex')

  const urlObj = new URL(HRMS_WEBHOOK_URL)
  const isHttps = urlObj.protocol === 'https:'
  const transport = isHttps ? https : http

  const options = {
    hostname: urlObj.hostname,
    port: urlObj.port || (isHttps ? 443 : 80),
    path: urlObj.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      'X-Webhook-Signature': signature,
      'X-Webhook-Timestamp': new Date().toISOString(),
      'X-Webhook-Event': event,
    },
    timeout: 10000,
  }

  return new Promise(resolve => {
    try {
      const req = transport.request(options, res => {
        let data = ''
        res.on('data', chunk => { data += chunk })
        res.on('end', () => {
          console.log(`[hrms-sync] Webhook ${event} → ${res.statusCode}`)
          resolve({ success: res.statusCode >= 200 && res.statusCode < 300, statusCode: res.statusCode })
        })
      })

      req.on('error', err => {
        console.error(`[hrms-sync] Webhook ${event} failed:`, err.message)
        resolve({ success: false, error: err.message })
      })

      req.on('timeout', () => {
        req.destroy()
        console.error(`[hrms-sync] Webhook ${event} timed out`)
        resolve({ success: false, error: 'timeout' })
      })

      req.write(body)
      req.end()
    } catch (err) {
      console.error(`[hrms-sync] Webhook ${event} error:`, err.message)
      resolve({ success: false, error: err.message })
    }
  })
}

/**
 * Notify HRMS about employee changes
 * Call this after createEmployee, updateEmployee, deactivateEmployee in hr-service
 */
async function notifyHrmsEmployeeChange(prisma, userId, event) {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        EmployeeProfile: true,
        EmployeeDocument: true,
        leadingTeam: true,
        team: { include: { teamLeader: true } },
        AttendanceRecord: {
          where: { date: { gte: thirtyDaysAgo } },
          orderBy: { date: 'desc' },
        },
      },
    })

    if (!user) return { skipped: true, reason: 'user not found' }

    return await fireHrmsWebhook(event, employeeFullShape(user))
  } catch (err) {
    console.error(`[hrms-sync] notifyHrmsEmployeeChange failed for ${userId}:`, err.message)
    return { success: false, error: err.message }
  }
}

/**
 * GET /api/hrms-sync/employees/:id/documents
 * Returns all documents for a specific employee
 */
async function getHrmsSyncEmployeeDocuments(prisma, req, employeeId) {
  validateHrmsSyncApiKey(req)

  const user = await prisma.user.findUnique({
    where: { id: employeeId },
    select: { id: true, name: true, email: true, employeeId: true },
  })

  if (!user) {
    const err = new Error('Employee not found')
    err.statusCode = 404
    throw err
  }

  const documents = await prisma.employeeDocument.findMany({
    where: { userId: employeeId },
    orderBy: { createdAt: 'desc' },
  })

  return {
    success: true,
    employee: {
      id: user.id,
      name: user.name,
      email: user.email,
      employeeId: user.employeeId,
    },
    count: documents.length,
    documents: documents.map(doc => ({
      id: doc.id,
      name: doc.name,
      documentType: doc.documentType,
      fileUrl: doc.fileUrl,
      issuedAt: doc.issuedAt,
      expiresAt: doc.expiresAt,
      status: doc.status,
      notes: doc.notes,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    })),
  }
}

/**
 * PUT /api/hrms-sync/employees/:id
 * HRMS can update employee data in CRM (two-way sync)
 */
async function updateHrmsSyncEmployee(prisma, req, employeeId) {
  validateHrmsSyncApiKey(req)

  const user = await prisma.user.findUnique({
    where: { id: employeeId },
    include: { employeeProfile: true },
  })

  if (!user) {
    const err = new Error('Employee not found')
    err.statusCode = 404
    throw err
  }

  // Parse request body
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const input = JSON.parse(Buffer.concat(chunks).toString())

  // Update User fields
  const userData = {}
  if (input.name !== undefined) userData.name = input.name
  if (input.email !== undefined) userData.email = input.email.toLowerCase()
  if (input.mobile !== undefined) userData.mobile = input.mobile.replace(/\D/g, '')
  if (input.designation !== undefined) userData.designation = input.designation
  if (input.specialization !== undefined) userData.specialization = input.specialization
  if (input.joiningDate !== undefined) userData.joiningDate = input.joiningDate ? new Date(input.joiningDate) : null
  if (input.isActive !== undefined) userData.isActive = input.isActive
  if (input.employeeId !== undefined) userData.employeeId = input.employeeId

  // Update EmployeeProfile fields
  const profileData = {}
  if (input.department !== undefined) profileData.department = input.department
  if (input.dateOfBirth !== undefined) profileData.dateOfBirth = input.dateOfBirth ? new Date(input.dateOfBirth) : null
  if (input.gender !== undefined) profileData.gender = input.gender
  if (input.address !== undefined) profileData.address = input.address
  if (input.emergencyContactName !== undefined) profileData.emergencyContactName = input.emergencyContactName
  if (input.emergencyContactPhone !== undefined) profileData.emergencyContactPhone = input.emergencyContactPhone
  if (input.employmentType !== undefined) profileData.employmentType = input.employmentType
  if (input.baseSalary !== undefined) profileData.baseSalary = Number(input.baseSalary)
  if (input.hra !== undefined) profileData.hra = Number(input.hra)
  if (input.conveyance !== undefined) profileData.conveyance = Number(input.conveyance)
  if (input.specialAllow !== undefined) profileData.specialAllow = Number(input.specialAllow)
  if (input.performPay !== undefined) profileData.performPay = Number(input.performPay)
  if (input.pfDeduction !== undefined) profileData.pfDeduction = Number(input.pfDeduction)
  if (input.profTax !== undefined) profileData.profTax = Number(input.profTax)
  if (input.weekOff !== undefined) profileData.weekOff = input.weekOff
  if (input.bankName !== undefined) profileData.bankName = input.bankName
  if (input.bankAccountNumber !== undefined) profileData.bankAccountNumber = input.bankAccountNumber
  if (input.bankIfsc !== undefined) profileData.bankIfsc = input.bankIfsc
  if (input.panNumber !== undefined) profileData.panNumber = input.panNumber
  if (input.uanNumber !== undefined) profileData.uanNumber = input.uanNumber
  if (input.notes !== undefined) profileData.notes = input.notes

  // Apply updates
  if (Object.keys(userData).length > 0) {
    await prisma.user.update({ where: { id: employeeId }, data: userData })
  }

  const existingProfile = user.employeeProfile || user.EmployeeProfile
  if (Object.keys(profileData).length > 0 && existingProfile) {
    profileData.updatedAt = new Date()
    await prisma.employeeProfile.update({
      where: { userId: employeeId },
      data: profileData,
    })
  }

  // Fetch updated employee with full details
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const updated = await prisma.user.findUnique({
    where: { id: employeeId },
    include: {
      employeeProfile: true,
      employeeDocuments: true,
      leadingTeam: true,
      team: { include: { teamLeader: true } },
      attendanceRecords: {
        where: { date: { gte: thirtyDaysAgo } },
        orderBy: { date: 'desc' },
      },
    },
  })

  return {
    success: true,
    message: 'Employee updated successfully',
    employee: employeeFullShape(updated),
  }
}

/**
 * POST /api/hrms-sync/employees
 * HRMS can create a new employee in CRM (bidirectional sync)
 */
async function createHrmsSyncEmployee(prisma, req) {
  validateHrmsSyncApiKey(req)

  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks).toString().trim()

  // Parse body defensively so a malformed/empty payload returns a clear 400
  // instead of crashing with an unhandled JSON.parse error.
  let input
  try {
    input = raw ? JSON.parse(raw) : {}
  } catch (e) {
    const err = new Error('Request body must be valid JSON (Content-Type: application/json)')
    err.statusCode = 400
    throw err
  }

  // Validate required fields — report exactly which ones are missing so HRMS
  // can diagnose immediately (also accept common aliases HRMS may send).
  input.name = input.name || input.fullName
  input.email = input.email || input.emailId || input.companyEmail
  input.mobile = input.mobile || input.phone || input.mobileNumber
  const missing = ['name', 'email', 'mobile', 'password'].filter(f => !input[f] || !String(input[f]).trim())
  if (missing.length > 0) {
    const err = new Error(`Missing required field(s): ${missing.join(', ')}`)
    err.statusCode = 400
    throw err
  }

  const crypto = require('crypto')

  // Map HRMS roles to CRM roles. HRMS commonly sends a generic "EMPLOYEE";
  // treat that (and a few aliases) as SALES_MEMBER by default.
  const ROLE_ALIASES = {
    EMPLOYEE: 'SALES_MEMBER',
    STAFF: 'SALES_MEMBER',
    SALES: 'SALES_MEMBER',
    SALES_EXECUTIVE: 'SALES_MEMBER',
    INTERN: 'SALES_MEMBER',
    MANAGER: 'TEAM_LEADER',
    TL: 'TEAM_LEADER',
    DEVELOPER: 'TECH',
    ENGINEER: 'TECH',
    SOFTWARE_ENGINEER: 'TECH',
    OPERATIONS: 'OPERATIONAL_HEAD',
  }
  const rawRole = String(input.role || 'SALES_MEMBER').toUpperCase().replace(/[\s-]+/g, '_')
  const role = ROLE_ALIASES[rawRole] || rawRole
  const validRoles = ['HR', 'TEAM_LEADER', 'SALES_MEMBER', 'TECH_LEAD', 'TECH', 'OPERATIONAL_HEAD']
  if (!validRoles.includes(role)) {
    const err = new Error(`role must be one of: ${validRoles.join(', ')} (or a known alias like EMPLOYEE). Received: "${input.role}"`)
    err.statusCode = 400
    throw err
  }

  // Prevent a raw Prisma unique-constraint crash — return a clean 409 instead.
  const normEmail = String(input.email).trim().toLowerCase()
  const normMobile = String(input.mobile).replace(/\D/g, '')
  const dupe = await prisma.user.findFirst({
    where: {
      OR: [
        { email: normEmail },
        { mobile: normMobile },
        ...(input.employeeId ? [{ employeeId: String(input.employeeId).trim() }] : []),
      ],
    },
    select: { id: true, email: true, mobile: true, employeeId: true },
  })
  if (dupe) {
    const field = dupe.email === normEmail ? 'email' : dupe.mobile === normMobile ? 'mobile' : 'employeeId'
    const err = new Error(`An employee with this ${field} already exists in the CRM`)
    err.statusCode = 409
    throw err
  }

  const employmentType = String(input.employmentType || 'FULL_TIME').toUpperCase().replace(/[\s-]+/g, '_')

  // Create user
  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      mobile: input.mobile.replace(/\D/g, ''),
      employeeId: input.employeeId || null,
      designation: input.designation || null,
      specialization: input.specialization || null,
      joiningDate: input.joiningDate ? new Date(input.joiningDate) : new Date(),
      role,
      isActive: input.isActive !== false,
      employeeProfile: {
        create: {
          id: crypto.randomUUID(),
          department: input.department || input.specialization || input.designation || 'General',
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          gender: input.gender || null,
          address: input.address || null,
          emergencyContactName: input.emergencyContactName || null,
          emergencyContactPhone: input.emergencyContactPhone || null,
          employmentType,
          baseSalary: Number(input.baseSalary || 0),
          bankName: input.bankName || null,
          bankAccountNumber: input.bankAccountNumber || null,
          bankIfsc: input.bankIfsc || null,
          panNumber: input.panNumber || null,
          uanNumber: input.uanNumber || null,
          notes: input.notes || null,
          updatedAt: new Date(),
        },
      },
    },
  })

  // Create team if team leader
  if (role === 'TEAM_LEADER' && input.teamName) {
    const team = await prisma.team.create({
      data: {
        id: crypto.randomUUID(),
        name: input.teamName,
        teamLeaderId: user.id,
        updatedAt: new Date(),
      },
    })
    await prisma.user.update({ where: { id: user.id }, data: { teamId: team.id } })
  } else if (input.teamId) {
    await prisma.user.update({ where: { id: user.id }, data: { teamId: input.teamId } })
  }

  // Provision login (hash password)
  const bcrypt = require('bcryptjs')
  const passwordHash = await bcrypt.hash(input.password, 10)
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash } })

  // Fetch full details
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const created = await prisma.user.findUnique({
    where: { id: user.id },
    include: {
      employeeProfile: true,
      employeeDocuments: true,
      leadingTeam: true,
      team: { include: { teamLeader: true } },
      attendanceRecords: {
        where: { date: { gte: thirtyDaysAgo } },
        orderBy: { date: 'desc' },
      },
    },
  })

  return {
    success: true,
    message: 'Employee created successfully',
    employee: employeeFullShape(created),
  }
}

/**
 * DELETE /api/hrms-sync/employees/:id
 * HRMS can deactivate (soft-delete) an employee in CRM
 */
async function deleteHrmsSyncEmployee(prisma, req, employeeId) {
  validateHrmsSyncApiKey(req)

  const user = await prisma.user.findUnique({ where: { id: employeeId } })
  if (!user) {
    const err = new Error('Employee not found')
    err.statusCode = 404
    throw err
  }

  await prisma.user.update({ where: { id: employeeId }, data: { isActive: false } })

  return {
    success: true,
    message: 'Employee deactivated successfully',
    employeeId,
    isActive: false,
  }
}

/**
 * POST /api/hrms-sync/employees/:id/documents
 * HRMS can add a document to an employee in CRM
 */
async function createHrmsSyncDocument(prisma, req, employeeId) {
  validateHrmsSyncApiKey(req)

  const user = await prisma.user.findUnique({ where: { id: employeeId } })
  if (!user) {
    const err = new Error('Employee not found')
    err.statusCode = 404
    throw err
  }

  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const input = JSON.parse(Buffer.concat(chunks).toString())

  if (!input.name || !input.documentType || !input.fileUrl) {
    const err = new Error('name, documentType, and fileUrl are required')
    err.statusCode = 400
    throw err
  }

  const crypto = require('crypto')
  const doc = await prisma.employeeDocument.create({
    data: {
      id: crypto.randomBytes(12).toString('hex'),
      userId: employeeId,
      name: input.name.trim(),
      documentType: input.documentType.trim(),
      fileUrl: input.fileUrl.trim(),
      issuedAt: input.issuedAt ? new Date(input.issuedAt) : null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      status: input.status || 'ACTIVE',
      notes: input.notes || null,
      updatedAt: new Date(),
    },
  })

  return {
    success: true,
    message: 'Document created successfully',
    document: {
      id: doc.id,
      userId: doc.userId,
      name: doc.name,
      documentType: doc.documentType,
      fileUrl: doc.fileUrl,
      issuedAt: doc.issuedAt,
      expiresAt: doc.expiresAt,
      status: doc.status,
      notes: doc.notes,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    },
  }
}

/**
 * DELETE /api/hrms-sync/documents/:id
 * HRMS can delete a document from CRM
 */
async function deleteHrmsSyncDocument(prisma, req, documentId) {
  validateHrmsSyncApiKey(req)

  const doc = await prisma.employeeDocument.findUnique({ where: { id: documentId } })
  if (!doc) {
    const err = new Error('Document not found')
    err.statusCode = 404
    throw err
  }

  await prisma.employeeDocument.delete({ where: { id: documentId } })

  return {
    success: true,
    message: 'Document deleted successfully',
    deletedId: documentId,
  }
}

module.exports = {
  validateHrmsSyncApiKey,
  getHrmsSyncEmployees,
  getHrmsSyncEmployeeById,
  getHrmsSyncDocuments,
  getHrmsSyncEmployeeDocuments,
  getHrmsSyncAttendance,
  updateHrmsSyncEmployee,
  createHrmsSyncEmployee,
  deleteHrmsSyncEmployee,
  createHrmsSyncDocument,
  deleteHrmsSyncDocument,
  fireHrmsWebhook,
  notifyHrmsEmployeeChange,
}
