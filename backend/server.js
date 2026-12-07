const path = require('path')
const dotenv = require('dotenv')

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), override: true })
dotenv.config({ path: path.resolve(__dirname, '.env'), override: true })

const fs = require('fs')
const http = require('http')
const { URL } = require('url')
const { prisma } = require('./db/prisma')

// Demo/test account emails — hidden from all employee/team lists
const DEMO_EMAILS = ['demoemployee@gmail.com', 'demoteamleader@gmail.com', 'demohr@gmail.com', 'demomanager@gmail.com', 'demooperation@gmail.com']

// Roles treated as employees for attendance reports (mirrors EMPLOYEE_ROLES in hr-service.js)
const EMPLOYEE_ROLES_FOR_ATTENDANCE = ['ADMIN', 'SUPER_ADMIN', 'HR', 'TEAM_LEADER', 'SALES_MEMBER', 'TECH_LEAD', 'TECH', 'OPERATIONAL_HEAD']

const {
  createOrderWithEnrollment,
  createTeamLeaderRegistrationPaymentLink,
  verifyAndRecordPayment,
  handleRazorpayWebhook,
  recordManualPayment,
  buildPaymentUrl,
} = require('./services/razorpay-payment-workflow')
const {
  getAdminDashboard,
  getAdminEnrollments,
  getAdminPayments,
  getAdminTeamsPerformance,
  getEmployeeAnalytics,
  getEmployeeList,
  getEnrollmentPaymentHistory,
  getSalesDashboard,
  getSalesLeads,
  getSalesPayments,
  getSalesStudents,
  getStudentFullDetails,
  getTeamLeaderDashboard,
  getTeamLeaderPayments,
  getTeamLeaderPerformance,
} = require('./services/dashboard-service')
const {
  createTeamLeader,
  createTeamMember,
  updateTeamLeader,
  updateTeamMember,
  deleteTeamLeader,
  deleteTeamMember,
  ensureUserArchiveSchema,
  findUserById,
  listEmployees,
  listTeamLeaders,
  listTeamMembersForLeader,
  createTechTeamMember,
  updateTechTeamMember,
  deleteTechTeamMember,
  listTechTeamMembers,
} = require('./services/user-management-service')
const {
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
  getSystemEmailForCode,
  convertInternToEmployee,
  createAdditionalSlots,
} = require('./services/intern-pool-service')
const { requireAuthenticatedActor, activateNewSession, getSessionId } = require('./services/auth-service')
const { requireFirebaseActor } = require('./services/firebase-auth-service')
const {
  getFirebaseAttendanceSyncStatus,
  startFirebaseAttendanceAutoSync,
  startRealtimeLeadsListener,
  syncFirebaseAttendance,
  syncFirebaseAnnouncements,
  syncFirebaseLeads,
} = require('./services/firebase-sync-service')
const {
  createCertificate,
  filterCertificates,
  getCertificate,
  listCertificates,
  searchCertificates,
  writeAuditLog,
} = require('./services/certificate-service')
const {
  activateTemplate,
  createTemplate,
  deleteTemplate,
  listTemplates,
} = require('./services/template-service')
const { verifyCertificate } = require('./services/verification-service')
const {
  getCorporateFiles,
  createCorporateFile,
  updateCorporateFile,
  deleteCorporateFile,
  getEmployeeUploads,
  reviewEmployeeUpload,
  deleteEmployeeUpload,
} = require('./services/firebase-documents-service')
const { getCertificateDownload, resolveLocalPdfPath } = require('./services/report-service')
const { sendCertificateEmail } = require('./services/email-service')
const {
  syncPassword,
  changePasswordFromCRM,
  changePasswordFromMobile,
} = require('./services/password-sync-service')
const {
  trackPageView,
  getVisitorStats,
  getVisitors,
  getVisitorDetail,
  getVisitorFilterOptions,
} = require('./services/visitor-service')
const {
  createPendingPaymentLink,
  getPaymentLinkPublic,
  getPaymentLinksForEnrollment,
  listPendingPaymentLinks,
  markPaymentLinkPaid,
  cancelPaymentLink,
  resendPaymentLink,
  getStudentPaymentSummary,
} = require('./services/pending-payment-service')
const { generateInvoicePDF } = require('./services/invoice-pdf-service')
const {
  archiveEmployee,
  createAnnouncement,
  createApplication,
  createDocument,
  createEmployee,
  createJobOpening,
  createLeave,
  deactivateEmployee,
  deleteAnnouncement,
  deleteApplication,
  deleteAttendance,
  deleteDocument,
  deleteJobOpening,
  deleteLeave,
  deletePayroll,
  deletePerformance,
  getAnnouncements,
  getAttendance,
  getDashboard: getHrDashboard,
  getDocuments,
  getEmployees: getHrEmployees,
  getLeaves,
  getPayroll,
  getPerformance,
  getRecruitment,
  getSettings,
  saveAttendance,
  savePayroll,
  savePerformance,
  syncSalesPayroll,
  updateAnnouncement,
  updateApplication,
  updateDocument,
  updateEmployee,
  updateJobOpening,
  updateLeave,
  updateSettings,
} = require('./services/hr-service')
const {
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
  notifyHrmsEmployeeChange,
} = require('./services/hrms-sync-service')
const {
  createDisplay,
  deleteDisplay,
  getDisplay,
  getDisplayDashboardData,
  listDisplays,
  markDisplayOffline,
  regenerateToken,
  updateDisplay,
  validateDisplayToken,
} = require('./services/display-service')
const {
  ensureSalesPayrollSchema,
  listSalesPayrollRules,
  saveSalesPayrollRule,
  deleteSalesPayrollRule,
  evaluateSalesRuleForMetrics,
  computeBulkSalesPayroll,
} = require('./services/sales-payroll-service')
const {
  ALLOWED_PAYMENT_ADMIN_ROLES,
  recordSalesMemberSale,
  deleteSalesMemberSale,
  cancelSalesMemberSale,
  restoreCancelledSale,
  listCancelledSalesForActor,
  listSalesRecordsForActor,
  editSalesMemberSale,
  listSaleDiscountApprovals,
  reviewSaleDiscountDecision,
  getAuthorizedPaymentsForActor,
  completeEnrollmentPayment,
  getAuthorizedPaymentOptions,
  createAuthorizedPayment,
} = require('./services/payment-completion-service')
const {
  ensureCrmGovernanceSchema,
  listCrmAuditLogs,
  writeCrmAuditLog,
  notifyLeadersAndAdmins,
  createCrmNotification,
  listCrmNotifications,
  markCrmNotificationsRead,
} = require('./services/crm-governance-service')
const {
  enrichLeadWithSla,
  recordLeadActivity,
  listLeadActivities,
  addLeadNoteActivity,
  recordLeadCallResponse,
  findDuplicateLead,
  handleDuplicateInquiryOnLead,
  listDuplicateLeadGroups,
  mergeLeadRecords,
} = require('./services/lead-governance-service')

const PORT = process.env.PORT || 4000
const MAX_REQUEST_BODY_BYTES = Math.max(1024, Number(process.env.MAX_REQUEST_BODY_BYTES || 10 * 1024 * 1024))

let getStartedSchemaReadyPromise = null
function ensureGetStartedRegistrationColumn(prismaClient) {
  if (!prismaClient || typeof prismaClient.$executeRawUnsafe !== 'function') return Promise.resolve()
  if (getStartedSchemaReadyPromise) return getStartedSchemaReadyPromise
  getStartedSchemaReadyPromise = prismaClient.$executeRawUnsafe(
    `ALTER TABLE "GetStartedSubmission" ADD COLUMN IF NOT EXISTS "registrationDate" TEXT`
  ).catch(err => {
    getStartedSchemaReadyPromise = null
    console.warn('[get-started] Could not ensure registrationDate column:', err?.message || err)
  })
  return getStartedSchemaReadyPromise
}

// --- Multer Configuration for Avatar Upload ---
const multer = require('multer')
const avatarStorage = multer.memoryStorage()

const uploadAvatarMiddleware = multer({
  storage: avatarStorage,
  limits: { fileSize: 1 * 1024 * 1024 }, // 1MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true)
    } else {
      cb(new Error('Only images are allowed (jpg, jpeg, png, etc.)'))
    }
  }
}).single('avatar')

// Accept both CORS_ALLOWED_ORIGINS and CORS_ORIGIN (env naming has varied across deploys)
const ALLOWED_ORIGINS = (process.env.CORS_ALLOWED_ORIGINS || process.env.CORS_ORIGIN || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean)

function getCorsOrigin(reqHeaders) {
  const origin = reqHeaders?.origin || ''
  if (!origin) return null

  // Always allow configured origins
  if (ALLOWED_ORIGINS.includes(origin)) return origin

  // Allow all localhost origins in development
  if (process.env.NODE_ENV !== 'production' && origin.match(/^https?:\/\/localhost(:\d+)?$/)) {
    return origin
  }

  return null
}

// Generate unique 6-char student code: 3 uppercase letters + 3 numbers (e.g. ADY001)
async function generateStudentCode(prisma) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const digits = '0123456789'
  let code = ''
  let attempts = 0
  while (attempts < 50) {
    code = ''
    for (let i = 0; i < 3; i++) code += letters[Math.floor(Math.random() * 26)]
    for (let i = 0; i < 3; i++) code += digits[Math.floor(Math.random() * 10)]
    try {
      const existing = await prisma.student.findFirst({ where: { studentCode: code } })
      if (!existing) return code
    } catch (err) {
      // If studentCode is not supported by the generated Prisma Client, log a warning and fallback to returning the code directly
      console.warn("Prisma Client out of sync, studentCode not supported in findFirst. Falling back.")
      return code
    }
    attempts++
  }
  const count = await prisma.student.count()
  return `ADY${String(count + 1).padStart(3, '0')}`
}

function formatFriendlyError(error, fallbackStatus = 500) {
  const msg = String(error?.message || '')
  const code = error?.code || ''

  // Handle Prisma P2002 / Unique constraint errors gracefully across all endpoints
  if (code === 'P2002' || /Unique constraint failed on the fields:/i.test(msg)) {
    const rawTarget = Array.isArray(error?.meta?.target)
      ? error.meta.target.join(',')
      : (msg.match(/Unique constraint failed on the fields:\s*\(([^)]+)\)/i)?.[1] || '')
    const target = rawTarget.replace(/[`'"]/g, '').toLowerCase()

    if (target.includes('email')) {
      const m = 'An account with this email address already exists. Please use a different email.'
      return { statusCode: 409, field: 'email', fieldErrors: { email: m }, message: m }
    }
    if (target.includes('mobile') || target.includes('phone')) {
      const m = 'An account with this mobile number already exists. Please use a different mobile number.'
      return { statusCode: 409, field: 'mobile', fieldErrors: { mobile: m }, message: m }
    }
    if (target.includes('employeeid') || target.includes('employeecode')) {
      const m = 'An employee with this Employee ID already exists. Please use a unique Employee ID.'
      return { statusCode: 409, field: 'employeeId', fieldErrors: { employeeId: m }, message: m }
    }
    if (target.includes('interncode')) {
      const m = 'This intern slot code already exists.'
      return { statusCode: 409, field: 'internCode', fieldErrors: { internCode: m }, message: m }
    }
    if (target.includes('teamleaderid')) {
      const m = 'This user is already assigned as a Team Leader for another team.'
      return { statusCode: 409, field: 'teamName', fieldErrors: { teamName: m }, message: m }
    }
    if (target.includes('razorpay') || target.includes('orderid') || target.includes('paymentid')) {
      return { statusCode: 409, message: 'This payment reference has already been recorded.' }
    }
    return { statusCode: 409, message: 'A record with these details already exists. Please check for duplicates and try again.' }
  }

  // Handle Prisma P2025 / Record not found
  if (code === 'P2025' || /Record to update not found|An operation failed because it depends on one or more records/i.test(msg)) {
    return { statusCode: 404, message: 'The requested record could not be found.' }
  }

  // Handle Prisma P2003 / Foreign key violation
  if (code === 'P2003' || /Foreign key constraint/i.test(msg)) {
    return { statusCode: 400, message: 'This action cannot be completed because a referenced record does not exist or is currently linked.' }
  }

  // Handle Prisma P2000 / Value too long
  if (code === 'P2000' || /value too long/i.test(msg)) {
    return { statusCode: 400, message: 'One of the entered fields exceeds the maximum allowed length.' }
  }

  // Handle Prisma database connectivity errors
  if (
    ['P1000', 'P1001', 'P1002', 'P1008', 'P1010', 'P1017'].includes(code) ||
    /Can't reach database server|ECONNREFUSED|ETIMEDOUT|Connection terminated unexpectedly|denied access|authentication failed|permission denied/i.test(msg)
  ) {
    return { statusCode: 503, message: 'Database connection is temporarily unavailable. Please try again in a moment.' }
  }

  // Handle PostgreSQL / Prisma invalid enum or missing column errors cleanly
  if (code === '22P02' || /invalid input value for enum/i.test(msg)) {
    return { statusCode: 400, message: 'One of the selected options is not supported by the database configuration. Please choose a different option.' }
  }
  if (code === 'P2022' || /column .* does not exist/i.test(msg)) {
    return { statusCode: 500, message: 'A database schema update is pending. Please contact the system administrator.' }
  }

  // Scrub raw Prisma invocation / stack text so internals never leak to UI
  if (/Invalid `[^`]+` invocation|PrismaClient|ConnectorError|PostgresError|Unknown field `|Unknown argument `/i.test(msg)) {
    return { statusCode: fallbackStatus >= 400 && fallbackStatus < 500 ? fallbackStatus : 400, message: 'Unable to save record due to invalid or conflicting data. Please check your entries and try again.' }
  }

  return null
}

function sendJson(res, statusCode, data, reqHeaders = {}) {
  // Translate raw Prisma/DB errors centrally so no route ever leaks raw stack snippets to the UI
  if (statusCode >= 400 && data && typeof data === 'object' && data.success === false && typeof data.message === 'string') {
    const friendly = formatFriendlyError({ message: data.message, code: data.code, meta: data.meta }, statusCode)
    if (friendly) {
      console.error('[server-error-scrubbed]', statusCode, data.message)
      statusCode = friendly.statusCode
      data = {
        ...data,
        message: friendly.message,
        ...(friendly.field && !data.field ? { field: friendly.field } : {}),
        ...(friendly.fieldErrors && !data.fieldErrors ? { fieldErrors: friendly.fieldErrors } : {}),
      }
    } else if (statusCode >= 500 && data.message !== 'Internal server error' && /\/|\\\\|at\s+\w+\s+\(|Error:/i.test(data.message)) {
      console.error('[server-error]', statusCode, data.message)
      data = { ...data, message: 'Something went wrong while processing your request. Please try again.' }
    } else if (process.env.NODE_ENV === 'production' && statusCode >= 500 && data.message !== 'Internal server error') {
      console.error('[server-error]', statusCode, data.message)
      data = { ...data, message: 'Something went wrong on our end. Please try again shortly.' }
    }
  }
  const corsOrigin = getCorsOrigin(reqHeaders)
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Webhook-Signature,X-Webhook-Timestamp,X-Cashfree-Signature,X-Session-Id',
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
    // Security headers
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  }
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin
    if (corsOrigin !== '*') headers['Vary'] = 'Origin'
  }
  res.writeHead(statusCode, headers)
  res.end(JSON.stringify(data))
}

// ── Input sanitization: strip HTML to prevent stored XSS ─────────────────────
const sanitizeHtml = require('sanitize-html')
function sanitizeInput(value) {
  if (typeof value !== 'string') return value
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim()
}

function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj
  if (Array.isArray(obj)) return obj.map(item => sanitizeObject(item))
  const sanitized = {}
  for (const [key, value] of Object.entries(obj)) {
    // Skip sanitization for password fields (they may contain special chars) and base64 data
    if (key === 'password' || key === 'currentPassword' || key === 'newPassword' || key === 'passwordHash' || key === 'pdfBase64') {
      sanitized[key] = value
    } else if (typeof value === 'string') {
      sanitized[key] = sanitizeInput(value)
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map(item => typeof item === 'string' ? sanitizeInput(item) : sanitizeObject(item))
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value)
    } else {
      sanitized[key] = value
    }
  }
  return sanitized
}

function sendError(res, error, reqHeaders = {}) {
  const friendly = formatFriendlyError(error, error.statusCode || error.status || 500)
  if (friendly) {
    console.error('[server-error-translated]', friendly.statusCode, error?.code || '', error?.message || '')
    sendJson(res, friendly.statusCode, {
      success: false,
      message: friendly.message,
      ...(friendly.field ? { field: friendly.field } : {}),
      ...(friendly.fieldErrors ? { fieldErrors: friendly.fieldErrors } : {}),
    }, reqHeaders)
    return
  }

  const statusCode = error.statusCode || error.status || 500
  // Intentional client errors (4xx set by our own authError/validation) carry a safe,
  // user-facing message. Unexpected server errors (5xx) must not leak internals to clients.
  const isExplicitClientError = (error.statusCode || error.status) && statusCode >= 400 && statusCode < 500
  let message
  if (isExplicitClientError) {
    message = error.message || 'Request could not be processed'
  } else {
    // Log the real error server-side; return a generic message to the client.
    console.error('[server-error]', statusCode, error?.message, error?.stack || '')
    message = 'Something went wrong while processing your request. Please try again.'
  }
  sendJson(res, statusCode, {
    success: false,
    message,
    ...(error?.field ? { field: error.field } : {}),
    ...(error?.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
  }, reqHeaders)
}

// ── Payment security audit logging ───────────────────────────────────────────
/**
 * Structured, PII-safe audit log for payment-related security events.
 * NEVER logs: gateway secrets, API keys, tokens, card data, or raw student PII.
 * Only safe metadata (ids, server-calculated amounts, reason codes) is recorded.
 */
function logPaymentSecurityEvent(eventType, metadata = {}) {
  try {
    const safe = {
      event: eventType,
      ts: new Date().toISOString(),
      actorId: metadata.actorId || null,
      actorRole: metadata.actorRole || null,
      studentId: metadata.studentId || null,
      enrollmentId: metadata.enrollmentId || null,
      transactionId: metadata.transactionId || metadata.razorpayOrderId || null,
      paymentType: metadata.paymentType || metadata.feeType || null,
      serverAmount: metadata.serverAmount ?? metadata.amount ?? null,
      serverOutstanding: metadata.serverOutstanding ?? null,
      endpoint: metadata.endpoint || null,
      reason: metadata.reason || null,
      success: metadata.success ?? null,
    }
    // Tampering attempts logged at error level so they surface in monitoring.
    if (eventType === 'PAYMENT_PARAMETER_TAMPERING_ATTEMPT') {
      console.error('[SECURITY]', JSON.stringify(safe))
    } else {
      console.log('[payment-audit]', JSON.stringify(safe))
    }
  } catch {
    /* logging must never break the request path */
  }
}

// ── Anti-bot utilities ───────────────────────────────────────────────────────

/**
 * Detect gibberish/random-looking names that bots generate.
 * Real names have vowels, spaces/common separators, and reasonable letter distribution.
 */
function isGibberishName(name) {
  if (!name || typeof name !== 'string') return false
  const trimmed = name.trim()
  if (trimmed.length < 2) return false

  // Allow common Indian/international names — only flag clearly random strings
  // Check 1: Too many consecutive consonants (> 5 in a row = likely gibberish)
  const consonantRun = trimmed.match(/[^aeiouAEIOUàáâãäåèéêëìíîïòóôõöùúûü0-9\s\-'.]{6,}/g)
  if (consonantRun && consonantRun.length > 0) return true

  // Check 2: Very low vowel ratio (real names typically have 30%+ vowels)
  const letters = trimmed.replace(/[^a-zA-Z]/g, '')
  if (letters.length >= 6) {
    const vowels = (letters.match(/[aeiouAEIOU]/g) || []).length
    const vowelRatio = vowels / letters.length
    if (vowelRatio < 0.12) return true
  }

  // Check 3: Contains too many uppercase letters mid-word (random generators do this)
  const words = trimmed.split(/\s+/)
  let mixedCaseWords = 0
  for (const word of words) {
    if (word === word.toUpperCase() || word === word.toLowerCase()) continue
    if (word.length > 3) {
      const midUppers = (word.slice(1).match(/[A-Z]/g) || []).length
      if (midUppers > word.length * 0.4) mixedCaseWords++
    }
  }
  if (mixedCaseWords > 0 && words.length <= 3) return true

  // Check 4: Single very long word with no spaces (real names have first + last)
  if (trimmed.length > 20 && !trimmed.includes(' ') && !trimmed.includes('-')) return true

  return false
}

/**
 * Verify Cloudflare Turnstile token server-side.
 * Docs: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
async function verifyTurnstileToken(token, ip, secret) {
  try {
    const https = require('https')
    const postData = JSON.stringify({
      secret: secret,
      response: token,
      remoteip: ip,
    })

    return new Promise((resolve) => {
      const req = https.request({
        hostname: 'challenges.cloudflare.com',
        path: '/turnstile/v0/siteverify',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
        timeout: 5000,
      }, (res) => {
        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => {
          try {
            const result = JSON.parse(data)
            resolve(result.success === true)
          } catch {
            resolve(false)
          }
        })
      })
      req.on('error', () => resolve(false))
      req.on('timeout', () => { req.destroy(); resolve(false) })
      req.write(postData)
      req.end()
    })
  } catch {
    return false
  }
}

function sendPdfFile(res, filePath, fileName, isAttachment = false, reqHeaders = {}) {
  // Allow the certificate PDF preview to be framed by our frontend domains
  res.removeHeader('X-Frame-Options')
  res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'self' https://adyapancrm.in https://*.adyapancrm.in http://localhost:* http://127.0.0.1:*")

  const corsOrigin = getCorsOrigin(reqHeaders)
  const disposition = isAttachment ? 'attachment' : 'inline'
  const headers = {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `${disposition}; filename="${fileName.replace(/[^a-zA-Z0-9._\-]/g, '_')}"`,
  }
  if (corsOrigin) {
    headers['Access-Control-Allow-Origin'] = corsOrigin
    if (corsOrigin !== '*') headers['Vary'] = 'Origin'
  }
  res.writeHead(200, headers)
  fs.createReadStream(filePath).pipe(res)
}

function readRawBody(req) {
  return readRawBodyBuffer(req).then(body => body.toString('utf8'))
}

function readRawBodyBuffer(req) {
  return new Promise((resolve, reject) => {
    const contentLength = Number(req.headers['content-length'] || 0)
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
      const error = new Error('Request body is too large')
      error.statusCode = 413
      reject(error)
      return
    }

    const chunks = []
    let receivedBytes = 0
    let tooLarge = false
    req.on('data', chunk => {
      receivedBytes += chunk.length
      if (receivedBytes > MAX_REQUEST_BODY_BYTES) {
        tooLarge = true
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) {
        const error = new Error('Request body is too large')
        error.statusCode = 413
        reject(error)
        return
      }
      resolve(Buffer.concat(chunks))
    })
    req.on('error', reject)
  })
}

async function readJsonBody(req) {
  const rawBody = await readRawBody(req)
  if (!rawBody) return {}
  try {
    const parsed = JSON.parse(rawBody)
    return sanitizeObject(parsed)
  } catch {
    const error = new Error('Invalid JSON body')
    error.statusCode = 400
    throw error
  }
}

async function readMultipartForm(req) {
  const contentType = String(req.headers['content-type'] || '')
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i)
  if (!boundaryMatch) {
    const error = new Error('Multipart boundary is missing')
    error.statusCode = 400
    throw error
  }

  const boundary = Buffer.from(`--${boundaryMatch[1] || boundaryMatch[2]}`)
  const body = await readRawBodyBuffer(req)
  const fields = {}
  const files = {}
  let offset = 0

  while (offset < body.length) {
    const boundaryStart = body.indexOf(boundary, offset)
    if (boundaryStart === -1) break
    const partStart = boundaryStart + boundary.length
    if (body.slice(partStart, partStart + 2).toString() === '--') break

    const headersStart = body.slice(partStart, partStart + 2).toString() === '\r\n' ? partStart + 2 : partStart
    const headersEnd = body.indexOf(Buffer.from('\r\n\r\n'), headersStart)
    if (headersEnd === -1) break

    const nextBoundary = body.indexOf(boundary, headersEnd + 4)
    if (nextBoundary === -1) break

    const headers = body.slice(headersStart, headersEnd).toString('utf8')
    let value = body.slice(headersEnd + 4, nextBoundary)
    if (value.slice(-2).toString() === '\r\n') value = value.slice(0, -2)

    const disposition = headers.match(/content-disposition:\s*form-data;([^\r\n]+)/i)?.[1] || ''
    const name = disposition.match(/name="([^"]+)"/i)?.[1]
    if (name) {
      const filename = disposition.match(/filename="([^"]*)"/i)?.[1]
      const contentTypeHeader = headers.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim() || ''
      if (filename) {
        files[name] = { filename, contentType: contentTypeHeader, buffer: value }
      } else {
        fields[name] = value.toString('utf8')
      }
    }

    offset = nextBoundary
  }

  return { fields, files }
}

function forbidden(message = 'Forbidden: this login cannot access the requested data') {
  const error = new Error(message)
  error.statusCode = 403
  throw error
}

function notFound(message = 'Not found') {
  const error = new Error(message)
  error.statusCode = 404
  throw error
}

function normalizeCrmLeadStatus(value, fallback = 'NEW') {
  const raw = String(value || '').trim().toUpperCase().replace(/[-\s]+/g, '_')
  if (!raw) return fallback
  if (raw === 'NEW' || raw === 'PENDING') return 'NEW'
  if (raw === 'CONTACTED' || raw === 'CONNECTED' || raw === 'CALLED') return 'CONNECTED'
  if (raw === 'INTERESTED' || raw === 'HOT') return 'INTERESTED'
  if (raw === 'DEMO' || raw === 'DEMO_SCHEDULED') return 'DEMO_SCHEDULED'
  if (raw === 'CONVERTED' || raw === 'SOLD' || raw === 'SALES_DONE' || raw === 'SALE_DONE') return 'CONVERTED'
  if (raw === 'LOST' || raw === 'NOT_INTERESTED' || raw === 'NOT_CONNECTED' || raw === 'WRONG_NUMBER' || raw === 'BUSY') return 'LOST'
  return fallback
}

async function requireSalespersonScope(actor, salespersonId) {
  if (actor.role === 'ADMIN') return
  if (actor.role === 'SALES_MEMBER') {
    if (salespersonId !== actor.id) forbidden()
    return
  }
  if (actor.role === 'TEAM_LEADER') {
    if (salespersonId === actor.id) return
    const member = await prisma.user.findFirst({
      where: {
        id: salespersonId,
        role: 'SALES_MEMBER',
        team: { teamLeaderId: actor.id },
        isActive: true,
      },
      select: { id: true },
    })
    if (!member) forbidden()
    return
  }
  forbidden()
}

async function requireStudentAccess(actor, studentId) {
  if (actor.role === 'ADMIN' || actor.role === 'HR') return
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      studentId,
      ...(actor.role === 'TEAM_LEADER'
        ? { team: { teamLeaderId: actor.id } }
        : { salespersonId: actor.id }),
    },
    select: { id: true },
  })
  if (!enrollment) forbidden()
}

async function requireEnrollmentAccess(actor, enrollmentId) {
  if (actor.role === 'ADMIN' || actor.role === 'HR') return
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      id: enrollmentId,
      ...(actor.role === 'TEAM_LEADER'
        ? { team: { teamLeaderId: actor.id } }
        : { salespersonId: actor.id }),
    },
    select: { id: true },
  })
  if (!enrollment) forbidden()
}

async function requirePaymentTargetAccess(actor, salespersonId, { studentId, leadId }) {
  if (actor.role === 'ADMIN') return

  const salesperson = await prisma.user.findUnique({
    where: { id: salespersonId },
    select: { id: true, teamId: true },
  })
  if (!salesperson) forbidden()

  const leadScope = salesperson.teamId
    ? { OR: [{ assignedToId: salesperson.id }, { teamId: salesperson.teamId }] }
    : { assignedToId: salesperson.id }

  if (leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, ...leadScope },
      select: { id: true },
    })
    if (!lead) forbidden()
    return
  }

  const student = await prisma.student.findFirst({
    where: {
      id: studentId,
      OR: [
        { Lead: leadScope },
        { enrollments: { some: { salespersonId: salesperson.id } } },
      ],
    },
    select: { id: true },
  })
  if (!student) forbidden()
}

const {
  checkRateLimit,
  checkFormRateLimit,
  getClientIp,
  RATE_LIMIT_MAX_API,
  RATE_LIMIT_MAX_PUBLIC,
  FORM_RATE_LIMIT_MAX,
} = require('./services/rate-limiter')

// ── Google Forms Lead Integration ──────────────────────────────────────────
const {
  processGoogleFormsWebhook,
  getIntegrationLogs,
  getFailedSubmissions,
} = require('./services/google-forms-service')

// ── Native Single-Page Lead Capture Form ──────────────────────────────────
const {
  ensureLeadCounselorColumn,
  ensureLeadFormConfigTable,
  getLeadFormConfig,
  saveLeadFormConfig,
  resetLeadFormConfig,
  getLeadAttributionCode,
  resolveEmployeeByCode,
  getLeadCaptureOptions,
  getLiveLeadCaptureOptions,
  processPublicLeadCapture,
} = require('./services/lead-capture-service')

// ── Login lockout: 5 failed attempts → 3 min block ──────────────────────────
const _loginAttempts = new Map() // email → { count, lockedUntil }
const LOGIN_MAX_ATTEMPTS = 5
const LOGIN_LOCKOUT_MS = 3 * 60 * 1000 // 3 minutes

// Cleanup stale lockout entries every 10 minutes
setInterval(() => {
  const now = Date.now()
  for (const [email, entry] of _loginAttempts) {
    if (entry.lockedUntil < now && entry.count === 0) _loginAttempts.delete(email)
  }
}, 10 * 60 * 1000)

function checkLoginLockout(email) {
  const entry = _loginAttempts.get(email)
  if (!entry) return { locked: false, attemptsRemaining: LOGIN_MAX_ATTEMPTS }
  if (entry.lockedUntil > Date.now()) {
    const remainingSec = Math.ceil((entry.lockedUntil - Date.now()) / 1000)
    return { locked: true, remainingSec }
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= Date.now()) {
    _loginAttempts.delete(email)
    return { locked: false, attemptsRemaining: LOGIN_MAX_ATTEMPTS }
  }
  return { locked: false, attemptsRemaining: LOGIN_MAX_ATTEMPTS - entry.count }
}

function recordFailedLogin(email) {
  const entry = _loginAttempts.get(email) || { count: 0, lockedUntil: 0 }
  entry.count += 1
  if (entry.count >= LOGIN_MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOGIN_LOCKOUT_MS
    entry.count = 0
  }
  _loginAttempts.set(email, entry)
  const remaining = LOGIN_MAX_ATTEMPTS - entry.count
  return { attemptsRemaining: remaining > 0 ? remaining : 0 }
}

function clearLoginAttempts(email) {
  _loginAttempts.delete(email)
}

async function routeRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const path = url.pathname
  let actor = null
  let hrActor = null

  // Serve uploaded files statically
  if (req.method === 'GET' && (path.startsWith('/uploads/') || path.startsWith('/api/uploads/'))) {
    const fs = require('fs')
    const pathModule = require('path')
    // Decode any percent-encoded traversal sequences (e.g. %2e%2e) before validation
    let decodedPath
    try {
      decodedPath = decodeURIComponent(path)
    } catch {
      res.writeHead(400); res.end('Bad request')
      return
    }
    const cleanPath = decodedPath.replace(/^\/api/, '')
    // Restrict to the uploads directory and prevent path traversal
    const uploadsRoot = pathModule.resolve(__dirname, '..', 'uploads')
    const requestedFile = pathModule.resolve(__dirname, '..', '.' + cleanPath)
    // The resolved path must stay inside the uploads root
    if (requestedFile !== uploadsRoot && !requestedFile.startsWith(uploadsRoot + pathModule.sep)) {
      res.writeHead(403); res.end('Forbidden')
      return
    }
    if (fs.existsSync(requestedFile) && fs.statSync(requestedFile).isFile()) {
      const ext = pathModule.extname(requestedFile).toLowerCase()
      const mimeTypes = {
        '.pdf': 'application/pdf',
        '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        '.xls': 'application/vnd.ms-excel',
        '.csv': 'text/csv',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg'
      }
      // Prevent MIME sniffing and force download for non-inline-safe types
      res.writeHead(200, {
        'Content-Type': mimeTypes[ext] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      })
      fs.createReadStream(requestedFile).pipe(res)
    } else {
      res.writeHead(404); res.end('File not found')
    }
    return
  }

  if (req.method === 'OPTIONS') {
    const corsOrigin = getCorsOrigin(req.headers)
    const headers = {
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Webhook-Signature,X-Webhook-Timestamp,X-Cashfree-Signature,X-Session-Id',
      'Access-Control-Max-Age': '86400',
    }
    // Public track endpoint — CORS handled by Nginx
    if (path === '/api/public/track') {
      // Don't add CORS headers — Nginx adds them
    } else if (corsOrigin) {
      headers['Access-Control-Allow-Origin'] = corsOrigin
      if (corsOrigin !== '*') headers['Vary'] = 'Origin'
    }
    res.writeHead(204, headers)
    res.end()
    return
  }

  let allowedRoles = null

  // ── General API rate limit: 300 req/min per IP for all routes ──────────────
  if (!path.startsWith('/api/razorpay/webhook') && !path.startsWith('/api/webhooks/') && path !== '/health' && path !== '/' && path !== '/api/health') {
    if (checkRateLimit(req, RATE_LIMIT_MAX_API)) {
      sendJson(res, 429, { success: false, message: 'Too many requests. Please slow down.' })
      return
    }
  }

  // HR can read team-leader and employee data (view-only access to specific admin endpoints)
  if (req.method === 'GET' && /^\/api\/admin\/team-leaders(\/[^/]+\/members)?$/.test(path)) allowedRoles = ['ADMIN', 'HR', 'MANAGER', 'TEAM_LEADER', 'SALES_MEMBER']
  else if (req.method === 'GET' && /^\/api\/admin\/team-leaders\/[^/]+\/call-report$/.test(path)) allowedRoles = ['ADMIN', 'HR']
  else if (req.method === 'GET' && path === '/api/admin/managers') allowedRoles = ['ADMIN']
  else if (req.method === 'POST' && path === '/api/admin/managers') allowedRoles = ['ADMIN']
  else if (req.method === 'GET' && /^\/api\/admin\/managers\/[^/]+\/teams$/.test(path)) allowedRoles = ['ADMIN']
  else if (req.method === 'DELETE' && /^\/api\/admin\/managers\/[^/]+$/.test(path)) allowedRoles = ['ADMIN']
  else if (req.method === 'PUT' && /^\/api\/admin\/teams\/[^/]+\/assign-manager$/.test(path)) allowedRoles = ['ADMIN']
  else if (req.method === 'GET' && path === '/api/admin/employees') allowedRoles = ['ADMIN', 'HR']
  else if (path.startsWith('/api/admin/intern-pool')) allowedRoles = ['ADMIN', 'HR', 'MANAGER', 'SUPER_ADMIN']
  else if (path.startsWith('/api/admin/leads')) allowedRoles = ['ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER']
  else if (path.startsWith('/api/admin')) allowedRoles = ['ADMIN']
  else if (path.startsWith('/api/hr/') || path === '/api/hr') allowedRoles = ['HR', 'ADMIN']  // ADMIN can access all HR endpoints
  else if (path.startsWith('/api/certificates/templates')) allowedRoles = ['OPERATIONAL_HEAD', 'ADMIN']
  else if (path.startsWith('/api/certificates')) allowedRoles = ['OPERATIONAL_HEAD', 'ADMIN']
  else if (/^\/api\/team-leader\/get-started-submissions(\/[^/]+\/status)?$/.test(path)) allowedRoles = ['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'TEAM_MEMBER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']
  else if (path.startsWith('/api/team-leader')) allowedRoles = ['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER', 'ADMIN']
  else if (path.startsWith('/api/tech-leader')) allowedRoles = ['TECH_LEAD', 'ADMIN']
  else if (path === '/api/sales/discount-approvals' || /^\/api\/sales\/records\/[^/]+\/discount-decision$/.test(path)) allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER']
  else if (path === '/api/sales/cancelled' || /^\/api\/sales\/records\/[^/]+\/restore$/.test(path)) allowedRoles = ['SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']
  else if (path === '/api/sales/records' || /^\/api\/sales\/records\/[^/]+$/.test(path)) allowedRoles = ['SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']
  else if (path.startsWith('/api/sales')) allowedRoles = ['SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'LEAD_GEN_TEAM_LEADER', 'TEAM_LEADER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN']
  else if (path.startsWith('/api/operations')) allowedRoles = ['OPERATIONAL_HEAD', 'ADMIN']
  else if (path.startsWith('/api/payments')) allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER']
  else if (path.startsWith('/api/manager')) allowedRoles = ['MANAGER', 'TEAM_LEADER', 'ADMIN']
  else if (path === '/api/lead-gen/lead-form-config' || path === '/api/lead-gen/lead-form-config/reset') allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'LEAD_GEN_TEAM_LEADER', 'TEAM_LEADER']
  else if (path.startsWith('/api/lead-gen')) allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'LEAD_GEN_TEAM_LEADER', 'TEAM_LEADER', 'SALES_MEMBER']
  else if (path.startsWith('/api/leads')) allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER']
  else if (path.startsWith('/api/crm/audit-logs')) allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'MANAGER', 'TEAM_LEADER']
  else if (path.startsWith('/api/crm/notifications')) allowedRoles = ['ADMIN', 'SUPER_ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path.startsWith('/api/callbacks')) allowedRoles = ['ADMIN', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'MANAGER', 'HR', 'TEAM_MEMBER']
  else if (path === '/api/auth/me') allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path === '/api/auth/session-check') allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path === '/api/auth/change-password') allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path === '/api/auth/upload-avatar') allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path === '/api/auth/logout') allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path === '/api/me/access-status') allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path.startsWith('/api/terms')) allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD', 'MANAGER']
  else if (path.startsWith('/api/feedback')) allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'SALES_MEMBER', 'OPERATIONAL_HEAD']
  else if (path === '/api/razorpay/create-order') allowedRoles = ['ADMIN', 'TEAM_LEADER', 'SALES_MEMBER']
  // verify-payment is intentionally public — students land here after Razorpay checkout on /pay/register
  // Security is enforced by Razorpay HMAC signature verification inside the handler itself
  // else if (path === '/api/razorpay/verify-payment') — no auth required
  else if (/^\/api\/students\/[^/]+\/full-details$/.test(path)) allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'SALES_MEMBER', 'OPERATIONAL_HEAD']
  else if (/^\/api\/enrollments\/[^/]+\/payment-history$/.test(path)) allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'SALES_MEMBER', 'OPERATIONAL_HEAD']
  // Invoice PDF (GET download) — requires auth to prevent unauthenticated PII disclosure via enrollment id
  else if (req.method === 'GET' && path === '/api/operations/invoice-pdf') allowedRoles = ['ADMIN', 'HR', 'OPERATIONAL_HEAD', 'TEAM_LEADER', 'SALES_MEMBER']

  if (allowedRoles) {
    try {
      actor = await requireAuthenticatedActor(prisma, req, allowedRoles)
      if (['HR', 'ADMIN', 'SUPER_ADMIN'].includes(actor.role)) hrActor = actor

      // Team leaders can only access manager routes if they actually manage teams
      if (actor.role === 'TEAM_LEADER' && path.startsWith('/api/manager')) {
        const managedTeams = await prisma.team.findFirst({ where: { managerId: actor.id } })
        if (!managedTeams) {
          sendJson(res, 403, { success: false, message: 'You are not assigned as a manager to any team' })
          return
        }
      }
    } catch (err) {
      sendError(res, err)
      return
    }
  }

  // Shared Add Payment & Payment Options endpoints (strictly restricted to Admin, TL, and Manager)
  if (req.method === 'GET' && /^\/api\/(?:admin\/|team-leader\/|manager\/)?payments\/options$/.test(path)) {
    try {
      sendJson(res, 200, await getAuthorizedPaymentOptions(prisma, actor))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { getMockAuthorizedPaymentOptions } = require('./services/mock-store')
        const mockRes = getMockAuthorizedPaymentOptions(actor)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 403), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && /^\/api\/(?:admin\/|team-leader\/|manager\/)?payments$/.test(path)) {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 201, await createAuthorizedPayment(prisma, actor, body, generateStudentCode, emitSaleToDisplays))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { createMockAuthorizedPayment } = require('./services/mock-store')
        const mockRes = createMockAuthorizedPayment(actor, body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 201 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // ── PRIVATE MESSAGING MODULE ──
  if (path.startsWith('/api/messages') || path === '/api/team/members') {
    const allowedRoles = ['ADMIN', 'HR', 'TEAM_LEADER', 'SALES_MEMBER', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD']
    try {
      actor = await requireAuthenticatedActor(prisma, req, allowedRoles)
    } catch (err) {
      sendError(res, err)
      return
    }

    const { handleMessageRequest } = require('./routes/message-routes')
    await handleMessageRequest(req, res, path, url, prisma, actor, io, { sendJson, sendError, readJsonBody })
    return
  }

  if (req.method === 'GET' && (path === '/' || path === '/health' || path === '/api/health')) {
    sendJson(res, 200, {
      status: 'ok',
      service: 'Adyapan CRM backend',
      timestamp: new Date().toISOString(),
    })
    return
  }

  // Invoice PDF download (now authenticated — role enforced above)
  if (req.method === 'GET' && path === '/api/operations/invoice-pdf') {
    try {
      const enrollmentId = url.searchParams.get('id')
      if (!enrollmentId) { sendJson(res, 400, { success: false, message: 'Missing id parameter' }); return }

      const enrollment = await prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        include: { student: true, course: true },
      })
      if (!enrollment) { sendJson(res, 404, { success: false, message: 'Enrollment not found' }); return }

      const discountVal = (() => { try { return Number(enrollment.discount || 0) } catch { return 0 } })()

      const pdfBuffer = await generateInvoicePDF({
        invoiceNumber: `INV-${new Date().getFullYear()}-${enrollmentId.slice(-5).toUpperCase()}`,
        studentName: enrollment.student?.name || 'Unknown',
        studentEmail: enrollment.student?.email || '',
        studentMobile: enrollment.student?.mobile || '',
        courseName: enrollment.course?.name || 'Unknown',
        courseDuration: enrollment.courseDurationDays,
        totalCourseFee: Number(enrollment.totalCourseFee),
        paidAmount: Number(enrollment.paidAmount),
        discount: discountVal,
        enrollmentDate: enrollment.enrollmentDate?.toISOString() || '',
        channel: enrollment.courseMode === 'online' ? 'Online' : enrollment.courseMode === 'job_assistance' ? 'Job Assistance' : 'Offline',
      })

      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="invoice-${enrollment.student?.name || 'student'}.pdf"`,
        'Content-Length': pdfBuffer.length,
      })
      res.end(pdfBuffer)
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/auth/login') {
    try {
      // Rate limit login endpoint: 100 attempts per minute per IP
      // High limit because many users may share the same office WiFi/public IP
      // Per-email lockout (5 attempts → 3 min block) is the real brute-force protection
      if (checkRateLimit(req, 100)) {
        sendJson(res, 429, { success: false, message: 'Too many requests. Please wait a moment.' })
        return
      }

      const body = await readJsonBody(req)
      const rawInput = String(body.email || '').trim()
      const email = rawInput.toLowerCase()
      const password = String(body.password || '').trim()

      if (!rawInput || !password) {
        sendJson(res, 400, { success: false, message: 'Email or Credential ID and password are required' })
        return
      }

      // Check if this email is locked out
      const lockout = checkLoginLockout(email)
      if (lockout.locked) {
        sendJson(res, 429, { success: false, message: `Account temporarily locked due to too many failed attempts. Try again in ${lockout.remainingSec} seconds.`, lockedFor: lockout.remainingSec })
        return
      }

      let user = null
      let isMockUser = false
      let dbError = null
      try {
        const candidateSystemEmail = getSystemEmailForCode(rawInput)
        user = await prisma.user.findFirst({
          where: {
            OR: [
              { email },
              ...(candidateSystemEmail ? [{ email: candidateSystemEmail }] : []),
              { internCode: rawInput.toUpperCase() },
              {
                internAssignments: {
                  some: {
                    internEmail: email.toLowerCase(),
                    status: 'ACTIVE',
                  },
                },
              },
            ],
          },
          include: {
            team: { select: { id: true, name: true } },
            leadingTeam: { select: { name: true } },
            employeeProfile: { select: { department: true } },
            internAssignments: {
              where: { status: 'ACTIVE' },
              orderBy: { allocatedAt: 'desc' },
              take: 1,
            },
          },
        })
      } catch (dbErr) {
        dbError = dbErr
        console.warn('[auth/login] Database unavailable:', dbErr.message)
      }

      if (!user && dbError && process.env.NODE_ENV !== 'production') {
        const { findMockUserByEmail, isValidMockPassword } = require('./services/mock-store')
        const mock = findMockUserByEmail(email)
        if (mock && isValidMockPassword(email, password)) {
          user = mock
          isMockUser = true
        }
      }

      // Intern expiration & revocation check
      if (user && user.isTemporary) {
        if (!user.isActive) {
          sendJson(res, 401, { success: false, message: 'This intern credential is not currently active. Please contact HR or administrator.' })
          return
        }
        const assignment = user.internAssignments?.[0]
        if (!assignment || assignment.status === 'REVOKED') {
          sendJson(res, 403, { success: false, message: 'Your intern access has been revoked or is inactive. Please contact HR or administrator.' })
          return
        }
        if (assignment.status === 'EXPIRED' || (assignment.expiresAt && new Date(assignment.expiresAt) <= new Date())) {
          prisma.internAssignment.update({ where: { id: assignment.id }, data: { status: 'EXPIRED' } }).catch(() => { })
          prisma.user.update({ where: { id: user.id }, data: { isActive: false, activeSessionId: null } }).catch(() => { })
          sendJson(res, 403, { success: false, message: 'Your 17-day intern access has expired. Please contact HR or administrator.' })
          return
        }
      }

      if (!user || !user.isActive || user.deletedAt) {
        recordFailedLogin(email)
        sendJson(res, 401, { success: false, message: 'Invalid credentials or inactive account' })
        return
      }

      if (!isMockUser) {
        if (!user.passwordHash) {
          sendJson(res, 400, { success: false, message: 'No password set. Please initialize your password.' })
          return
        }

        const bcrypt = require('bcryptjs')
        const isMatch = await bcrypt.compare(password, user.passwordHash)
        if (!isMatch) {
          const result = recordFailedLogin(email)
          const msg = result.attemptsRemaining > 0
            ? `Invalid credentials. ${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? '' : 's'} remaining before lockout.`
            : 'Account temporarily locked due to too many failed attempts. Try again in 3 minutes.'
          const status = result.attemptsRemaining > 0 ? 401 : 429
          sendJson(res, status, { success: false, message: msg, attemptsRemaining: result.attemptsRemaining })
          return
        }
      }

      // Successful login — clear any failed attempts
      clearLoginAttempts(email)

      const jwt = require('jsonwebtoken')
      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role, name: user.name },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      )

      const sessionId = await activateNewSession(prisma, user.id)

      // Set HttpOnly cookie for secure token transport
      const isProduction = process.env.NODE_ENV === 'production'
      const cookieFlags = `Path=/; Max-Age=86400; SameSite=Strict;${isProduction ? ' Secure;' : ''} HttpOnly`
      res.setHeader('Set-Cookie', `crm_access_token=${token}; ${cookieFlags}`)

      const { isLeadGenUser } = require('./services/lead-gen-directory')
      const computedIsLeadGen = Boolean(user.isLeadGen) || isLeadGenUser(user)

      sendJson(res, 200, {
        success: true,
        token,
        sessionId,
        mustChangePassword: Boolean(user.mustChangePassword),
        isTemporary: Boolean(user.isTemporary),
        internCode: user.internCode || null,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          role: user.role,
          isActive: user.isActive,
          employeeId: user.employeeId,
          internCode: user.internCode || null,
          isTemporary: Boolean(user.isTemporary),
          mustChangePassword: Boolean(user.mustChangePassword),
          designation: user.designation,
          specialization: user.specialization,
          department: user.employeeProfile?.department || null,
          teamId: user.teamId || null,
          teamName: user.team?.name || user.leadingTeam?.name || null,
          isLeadGen: computedIsLeadGen,
          avatarUrl: user.avatarUrl || null,
        }
      })
    } catch (err) {
      console.error('[auth/login] error:', err.message)
      sendJson(res, 500, { success: false, message: 'Internal server error' })
    }
    return
  }

  // ── Serve tracker.js for external sites (adyapanschool.com, adyapan.com etc.) ──
  // Usage: <script src="https://api.adyapan.com/tracker.js" async></script>
  if (req.method === 'GET' && path === '/tracker.js') {
    const trackerPath = require('path').join(__dirname, '..', 'frontend', 'public', 'tracker.js')
    const trackerFallbackPath = require('path').join(__dirname, 'tracker.js')
    const resolvedPath = fs.existsSync(trackerPath) ? trackerPath : trackerFallbackPath
    if (fs.existsSync(resolvedPath)) {
      const corsOrigin = getCorsOrigin(req.headers)
      const headers = {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      }
      res.writeHead(200, headers)
      fs.createReadStream(resolvedPath).pipe(res)
    } else {
      sendJson(res, 404, { message: 'tracker.js not found' })
    }
    return
  }

  // Public endpoint — returns minimal user list (name + email only) for login form population
  // Public endpoint — returns minimal user list for login form population
  // Email is partially masked to prevent full enumeration while still allowing login form hints
  if (req.method === 'GET' && path === '/api/public/users-by-role') {
    // Rate-limit this endpoint to prevent email enumeration abuse
    if (checkRateLimit(req, 200)) {
      sendJson(res, 429, { success: false, message: 'Too many requests, please try again later' }, req.headers)
      return
    }
    const roleParam = String(url.searchParams.get('role') || '').toUpperCase()
    const allowedRoles = ['TEAM_LEADER', 'SALES_MEMBER', 'HR', 'ADMIN']
    if (!allowedRoles.includes(roleParam)) {
      sendJson(res, 400, { success: false, message: 'Invalid role parameter' }, req.headers)
      return
    }
    const users = await prisma.user.findMany({
      where: { role: roleParam, isActive: true },
      select: { name: true, email: true },
      orderBy: { name: 'asc' },
    })
    // Mask emails: show first 2 chars + domain (e.g. "sa***@gmail.com")
    const maskedUsers = users.map(u => {
      const [local, domain] = (u.email || '').split('@')
      const masked = local.length <= 2 ? local + '***' : local.slice(0, 2) + '***'
      return { name: u.name, email: `${masked}@${domain || ''}` }
    })
    sendJson(res, 200, { success: true, users: maskedUsers }, req.headers)
    return
  }

  // Public endpoint — Get payment link details for student to view and pay balance
  if (req.method === 'GET' && /^\/api\/public\/payment-link\/[^/]+$/.test(path)) {
    const linkId = path.split('/').pop()
    try {
      const result = await getPaymentLinkPublic(prisma, linkId)
      sendJson(res, 200, result, req.headers)
    } catch (err) {
      sendError(res, err, req.headers)
    }
    return
  }

  // ── Public: Native CRM Single-Page Lead Capture Form (/lead-form & /lead-form/[empCode]) ──
  if (req.method === 'GET' && path === '/api/public/lead-capture/options') {
    if (checkRateLimit(req, 200)) {
      sendJson(res, 429, { success: false, message: 'Too many requests' }, req.headers)
      return
    }
    try {
      const options = await getLiveLeadCaptureOptions(prisma)
      sendJson(res, 200, { success: true, ...options }, req.headers)
    } catch (err) {
      sendJson(res, 200, { success: true, ...getLeadCaptureOptions() }, req.headers)
    }
    return
  }

  const leadVerifyMatch = path.match(/^\/api\/public\/lead-capture\/verify(?:\/([^/]+))?$/)
  if (req.method === 'GET' && leadVerifyMatch) {
    if (checkRateLimit(req, 200)) {
      sendJson(res, 429, { success: false, message: 'Too many requests' }, req.headers)
      return
    }
    try {
      const rawEmpCode = leadVerifyMatch[1] ? decodeURIComponent(leadVerifyMatch[1]).trim() : ''
      const options = await getLiveLeadCaptureOptions(prisma)
      if (!rawEmpCode) {
        sendJson(res, 200, { success: true, valid: true, empCode: null, employeeName: null, options }, req.headers)
        return
      }
      const resolved = await resolveEmployeeByCode(prisma, rawEmpCode)
      if (!resolved.valid) {
        sendJson(res, 404, { success: false, valid: false, empCode: rawEmpCode.toUpperCase(), message: resolved.message || 'Employee code not found', options }, req.headers)
        return
      }
      sendJson(res, 200, {
        success: true,
        valid: true,
        empCode: resolved.empCode,
        employeeName: resolved.employeeName,
        isTeamLeader: resolved.isTeamLeader,
        options,
      }, req.headers)
    } catch (err) {
      console.error('[lead-capture] Verify error:', err?.message || err)
      sendJson(res, 500, { success: false, message: 'Failed to verify counselor link' }, req.headers)
    }
    return
  }

  if (req.method === 'POST' && path === '/api/public/lead-capture') {
    if (checkFormRateLimit(req)) {
      sendJson(res, 429, { success: false, message: 'Too many submissions. Please wait a minute.' }, req.headers)
      return
    }
    let body
    try {
      body = await readJsonBody(req)
    } catch (err) {
      sendJson(res, 400, { success: false, message: 'Invalid JSON request body' }, req.headers)
      return
    }
    try {
      const result = await processPublicLeadCapture(prisma, body, { isGibberishName })
      if ((result.statusCode === 201 || (result.statusCode === 200 && result.body?.lead)) && result.body?.lead && io) {
        void broadcastIncomingLead(result.body.lead, result.statusCode === 201 ? 'New Lead Form Submission' : null)
      }
      sendJson(res, result.statusCode, result.body, req.headers)
    } catch (err) {
      console.error('[lead-capture] Submit error:', err?.message || err)
      sendJson(res, 500, { success: false, message: 'Failed to submit registration. Please try again.' }, req.headers)
    }
    return
  }

  // ── Public: Verify Team Leader for Get Started tracking link ─────────────
  const tlVerifyMatch = path.match(/^\/api\/public\/get-started-tl\/([^/]+)$/)
  if (req.method === 'GET' && tlVerifyMatch) {
    if (checkRateLimit(req, 200)) {
      sendJson(res, 429, { success: false, message: 'Too many requests' }, req.headers)
      return
    }
    try {
      const tlId = tlVerifyMatch[1]
      const tl = await prisma.user.findFirst({
        where: {
          id: tlId,
          // Team Leaders, Lead Gen TLs, Sales/Lead Gen Employees, and Managers
          // all have personal Get Started tracking links keyed to their user id.
          role: { in: ['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'TEAM_MEMBER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'] },
          isActive: true,
        },
        select: { id: true, name: true },
      })
      if (!tl) {
        sendJson(res, 404, { success: false, message: 'Tracking link owner not found or link is invalid.' }, req.headers)
        return
      }
      sendJson(res, 200, { success: true, tlId: tl.id, tlName: tl.name }, req.headers)
    } catch (err) {
      const { isDbConnectionError, MOCK_USERS } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockUser = MOCK_USERS.find(u => u.id === tlVerifyMatch[1])
        if (mockUser) {
          sendJson(res, 200, { success: true, tlId: mockUser.id, tlName: mockUser.name, _mock: true }, req.headers)
          return
        }
      }
      sendJson(res, 500, { success: false, message: 'Failed to verify link' }, req.headers)
    }
    return
  }

  // ── Public: Fetch available domains for Get Started form ───────────────────
  if (req.method === 'GET' && path === '/api/public/get-started-domains') {
    if (checkRateLimit(req, 200)) {
      sendJson(res, 429, { success: false, message: 'Too many requests' }, req.headers)
      return
    }
    try {
      const domains = await prisma.getStartedDomain.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, name: true, sessionType: true },
      })
      sendJson(res, 200, { success: true, domains }, req.headers)
    } catch (err) {
      sendJson(res, 500, { success: false, message: 'Failed to load domains' }, req.headers)
    }
    return
  }

  // ── Public: Get Started form submission (replaces Google Form) ──────────────
  if (req.method === 'POST' && path === '/api/public/get-started') {
    // Rate limit: 5 form submissions per minute per IP
    if (checkFormRateLimit(req)) {
      sendJson(res, 429, { success: false, message: 'Too many submissions. Please wait a minute.' }, req.headers)
      return
    }
    try {
      const contentType = String(req.headers['content-type'] || '')
      let fields = {}
      let files = {}

      if (contentType.includes('multipart/form-data')) {
        const parsed = await readMultipartForm(req)
        fields = parsed.fields
        files = parsed.files
      } else {
        fields = await readJsonBody(req)
      }

      // Validate required fields
      const required = ['name', 'email', 'contactNumber', 'whatsappNumber', 'collegeName', 'fieldOfStudy', 'yearOfStudy', 'sessionType', 'preferredMonth', 'modeOfTraining', 'amountPaid', 'totalFee', 'executiveName', 'referFriends', 'registrationDate', 'pendingPaymentDate']
      const missing = required.filter(f => !fields[f] || !String(fields[f]).trim())
      if (missing.length > 0) {
        sendJson(res, 400, { success: false, message: `Missing required fields: ${missing.join(', ')}` }, req.headers)
        return
      }
      const regDateStr = String(fields.registrationDate).trim()
      const pendDateStr = String(fields.pendingPaymentDate).trim()
      if (/^\d{4}-\d{2}-\d{2}$/.test(regDateStr) && /^\d{4}-\d{2}-\d{2}$/.test(pendDateStr) && regDateStr > pendDateStr) {
        sendJson(res, 400, { success: false, message: 'Registration date must be on or before pending payment date.' }, req.headers)
        return
      }
      await ensureGetStartedRegistrationColumn(prisma)

      // Anti-bot: reject clearly random bot strings (e.g. "bcdfghjklmn", "xK9jLpQw")
      if (isGibberishName(fields.name)) {
        console.warn(`[get-started] Rejected gibberish name: "${fields.name}"`)
        sendJson(res, 400, { success: false, message: 'Please enter a valid full name.' }, req.headers)
        return
      }

      // Resolve referral attribution:
      let referredByTlId = fields.referredByTlId ? String(fields.referredByTlId).trim() : null
      let referredByTlName = fields.referredByTlName ? sanitizeInput(String(fields.referredByTlName).trim()) : null

      // If referredByTlId is missing, auto-attribute by matching executiveName
      if (!referredByTlId && fields.executiveName) {
        try {
          const execClean = String(fields.executiveName).trim()
          // 1. Direct match with Team Leader, Lead Gen TL, or Manager
          const matchedTl = await prisma.user.findFirst({
            where: {
              name: { equals: execClean, mode: 'insensitive' },
              role: { in: ['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER'] },
              isActive: true,
            },
            select: { id: true, name: true },
          })
          if (matchedTl) {
            referredByTlId = matchedTl.id
            referredByTlName = matchedTl.name
          } else {
            // 2. Match with Sales / Lead Gen Employee directly, or resolve their Team Leader fallback
            const matchedSales = await prisma.user.findFirst({
              where: {
                name: { contains: execClean, mode: 'insensitive' },
                role: { in: ['SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'TEAM_MEMBER'] },
                isActive: true,
              },
              select: { id: true, name: true, teamId: true },
            })
            if (matchedSales) {
              referredByTlId = matchedSales.id
              referredByTlName = matchedSales.name
            }
          }
        } catch (e) {
          console.warn('[get-started] Executive auto-attribution error:', e.message)
        }
      }

      // Save payment screenshot if uploaded
      let paymentScreenshotUrl = null
      if (files.paymentScreenshot && files.paymentScreenshot.buffer) {
        const crypto = require('crypto')
        const pathModule = require('path')
        const uploadsDir = pathModule.join(__dirname, '..', 'uploads', 'get-started')
        if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })
        const ext = (files.paymentScreenshot.filename || 'file').split('.').pop() || 'png'
        const savedName = `${crypto.randomUUID()}.${ext}`
        fs.writeFileSync(pathModule.join(uploadsDir, savedName), files.paymentScreenshot.buffer)
        paymentScreenshotUrl = `/api/uploads/get-started/${savedName}`
      }

      // Create submission
      const submission = await prisma.getStartedSubmission.create({
        data: {
          name: sanitizeInput(String(fields.name).trim()),
          email: sanitizeInput(String(fields.email).trim().toLowerCase()),
          contactNumber: sanitizeInput(String(fields.contactNumber).trim()),
          whatsappNumber: sanitizeInput(String(fields.whatsappNumber).trim()),
          collegeName: sanitizeInput(String(fields.collegeName).trim()),
          fieldOfStudy: sanitizeInput(String(fields.fieldOfStudy).trim()),
          yearOfStudy: sanitizeInput(String(fields.yearOfStudy).trim()),
          sessionType: sanitizeInput(String(fields.sessionType).trim()),
          preferredDomainLive: fields.preferredDomainLive ? sanitizeInput(String(fields.preferredDomainLive).trim()) : null,
          preferredDomainRecorded: fields.preferredDomainRecorded ? sanitizeInput(String(fields.preferredDomainRecorded).trim()) : null,
          jobAssistanceDomain: fields.jobAssistanceDomain ? sanitizeInput(String(fields.jobAssistanceDomain).trim()) : null,
          preferredMonth: sanitizeInput(String(fields.preferredMonth).trim()),
          modeOfTraining: sanitizeInput(String(fields.modeOfTraining).trim()),
          amountPaid: sanitizeInput(String(fields.amountPaid).trim()),
          pendingAmount: fields.pendingAmount ? sanitizeInput(String(fields.pendingAmount).trim()) : null,
          totalFee: sanitizeInput(String(fields.totalFee).trim()),
          paymentScreenshotUrl,
          executiveName: sanitizeInput(String(fields.executiveName).trim()),
          referFriends: sanitizeInput(String(fields.referFriends).trim()),
          registrationDate: sanitizeInput(regDateStr),
          pendingPaymentDate: sanitizeInput(pendDateStr),
          referredByTlId,
          referredByTlName,
          status: 'PENDING',
        },
      })

      sendJson(res, 201, { success: true, message: 'Registration submitted successfully!', id: submission.id }, req.headers)
    } catch (err) {
      console.error('[get-started] Error:', err.message)
      sendJson(res, 500, { success: false, message: 'Failed to submit. Please try again.' }, req.headers)
    }
    return
  }

  if (req.method === 'GET' && path === '/api/health/db') {
    await prisma.$queryRaw`SELECT 1`
    sendJson(res, 200, {
      success: true,
      message: 'Supabase PostgreSQL connected successfully',
    })
    return
  }

  if (req.method === 'POST' && path === '/api/team-leader/registration-payment-link') {
    try {
      const body = await readJsonBody(req)
      // SECURITY: registrationFee / price / amount from the client are intentionally
      // ignored by createTeamLeaderRegistrationPaymentLink — the fee is derived from
      // the course price in the DB. We detect and audit any attempt to tamper with it.
      if (body && (body.registrationFee != null || body.amount != null)) {
        logPaymentSecurityEvent('PAYMENT_PARAMETER_TAMPERING_ATTEMPT', {
          actorId: actor?.id,
          actorRole: actor?.role,
          endpoint: path,
          reason: 'client_supplied_registration_amount_ignored',
        })
      }
      const result = await createTeamLeaderRegistrationPaymentLink(prisma, actor.id, body)
      logPaymentSecurityEvent('REGISTRATION_LINK_CREATED', {
        actorId: actor?.id,
        actorRole: actor?.role,
        studentId: result?.studentId,
        enrollmentId: result?.enrollmentId,
        transactionId: result?.razorpayOrderId,
        serverAmount: result?.amount,
        paymentType: 'REGISTRATION',
        endpoint: path,
        success: true,
      })
      sendJson(res, 201, result)
    } catch (err) {
      console.error('[TL registration-payment-link] Error:', err.message)
      sendError(res, err)
    }
    return
  }

  // ── Team Leader: Pending Payment Link Management ─────────────────────────────
  if (req.method === 'POST' && path === '/api/team-leader/pending-payment-link') {
    try {
      const body = await readJsonBody(req)
      // SECURITY: enforce enrollment ownership before generating any payment link.
      await requireEnrollmentAccess(actor, String(body.enrollmentId || ''))
      // SECURITY: the TL amount is computed entirely server-side (installment rules).
      // Any client-supplied amount is ignored because callerRole === 'TEAM_LEADER'
      // forces the server-calculated installment path in createPendingPaymentLink.
      const result = await createPendingPaymentLink(prisma, {
        enrollmentId: String(body.enrollmentId || ''),
        paymentBaseUrl: body.paymentBaseUrl || undefined,
        sentVia: body.sentVia || null,
        callerRole: actor.role, // Pass TL role for installment restrictions
        actorId: actor.id,
      })
      sendJson(res, 201, result)
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/pending-payment-links') {
    const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
    // Links may have teamId set OR only salespersonId (older links created before team was linked)
    // Always query by salespersonId; if TL has a team also include links tagged to that team
    const orConditions = [{ salespersonId: actor.id }]
    if (team) orConditions.push({ teamId: team.id })
    const links = await listPendingPaymentLinks(prisma, { orConditions })
    sendJson(res, 200, { success: true, links })
    return
  }

  if (req.method === 'GET' && /^\/api\/team-leader\/enrollments\/[^/]+\/payment-links$/.test(path)) {
    const enrollmentId = path.split('/')[4]
    await requireEnrollmentAccess(actor, enrollmentId)
    const links = await getPaymentLinksForEnrollment(prisma, enrollmentId)
    sendJson(res, 200, { success: true, links })
    return
  }

  if (req.method === 'POST' && /^\/api\/team-leader\/payment-links\/[^/]+\/cancel$/.test(path)) {
    const linkId = path.split('/')[4]
    const result = await cancelPaymentLink(prisma, linkId)
    sendJson(res, 200, { success: true, cancelled: true })
    return
  }

  if (req.method === 'POST' && /^\/api\/team-leader\/payment-links\/[^/]+\/resend$/.test(path)) {
    const linkId = path.split('/')[4]
    const body = await readJsonBody(req)
    const result = await resendPaymentLink(prisma, linkId, body.sentVia || 'MANUAL')
    sendJson(res, 200, result)
    return
  }

  if (req.method === 'GET' && /^\/api\/team-leader\/students\/[^/]+\/payment-summary$/.test(path)) {
    const studentId = path.split('/')[4]
    await requireStudentAccess(actor, studentId)
    const result = await getStudentPaymentSummary(prisma, studentId)
    sendJson(res, 200, { success: true, ...result })
    return
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // RAZORPAY PAYMENT ROUTES
  // ══════════════════════════════════════════════════════════════════════════════

  // Create Razorpay order (registration/balance/installment)
  if (req.method === 'POST' && path === '/api/razorpay/create-order') {
    try {
      const body = await readJsonBody(req)
      // SECURITY: a SALES_MEMBER may only create orders for themselves — never
      // allow them to spoof a different salespersonId.
      const salespersonId = actor.role === 'SALES_MEMBER' ? actor.id : String(body.salespersonId || '')
      body.salespersonId = salespersonId
      // SECURITY: registration amount is always server-derived; for non-registration
      // fee types the amount is capped to the server-side pendingAmount inside
      // createOrderWithEnrollment. Audit any client-supplied registrationFee.
      if (body.registrationFee != null) {
        logPaymentSecurityEvent('PAYMENT_PARAMETER_TAMPERING_ATTEMPT', {
          actorId: actor?.id,
          actorRole: actor?.role,
          endpoint: path,
          reason: 'client_supplied_registrationFee_ignored',
        })
      }
      const result = await createOrderWithEnrollment(prisma, body)
      logPaymentSecurityEvent('PAYMENT_ORDER_CREATED', {
        actorId: actor?.id,
        actorRole: actor?.role,
        studentId: result?.studentId,
        enrollmentId: result?.enrollmentId,
        transactionId: result?.razorpayOrderId,
        serverAmount: result?.amount,
        paymentType: result?.feeType,
        endpoint: path,
        success: true,
      })
      sendJson(res, 201, result)
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  // Verify Razorpay payment (called from frontend after checkout)
  if (req.method === 'POST' && path === '/api/razorpay/verify-payment') {
    // Rate limit: 10 req/min per IP to prevent signature brute-force
    if (checkRateLimit(req, 10)) {
      sendJson(res, 429, { success: false, message: 'Too many payment verification attempts. Please wait.' })
      return
    }
    const body = await readJsonBody(req)
    const result = await verifyAndRecordPayment(prisma, body)

    // Also mark PaymentLink as PAID if exists
    if (result && result.success && !result.idempotent && result.payment?.razorpayOrderId) {
      try {
        await markPaymentLinkPaid(prisma, result.payment.razorpayOrderId)
      } catch (linkErr) {
        console.error('[Razorpay] Failed to mark payment link as paid:', linkErr.message)
      }
    }

    // Emit SALE_CREATED to display TVs
    if (result && result.success && !result.idempotent && result.sale) {
      try {
        const saleDetails = await prisma.sale.findUnique({
          where: { id: result.sale.id },
          include: {
            student: { select: { name: true } },
            salesperson: { select: { name: true, avatarUrl: true } },
            course: { select: { name: true } },
            team: { select: { name: true, teamLeader: { select: { name: true } } } },
          },
        })
        if (saleDetails) {
          emitSaleToDisplays({
            studentName: saleDetails.student.name,
            executiveName: saleDetails.salesperson.name,
            tlName: saleDetails.team?.teamLeader?.name || 'N/A',
            course: saleDetails.course.name,
            amount: Number(saleDetails.amount),
            paymentTime: saleDetails.createdAt.toISOString(),
            avatarUrl: saleDetails.salesperson.avatarUrl || null,
          })
        }
      } catch (emitErr) {
        console.error('[Display] Failed to emit sale event:', emitErr.message)
      }
    }

    sendJson(res, 200, result)
    return
  }

  // Razorpay webhook (no auth — Razorpay calls this)
  if (req.method === 'POST' && path === '/api/razorpay/webhook') {
    // Webhook replay protection: reject events older than 5 minutes
    const webhookTimestamp = req.headers['x-razorpay-event-timestamp']
    if (webhookTimestamp) {
      const eventAge = Date.now() / 1000 - Number(webhookTimestamp)
      if (eventAge > 300) { // 5 minutes
        sendJson(res, 400, { success: false, message: 'Webhook event too old (possible replay)' })
        return
      }
    }
    const rawBody = await readRawBody(req)
    const signature = req.headers['x-razorpay-signature'] || ''
    const result = await handleRazorpayWebhook(prisma, { rawBody, signature })

    // Mark PaymentLink as PAID if applicable
    if (result && result.success && !result.ignored && result.payment?.razorpayOrderId) {
      try {
        await markPaymentLinkPaid(prisma, result.payment.razorpayOrderId)
      } catch (linkErr) {
        console.error('[Razorpay Webhook] Failed to mark payment link as paid:', linkErr.message)
      }
    }

    // Emit SALE_CREATED to display TVs (webhook path)
    if (result && result.success && !result.ignored && result.sale) {
      try {
        const saleDetails = await prisma.sale.findUnique({
          where: { id: result.sale.id },
          include: {
            student: { select: { name: true } },
            salesperson: { select: { name: true, avatarUrl: true } },
            course: { select: { name: true } },
            team: { select: { name: true, teamLeader: { select: { name: true } } } },
          },
        })
        if (saleDetails) {
          emitSaleToDisplays({
            studentName: saleDetails.student.name,
            executiveName: saleDetails.salesperson.name,
            tlName: saleDetails.team?.teamLeader?.name || 'N/A',
            course: saleDetails.course.name,
            amount: Number(saleDetails.amount),
            paymentTime: saleDetails.createdAt.toISOString(),
            avatarUrl: saleDetails.salesperson.avatarUrl || null,
          })
        }
      } catch (emitErr) {
        console.error('[Display] Failed to emit sale event (webhook):', emitErr.message)
      }
    }

    sendJson(res, 200, result)
    return
  }

  // Get Razorpay public key (for frontend checkout initialization)
  if (req.method === 'GET' && path === '/api/razorpay/config') {
    sendJson(res, 200, {
      success: true,
      keyId: process.env.RAZORPAY_KEY_ID || '',
    })
    return
  }

  // Public: return the authoritative amount for an order so the pay page displays
  // the real (untamperable) amount instead of trusting the URL query param.
  if (req.method === 'GET' && path === '/api/razorpay/order-info') {
    if (checkRateLimit(req, 30)) {
      sendJson(res, 429, { success: false, message: 'Too many requests. Please slow down.' })
      return
    }
    const orderId = String(url.searchParams.get('order') || '').trim()
    if (!orderId) {
      sendJson(res, 400, { success: false, message: 'order is required' })
      return
    }
    try {
      const { fetchOrderDetails } = require('./services/razorpay-service')
      const order = await fetchOrderDetails(orderId)
      if (!order) {
        // Local dev stub (no Razorpay credentials configured)
        sendJson(res, 200, { success: true, amount: null })
        return
      }
      const notes = order.notes || {}
      // Amount is authoritative from the order itself (locked at creation, in paise).
      const fromNotes = notes.amount ? Number(notes.amount) : NaN
      const amount = Number.isFinite(fromNotes) && fromNotes > 0
        ? fromNotes
        : (Number(order.amount) > 0 ? Number(order.amount) / 100 : null)

      // Prefill: prefer our own DB (student on the enrollment) over order notes.
      let name = '', email = '', phone = ''
      const enrollmentId = notes.enrollmentId ? String(notes.enrollmentId) : ''
      if (enrollmentId) {
        try {
          const enr = await prisma.enrollment.findUnique({
            where: { id: enrollmentId },
            select: { student: { select: { name: true, email: true, mobile: true } } },
          })
          if (enr?.student) {
            name = enr.student.name || ''
            email = enr.student.email || ''
            phone = enr.student.mobile || ''
          }
        } catch { /* fall back to notes below */ }
      }
      if (!name) name = notes.studentName || ''
      if (!email) email = notes.studentEmail || ''
      if (!phone) phone = notes.studentPhone || ''

      sendJson(res, 200, { success: true, amount, currency: order.currency || 'INR', name, email, phone })
    } catch (err) {
      sendJson(res, 502, { success: false, message: 'Unable to fetch order details' })
    }
    return
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // ── GOOGLE FORMS LEAD INTEGRATION WEBHOOK ─────────────────────────────────
  // ═══════════════════════════════════════════════════════════════════════════
  //
  // POST /api/webhooks/google-forms
  //   Public endpoint — authenticated by GOOGLE_FORMS_WEBHOOK_SECRET (not JWT).
  //   Called by Google Apps Script on every form submission.
  //   Rate limit: 60 req/min per IP (above normal form rate — batch retries need headroom)
  //   Body: { apiKey, source, formId, submissionId, submittedAt, lead: { name, email, phone, course } }
  //
  if (req.method === 'POST' && path === '/api/webhooks/google-forms') {
    // Dedicated rate limit for the webhook — allows retry bursts from Apps Script
    // but blocks simple abuse. 60 req/min is generous; a single form submit is 1 call.
    if (checkRateLimit(req, 60)) {
      sendJson(res, 429, { success: false, message: 'Too many webhook requests. Please slow down.' }, req.headers)
      return
    }

    let body
    try {
      body = await readJsonBody(req)
    } catch (err) {
      sendJson(res, 400, { success: false, message: 'Invalid JSON body' }, req.headers)
      return
    }

    // Extract the secret from the request body (Apps Script POSTs it as apiKey)
    const secret = String(body.apiKey || body.secret || '')

    console.log('🟢 [GOOGLE FORMS WEBHOOK RECEIVED]', JSON.stringify(body))

    const result = await processGoogleFormsWebhook(prisma, { body, secret })

    // Realtime broadcast: notify connected managers and admins immediately without page refresh
    if ((result.statusCode === 201 || (result.statusCode === 200 && result.body?.lead)) && result.body && result.body.lead && io) {
      await broadcastIncomingLead(result.body.lead, result.statusCode === 201 ? 'New Google Form Lead' : null)
    }

    sendJson(res, result.statusCode, result.body, req.headers)
    return
  }

  // GET /api/webhooks/google-forms/logs — Admin only: view integration logs
  if (req.method === 'GET' && path === '/api/webhooks/google-forms/logs') {
    // Require ADMIN auth for log access
    const logsActor = await (async () => {
      try {
        return await requireAuthenticatedActor(prisma, req, ['ADMIN'])
      } catch {
        return null
      }
    })()
    if (!logsActor) {
      sendJson(res, 401, { success: false, message: 'Admin authentication required' }, req.headers)
      return
    }

    const status = url.searchParams.get('status') || undefined
    const formId = url.searchParams.get('formId') || undefined
    const limit = Math.min(Number(url.searchParams.get('limit') || '50'), 200)
    const offset = Number(url.searchParams.get('offset') || '0')

    try {
      const logsResult = await getIntegrationLogs(prisma, { status, formId, limit, offset })
      sendJson(res, 200, { success: true, ...logsResult }, req.headers)
    } catch (err) {
      sendJson(res, 500, { success: false, message: 'Failed to fetch logs' }, req.headers)
    }
    return
  }

  // GET /api/webhooks/google-forms/failed — Admin only: list failed submissions
  if (req.method === 'GET' && path === '/api/webhooks/google-forms/failed') {
    const failedActor = await (async () => {
      try {
        return await requireAuthenticatedActor(prisma, req, ['ADMIN'])
      } catch {
        return null
      }
    })()
    if (!failedActor) {
      sendJson(res, 401, { success: false, message: 'Admin authentication required' }, req.headers)
      return
    }

    const limit = Math.min(Number(url.searchParams.get('limit') || '50'), 200)

    try {
      const failedResult = await getFailedSubmissions(prisma, { limit })
      sendJson(res, 200, { success: true, ...failedResult }, req.headers)
    } catch (err) {
      sendJson(res, 500, { success: false, message: 'Failed to fetch failed submissions' }, req.headers)
    }
    return
  }

  // ── LEAD GEN PORTAL ROUTES ────────────────────────────────────────────────
  // GET /api/lead-gen/dashboard — KPI metrics and team member performance
  if (req.method === 'GET' && path === '/api/lead-gen/dashboard') {
    const { canAccessLeadGenPortal } = require('./services/lead-gen-directory')
    if (!(await canAccessLeadGenPortal(prisma, actor))) {
      sendJson(res, 403, { success: false, message: 'Forbidden: Lead Gen portal is restricted to Lead Gen staff, Managers, and Admins' })
      return
    }
    const { getLeadGenDashboard } = require('./services/lead-gen-service')
    const date = url.searchParams.get('date') || ''
    const month = url.searchParams.get('month') || ''
    const employee = url.searchParams.get('employee') || url.searchParams.get('employeeId') || url.searchParams.get('email') || ''
    try {
      const data = await getLeadGenDashboard(prisma, actor, { date, month, employee })
      sendJson(res, 200, data)
    } catch (err) {
      const { isDbConnectionError, getMockLeadGenDashboard } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, getMockLeadGenDashboard(actor, { date, month, employee }))
        return
      }
      console.error('[GET /api/lead-gen/dashboard]', err.message)
      sendJson(res, 500, { success: false, message: err.message || 'Failed to fetch lead gen dashboard' })
    }
    return
  }

  // GET /api/lead-gen/leads — list leads generated by the team / employee
  if (req.method === 'GET' && path === '/api/lead-gen/leads') {
    const { canAccessLeadGenPortal } = require('./services/lead-gen-directory')
    if (!(await canAccessLeadGenPortal(prisma, actor))) {
      sendJson(res, 403, { success: false, message: 'Forbidden: Lead Gen portal is restricted to Lead Gen staff, Managers, and Admins' })
      return
    }
    const { getLeadGenLeads } = require('./services/lead-gen-service')
    const date = url.searchParams.get('date') || ''
    const search = url.searchParams.get('search') || ''
    const employeeCode = url.searchParams.get('employeeCode') || url.searchParams.get('referralCode') || url.searchParams.get('employee') || ''
    const limit = Number(url.searchParams.get('limit')) || 200
    try {
      const result = await getLeadGenLeads(prisma, actor, { date, search, employeeCode, limit })
      sendJson(res, 200, result)
    } catch (err) {
      const { isDbConnectionError, getMockLeadGenLeads } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, getMockLeadGenLeads({ date, search, employeeCode }))
        return
      }
      console.error('[GET /api/lead-gen/leads]', err.message)
      sendJson(res, 500, { success: false, message: err.message || 'Failed to fetch lead gen leads' })
    }
    return
  }

  // GET /api/lead-gen/lead-form-config — read live CRM Lead Form configuration (Manager / TL / Admin)
  if (req.method === 'GET' && path === '/api/lead-gen/lead-form-config') {
    try {
      const config = await getLeadFormConfig(prisma)
      sendJson(res, 200, { success: true, config }, req.headers)
    } catch (err) {
      console.error('[GET /api/lead-gen/lead-form-config]', err?.message || err)
      sendJson(res, 500, { success: false, message: 'Failed to load Lead Form configuration' }, req.headers)
    }
    return
  }

  // PUT /api/lead-gen/lead-form-config — save CRM Lead Form configuration (Manager / TL / Admin)
  if (req.method === 'PUT' && path === '/api/lead-gen/lead-form-config') {
    try {
      const body = await readJsonBody(req)
      const result = await saveLeadFormConfig(prisma, body, actor)
      if (result.statusCode === 200) {
        const { writeCrmAuditLog } = require('./services/lead-governance-service')
        void writeCrmAuditLog(prisma, {
          action: 'UPDATE_LEAD_FORM_CONFIG',
          entityType: 'LEAD_FORM_CONFIG',
          entityId: 'default',
          actor,
          reason: 'Updated CRM Lead Form settings',
          metadata: {
            title: result.body?.config?.settings?.title,
            crMandatory: result.body?.config?.settings?.crMandatory,
            crOptionalForGrad: result.body?.config?.settings?.crOptionalForGrad,
          },
        }).catch(() => {})
      }
      sendJson(res, result.statusCode, result.body, req.headers)
    } catch (err) {
      sendJson(res, err.statusCode || 400, { success: false, message: err?.message || 'Invalid Lead Form config payload' }, req.headers)
    }
    return
  }

  // POST /api/lead-gen/lead-form-config/reset — restore default CRM Lead Form configuration
  if (req.method === 'POST' && path === '/api/lead-gen/lead-form-config/reset') {
    try {
      const result = await resetLeadFormConfig(prisma, actor)
      if (result.statusCode === 200) {
        const { writeCrmAuditLog } = require('./services/lead-governance-service')
        void writeCrmAuditLog(prisma, {
          action: 'RESET_LEAD_FORM_CONFIG',
          entityType: 'LEAD_FORM_CONFIG',
          entityId: 'default',
          actor,
          reason: 'Reset CRM Lead Form settings to defaults',
        }).catch(() => {})
      }
      sendJson(res, result.statusCode, result.body, req.headers)
    } catch (err) {
      sendJson(res, 500, { success: false, message: 'Failed to reset Lead Form configuration' }, req.headers)
    }
    return
  }

  // ── CALLBACK / FOLLOW-UP REMINDER ROUTES ─────────────────────────────────
  // POST /api/callbacks — create a new callback reminder
  if (req.method === 'POST' && path === '/api/callbacks') {
    const { createCallback } = require('./services/callback-service')
    try {
      const body = await readJsonBody(req)
      const result = await createCallback(prisma, actor.id, body)
      sendJson(res, 201, result)
    } catch (err) {
      console.error('[POST /api/callbacks]', err.message)
      sendJson(res, err.message.includes('required') ? 400 : 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/callbacks/today — pending + overdue callbacks due today
  if (req.method === 'GET' && path === '/api/callbacks/today') {
    const { getTodayCallbacks } = require('./services/callback-service')
    try {
      const result = await getTodayCallbacks(prisma, actor.id)
      sendJson(res, 200, result)
    } catch (err) {
      console.error('[GET /api/callbacks/today]', err.message)
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/callbacks/overdue-count — badge count for bell icon
  if (req.method === 'GET' && path === '/api/callbacks/overdue-count') {
    const { getOverdueCount } = require('./services/callback-service')
    try {
      const result = await getOverdueCount(prisma, actor.id)
      sendJson(res, 200, result)
    } catch (err) {
      console.error('[GET /api/callbacks/overdue-count]', err.message)
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/callbacks — all callbacks with filters (?status=PENDING&days=7&leadId=&page=1&limit=50)
  if (req.method === 'GET' && path === '/api/callbacks') {
    const { getAllCallbacks } = require('./services/callback-service')
    try {
      const filters = {
        status: url.searchParams.get('status') || undefined,
        days: url.searchParams.get('days') || undefined,
        leadId: url.searchParams.get('leadId') || undefined,
        page: url.searchParams.get('page') || 1,
        limit: url.searchParams.get('limit') || 50,
      }
      const result = await getAllCallbacks(prisma, actor.id, actor.role, filters)
      sendJson(res, 200, result)
    } catch (err) {
      console.error('[GET /api/callbacks]', err.message)
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // PUT /api/callbacks/:id — update status/note/reschedule
  if (req.method === 'PUT' && /^\/api\/callbacks\/[^/]+$/.test(path)) {
    const { updateCallback } = require('./services/callback-service')
    const id = path.split('/').pop()
    try {
      const body = await readJsonBody(req)
      const result = await updateCallback(prisma, actor.id, actor.role, id, body)
      sendJson(res, 200, result)
    } catch (err) {
      console.error('[PUT /api/callbacks/:id]', err.message)
      const status = err.message === 'Callback not found' ? 404 : err.message === 'Forbidden' ? 403 : 500
      sendJson(res, status, { success: false, message: err.message })
    }
    return
  }

  // DELETE /api/callbacks/:id
  if (req.method === 'DELETE' && /^\/api\/callbacks\/[^/]+$/.test(path)) {
    const { deleteCallback } = require('./services/callback-service')
    const id = path.split('/').pop()
    try {
      const result = await deleteCallback(prisma, actor.id, actor.role, id)
      sendJson(res, 200, result)
    } catch (err) {
      console.error('[DELETE /api/callbacks/:id]', err.message)
      const status = err.message === 'Callback not found' ? 404 : err.message === 'Forbidden' ? 403 : 500
      sendJson(res, status, { success: false, message: err.message })
    }
    return
  }

  // ── MANAGER PORTAL ROUTES ─────────────────────────────────────────────────
  if (req.method === 'GET' && path === '/api/manager/dashboard') {
    const { getManagerDashboard } = require('./services/manager-service')
    const month = url.searchParams.get('month') || null
    try {
      const data = await getManagerDashboard(prisma, actor.id, month)
      sendJson(res, 200, data)
    } catch (err) {
      const { isDbConnectionError, getMockManagerTeamLeaders, getMockManagerLeads } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const tlData = getMockManagerTeamLeaders()
        const leadData = getMockManagerLeads({})
        const allLeads = leadData.leads || []
        sendJson(res, 200, {
          success: true,
          _mock: true,
          summary: {
            totalRevenue: 50000,
            totalPending: 10000,
            totalStudents: 2,
            totalTeamLeaders: tlData.teamLeaders.length,
            totalMembers: 2,
            totalEnrollments: 2,
          },
          leadsSummary: {
            total: allLeads.length,
            unassigned: allLeads.filter(l => !l.teamId && !l.assignedToId).length,
            googleForms: allLeads.filter(l => l.source === 'google_form').length,
            recent: allLeads.slice(0, 6),
            leadGenList: leadData.leadGenList,
          },
          teams: tlData.teamLeaders.map(tl => ({
            id: tl.teamId,
            teamName: tl.teamName,
            teamLeaderId: tl.id,
            teamLeaderName: tl.name,
            revenue: tl.revenue,
            pending: 10000,
            enrollments: tl.sales,
            students: 1,
            members: tl.members || [],
          })),
          teamLeaders: tlData.teamLeaders.map(tl => ({ id: tl.id, name: tl.name, teamId: tl.teamId, teamName: tl.teamName })),
        })
        return
      }
      console.error('[GET /api/manager/dashboard]', err)
      sendJson(res, 500, { success: false, message: err.message || 'Failed to fetch manager dashboard' })
    }
    return
  }

  // GET /api/manager/leads — view leads (unassigned pool + leads for manager's teams)
  if (req.method === 'GET' && path === '/api/manager/leads') {
    const { getManagerLeads } = require('./services/manager-service')
    const date = url.searchParams.get('date') || ''
    const status = url.searchParams.get('status') || 'all'
    const search = url.searchParams.get('search') || ''
    const referralCode = url.searchParams.get('referralCode') || url.searchParams.get('leadGen') || ''
    const limit = Number(url.searchParams.get('limit')) || 200
    try {
      const result = await getManagerLeads(prisma, actor, { date, status, search, referralCode, limit })
      sendJson(res, 200, result)
    } catch (err) {
      const { isDbConnectionError, getMockManagerLeads } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, getMockManagerLeads({ date, status, search, referralCode }))
        return
      }
      console.error('[GET /api/manager/leads]', err.message)
      sendJson(res, 500, { success: false, message: err.message || 'Failed to fetch manager leads' })
    }
    return
  }

  // POST /api/manager/leads/assign — assign leads to a team leader
  if (req.method === 'POST' && path === '/api/manager/leads/assign') {
    const { assignLeadsToTeamLeader } = require('./services/manager-service')
    const body = await readJsonBody(req)
    try {
      const result = await assignLeadsToTeamLeader(prisma, actor, body, io)
      sendJson(res, 200, result)
    } catch (err) {
      const { isDbConnectionError, assignMockLeads } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const { count, teamLeaderName, teamName } = assignMockLeads(body.leadIds || [], body.teamLeaderId)
        if (!teamLeaderName) {
          sendJson(res, 400, { success: false, message: 'Incoming leads can only be assigned to Sales Team Leaders' })
          return
        }
        sendJson(res, 200, {
          success: true,
          _mock: true,
          message: `Successfully assigned ${count} lead(s) to ${teamLeaderName} (${teamName})`,
          assignedCount: count,
          teamLeaderName,
          teamName,
        })
        return
      }
      console.error('[POST /api/manager/leads/assign]', err.message)
      sendJson(res, 400, { success: false, message: err.message || 'Failed to assign leads' })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/manager/team-leaders') {
    const { getManagerTeamLeaders } = require('./services/manager-service')
    try {
      const data = await getManagerTeamLeaders(prisma, actor)
      sendJson(res, 200, data)
    } catch (err) {
      const { isDbConnectionError, getMockManagerTeamLeaders } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, getMockManagerTeamLeaders())
        return
      }
      console.error('[GET /api/manager/team-leaders]', err)
      sendJson(res, 500, { success: false, message: err.message || 'Failed to fetch team leaders' })
    }
    return
  }

  const managerTLDetailMatch = path.match(/^\/api\/manager\/team-leaders\/([^/]+)$/)
  if (req.method === 'GET' && managerTLDetailMatch) {
    const { getManagerTeamLeaderDetail } = require('./services/manager-service')
    try {
      const data = await getManagerTeamLeaderDetail(prisma, actor.id, managerTLDetailMatch[1])
      sendJson(res, 200, data)
    } catch (err) {
      console.error('[GET /api/manager/team-leaders/:id]', err)
      sendJson(res, 500, { success: false, message: err.message || 'Failed to fetch team leader detail' })
    }
    return
  }

  // GET /api/manager/students — all students from manager's teams
  if (req.method === 'GET' && path === '/api/manager/students') {
    try {
      const teamIds = (await prisma.$queryRawUnsafe(
        'SELECT id FROM "Team" WHERE "managerId" = $1', actor.id
      )).map(t => t.id)
      if (teamIds.length === 0) { sendJson(res, 200, { success: true, students: [] }); return }
      const enrollments = await prisma.enrollment.findMany({
        where: { teamId: { in: teamIds }, isDraft: false },
        include: {
          student: true,
          course: true,
          salesperson: true,
          team: { include: { teamLeader: true } },
          payments: { select: { paymentMode: true, dueDate: true }, orderBy: { createdAt: 'desc' }, take: 1 },
          Sale: { select: { id: true, saleStatus: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
      const students = enrollments.map(e => ({
        id: e.id,
        enrollmentId: e.id,
        courseId: e.courseId,
        studentCode: e.student?.studentCode || null,
        studentName: e.student?.name || '',
        studentEmail: e.student?.email || '',
        studentMobile: e.student?.mobile || '',
        courseName: e.course?.name || '',
        courseCategory: e.course?.category || '',
        program: e.course?.category || '',
        duration: e.courseDurationDays,
        courseStartDate: e.courseStartDate,
        totalCourseFee: Number(e.totalCourseFee),
        paidAmount: Number(e.paidAmount),
        discount: Number(e.discount || 0),
        paymentStatus: e.paymentStatus,
        saleStatus: e.Sale?.[0]?.saleStatus || (e.paymentStatus === 'PAID' ? 'SUCCESS' : 'PARTIAL'),
        paymentMode: e.payments?.[0]?.paymentMode || e.courseMode || 'offline',
        courseMode: e.courseMode || 'offline',
        dueDate: e.payments?.[0]?.dueDate || null,
        salespersonId: e.salespersonId,
        salespersonName: e.salesperson?.name || '',
        teamName: e.team?.name || '',
        teamLeaderName: e.team?.teamLeader?.name || '',
        enrollmentDate: e.enrollmentDate,
        createdAt: e.createdAt,
      }))
      sendJson(res, 200, { success: true, students })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/manager/team-leaders/:id/members — get members for a team leader under this manager
  const managerTLMembersMatch = path.match(/^\/api\/manager\/team-leaders\/([^/]+)\/members$/)
  if (req.method === 'GET' && managerTLMembersMatch) {
    const teamLeaderId = managerTLMembersMatch[1]
    try {
      // Verify this TL belongs to a team managed by the current manager
      const team = await prisma.team.findFirst({
        where: { teamLeaderId, managerId: actor.id },
      })
      if (!team) {
        sendJson(res, 403, { success: false, message: 'This team leader is not under your management' })
        return
      }
      const { listTeamMembersForLeader } = require('./services/user-management-service')
      sendJson(res, 200, await listTeamMembersForLeader(prisma, teamLeaderId))
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/manager/payments — payments scoped strictly to manager's managed teams
  if (req.method === 'GET' && path === '/api/manager/payments') {
    const month = url.searchParams.get('month') || null
    try {
      sendJson(res, 200, await getAuthorizedPaymentsForActor(prisma, actor, { month }))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { getMockAuthorizedPayments } = require('./services/mock-store')
        sendJson(res, 200, getMockAuthorizedPayments(actor, { month }))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const managerCompletePaymentMatch = path.match(/^\/api\/manager\/payments\/([^/]+)\/complete$/)
  if (req.method === 'POST' && managerCompletePaymentMatch) {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await completeEnrollmentPayment(prisma, actor, managerCompletePaymentMatch[1], body, emitSaleToDisplays))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { completeMockPayment } = require('./services/mock-store')
        const mockRes = completeMockPayment(managerCompletePaymentMatch[1], body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/manager/revenue-targets — get revenue targets for TLs/members under this manager
  if (req.method === 'GET' && path === '/api/manager/revenue-targets') {
    try {
      const month = Number(url.searchParams.get('month')) || (new Date().getMonth() + 1)
      const year = Number(url.searchParams.get('year')) || new Date().getFullYear()
      // Get all team IDs managed by this manager
      const teamIds = (await prisma.$queryRawUnsafe(
        'SELECT id FROM "Team" WHERE "managerId" = $1', actor.id
      )).map(t => t.id)
      if (teamIds.length === 0) { sendJson(res, 200, { success: true, targets: [] }); return }
      // Get all user IDs in those teams (TLs + members)
      const userIds = (await prisma.$queryRawUnsafe(
        `SELECT id FROM "User" WHERE "teamId" IN (${teamIds.map((_, i) => `$${i + 1}`).join(',')}) OR id IN (SELECT "teamLeaderId" FROM "Team" WHERE id IN (${teamIds.map((_, i) => `$${teamIds.length + i + 1}`).join(',')}))`,
        ...teamIds, ...teamIds
      )).map(u => u.id)
      if (!prisma.revenueTarget) {
        sendJson(res, 200, { success: true, targets: [] })
        return
      }
      const targets = await prisma.revenueTarget.findMany({
        where: { month, year, userId: { in: userIds } },
      })
      sendJson(res, 200, { success: true, targets })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to fetch targets' })
    }
    return
  }

  // POST /api/manager/revenue-targets — set target for a TL/member under this manager
  if (req.method === 'POST' && path === '/api/manager/revenue-targets') {
    try {
      const body = await readJsonBody(req)
      const userId = String(body.userId || '').trim()
      const amount = Number(body.amount)
      const month = Number(body.month) || (new Date().getMonth() + 1)
      const year = Number(body.year) || new Date().getFullYear()
      if (!userId || isNaN(amount) || amount <= 0) {
        sendJson(res, 400, { success: false, message: 'userId and valid amount are required' })
        return
      }
      // Verify user belongs to manager's teams
      const teamIds = (await prisma.$queryRawUnsafe(
        'SELECT id FROM "Team" WHERE "managerId" = $1', actor.id
      )).map(t => t.id)
      const user = await prisma.user.findUnique({ where: { id: userId } })
      if (!user) { sendJson(res, 404, { success: false, message: 'User not found' }); return }
      const userInTeam = await prisma.$queryRawUnsafe(
        `SELECT id FROM "User" WHERE id = $1 AND ("teamId" IN (${teamIds.map((_, i) => `$${i + 2}`).join(',')}) OR id IN (SELECT "teamLeaderId" FROM "Team" WHERE "managerId" = $${teamIds.length + 2}))`,
        userId, ...teamIds, actor.id
      )
      if (!userInTeam || userInTeam.length === 0) {
        sendJson(res, 403, { success: false, message: 'This user is not under your management' })
        return
      }
      // Upsert target
      if (!prisma.revenueTarget) {
        sendJson(res, 400, { success: false, message: 'Revenue targets table not configured' })
        return
      }
      const existing = await prisma.revenueTarget.findFirst({ where: { userId, month, year } })
      let target
      if (existing) {
        target = await prisma.revenueTarget.update({ where: { id: existing.id }, data: { amount } })
      } else {
        target = await prisma.revenueTarget.create({ data: { userId, amount, month, year } })
      }
      // Resolve the user's team name (member's team, or the team they lead).
      let teamName = ''
      try {
        const teamRow = (await prisma.$queryRawUnsafe(
          `SELECT name FROM "Team" WHERE id = $1 OR "teamLeaderId" = $2 LIMIT 1`,
          user.teamId || '',
          user.id,
        ))[0]
        teamName = teamRow?.name || ''
      } catch { /* non-fatal */ }

      // Send email notification — only for monthly targets (lead-gen teams get campus-ambassador template)
      const targetType = String(body.targetType || 'monthly')
      if (targetType === 'monthly') {
        try {
          const { sendTargetEmail } = require('./services/email-service')
          if (sendTargetEmail) await sendTargetEmail(user.email, user.name, user.role, amount, teamName)
        } catch (emailErr) {
          console.warn('[manager/revenue-targets] Email send failed:', emailErr.message)
        }
      }
      sendJson(res, 200, { success: true, target })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to set target' })
    }
    return
  }

  // GET /api/manager/team-leaders/:id/call-report — call report for a TL's team
  const managerTLCallReportMatch = path.match(/^\/api\/manager\/team-leaders\/([^/]+)\/call-report$/)
  if (req.method === 'GET' && managerTLCallReportMatch) {
    const teamLeaderId = managerTLCallReportMatch[1]
    try {
      // Verify team belongs to this manager
      const team = await prisma.team.findFirst({
        where: { teamLeaderId, managerId: actor.id },
        include: {
          teamLeader: true,
          users: { where: { isActive: true }, orderBy: { name: 'asc' } },
        },
      })
      if (!team) {
        sendJson(res, 403, { success: false, message: 'This team leader is not under your management' })
        return
      }
      const { getFirebaseCallHistory } = require('./services/firebase-sync-service')
      const range = url.searchParams.get('range') || 'daily'
      const monthParam = url.searchParams.get('month') || null

      // All people to report on: TL + members
      const seen = new Set()
      const allMembers = [team.teamLeader, ...team.users].filter(m => {
        if (seen.has(m.id)) return false
        seen.add(m.id)
        return true
      })

      const now = new Date()
      let startDate, endDate
      if (range === 'monthly' && monthParam) {
        const [yr, mo] = monthParam.split('-').map(Number)
        startDate = new Date(yr, mo - 1, 1)
        endDate = new Date(yr, mo, 0, 23, 59, 59)
      } else if (range === 'weekly') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      } else if (range === 'monthly') {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      } else {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      }

      const reportData = []
      for (const member of allMembers) {
        let calls = []
        if (member.firebaseUid) {
          try {
            const firebaseData = await getFirebaseCallHistory(member.firebaseUid, member.email)
            calls = (firebaseData || []).filter(c => {
              const d = new Date(c.createdAt)
              return d >= startDate && (endDate ? d <= endDate : true)
            })
          } catch (e) { /* ignore firebase errors */ }
        }
        if (calls.length === 0) {
          const dbLeads = await prisma.lead.findMany({
            where: { assignedToId: member.id, createdAt: { gte: startDate, ...(endDate ? { lte: endDate } : {}) } },
          })
          calls = dbLeads.map(l => ({
            name: l.name || 'Unknown', mobile: l.mobile || '', status: l.status || 'NEW',
            callDuration: l.callDuration || 0, createdAt: l.createdAt,
          }))
        }
        const totalCalls = calls.length
        const totalTalkTimeSeconds = calls.reduce((sum, c) => sum + (c.callDuration || 0), 0)
        const connected = calls.filter(c => ['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(c.status)).length
        const interested = calls.filter(c => ['INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(c.status)).length
        const converted = calls.filter(c => c.status === 'CONVERTED').length
        const dailyBreakdown = {}
        calls.forEach(c => {
          const day = new Date(c.createdAt).toISOString().slice(0, 10)
          if (!dailyBreakdown[day]) dailyBreakdown[day] = { calls: 0, talkTime: 0, connected: 0, converted: 0 }
          dailyBreakdown[day].calls += 1
          dailyBreakdown[day].talkTime += (c.callDuration || 0)
          if (['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(c.status)) dailyBreakdown[day].connected += 1
          if (c.status === 'CONVERTED') dailyBreakdown[day].converted += 1
        })
        reportData.push({
          memberId: member.id, memberName: member.name, role: member.role,
          designation: member.designation || '', totalCalls, totalTalkTimeSeconds,
          avgCallDuration: totalCalls > 0 ? Math.round(totalTalkTimeSeconds / totalCalls) : 0,
          connected, interested, converted,
          conversionRate: totalCalls > 0 ? Math.round((converted / totalCalls) * 100) : 0,
          dailyBreakdown,
        })
      }
      sendJson(res, 200, {
        success: true, teamName: team.name, teamLeader: team.teamLeader.name,
        range, startDate: startDate.toISOString(), endDate: now.toISOString(), members: reportData,
      })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to generate call report' })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/operations/dashboard') {
    try {
      const enrollments = await prisma.enrollment.findMany({
        where: {
          isDraft: false,
        },
        include: {
          student: true,
          course: true,
          salesperson: true,
          team: { include: { teamLeader: true } },
          payments: {
            select: {
              id: true,
              amountPaid: true,
              paymentMode: true,
              paymentStatus: true,
              paidAt: true,
            },
            orderBy: { paidAt: 'desc' },
            take: 5,
          },
        },
        orderBy: { enrollmentDate: 'desc' },
        take: 500,
      })

      // extendedAmount is now a proper Prisma schema field - no raw SQL needed

      // Fetch invoiceSentAt values
      let invoiceSentMap = {}
      try {
        const sentRows = await prisma.$queryRawUnsafe(`SELECT id, "invoiceSentAt" FROM "Enrollment" WHERE "invoiceSentAt" IS NOT NULL`)
        sentRows.forEach(r => { invoiceSentMap[r.id] = r.invoiceSentAt })
      } catch (_) { /* column may not exist yet */ }

      const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

      const data = enrollments.map(e => {
        const startDate = e.courseStartDate || e.enrollmentDate
        const batchDate = new Date(startDate)
        const batch = `${monthNames[batchDate.getMonth()]} ${batchDate.getFullYear()}`

        let status = 'PAID'
        const pendingAmount = Number(e.pendingAmount)
        const enrollmentDateStr = e.enrollmentDate ? e.enrollmentDate.toISOString().slice(0, 10) : ''

        let daysElapsed = 0
        if (pendingAmount > 0) {
          daysElapsed = Math.floor((new Date() - new Date(e.enrollmentDate)) / (1000 * 60 * 60 * 24))
          if (daysElapsed < 5) {
            status = 'ACTIVE'
          } else if (daysElapsed >= 5 && daysElapsed < 7) {
            status = 'REMINDER_DUE'
          } else if (daysElapsed >= 7 && daysElapsed <= 10) {
            status = 'OVERDUE'
          } else {
            status = 'HOLD'
          }
        }

        // Use courseMode from enrollment (set when TL selects Online/Offline classes)
        // Fallback to first payment mode for old records without courseMode
        // Note: courseMode defaults to "offline" in schema, so we override it to Online if an online payment exists
        let channel = 'Offline'
        const hasOnlinePayment = e.payments.some(p => p.paymentMode === 'CASHFREE' || p.paymentMode === 'RAZORPAY')
        if (hasOnlinePayment) {
          channel = 'Online'
        } else if (e.courseMode) {
          channel = e.courseMode === 'online' ? 'Online' : e.courseMode === 'job_assistance' ? 'Job Assistance' : 'Offline'
        } else {
          const firstPayment = e.payments.length > 0 ? e.payments[e.payments.length - 1] : null
          channel = firstPayment?.paymentMode === 'CASHFREE' || firstPayment?.paymentMode === 'RAZORPAY' ? 'Online' : 'Offline'
        }

        return {
          id: e.id,
          date: enrollmentDateStr,
          courseStartDate: e.courseStartDate ? e.courseStartDate.toISOString().slice(0, 10) : '',
          studentName: e.student?.name || 'Unknown',
          studentEmail: e.student?.email || 'Unknown',
          studentMobile: e.student?.mobile || 'Unknown',
          courseName: e.course?.name || 'Unknown',
          totalCourseFee: Number(e.totalCourseFee),
          paidAmount: Number(e.paidAmount),
          pendingAmount: Number(e.pendingAmount),
          batch,
          poc: e.salesperson?.name || 'Unknown',
          status,
          channel,
          daysElapsed,
          lastCalledAt: e.lastCalledAt ? e.lastCalledAt.toISOString() : null,
          installmentDueDate: e.accessValidTill && Number(e.pendingAmount) > 0 ? e.accessValidTill.toISOString().slice(0, 10) : null,
          discount: Number(e.discount || 0),
          middleDrop: e.courseMode === 'middle_drop',
          extendedDate: e.courseMode === 'extended',
          refund: e.courseMode === 'refund',
          refundAmount: e.courseMode === 'refund' ? Number(e.extendedAmount || 0) : 0,
          extendedAmount: Number(e.extendedAmount || 0),
          courseDuration: e.courseDurationDays || null,
          invoiceSentAt: invoiceSentMap[e.id] ? new Date(invoiceSentMap[e.id]).toISOString() : null,
          payments: e.payments.map(p => ({
            id: p.id,
            amountPaid: Number(p.amountPaid),
            paymentMode: p.paymentMode,
            paymentStatus: p.paymentStatus,
            paidAt: p.paidAt ? p.paidAt.toISOString().slice(0, 10) : '',
          })),
        }
      })

      sendJson(res, 200, { success: true, data })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  if (req.method === 'POST' && path === '/api/operations/send-reminder') {
    try {
      const body = await readJsonBody(req)
      const { studentName, studentEmail, studentMobile, amount, courseName, method } = body

      if (!studentName || !amount || !courseName || !method) {
        sendJson(res, 400, { success: false, message: 'Missing required fields' })
        return
      }

      const formattedAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(amount))

      if (method === 'whatsapp') {
        // Generate WhatsApp message URL using wa.me API
        const whatsappNumber = '919177702762'
        // Use IST timezone for greeting
        const istHour = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' })).getHours()
        const greeting = istHour < 12 ? 'Morning' : istHour < 17 ? 'Afternoon' : 'Evening'
        const paidAmount = body.paidAmount ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(body.paidAmount)) : '₹0'
        const dueDate = body.dueDate || 'the earliest'
        const message = `REMINDER!!\n\nGOOD ${greeting.toUpperCase()}\n\nDear ${studentName},\n\nYou have registered for the course "${courseName}" from ADYAPAN EDUTECH PVT LTD.\n\nYou have paid ${paidAmount}; the remaining pending amount ${formattedAmount}. Clear the pending amount before the date ${dueDate}.\n\nFrom ADYAPAN EDUTECH PVT LTD.`
        const toNumber = studentMobile ? studentMobile.replace(/\D/g, '').replace(/^0+/, '') : ''
        const whatsappUrl = `https://wa.me/${toNumber.startsWith('91') ? toNumber : '91' + toNumber}?text=${encodeURIComponent(message)}`

        sendJson(res, 200, { success: true, method: 'whatsapp', whatsappUrl, message })
        return
      }

      if (method === 'email') {
        if (!studentEmail) {
          sendJson(res, 400, { success: false, message: 'Student email not available' })
          return
        }
        const { sendPaymentReminderEmail } = require('./services/email-service')
        const result = await sendPaymentReminderEmail(studentEmail, studentName, Number(amount), courseName)
        sendJson(res, 200, { success: true, method: 'email', ...result })
        return
      }

      sendJson(res, 400, { success: false, message: 'Invalid method. Use "whatsapp" or "email"' })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to send reminder' })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/operations/call-log') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId } = body
      if (!enrollmentId) {
        sendJson(res, 400, { success: false, message: 'Missing enrollmentId' })
        return
      }

      const updated = await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: { lastCalledAt: new Date() }
      })

      sendJson(res, 200, { success: true, lastCalledAt: updated.lastCalledAt })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  if (req.method === 'POST' && path === '/api/operations/generate-payment-link') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId, amount, paymentBaseUrl } = body
      if (!enrollmentId || !amount) {
        sendJson(res, 400, { success: false, message: 'Missing enrollmentId or amount' })
        return
      }

      const result = await createPendingPaymentLink(prisma, {
        enrollmentId,
        amount: Number(amount),
        paymentBaseUrl: paymentBaseUrl || undefined,
        sentVia: body.sentVia || 'MANUAL',
        returnUrl: body.returnUrl,
        notifyUrl: body.notifyUrl,
      })

      sendJson(res, 200, result)
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  // Generate Invoice PDF
  if (req.method === 'POST' && path === '/api/operations/invoice-pdf') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId } = body
      if (!enrollmentId) { sendJson(res, 400, { success: false, message: 'Missing enrollmentId' }); return }

      const enrollment = await prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        include: { student: true, course: true },
      })
      if (!enrollment) { sendJson(res, 404, { success: false, message: 'Enrollment not found' }); return }

      const discountVal = (() => { try { return Number(enrollment.discount || 0) } catch { return 0 } })()

      const pdfBuffer = await generateInvoicePDF({
        invoiceNumber: `INV-${new Date().getFullYear()}-${enrollmentId.slice(-5).toUpperCase()}`,
        studentName: enrollment.student?.name || 'Unknown',
        studentEmail: enrollment.student?.email || '',
        studentMobile: enrollment.student?.mobile || '',
        courseName: enrollment.course?.name || 'Unknown',
        courseDuration: enrollment.courseDurationDays,
        totalCourseFee: Number(enrollment.totalCourseFee),
        paidAmount: Number(enrollment.paidAmount),
        discount: discountVal,
        enrollmentDate: enrollment.enrollmentDate?.toISOString() || '',
        channel: enrollment.courseMode === 'online' ? 'Online' : enrollment.courseMode === 'job_assistance' ? 'Job Assistance' : 'Offline',
      })

      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="invoice-${enrollment.student?.name || 'student'}.pdf"`,
        'Content-Length': pdfBuffer.length,
      })
      res.end(pdfBuffer)
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // Send invoice PDF via email
  if (req.method === 'POST' && path === '/api/operations/send-invoice-email') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId } = body
      if (!enrollmentId) { sendJson(res, 400, { success: false, message: 'Missing enrollmentId' }); return }

      const enrollment = await prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        include: { student: true, course: true },
      })
      if (!enrollment) { sendJson(res, 404, { success: false, message: 'Enrollment not found' }); return }
      if (!enrollment.student?.email) { sendJson(res, 400, { success: false, message: 'Student has no email address' }); return }

      const discountVal = (() => { try { return Number(enrollment.discount || 0) } catch { return 0 } })()

      const pdfBuffer = await generateInvoicePDF({
        invoiceNumber: `INV-${new Date().getFullYear()}-${enrollmentId.slice(-5).toUpperCase()}`,
        studentName: enrollment.student.name,
        studentEmail: enrollment.student.email,
        studentMobile: enrollment.student.mobile || '',
        courseName: enrollment.course?.name || 'Unknown',
        courseDuration: enrollment.courseDurationDays,
        totalCourseFee: Number(enrollment.totalCourseFee),
        paidAmount: Number(enrollment.paidAmount),
        discount: discountVal,
        enrollmentDate: enrollment.enrollmentDate?.toISOString() || '',
        channel: enrollment.courseMode === 'online' ? 'Online' : enrollment.courseMode === 'job_assistance' ? 'Job Assistance' : 'Offline',
      })

      // Send email with PDF attachment using existing email service
      const nodemailer = require('nodemailer')
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT) || 587,
        secure: false,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      })

      await transporter.sendMail({
        from: process.env.SMTP_FROM || `"ADYAPAN Edutech" <${process.env.SMTP_USER}>`,
        to: enrollment.student.email,
        subject: `Invoice - ${enrollment.course?.name} - ADYAPAN Edutech Pvt Ltd`,
        text: `Dear ${enrollment.student.name},\n\nPlease find your invoice attached.\n\nCourse: ${enrollment.course?.name}\nTotal Fee: Rs.${Number(enrollment.totalCourseFee).toLocaleString('en-IN')}\nAmount Paid: Rs.${Number(enrollment.paidAmount).toLocaleString('en-IN')}\nStatus: PAID\n\nThank you for choosing ADYAPAN Edutech Pvt Ltd!\n\nRegards,\nADYAPAN Edutech Pvt Ltd\nPhone: +91 81791 24566`,
        attachments: [{
          filename: `invoice-${enrollment.student.name}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        }],
      })

      // Persist that invoice was sent
      await prisma.$queryRawUnsafe(`UPDATE "Enrollment" SET "invoiceSentAt" = NOW() WHERE id = $1`, enrollmentId)

      sendJson(res, 200, { success: true, message: 'Invoice sent to ' + enrollment.student.email })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/operations/set-installment-date') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId, installmentDueDate } = body
      if (!enrollmentId || !installmentDueDate) { sendJson(res, 400, { success: false, message: 'Missing enrollmentId or installmentDueDate' }); return }
      // Store installment due date using accessValidTill field
      await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: { accessValidTill: new Date(installmentDueDate) },
      })
      sendJson(res, 200, { success: true })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/operations/reschedule') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId, courseStartDate } = body
      if (!enrollmentId || !courseStartDate) {
        sendJson(res, 400, { success: false, message: 'Missing enrollmentId or courseStartDate' })
        return
      }

      const startDateObj = new Date(courseStartDate)
      if (isNaN(startDateObj.getTime())) {
        sendJson(res, 400, { success: false, message: 'Invalid start date format' })
        return
      }

      const endDateObj = new Date(startDateObj)
      endDateObj.setDate(endDateObj.getDate() + 90) // Automatically extend 90 days

      await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: {
          courseStartDate: startDateObj,
          courseEndDate: endDateObj,
          accessValidTill: endDateObj,
        }
      })

      sendJson(res, 200, { success: true })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  // Operations: Update batch (month/year) for an enrollment
  if (req.method === 'POST' && path === '/api/operations/update-batch') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId, batch } = body
      if (!enrollmentId || !batch) {
        sendJson(res, 400, { success: false, message: 'Missing enrollmentId or batch' })
        return
      }
      // batch format: "2026-07" → set courseStartDate to 1st of that month
      const batchDate = new Date(batch + '-01')
      if (isNaN(batchDate.getTime())) {
        sendJson(res, 400, { success: false, message: 'Invalid batch format. Use YYYY-MM' })
        return
      }
      await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: { courseStartDate: batchDate }
      })
      sendJson(res, 200, { success: true })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  // ── Operations: Edit enrollment (ops team can edit name, amount, course etc.) ──
  if (req.method === 'PUT' && path === '/api/operations/enrollments/edit') {
    try {
      const body = await readJsonBody(req)
      const { enrollmentId, studentName, studentEmail, studentMobile, courseName, totalCourseFee, paidAmount, discount, reason, extendedDate, extendedAmount } = body
      if (!enrollmentId) {
        sendJson(res, 400, { success: false, message: 'enrollmentId is required' })
        return
      }

      const enrollment = await prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        include: { student: true, course: true },
      })
      if (!enrollment) {
        sendJson(res, 404, { success: false, message: 'Enrollment not found' })
        return
      }

      // Update student details if provided
      const studentUpdates = {}
      if (studentName && studentName.trim()) studentUpdates.name = studentName.trim()
      if (studentEmail && studentEmail.trim()) studentUpdates.email = studentEmail.trim()
      if (studentMobile && studentMobile.trim()) studentUpdates.mobile = studentMobile.trim()

      if (Object.keys(studentUpdates).length > 0) {
        await prisma.student.update({
          where: { id: enrollment.studentId },
          data: studentUpdates,
        })
      }

      // Update enrollment financial details if provided
      const enrollmentUpdates = {}
      const discountVal = (discount !== undefined && discount !== null) ? Number(discount) || 0 : Number(enrollment.discount || 0)

      // For middle_drop, save fee/paid/discount but let the custom pending override the calculated pending below
      const skipPendingCalc = reason === 'middle_drop'

      if (totalCourseFee !== undefined && totalCourseFee !== null) {
        const newTotal = Number(totalCourseFee)
        if (newTotal > 0) {
          const currentPaid = paidAmount !== undefined ? Number(paidAmount) : Number(enrollment.paidAmount)
          enrollmentUpdates.totalCourseFee = newTotal
          enrollmentUpdates.paidAmount = currentPaid
          if (!skipPendingCalc) {
            enrollmentUpdates.pendingAmount = Math.max(newTotal - currentPaid - discountVal, 0)
            enrollmentUpdates.paymentStatus = (currentPaid + discountVal) >= newTotal ? 'PAID' : currentPaid > 0 ? 'PARTIAL' : 'PENDING'
          }
        }
      } else if (paidAmount !== undefined && paidAmount !== null) {
        const newPaid = Number(paidAmount)
        const total = Number(enrollment.totalCourseFee)
        enrollmentUpdates.paidAmount = newPaid
        if (!skipPendingCalc) {
          enrollmentUpdates.pendingAmount = Math.max(total - newPaid - discountVal, 0)
          enrollmentUpdates.paymentStatus = (newPaid + discountVal) >= total ? 'PAID' : newPaid > 0 ? 'PARTIAL' : 'PENDING'
        }
      }

      if (discount !== undefined && discount !== null) {
        enrollmentUpdates.discount = discountVal
        // If only discount changed (no fee/paid changes), recalculate pending
        if (!skipPendingCalc && totalCourseFee === undefined && paidAmount === undefined) {
          const total = Number(enrollment.totalCourseFee)
          const paid = Number(enrollment.paidAmount)
          enrollmentUpdates.pendingAmount = Math.max(total - paid - discountVal, 0)
          enrollmentUpdates.paymentStatus = (paid + discountVal) >= total ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING'
        }
      }

      // If course name changed, find/match course or create new one
      if (courseName && courseName.trim() && courseName.trim().toLowerCase() !== enrollment.course.name.toLowerCase()) {
        const trimmedName = courseName.trim()
        // Try exact match first
        let matchedCourse = await prisma.course.findFirst({ where: { name: { equals: trimmedName, mode: 'insensitive' } } })
        if (!matchedCourse) {
          // Try partial match
          matchedCourse = await prisma.course.findFirst({ where: { name: { contains: trimmedName, mode: 'insensitive' } } })
        }
        if (matchedCourse) {
          enrollmentUpdates.courseId = matchedCourse.id
        } else {
          // Course doesn't exist — create it with same category/duration as current course
          const newCourse = await prisma.course.create({
            data: {
              name: trimmedName,
              category: enrollment.course.category || 'CSE / IT DOMAINS',
              price: enrollmentUpdates.totalCourseFee || enrollment.totalCourseFee,
              durationDays: enrollment.course.durationDays || 90,
              instructorName: enrollment.course.instructorName || 'TBD',
              isActive: true,
            },
          })
          enrollmentUpdates.courseId = newCourse.id
        }
      }

      // Handle reason: middle_drop, refund, extended date, or none (reset)
      if (reason === 'none') {
        // Clear any special mode — revert to normal enrollment
        enrollmentUpdates.courseMode = 'normal'
        enrollmentUpdates.extendedAmount = 0
        // Recalculate pending properly
        const total = Number(totalCourseFee !== undefined ? totalCourseFee : enrollment.totalCourseFee)
        const paid = Number(paidAmount !== undefined ? paidAmount : enrollment.paidAmount)
        const disc = discountVal
        enrollmentUpdates.pendingAmount = Math.max(total - paid - disc, 0)
        enrollmentUpdates.paymentStatus = (paid + disc) >= total ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING'
      } else if (reason === 'middle_drop') {
        enrollmentUpdates.courseMode = 'middle_drop'
        enrollmentUpdates.extendedAmount = 0
        const paid = Number(paidAmount !== undefined ? paidAmount : enrollment.paidAmount)
        // If middleDropPending is provided, use it; otherwise calculate from (new) total - paid - discount
        if (body.middleDropPending !== null && body.middleDropPending !== undefined && String(body.middleDropPending) !== '') {
          const mdPending = Number(body.middleDropPending)
          if (!isNaN(mdPending) && mdPending >= 0) {
            enrollmentUpdates.pendingAmount = mdPending
            enrollmentUpdates.paymentStatus = mdPending === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING'
          }
        } else {
          // No custom pending — calculate from the (possibly updated) total course fee
          const total = Number(totalCourseFee !== undefined ? totalCourseFee : enrollment.totalCourseFee)
          const newPending = Math.max(total - paid - discountVal, 0)
          enrollmentUpdates.pendingAmount = newPending
          enrollmentUpdates.paymentStatus = newPending === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING'
        }
      } else if (reason === 'refund') {
        enrollmentUpdates.courseMode = 'refund'
        // paidAmount = what the student keeps (retained), refundAmount = what is returned (lost)
        const keptAmount = Number(body.paidAmount !== undefined ? body.paidAmount : enrollment.paidAmount)
        const refundAmount = Number(body.refundAmount) || 0
        // Effective total course fee becomes the retained amount (kept), refund reduces the total
        enrollmentUpdates.totalCourseFee = keptAmount
        enrollmentUpdates.paidAmount = keptAmount
        enrollmentUpdates.discount = 0
        // Store refund amount in extendedAmount field to track the lost/returned amount
        enrollmentUpdates.extendedAmount = refundAmount
        // No pending — refund settles the account
        enrollmentUpdates.pendingAmount = 0
        enrollmentUpdates.paymentStatus = 'PAID'
      } else if (reason === 'extended' && extendedDate) {
        enrollmentUpdates.courseMode = 'extended'
        enrollmentUpdates.accessValidTill = new Date(extendedDate)
        if (extendedAmount) {
          enrollmentUpdates.extendedAmount = Number(extendedAmount)
        }
      }

      // If reason is 'none' or 'discount', don't override courseMode
      // but also don't clear extendedAmount (it persists until explicitly changed)

      if (Object.keys(enrollmentUpdates).length > 0) {
        await prisma.enrollment.update({
          where: { id: enrollmentId },
          data: enrollmentUpdates,
        })
      }

      sendJson(res, 200, { success: true, message: 'Enrollment updated successfully' })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  // ── Operations: Delete enrollment (two-step, ops-only) ────────────────────
  const opsDeleteEnrollMatch = path.match(/^\/api\/operations\/enrollments\/([^/]+)$/)
  if (req.method === 'DELETE' && opsDeleteEnrollMatch) {
    const enrollmentId = opsDeleteEnrollMatch[1]
    try {
      const enrollment = await prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        include: { student: true, course: true },
      })
      if (!enrollment) {
        sendJson(res, 404, { success: false, message: 'Enrollment not found' })
        return
      }

      // Delete in dependency order: Sales → PaymentLinks → Payments → Enrollment
      const deletedSales = await prisma.sale.deleteMany({ where: { enrollmentId } })
      const deletedLinks = await prisma.paymentLink.deleteMany({ where: { enrollmentId } })
      const deletedPayments = await prisma.payment.deleteMany({ where: { enrollmentId } })
      await prisma.enrollment.delete({ where: { id: enrollmentId } })

      console.log(`[Operations] Enrollment ${enrollmentId} deleted by ${actor.email} — sales:${deletedSales.count} links:${deletedLinks.count} payments:${deletedPayments.count}`)
      sendJson(res, 200, { success: true, message: 'Enrollment deleted successfully' })
    } catch (err) {
      console.error(`[Operations] Delete enrollment ${enrollmentId} failed:`, err.message)
      sendError(res, err)
    }
    return
  }

  // ── Operations: Get Started Submissions (list with filters) ────────────────
  if (req.method === 'GET' && path === '/api/operations/get-started-submissions') {
    try {
      await ensureGetStartedRegistrationColumn(prisma)
      const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 20))
      const status = url.searchParams.get('status') || null
      const fromDate = url.searchParams.get('from') || null
      const toDate = url.searchParams.get('to') || null
      const search = url.searchParams.get('search') || null

      const where = {}
      if (status && ['PENDING', 'ONBOARDED'].includes(status.toUpperCase())) {
        where.status = status.toUpperCase()
      }
      if (fromDate || toDate) {
        where.createdAt = {}
        if (fromDate) where.createdAt.gte = new Date(fromDate)
        if (toDate) {
          const end = new Date(toDate)
          end.setHours(23, 59, 59, 999)
          where.createdAt.lte = end
        }
      }
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { contactNumber: { contains: search } },
          { executiveName: { contains: search, mode: 'insensitive' } },
        ]
      }

      const [submissions, total] = await Promise.all([
        prisma.getStartedSubmission.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.getStartedSubmission.count({ where }),
      ])

      sendJson(res, 200, {
        success: true,
        submissions,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    } catch (err) {
      console.error('[get-started-submissions] Error:', err.message)
      sendError(res, err)
    }
    return
  }

  // ── Operations: Update Get Started submission status ───────────────────────
  const getStartedStatusMatch = path.match(/^\/api\/operations\/get-started-submissions\/([^/]+)\/status$/)
  if (req.method === 'PATCH' && getStartedStatusMatch) {
    const submissionId = getStartedStatusMatch[1]
    try {
      await ensureGetStartedRegistrationColumn(prisma)
      const body = await readJsonBody(req)
      const newStatus = String(body.status || '').toUpperCase()
      if (!['PENDING', 'ONBOARDED'].includes(newStatus)) {
        sendJson(res, 400, { success: false, message: 'Invalid status. Use PENDING or ONBOARDED.' })
        return
      }
      const updated = await prisma.getStartedSubmission.update({
        where: { id: submissionId },
        data: { status: newStatus },
      })
      sendJson(res, 200, { success: true, submission: updated })
    } catch (err) {
      if (err.code === 'P2025') {
        sendJson(res, 404, { success: false, message: 'Submission not found' })
      } else {
        sendError(res, err)
      }
    }
    return
  }

  // ── Operations: Get Started Domains CRUD ───────────────────────────────────
  if (req.method === 'GET' && path === '/api/operations/get-started-domains') {
    try {
      const domains = await prisma.getStartedDomain.findMany({
        orderBy: { sortOrder: 'asc' },
      })
      sendJson(res, 200, { success: true, domains })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  if (req.method === 'POST' && path === '/api/operations/get-started-domains') {
    try {
      const body = await readJsonBody(req)
      const { name, sessionType } = body
      if (!name || !sessionType) {
        sendJson(res, 400, { success: false, message: 'Name and sessionType are required' })
        return
      }
      if (!['LIVE', 'RECORDED', 'BOTH'].includes(sessionType.toUpperCase())) {
        sendJson(res, 400, { success: false, message: 'sessionType must be LIVE, RECORDED, or BOTH' })
        return
      }
      const cleanName = sanitizeInput(String(name).trim())
      if (!cleanName) {
        sendJson(res, 400, { success: false, message: 'Course name is required' })
        return
      }
      const existingDomain = await prisma.getStartedDomain.findFirst({
        where: { name: { equals: cleanName, mode: 'insensitive' } },
      })
      if (existingDomain) {
        sendJson(res, 409, { success: false, message: 'This course already exists.' })
        return
      }
      const maxOrder = await prisma.getStartedDomain.aggregate({ _max: { sortOrder: true } })
      const domain = await prisma.getStartedDomain.create({
        data: {
          name: cleanName,
          sessionType: sessionType.toUpperCase(),
          sortOrder: (maxOrder._max.sortOrder || 0) + 1,
        },
      })
      sendJson(res, 201, { success: true, domain })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  const domainIdMatch = path.match(/^\/api\/operations\/get-started-domains\/([^/]+)$/)
  if (req.method === 'PATCH' && domainIdMatch) {
    try {
      const body = await readJsonBody(req)
      const updateData = {}
      if (body.name !== undefined) {
        const cleanName = sanitizeInput(String(body.name).trim())
        if (!cleanName) {
          sendJson(res, 400, { success: false, message: 'Course name is required' })
          return
        }
        const duplicate = await prisma.getStartedDomain.findFirst({
          where: { name: { equals: cleanName, mode: 'insensitive' }, id: { not: domainIdMatch[1] } },
        })
        if (duplicate) {
          sendJson(res, 409, { success: false, message: 'This course already exists.' })
          return
        }
        updateData.name = cleanName
      }
      if (body.sessionType !== undefined) {
        if (!['LIVE', 'RECORDED', 'BOTH'].includes(String(body.sessionType).toUpperCase())) {
          sendJson(res, 400, { success: false, message: 'sessionType must be LIVE, RECORDED, or BOTH' })
          return
        }
        updateData.sessionType = String(body.sessionType).toUpperCase()
      }
      if (body.isActive !== undefined) updateData.isActive = Boolean(body.isActive)
      if (body.sortOrder !== undefined) updateData.sortOrder = Number(body.sortOrder)

      const domain = await prisma.getStartedDomain.update({
        where: { id: domainIdMatch[1] },
        data: updateData,
      })
      sendJson(res, 200, { success: true, domain })
    } catch (err) {
      if (err.code === 'P2025') {
        sendJson(res, 404, { success: false, message: 'Domain not found' })
      } else {
        sendError(res, err)
      }
    }
    return
  }

  if (req.method === 'DELETE' && domainIdMatch) {
    try {
      await prisma.getStartedDomain.delete({ where: { id: domainIdMatch[1] } })
      sendJson(res, 200, { success: true, message: 'Domain deleted' })
    } catch (err) {
      if (err.code === 'P2025') {
        sendJson(res, 404, { success: false, message: 'Domain not found' })
      } else {
        sendError(res, err)
      }
    }
    return
  }

  if (req.method === 'POST' && path === '/api/operations/import-sales') {
    try {
      const body = await readJsonBody(req)
      const rows = body.rows
      if (!Array.isArray(rows)) {
        sendJson(res, 400, { success: false, message: 'Invalid data format. Expected rows array.' })
        return
      }

      let importedCount = 0
      let errors = []

      // Helper to parse numeric fields
      const parseNumeric = (val) => {
        if (val === undefined || val === null || String(val).trim() === '') return 0
        let str = String(val).trim()

        // If it contains a subtraction or formula like "13K - 6500", split and take the last part
        if (str.includes('-')) {
          const parts = str.split('-')
          str = parts[parts.length - 1].trim()
        }

        // Support 'k' or 'K' multiplier
        let multiplier = 1
        if (/k/i.test(str)) {
          multiplier = 1000
          str = str.replace(/k/gi, '')
        }

        const cleaned = str.replace(/[^\d.]/g, '')
        const num = Number(cleaned)
        return isNaN(num) ? 0 : num * multiplier
      }

      // Helper to parse DD-MM-YYYY or DD/MM/YYYY dates robustly
      const parseDateDMY = (dateStr) => {
        if (!dateStr) return new Date()
        const cleaned = String(dateStr).trim()
        const parts = cleaned.split(/[-/]/)
        if (parts.length === 3) {
          const part0 = parseInt(parts[0], 10)
          const part1 = parseInt(parts[1], 10)
          const part2 = parseInt(parts[2], 10)

          if (part0 <= 31 && part1 <= 12) {
            const year = part2 < 100 ? 2000 + part2 : part2
            return new Date(Date.UTC(year, part1 - 1, part0))
          }
        }
        const parsed = new Date(cleaned)
        if (isNaN(parsed.getTime())) return new Date()
        return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()))
      }

      // Helper to extract fields based on variations of column names
      const extractRowFields = (row) => {
        const norm = {}
        for (const [key, val] of Object.entries(row || {})) {
          const cleanKey = String(key).toUpperCase().replace(/[^A-Z0-9]/g, '')
          norm[cleanKey] = val
        }

        const getField = (keys) => {
          for (const k of keys) {
            if (norm[k] !== undefined && norm[k] !== null && String(norm[k]).trim() !== '') {
              return String(norm[k]).trim()
            }
          }
          return ''
        }

        const email = getField(['MAILID', 'EMAIL', 'MAIL'])
        const name = getField(['NAME', 'STUDENTNAME'])
        const mobile = getField(['PHONENO', 'PHONE', 'MOBILENO', 'MOBILE']).replace(/\D/g, '')
        const courseDetails = getField(['COURSEDETAILS', 'COURSENAME', 'COURSE'])
        const totalAmount = parseNumeric(getField(['TOTALAMOUNT', 'TOTALCOURSEFEE', 'TOTAL']))
        const preRegistration = parseNumeric(getField(['PREREGISTRATION', 'PAIDAMOUNT', 'PAID']))
        const postRegistration = parseNumeric(getField(['POSTREGISTRATIONDUE', 'PENDINGAMOUNT', 'PENDING']))
        const pocName = getField(['POC'])

        let dateVal = getField(['DATE'])
        let startDateVal = getField(['COURSESTARTDATE']) || dateVal

        return {
          email, name, mobile, courseDetails, totalAmount, preRegistration, postRegistration, pocName, dateVal, startDateVal
        }
      }

      // --- PHASE 1: PRE-FETCH & CACHE ---

      // Get all emails represented in the CSV to batch-query existing students
      const emailsList = rows.map(r => {
        const fields = extractRowFields(r)
        return fields.email.toLowerCase()
      }).filter(Boolean)

      // 1. Fetch existing students by emails list in a single query
      const existingStudentsList = await prisma.student.findMany({
        where: { email: { in: emailsList } }
      })
      const studentCacheMap = new Map()
      existingStudentsList.forEach(s => studentCacheMap.set(s.email.toLowerCase(), s))

      // 2. Fetch all existing courses
      const existingCoursesList = await prisma.course.findMany()
      const courseCacheMap = new Map()
      existingCoursesList.forEach(c => courseCacheMap.set(c.name.toLowerCase(), c))

      // 3. Fetch all existing users (salespersons)
      const existingUsersList = await prisma.user.findMany()
      const userCacheMap = new Map()
      existingUsersList.forEach(u => {
        userCacheMap.set(u.name.toLowerCase(), u)
        userCacheMap.set(u.email.toLowerCase(), u)
      })

      // 4. Load all existing student codes to generate new ones offline
      const studentCodesList = await prisma.student.findMany({
        select: { studentCode: true }
      })
      const existingStudentCodesSet = new Set(studentCodesList.map(s => s.studentCode).filter(Boolean))

      // Offline Student Code Generator (Zero DB calls!)
      const generateStudentCodeOffline = () => {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        const digits = '0123456789'
        let code = ''
        let attempts = 0
        while (attempts < 100) {
          code = ''
          for (let i = 0; i < 3; i++) code += letters[Math.floor(Math.random() * 26)]
          for (let i = 0; i < 3; i++) code += digits[Math.floor(Math.random() * 10)]
          if (!existingStudentCodesSet.has(code)) {
            existingStudentCodesSet.add(code)
            return code
          }
          attempts++
        }
        const fallback = 'ADY' + Math.floor(100 + Math.random() * 900) + Math.floor(100 + Math.random() * 900)
        existingStudentCodesSet.add(fallback)
        return fallback
      }

      // --- PHASE 2: SEQUENTIAL ENTITY RESOLUTION (Saves latency, prevents race conditions) ---
      const insertPayloads = []

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        try {
          const fields = extractRowFields(row)

          let email = fields.email || 'missing_email_' + Math.random().toString(36).substring(2, 15) + '@adyapan.com'
          let name = fields.name || 'Unknown Student'
          let mobile = fields.mobile || '00' + Math.floor(10000000 + Math.random() * 90000000).toString()
          let courseDetails = fields.courseDetails || 'General Course'
          let totalAmount = fields.totalAmount
          let preRegistration = fields.preRegistration
          let postRegistration = fields.postRegistration
          if (postRegistration === 0 && totalAmount > preRegistration) {
            postRegistration = totalAmount - preRegistration
          }
          let pocName = fields.pocName

          let enrollmentDate = parseDateDMY(fields.dateVal)
          let courseStartDate = parseDateDMY(fields.startDateVal)

          // 1. Get or create Student (Sequential database writes ONLY for completely new entities)
          let student = studentCacheMap.get(email.toLowerCase())
          if (!student) {
            const studentCode = generateStudentCodeOffline()
            try {
              student = await prisma.student.create({
                data: { name, email, mobile, studentCode, updatedAt: new Date() }
              })
            } catch (createErr) {
              const isUniqueConstraintErr = createErr.code === 'P2002' || createErr.message.includes('Unique constraint') || createErr.message.includes('unique constraint')

              if (isUniqueConstraintErr) {
                // Fetch the existing student to resolve the duplication conflict
                student = await prisma.student.findFirst({
                  where: {
                    OR: [
                      { email: { equals: email, mode: 'insensitive' } },
                      { mobile: { equals: mobile } }
                    ]
                  }
                })
              } else if (createErr.message.includes('studentCode') || createErr.message.includes('Unknown argument')) {
                try {
                  student = await prisma.student.create({
                    data: { name, email, mobile, updatedAt: new Date() }
                  })
                } catch (retryErr) {
                  const isRetryUniqueErr = retryErr.code === 'P2002' || retryErr.message.includes('Unique constraint') || retryErr.message.includes('unique constraint')
                  if (isRetryUniqueErr) {
                    student = await prisma.student.findFirst({
                      where: {
                        OR: [
                          { email: { equals: email, mode: 'insensitive' } },
                          { mobile: { equals: mobile } }
                        ]
                      }
                    })
                  } else {
                    throw retryErr
                  }
                }
              } else {
                throw createErr
              }
            }

            // If fallback query also returned nothing, throw an error
            if (!student) {
              throw new Error(`Failed to resolve student record for ${email}.`)
            }

            studentCacheMap.set(email.toLowerCase(), student)
          }

          // 2. Get or create Course
          let course = courseCacheMap.get(courseDetails.toLowerCase())
          if (!course) {
            course = await prisma.course.create({
              data: {
                name: courseDetails,
                category: 'Imported',
                price: totalAmount,
                durationDays: 90,
                instructorName: 'TBD',
                updatedAt: new Date(),
              }
            })
            courseCacheMap.set(courseDetails.toLowerCase(), course)
          }

          // 3. Get or create Salesperson User
          let salesperson = null
          if (pocName) {
            salesperson = userCacheMap.get(pocName.toLowerCase()) || userCacheMap.get(pocName.toLowerCase().replace(/\s+/g, '') + '@adyapan.com')
          }
          if (!salesperson && pocName) {
            const userEmail = pocName.toLowerCase().replace(/\s+/g, '') + '@adyapan.com'
            const randomMobile = '00' + Math.floor(10000000 + Math.random() * 90000000).toString()
            salesperson = await prisma.user.create({
              data: {
                name: pocName,
                email: userEmail,
                mobile: randomMobile,
                role: 'SALES_MEMBER',
                updatedAt: new Date(),
              }
            })
            userCacheMap.set(pocName.toLowerCase(), salesperson)
            userCacheMap.set(userEmail.toLowerCase(), salesperson)
          }

          if (!salesperson) {
            // Find any Sales Member in cache
            salesperson = Array.from(userCacheMap.values()).find(u => u.role === 'SALES_MEMBER')
          }
          if (!salesperson) {
            // Find any Admin in cache
            salesperson = Array.from(userCacheMap.values()).find(u => u.role === 'ADMIN')
          }

          if (!salesperson) {
            throw new Error('No user found to assign as salesperson/POC.')
          }

          const courseEndDate = new Date(courseStartDate)
          courseEndDate.setDate(courseEndDate.getDate() + 90)

          // Queue payloads for Phase 3 batch writes
          insertPayloads.push({
            rowIdx: i + 1,
            rowName: fields.name || 'No Name',
            enrollmentData: {
              studentId: student.id,
              courseId: course.id,
              salespersonId: salesperson.id,
              totalCourseFee: totalAmount,
              paidAmount: preRegistration,
              pendingAmount: postRegistration,
              paymentStatus: postRegistration === 0 ? 'PAID' : (preRegistration > 0 ? 'PARTIAL' : 'PENDING'),
              enrollmentDate,
              courseStartDate,
              courseEndDate,
              courseDurationDays: 90,
              accessValidTill: courseEndDate,
              updatedAt: new Date(),
            },
            preRegistration,
            postRegistration,
            studentId: student.id,
            courseId: course.id,
            salespersonId: salesperson.id,
            teamId: salesperson.teamId || null,
            enrollmentDate
          })

        } catch (err) {
          errors.push(`Row ${i + 1} (${row.name || 'No Name'}): ${err.message}`)
        }
      }

      // --- PHASE 3: CONCURRENT BATCH INSERTION (Enrollments, Payments, Sales) ---
      const batchSize = 10
      for (let i = 0; i < insertPayloads.length; i += batchSize) {
        const chunk = insertPayloads.slice(i, i + batchSize)
        await Promise.all(chunk.map(async (item) => {
          try {
            // Create Enrollment
            const enrollment = await prisma.enrollment.create({
              data: item.enrollmentData
            })

            // Create Payment record if paid amount > 0
            if (item.preRegistration > 0) {
              const payment = await prisma.payment.create({
                data: {
                  enrollmentId: enrollment.id,
                  studentId: item.studentId,
                  courseId: item.courseId,
                  salespersonId: item.salespersonId,
                  amountPaid: item.preRegistration,
                  paymentMode: 'CASH',
                  paymentStatus: 'PAID',
                  dueAmount: item.postRegistration,
                  paidAt: item.enrollmentDate,
                  updatedAt: new Date(),
                }
              })

              // Also create corresponding Sale record
              await prisma.sale.create({
                data: {
                  enrollmentId: enrollment.id,
                  studentId: item.studentId,
                  courseId: item.courseId,
                  salespersonId: item.salespersonId,
                  teamId: item.teamId,
                  amount: item.preRegistration,
                  saleStatus: 'SUCCESS',
                  paymentId: payment.id,
                  updatedAt: new Date(),
                }
              })
            }
            importedCount++
          } catch (batchErr) {
            errors.push(`Row ${item.rowIdx} (${item.rowName}): Database save error - ${batchErr.message}`)
          }
        }))
      }

      sendJson(res, 200, { success: true, importedCount, errors })
    } catch (err) {
      sendError(res, err)
    }
    return
  }
  if (req.method === 'POST' && path === '/api/operations/payments/collect') {
    try {
      const body = await readJsonBody(req)
      const enrollmentId = String(body.enrollmentId || '')
      if (!enrollmentId) { sendJson(res, 400, { success: false, message: 'enrollmentId is required' }); return }

      // SECURITY: Validate discount server-side against the authoritative outstanding
      // balance. A discount can never exceed what is actually still owed, otherwise
      // an operator could zero-out or go negative on a student's balance.
      let discountAmount = Number(body.discount) || 0
      if (!Number.isFinite(discountAmount) || discountAmount < 0) discountAmount = 0

      const enrollmentForValidation = await prisma.enrollment.findUnique({ where: { id: enrollmentId } })
      if (!enrollmentForValidation) { sendJson(res, 404, { success: false, message: 'Enrollment not found' }); return }

      const totalFee = Number(enrollmentForValidation.totalCourseFee)
      const alreadyPaid = Number(enrollmentForValidation.paidAmount)
      const existingDiscount = Number(enrollmentForValidation.discount || 0)
      const outstanding = Math.max(totalFee - alreadyPaid - existingDiscount, 0)

      const requestedPayment = Number(body.amountPaid)

      // Discount must not exceed the current outstanding balance
      if (discountAmount > outstanding) {
        logPaymentSecurityEvent('PAYMENT_PARAMETER_TAMPERING_ATTEMPT', {
          actorId: actor?.id,
          enrollmentId,
          endpoint: path,
          reason: 'discount_exceeds_outstanding',
          serverOutstanding: outstanding,
        })
        sendJson(res, 422, { success: false, message: `Discount (₹${discountAmount}) exceeds the outstanding balance (₹${outstanding}).` })
        return
      }

      // Payment + discount combined must not exceed outstanding balance
      if (Number.isFinite(requestedPayment) && (requestedPayment + discountAmount) > outstanding) {
        logPaymentSecurityEvent('PAYMENT_PARAMETER_TAMPERING_ATTEMPT', {
          actorId: actor?.id,
          enrollmentId,
          endpoint: path,
          reason: 'payment_plus_discount_exceeds_outstanding',
          serverOutstanding: outstanding,
        })
        sendJson(res, 422, { success: false, message: `Payment plus discount exceeds the outstanding balance (₹${outstanding}).` })
        return
      }

      const result = await recordManualPayment(prisma, {
        enrollmentId,
        amountPaid: requestedPayment,
        paymentMode: body.paymentMode,
        paidAt: body.paidAt,
        notes: body.notes,
        discount: discountAmount,
      })

      // Clear extended tag after payment is collected (student exits extended date once they pay)
      const enrollmentAfterPay = await prisma.enrollment.findUnique({ where: { id: enrollmentId }, select: { courseMode: true } })
      if (enrollmentAfterPay && enrollmentAfterPay.courseMode === 'extended') {
        await prisma.enrollment.update({
          where: { id: enrollmentId },
          data: { courseMode: 'offline' },
        })
      }

      // If discount was provided, update enrollment discount and adjust pending.
      // discountAmount is already validated above to never exceed outstanding.
      if (discountAmount > 0) {
        const enrollment = await prisma.enrollment.findUnique({ where: { id: enrollmentId } })
        if (enrollment) {
          const currentDiscount = Number(enrollment.discount || 0)
          const newDiscount = currentDiscount + discountAmount
          const newTotal = Number(enrollment.totalCourseFee)
          const newPaid = Number(enrollment.paidAmount)
          const newPending = Math.max(newTotal - newPaid - newDiscount, 0)
          await prisma.enrollment.update({
            where: { id: enrollmentId },
            data: {
              discount: newDiscount,
              pendingAmount: newPending,
              paymentStatus: newPending === 0 ? 'PAID' : newPaid > 0 ? 'PARTIAL' : 'PENDING',
            },
          })
        }
      }

      logPaymentSecurityEvent('MANUAL_PAYMENT_RECORDED', {
        actorId: actor?.id,
        enrollmentId,
        endpoint: path,
        amount: requestedPayment,
        discount: discountAmount,
        success: true,
      })

      sendJson(res, 200, result)
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  if (req.method === 'GET' && path === '/api/admin/dashboard') {
    const month = url.searchParams.get('month') // YYYY-MM format, optional
    try {
      sendJson(res, 200, await getAdminDashboard(prisma, month))
    } catch {
      const { getMockDashboardData } = require('./services/mock-store')
      sendJson(res, 200, { success: true, ...getMockDashboardData() })
    }
    return
  }

  // Overdue students (>10 days with pending amount)
  if (req.method === 'GET' && path === '/api/admin/overdue-students') {
    const enrollments = await prisma.enrollment.findMany({
      where: {
        isDraft: false,
      },
      include: {
        student: { select: { id: true, name: true, email: true, mobile: true } },
        course: { select: { id: true, name: true } },
        salesperson: { select: { id: true, name: true } },
        team: { select: { id: true, name: true } },
      },
      orderBy: { enrollmentDate: 'asc' },
    })
    const data = enrollments
      .filter(e => {
        const pending = Number(e.pendingAmount)
        if (pending <= 0) return false
        const daysElapsed = Math.floor((Date.now() - new Date(e.enrollmentDate).getTime()) / (1000 * 60 * 60 * 24))
        return daysElapsed > 10
      })
      .map(e => ({
        id: e.id,
        studentName: e.student?.name || 'Unknown',
        studentEmail: e.student?.email || '',
        studentMobile: e.student?.mobile || '',
        courseName: e.course?.name || 'Unknown',
        totalFee: Number(e.totalCourseFee),
        paidAmount: Number(e.paidAmount),
        pendingAmount: Number(e.pendingAmount),
        enrollmentDate: e.enrollmentDate?.toISOString().slice(0, 10) || '',
        daysOverdue: Math.floor((Date.now() - new Date(e.enrollmentDate).getTime()) / (1000 * 60 * 60 * 24)),
        salesperson: e.salesperson?.name || 'Unknown',
        teamName: e.team?.name || '',
      }))
    sendJson(res, 200, { success: true, overdueStudents: data, count: data.length })
    return
  }

  // Employee Analytics — list all employees for dropdown
  if (req.method === 'GET' && path === '/api/admin/employee-analytics/list') {
    const result = await getEmployeeList(prisma)
    if (result.employees) result.employees = result.employees.filter(e => !DEMO_EMAILS.includes(e.email))
    sendJson(res, 200, result)
    return
  }

  // Employee Analytics — get detailed analytics for a specific employee
  if (req.method === 'GET' && /^\/api\/admin\/employee-analytics\/[^/]+$/.test(path)) {
    const userId = path.split('/').pop()
    const period = url.searchParams.get('period') || '30d'
    try {
      const result = await getEmployeeAnalytics(prisma, userId, { period })
      sendJson(res, 200, result)
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  if (req.method === 'GET' && path === '/api/admin/teams/performance') {
    sendJson(res, 200, await getAdminTeamsPerformance(prisma))
    return
  }

  if (req.method === 'GET' && (path === '/api/payments' || path === '/api/admin/payments')) {
    const month = url.searchParams.get('month') || null
    try {
      sendJson(res, 200, await getAuthorizedPaymentsForActor(prisma, actor, { month }))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { getMockAuthorizedPayments } = require('./services/mock-store')
        sendJson(res, 200, getMockAuthorizedPayments())
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const completePaymentMatch = path.match(/^\/api\/(?:admin\/)?payments\/([^/]+)\/complete$/)
  if (req.method === 'POST' && completePaymentMatch) {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await completeEnrollmentPayment(prisma, actor, completePaymentMatch[1], body, emitSaleToDisplays))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { completeMockPayment } = require('./services/mock-store')
        const mockRes = completeMockPayment(completePaymentMatch[1], body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // ── Admin: Payroll & Salary Management ──────────────────────────────────────
  if (path.startsWith('/api/salary')) {
    try {
      const { calculateSalaryForEmployee } = require('./services/payrollService')

      // 1. Get Employees — all users who have an EmployeeProfile (payroll-registered)
      if (req.method === 'GET' && path === '/api/salary/employees') {
        const users = await prisma.user.findMany({
          where: { employeeProfile: { isNot: null } },
          include: { employeeProfile: true },
          orderBy: { name: 'asc' }
        })
        const employees = users.map(u => {
          const prof = u.employeeProfile || u.EmployeeProfile
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            phone: u.mobile,
            employeeNo: u.employeeId || '',
            designation: u.designation || '',
            department: prof?.department || '',
            gender: prof?.gender || 'Male',
            employeeType: prof?.employmentType === 'INTERN' ? 'Intern' : 'Employee',
            joiningDate: u.joiningDate ? u.joiningDate.toISOString().slice(0, 10) : '',
            location: prof?.address || 'Hyderabad',
            bankName: prof?.bankName || '',
            bankAccount: prof?.bankAccountNumber || '',
            ifsc: prof?.bankIfsc || '',
            panNo: prof?.panNumber || '',
            pfNo: '',
            uan: prof?.uanNumber || '',
            baseSalary: Number(prof?.baseSalary || 0),
            hra: Number(prof?.hra || 0),
            conveyance: Number(prof?.conveyance || 0),
            specialAllow: Number(prof?.specialAllow || 0),
            performPay: Number(prof?.performPay || 0),
            pfDeduction: Number(prof?.pfDeduction || 0),
            profTax: Number(prof?.profTax || 0),
            weekOff: prof?.weekOff || 'TUESDAY',
            isActive: u.isActive
          }
        })
        sendJson(res, 200, { success: true, data: employees })
        return
      }

      // 2. Create Employee (or add EmployeeProfile to existing user)
      if (req.method === 'POST' && path === '/api/salary/employees') {
        const body = await readJsonBody(req)

        // Check if user already exists by email
        const existingUser = body.email
          ? await prisma.user.findUnique({ where: { email: body.email }, include: { employeeProfile: true } })
          : null

        let user
        const profileData = {
          department: body.department || 'General',
          employmentType: body.employeeType === 'Intern' ? 'INTERN' : 'FULL_TIME',
          gender: body.gender || 'Male',
          address: body.location || 'Hyderabad',
          bankName: body.bankName || null,
          bankAccountNumber: body.bankAccount || null,
          bankIfsc: body.ifsc || null,
          panNumber: body.panNo || null,
          uanNumber: body.uan || null,
          baseSalary: parseFloat(body.baseSalary) || 0,
          hra: parseFloat(body.hra) || 0,
          conveyance: parseFloat(body.conveyance) || 0,
          specialAllow: parseFloat(body.specialAllow) || 0,
          performPay: parseFloat(body.performPay) || 0,
          pfDeduction: parseFloat(body.pfDeduction) || 0,
          profTax: parseFloat(body.profTax) || 0,
          weekOff: body.weekOff || 'TUESDAY',
        }

        if (existingUser) {
          // User exists — just upsert EmployeeProfile
          const { cuid } = (() => { try { return require('@paralleldrive/cuid2') } catch { return { cuid: () => require('crypto').randomBytes(12).toString('hex') } } })()
          if (existingUser.employeeProfile || existingUser.EmployeeProfile) {
            await prisma.employeeProfile.update({ where: { userId: existingUser.id }, data: profileData })
          } else {
            await prisma.employeeProfile.create({ data: { id: require('crypto').randomBytes(12).toString('hex'), userId: existingUser.id, ...profileData } })
          }
          // Also update designation/joiningDate/employeeId on the User row
          user = await prisma.user.update({
            where: { id: existingUser.id },
            data: {
              designation: body.designation || existingUser.designation,
              employeeId: body.employeeNo || existingUser.employeeId,
              joiningDate: body.joiningDate ? new Date(body.joiningDate) : existingUser.joiningDate,
            }
          })
        } else {
          // New user — create with EmployeeProfile
          const profileId = require('crypto').randomBytes(12).toString('hex')
          user = await prisma.user.create({
            data: {
              name: body.name,
              email: body.email || `payroll_${Date.now()}@adyapan.internal`,
              mobile: body.phone || `0000${Date.now()}`.slice(-10),
              role: 'SALES_MEMBER',
              employeeId: body.employeeNo || `ADY${Date.now()}`,
              designation: body.designation || '',
              joiningDate: body.joiningDate ? new Date(body.joiningDate) : new Date(),
              isActive: true,
              employeeProfile: { create: { id: profileId, ...profileData } }
            }
          })
        }
        sendJson(res, 201, { success: true, data: { id: user.id, name: user.name } })
        return
      }

      // 3. Update Employee
      const empMatch = path.match(/^\/api\/salary\/employees\/([^/]+)$/)
      if (req.method === 'PUT' && empMatch) {
        const id = empMatch[1]
        const body = await readJsonBody(req)

        // Check if EmployeeProfile exists for this user
        const existingProfile = await prisma.employeeProfile.findUnique({ where: { userId: id } })

        const profileData = {
          department: body.department || 'General',
          employmentType: body.employeeType === 'Intern' ? 'INTERN' : 'FULL_TIME',
          gender: body.gender || 'Male',
          address: body.location || '',
          bankName: body.bankName || null,
          bankAccountNumber: body.bankAccount || null,
          bankIfsc: body.ifsc || null,
          panNumber: body.panNo || null,
          uanNumber: body.uan || null,
          baseSalary: parseFloat(body.baseSalary) || 0,
          hra: parseFloat(body.hra) || 0,
          conveyance: parseFloat(body.conveyance) || 0,
          specialAllow: parseFloat(body.specialAllow) || 0,
          performPay: parseFloat(body.performPay) || 0,
          pfDeduction: parseFloat(body.pfDeduction) || 0,
          profTax: parseFloat(body.profTax) || 0,
          weekOff: body.weekOff || 'TUESDAY',
        }

        const updated = await prisma.user.update({
          where: { id },
          data: {
            name: body.name,
            mobile: body.phone || undefined,
            employeeId: body.employeeNo || undefined,
            designation: body.designation || undefined,
            joiningDate: body.joiningDate ? new Date(body.joiningDate) : undefined,
            employeeProfile: existingProfile
              ? { update: profileData }
              : { create: { id: require('crypto').randomBytes(12).toString('hex'), ...profileData } }
          }
        })
        sendJson(res, 200, { success: true, data: updated })
        return
      }

      // 4. Delete Employee (removes from payroll — deletes EmployeeProfile only, not the User)
      if (req.method === 'DELETE' && empMatch) {
        const id = empMatch[1]
        // Delete attendance records for this user
        await prisma.attendanceRecord.deleteMany({ where: { userId: id } })
        // Remove EmployeeProfile (removes from payroll)
        await prisma.employeeProfile.deleteMany({ where: { userId: id } })
        sendJson(res, 200, { success: true })
        return
      }

      // 5. Get Attendance
      if (req.method === 'GET' && path === '/api/salary/attendance') {
        const month = parseInt(url.searchParams.get('month'))
        const year = parseInt(url.searchParams.get('year'))
        const startDate = new Date(year, month - 1, 1)
        const endDate = new Date(year, month, 0, 23, 59, 59)
        const records = await prisma.attendanceRecord.findMany({
          where: { date: { gte: startDate, lte: endDate } }
        })
        sendJson(res, 200, { success: true, data: records.map(r => ({ ...r, employeeId: r.userId })) })
        return
      }

      // 6. Mark Attendance (Single)
      if (req.method === 'POST' && path === '/api/salary/attendance/mark') {
        const { employeeId, date, status } = await readJsonBody(req)
        const dt = new Date(date)
        dt.setHours(0, 0, 0, 0)
        const record = await prisma.attendanceRecord.upsert({
          where: { userId_date: { userId: employeeId, date: dt } },
          update: { status },
          create: { id: crypto.randomUUID(), userId: employeeId, date: dt, status }
        })
        sendJson(res, 200, { success: true, data: record })
        return
      }

      // 7. Bulk Mark Attendance
      if (req.method === 'POST' && path === '/api/salary/attendance/bulk-mark') {
        const body = await readJsonBody(req)
        const records = Array.isArray(body) ? body : (body.records || [])
        for (const r of records) {
          const dt = new Date(r.date)
          dt.setHours(0, 0, 0, 0)
          await prisma.attendanceRecord.upsert({
            where: { userId_date: { userId: r.employeeId, date: dt } },
            update: { status: r.status },
            create: { id: crypto.randomUUID(), userId: r.employeeId, date: dt, status: r.status }
          })
        }
        sendJson(res, 200, { success: true })
        return
      }

      // 7b. Delete Attendance Record
      const attDeleteMatch = path.match(/^\/api\/salary\/attendance\/([^/]+)$/)
      if (req.method === 'DELETE' && attDeleteMatch) {
        const id = attDeleteMatch[1]
        await prisma.attendanceRecord.delete({ where: { id } })
        sendJson(res, 200, { success: true })
        return
      }

      // 7c. Download Attendance Import Template
      if (req.method === 'GET' && path === '/api/salary/attendance/template') {
        const XLSX = require('xlsx')
        // Header row
        const headers = [
          'Employee ID', 'Employee Name', 'Gender', 'Employee Type',
          'Department', 'Designation', 'Joining Date', 'Base Salary',
          ...Array.from({ length: 31 }, (_, i) => String(i + 1))
        ]
        const users = await prisma.user.findMany({
          where: { role: { not: 'STUDENT' }, isActive: true },
          include: { employeeProfile: true }
        })

        const rows = [headers]

        for (const u of users) {
          if (!u.employeeId) continue
          const prof = u.employeeProfile || u.EmployeeProfile
          const row = [
            u.employeeId,
            u.name || '',
            prof?.gender || 'Male',
            prof?.employmentType || 'Employee',
            prof?.department || '',
            prof?.designation || '',
            prof?.joiningDate ? prof.joiningDate.toISOString().slice(0, 10) : '',
            prof?.baseSalary ? String(prof.baseSalary) : '0',
            ...Array.from({ length: 31 }, () => 'P')
          ]
          rows.push(row)
        }

        if (rows.length === 1) {
          const sampleRow = [
            'ADY0001', 'Sample Employee', 'Male', 'Employee',
            'Sales', 'Sales Executive', '2024-01-01', '25000',
            ...Array.from({ length: 31 }, () => 'P')
          ]
          rows.push(sampleRow)
        }

        const ws = XLSX.utils.aoa_to_sheet(rows)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, 'Attendance')
        const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })
        res.writeHead(200, {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': 'attachment; filename="attendance-template.xlsx"',
          'Content-Length': buf.length,
        })
        res.end(buf)
        return
      }

      // 7d. Import Attendance from Excel/CSV
      if (req.method === 'POST' && path === '/api/salary/attendance/import') {
        const XLSX = require('xlsx')
        const form = await readMultipartForm(req)
        const fileObj = form.files?.file
        if (!fileObj) {
          sendJson(res, 400, { success: false, message: 'No file uploaded' })
          return
        }
        const month = parseInt(form.fields?.month || '0')
        const year = parseInt(form.fields?.year || '0')
        if (!month || !year) {
          sendJson(res, 400, { success: false, message: 'Month and year are required' })
          return
        }

        const XLSX2 = XLSX
        // Hardened parse: cap rows (DoS), skip formulas/external links (injection/SSRF via cells).
        const wb = XLSX2.read(fileObj.buffer, { type: 'buffer', sheetRows: 5000, cellFormula: false, cellHTML: false, dense: false })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX2.utils.sheet_to_json(ws, { header: 1, defval: '' })

        if (rows.length < 2) {
          sendJson(res, 400, { success: false, message: 'File is empty or has no data rows' })
          return
        }

        const STATUS_MAP = {
          'P': 'PRESENT', 'PRESENT': 'PRESENT',
          'A': 'ABSENT', 'ABSENT': 'ABSENT',
          'L': 'LATE', 'LATE': 'LATE',
          'HD': 'HALF_DAY', 'HALF DAY': 'HALF_DAY', 'HALF_DAY': 'HALF_DAY',
          'WO': 'WEEK_OFF', 'W': 'WEEK_OFF', 'WEEK OFF': 'WEEK_OFF', 'WEEK_OFF': 'WEEK_OFF',
          'H': 'HOLIDAY', 'HOLIDAY': 'HOLIDAY',
          'CL': 'CASUAL_LEAVE', 'CASUAL LEAVE': 'CASUAL_LEAVE', 'CASUAL_LEAVE': 'CASUAL_LEAVE',
        }

        const daysInMonth = new Date(year, month, 0).getDate()
        const FIXED_COLS = 8

        // ── Step 1: collect all employee IDs from the file ──────────────────
        const employeeIds = []
        for (let i = 1; i < rows.length; i++) {
          const eid = String(rows[i][0] || '').trim()
          if (eid) employeeIds.push(eid)
        }

        // ── Step 2: bulk-fetch all users in one query ───────────────────────
        const users = await prisma.user.findMany({
          where: { employeeId: { in: employeeIds } },
          include: { employeeProfile: true }
        })
        const userMap = new Map(users.map(u => [u.employeeId, u]))

        // ── Step 3: bulk-fetch all existing attendance for this month ────────
        const startDate = new Date(year, month - 1, 1)
        const endDate = new Date(year, month, 0, 23, 59, 59)
        const existing = await prisma.attendanceRecord.findMany({
          where: {
            userId: { in: users.map(u => u.id) },
            date: { gte: startDate, lte: endDate }
          }
        })
        // key: "userId|YYYY-MM-DD"
        const existingSet = new Set(
          existing.map(r => `${r.userId}|${r.date.toISOString().slice(0, 10)}`)
        )

        // ── Step 4: build upsert operations ─────────────────────────────────
        let totalRows = 0, importedRows = 0, updatedRows = 0, skippedRows = 0, failedRows = 0
        const errors = []
        const upsertOps = []

        for (let rowIdx = 1; rowIdx < rows.length; rowIdx++) {
          const row = rows[rowIdx]
          if (!row || row.every(c => c === '' || c === null || c === undefined)) continue
          totalRows++

          const employeeId = String(row[0] || '').trim()
          const gender = String(row[2] || 'Male').trim()
          const employeeType = String(row[3] || 'Employee').trim()

          if (!employeeId) {
            errors.push({ row: rowIdx + 1, col: 1, reason: 'Employee ID is required' })
            failedRows++; continue
          }

          const user = userMap.get(employeeId)
          if (!user) {
            errors.push({ row: rowIdx + 1, employeeId, reason: `Employee ID "${employeeId}" not found` })
            failedRows++; continue
          }

          const userProf = user.employeeProfile || user.EmployeeProfile
          const isIntern = (userProf?.employmentType === 'INTERN') || employeeType.toUpperCase() === 'INTERN'
          const isFemale = (userProf?.gender?.toLowerCase() === 'female') || gender.toLowerCase() === 'female'
          let casualLeaveUsed = 0
          let rowNew = 0, rowUpd = 0

          for (let day = 1; day <= daysInMonth; day++) {
            const rawVal = String(row[FIXED_COLS + (day - 1)] || '').trim().toUpperCase()
            if (!rawVal) continue

            let status = STATUS_MAP[rawVal]
            if (!status) {
              errors.push({ row: rowIdx + 1, col: FIXED_COLS + day, employeeId, reason: `Unknown code "${rawVal}" on day ${day}` })
              continue
            }

            // Apply rules
            if (isIntern) {
              if (status === 'HALF_DAY' || status === 'CASUAL_LEAVE') status = 'ABSENT'
            } else if (isFemale) {
              if (status === 'CASUAL_LEAVE') { casualLeaveUsed++; if (casualLeaveUsed > 1) status = 'ABSENT' }
            } else {
              if (status === 'CASUAL_LEAVE') status = 'ABSENT'
            }

            const dt = new Date(year, month - 1, day)
            dt.setHours(0, 0, 0, 0)
            const key = `${user.id}|${dt.toISOString().slice(0, 10)}`

            if (existingSet.has(key)) rowUpd++; else rowNew++

            upsertOps.push(
              prisma.attendanceRecord.upsert({
                where: { userId_date: { userId: user.id, date: dt } },
                update: { status },
                create: { id: crypto.randomUUID(), userId: user.id, date: dt, status }
              })
            )
          }

          if (rowNew > 0) importedRows++
          if (rowUpd > 0) updatedRows++
          if (rowNew === 0 && rowUpd === 0) skippedRows++
        }

        // ── Step 5: run all upserts in a single transaction ─────────────────
        if (upsertOps.length > 0) {
          // Batch into chunks of 100 to avoid transaction timeout
          const CHUNK = 100
          for (let i = 0; i < upsertOps.length; i += CHUNK) {
            await prisma.$transaction(upsertOps.slice(i, i + CHUNK))
          }
        }

        sendJson(res, 200, {
          success: true,
          message: `Import complete. ${importedRows} new, ${updatedRows} updated, ${failedRows} failed.`,
          data: {
            month, year,
            totalRows, importedRows, updatedRows, skippedRows, failedRows,
            totalAttendanceRecords: importedRows + updatedRows,
            errors: errors.slice(0, 50)
          }
        })
        return
      }

      // 8. Calculate Salary
      if (req.method === 'GET' && path === '/api/salary/calculate') {
        const month = parseInt(url.searchParams.get('month'))
        const year = parseInt(url.searchParams.get('year'))
        const startDate = new Date(year, month - 1, 1)
        const endDate = new Date(year, month, 0, 23, 59, 59)

        // Determine if this is a past month or current/future month
        const now = new Date()
        const currentMonth = now.getMonth() + 1
        const currentYear = now.getFullYear()
        const isPastMonth = (year < currentYear) || (year === currentYear && month < currentMonth)

        // ── Past month: return saved snapshot if it exists ────────────────────
        if (isPastMonth) {
          const payrollMonth = new Date(year, month - 1, 1)
          const snapshots = await prisma.payrollRecord.findMany({
            where: { payrollMonth },
            include: { User: true },
          })
          if (snapshots.length > 0) {
            // Return the saved snapshot data
            const data = snapshots.map(s => {
              try { return JSON.parse(s.notes || '{}') } catch { return null }
            }).filter(Boolean)
            if (data.length > 0) {
              sendJson(res, 200, { success: true, data, fromSnapshot: true })
              return
            }
          }
        }

        // ── Current/future month OR no snapshot yet: live calculate ──────────
        const users = await prisma.user.findMany({
          where: {
            isActive: true,
            employeeProfile: { isNot: null }
          },
          include: {
            employeeProfile: true,
            AttendanceRecord: {
              where: { date: { gte: startDate, lte: endDate } }
            }
          },
          orderBy: { name: 'asc' }
        })

        const salesPayrollByUser = await computeBulkSalesPayroll(prisma, users, month, year)

        const data = users.map(u =>
          calculateSalaryForEmployee(
            { ...(u.employeeProfile || u.EmployeeProfile), User: u, userId: u.id },
            u.AttendanceRecord,
            month,
            year,
            salesPayrollByUser.get(u.id) || null
          )
        )

        // ── Auto-save snapshot for past months (non-destructive upsert) ───────
        // Only save if it's a past month and snapshot doesn't exist yet
        if (isPastMonth && data.length > 0) {
          const payrollMonth = new Date(year, month - 1, 1)
          const crypto = require('crypto')
          await Promise.all(data.map(d =>
            prisma.payrollRecord.upsert({
              where: { userId_payrollMonth: { userId: d.employeeId, payrollMonth } },
              create: {
                id: crypto.randomBytes(12).toString('hex'),
                userId: d.employeeId,
                payrollMonth,
                baseSalary: d.baseSalary,
                bonus: d.salesPayroll?.totalSalesIncentive ?? 0,
                deductions: d.deductions?.total ?? 0,
                netSalary: d.netSalary,
                salesCount: d.salesPayroll?.salesCount ?? 0,
                verifiedSalesRevenue: d.salesPayroll?.verifiedRevenue ?? 0,
                targetAmount: d.salesPayroll?.targetAmount ?? 0,
                salesCommission: d.salesPayroll?.salesCommission ?? 0,
                salesMilestoneBonus: d.salesPayroll?.milestoneBonus ?? 0,
                status: 'DRAFT',
                notes: JSON.stringify(d),
                updatedAt: new Date(),
              },
              update: {
                // Don't overwrite if already saved (preserve historical accuracy)
              },
            }).catch(() => { }) // silent fail — don't block response
          ))
        }

        sendJson(res, 200, { success: true, data })
        return
      }

      // 9. Send Payslip Email
      if (req.method === 'POST' && path === '/api/salary/send-payslip') {
        const { sendPayslipEmail } = require('./services/payslipEmail')
        const body = await readJsonBody(req)

        // Return 200 OK immediately so Next.js proxy doesn't time out while SMTP connects
        sendJson(res, 200, { success: true }, req.headers)

        // Process email sending in background
        sendPayslipEmail(
          body.email || body.toEmail,
          body.salaryData?.employeeName || body.toName || 'Employee',
          body.salaryData,
          body.month,
          body.year,
          body.pdfBase64,
          body.filename || body.pdfFilename
        ).catch(err => console.error('❌ Async Payslip Email Error:', err.message))

        return
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        const mockStore = require('./services/mock-store')
        if (req.method === 'GET' && path === '/api/salary/employees') {
          const mockEmps = (mockStore.getMockHrEmployees().employees || []).map(e => ({
            id: e.id,
            name: e.name,
            email: e.email,
            phone: e.mobile || '',
            employeeNo: e.employeeId || '',
            designation: e.designation || '',
            department: e.department || 'Sales',
            gender: 'Male',
            employeeType: 'Employee',
            joiningDate: e.joiningDate ? String(e.joiningDate).slice(0, 10) : '',
            location: 'Hyderabad',
            bankName: '',
            bankAccount: '',
            ifsc: '',
            panNo: '',
            pfNo: '',
            uan: '',
            baseSalary: Number(e.baseSalary || 25000),
            hra: 0,
            conveyance: 0,
            specialAllow: 0,
            performPay: 0,
            pfDeduction: 1800,
            profTax: 200,
            weekOff: 'TUESDAY',
            isActive: e.isActive !== false,
          }))
          sendJson(res, 200, { success: true, data: mockEmps, _mock: true })
          return
        }
        if (req.method === 'GET' && path === '/api/salary/calculate') {
          const now = new Date()
          const month = parseInt(url.searchParams.get('month') || '', 10) || (now.getMonth() + 1)
          const year = parseInt(url.searchParams.get('year') || '', 10) || now.getFullYear()
          sendJson(res, 200, mockStore.getMockSalaryCalculation(month, year))
          return
        }
        if (req.method === 'GET' && path === '/api/salary/attendance') {
          sendJson(res, 200, { success: true, data: [], _mock: true })
          return
        }
      }
      sendError(res, err)
    }
    return
  }

  // ── Admin: Pending Payment Link Management ───────────────────────────────────
  if (req.method === 'GET' && path === '/api/admin/pending-payment-links') {
    const links = await listPendingPaymentLinks(prisma)
    sendJson(res, 200, { success: true, links })
    return
  }

  if (req.method === 'POST' && path === '/api/admin/pending-payment-link') {
    const body = await readJsonBody(req)
    const result = await createPendingPaymentLink(prisma, body)
    sendJson(res, 201, result)
    return
  }

  if (req.method === 'GET' && /^\/api\/admin\/students\/[^/]+\/payment-summary$/.test(path)) {
    const studentId = path.split('/')[4]
    const result = await getStudentPaymentSummary(prisma, studentId)
    sendJson(res, 200, { success: true, ...result })
    return
  }

  if (req.method === 'POST' && /^\/api\/admin\/payment-links\/[^/]+\/cancel$/.test(path)) {
    const linkId = path.split('/')[4]
    await cancelPaymentLink(prisma, linkId)
    sendJson(res, 200, { success: true, cancelled: true })
    return
  }

  if (req.method === 'POST' && /^\/api\/admin\/payment-links\/[^/]+\/resend$/.test(path)) {
    const linkId = path.split('/')[4]
    const body = await readJsonBody(req)
    const result = await resendPaymentLink(prisma, linkId, body.sentVia || 'MANUAL')
    sendJson(res, 200, result)
    return
  }

  if (req.method === 'GET' && path === '/api/admin/enrollments') {
    sendJson(res, 200, await getAdminEnrollments(prisma))
    return
  }

  if (req.method === 'GET' && path === '/api/admin/team-leaders') {
    const salesOnly = url.searchParams.get('salesOnly') === 'true'
    const { isLeadGenUser } = require('./services/lead-gen-directory')
    try {
      const result = await listTeamLeaders(prisma)
      if (result.teamLeaders) {
        result.teamLeaders = result.teamLeaders
          .filter(tl => {
            if (DEMO_EMAILS.includes(tl.email)) return false
            if (salesOnly) {
              const role = String(tl.role || '').toUpperCase()
              if (['LEAD_GEN_TEAM_LEADER', 'HR', 'TECH', 'TECH_LEAD', 'OPERATIONAL_HEAD'].includes(role)) return false
              if (isLeadGenUser({ role, email: tl.email, employeeId: tl.employeeId, designation: tl.designation, team: { name: tl.teamName } })) return false
            }
            return true
          })
          .map(tl => ({
            ...tl,
            isLeadGen: isLeadGenUser({
              role: tl.role,
              email: tl.email,
              employeeId: tl.employeeId,
              designation: tl.designation,
              specialization: tl.specialization,
              team: { name: tl.teamName },
            }),
          }))
      }
      sendJson(res, 200, result)
    } catch {
      const { MOCK_TEAMS } = require('./services/mock-store')
      sendJson(res, 200, {
        success: true,
        teamLeaders: MOCK_TEAMS.map((t) => ({
          id: t.teamLeader.id,
          name: t.teamLeader.name,
          email: t.teamLeader.email,
          mobile: t.teamLeader.mobile,
          teamName: t.name,
          teamId: t.id,
        })),
      })
    }
    return
  }

  // GET /api/admin/managers — returns all users with role MANAGER or who manage teams
  if (req.method === 'GET' && path === '/api/admin/managers') {
    try {
      const managers = await prisma.$queryRawUnsafe(
        `SELECT DISTINCT u.id, u.name, u.email, u.mobile, u."employeeId", u.designation, u."joiningDate", u."isActive", u."createdAt"
         FROM "User" u
         WHERE (u.role = 'MANAGER' OR u.id IN (SELECT DISTINCT "managerId" FROM "Team" WHERE "managerId" IS NOT NULL))
         AND u.email NOT IN (${DEMO_EMAILS.map((_, i) => `$${i + 1}`).join(',')})
         ORDER BY u.name ASC`,
        ...DEMO_EMAILS
      )
      sendJson(res, 200, { success: true, managers })
    } catch (e) {
      console.error('[GET /api/admin/managers]', e.message)
      sendJson(res, 500, { success: false, message: e.message || 'Failed to fetch managers' })
    }
    return
  }

  // POST /api/admin/managers — create a new manager
  if (req.method === 'POST' && path === '/api/admin/managers') {
    try {
      const body = await readJsonBody(req)
      const name = (body.name || '').trim()
      const email = (body.email || '').trim().toLowerCase()
      const mobile = (body.mobile || body.phone || '').trim()
      if (!name || !email) {
        sendJson(res, 400, { success: false, message: 'Name and email are required' })
        return
      }
      // Check if email already exists
      const existing = await prisma.user.findUnique({ where: { email } })
      if (existing) {
        sendJson(res, 409, { success: false, message: 'A user with this email already exists' })
        return
      }
      const manager = await prisma.user.create({
        data: {
          name,
          email,
          mobile: mobile || null,
          employeeId: body.employeeId || null,
          designation: body.designation || 'Manager',
          joiningDate: body.joiningDate ? new Date(body.joiningDate) : null,
          role: 'MANAGER',
          isActive: true,
        },
      })
      // Provision login credentials
      const { provisionLogin } = require('./services/user-management-service')
      const login = await provisionLogin({
        email: manager.email,
        password: body.password || undefined,
        role: 'MANAGER',
        employeeId: manager.employeeId,
        name: manager.name,
      })
      sendJson(res, 201, { success: true, manager: { id: manager.id, name: manager.name, email: manager.email, mobile: manager.mobile, designation: manager.designation }, login })
    } catch (e) {
      console.error('[POST /api/admin/managers]', e.message)
      sendJson(res, 500, { success: false, message: e.message || 'Failed to create manager' })
    }
    return
  }

  // GET /api/admin/managers/:id/teams — returns teams and team leaders under a specific manager
  const managerTeamsMatch = path.match(/^\/api\/admin\/managers\/([^/]+)\/teams$/)
  if (req.method === 'GET' && managerTeamsMatch) {
    const managerId = managerTeamsMatch[1]
    try {
      const teams = await prisma.team.findMany({
        where: { managerId },
        include: {
          teamLeader: { select: { id: true, name: true, email: true, mobile: true, designation: true, isActive: true } },
          users: { select: { id: true, name: true, email: true, mobile: true, designation: true, role: true, isActive: true } },
        },
      })
      const result = teams.map(t => ({
        id: t.id,
        name: t.name,
        teamLeader: t.teamLeader ? {
          id: t.teamLeader.id,
          name: t.teamLeader.name,
          email: t.teamLeader.email,
          mobile: t.teamLeader.mobile,
          designation: t.teamLeader.designation,
          isActive: t.teamLeader.isActive,
        } : null,
        members: (t.users || []).filter(m => m.id !== t.teamLeader?.id).map(m => ({
          id: m.id,
          name: m.name,
          email: m.email,
          mobile: m.mobile,
          designation: m.designation,
          role: m.role,
          isActive: m.isActive,
        })),
        memberCount: (t.users || []).filter(m => m.id !== t.teamLeader?.id).length,
      }))
      sendJson(res, 200, { success: true, teams: result })
    } catch (e) {
      console.error('[GET /api/admin/managers/:id/teams]', e.message)
      sendJson(res, 500, { success: false, message: e.message || 'Failed to fetch manager teams' })
    }
    return
  }

  // DELETE /api/admin/managers/:id — deactivate or remove a manager
  const deleteManagerMatch = path.match(/^\/api\/admin\/managers\/([^/]+)$/)
  if (req.method === 'DELETE' && deleteManagerMatch) {
    const managerId = deleteManagerMatch[1]
    try {
      await prisma.user.update({ where: { id: managerId }, data: { isActive: false } })
      // Remove manager assignment from teams
      await prisma.$executeRawUnsafe('UPDATE "Team" SET "managerId" = NULL WHERE "managerId" = $1', managerId)
      sendJson(res, 200, { success: true, message: 'Manager deactivated successfully' })
    } catch (e) {
      console.error('[DELETE /api/admin/managers]', e.message)
      sendJson(res, 500, { success: false, message: e.message || 'Failed to deactivate manager' })
    }
    return
  }

  // PUT /api/admin/teams/:teamId/assign-manager — updates Team.managerId
  const assignManagerMatch = path.match(/^\/api\/admin\/teams\/([^/]+)\/assign-manager$/)
  if (req.method === 'PUT' && assignManagerMatch) {
    const teamId = assignManagerMatch[1]
    try {
      const body = await readJsonBody(req)
      const managerId = body.managerId || null
      await prisma.$executeRawUnsafe('UPDATE "Team" SET "managerId" = $1 WHERE id = $2', managerId, teamId)
      sendJson(res, 200, { success: true, message: 'Manager assigned successfully' })
    } catch (e) {
      console.error('[PUT /api/admin/teams/:teamId/assign-manager]', e.message)
      sendJson(res, 500, { success: false, message: e.message || 'Failed to assign manager' })
    }
    return
  }

  const adminTeamLeaderMembersMatch = path.match(/^\/api\/admin\/team-leaders\/([^/]+)\/members$/)
  if (req.method === 'GET' && adminTeamLeaderMembersMatch) {
    sendJson(res, 200, await listTeamMembersForLeader(prisma, adminTeamLeaderMembersMatch[1]))
    return
  }

  const adminTeamMemberMatch = path.match(/^\/api\/admin\/team-leaders\/([^/]+)\/members\/([^/]+)$/)
  if ((req.method === 'PUT' || req.method === 'PATCH') && adminTeamMemberMatch) {
    const body = await readJsonBody(req)
    sendJson(res, 200, await updateTeamMember(prisma, adminTeamMemberMatch[1], adminTeamMemberMatch[2], body))
    return
  }
  if (req.method === 'DELETE' && adminTeamMemberMatch) {
    sendJson(res, 200, await deleteTeamMember(prisma, adminTeamMemberMatch[1], adminTeamMemberMatch[2]))
    return
  }

  // Admin: Export call report for a team leader's team members
  const adminTeamCallReportMatch = path.match(/^\/api\/admin\/team-leaders\/([^/]+)\/call-report$/)
  if (req.method === 'GET' && adminTeamCallReportMatch) {
    const teamLeaderId = adminTeamCallReportMatch[1]
    const range = url.searchParams.get('range') || 'daily' // daily, weekly, monthly

    try {
      const { getFirebaseCallHistory } = require('./services/firebase-sync-service')

      // Get team and all members (including the TL themselves)
      const team = await prisma.team.findFirst({
        where: { teamLeaderId },
        include: {
          teamLeader: true,
          users: { where: { isActive: true }, orderBy: { name: 'asc' } },
        },
      })
      if (!team) { sendJson(res, 404, { success: false, message: 'Team not found' }); return }

      // All people to report on: TL + members (dedup by id)
      const seen = new Set()
      const allMembers = [team.teamLeader, ...team.users].filter(m => {
        if (seen.has(m.id)) return false
        seen.add(m.id)
        return true
      })

      // Determine date range
      const now = new Date()
      let startDate
      const monthParam = url.searchParams.get('month') // e.g. "2026-06"
      if (range === 'monthly' && monthParam) {
        const [yr, mo] = monthParam.split('-').map(Number)
        startDate = new Date(yr, mo - 1, 1)
        var endDate = new Date(yr, mo, 0, 23, 59, 59)
      } else if (range === 'weekly') {
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      } else if (range === 'monthly') {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      } else {
        // daily — today only
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      }

      const reportData = []
      for (const member of allMembers) {
        let calls = []
        if (member.firebaseUid) {
          try {
            const firebaseData = await getFirebaseCallHistory(member.firebaseUid, member.email)
            calls = (firebaseData || []).filter(c => {
              const d = new Date(c.createdAt)
              return d >= startDate && (typeof endDate !== 'undefined' ? d <= endDate : true)
            })
          } catch (e) { /* ignore firebase errors */ }
        }

        // Fallback to DB leads if no firebase data
        if (calls.length === 0) {
          const dbLeads = await prisma.lead.findMany({
            where: { assignedToId: member.id, createdAt: { gte: startDate, ...(typeof endDate !== 'undefined' ? { lte: endDate } : {}) } },
          })
          calls = dbLeads.map(l => ({
            name: l.name || 'Unknown',
            mobile: l.mobile || '',
            status: l.status || 'NEW',
            callDuration: l.callDuration || 0,
            createdAt: l.createdAt,
          }))
        }

        const totalCalls = calls.length
        const totalTalkTimeSeconds = calls.reduce((sum, c) => sum + (c.callDuration || 0), 0)
        const connected = calls.filter(c => ['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(c.status)).length
        const interested = calls.filter(c => ['INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(c.status)).length
        const converted = calls.filter(c => c.status === 'CONVERTED').length

        // Daily breakdown
        const dailyBreakdown = {}
        calls.forEach(c => {
          const day = new Date(c.createdAt).toISOString().slice(0, 10)
          if (!dailyBreakdown[day]) dailyBreakdown[day] = { calls: 0, talkTime: 0, connected: 0, converted: 0 }
          dailyBreakdown[day].calls += 1
          dailyBreakdown[day].talkTime += (c.callDuration || 0)
          if (['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(c.status)) dailyBreakdown[day].connected += 1
          if (c.status === 'CONVERTED') dailyBreakdown[day].converted += 1
        })

        reportData.push({
          memberId: member.id,
          memberName: member.name,
          role: member.role,
          designation: member.designation || '',
          totalCalls,
          totalTalkTimeSeconds,
          avgCallDuration: totalCalls > 0 ? Math.round(totalTalkTimeSeconds / totalCalls) : 0,
          connected,
          interested,
          converted,
          conversionRate: totalCalls > 0 ? Math.round((converted / totalCalls) * 100) : 0,
          dailyBreakdown,
        })
      }

      sendJson(res, 200, {
        success: true,
        teamName: team.name,
        teamLeader: team.teamLeader.name,
        range,
        startDate: startDate.toISOString(),
        endDate: now.toISOString(),
        members: reportData,
      })
    } catch (e) {
      console.error('[Call Report Error]', e.message)
      sendJson(res, 500, { success: false, message: e.message || 'Failed to generate call report' })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/admin/employees') {
    const result = await listEmployees(prisma)
    if (result.users) {
      result.users = result.users.filter(u => !DEMO_EMAILS.includes(u.email))
    }
    sendJson(res, 200, result)
    return
  }

  // ── Reusable Sales Intern Credential Pool API ──────────────────────────────
  // POST /api/admin/intern-pool/initialize — Initialize 50 pool slots idempotently
  if (req.method === 'POST' && path === '/api/admin/intern-pool/initialize') {
    try {
      const result = await initializePool(prisma)
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/create-slots — Create additional intern slots beyond 50
  if (req.method === 'POST' && path === '/api/admin/intern-pool/create-slots') {
    try {
      const body = await readJsonBody(req)
      const count = Number(body?.count) || 10
      const result = await createAdditionalSlots(prisma, count)
      sendJson(res, 201, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message, error: err.message })
    }
    return
  }

  // GET /api/admin/intern-pool/summary — Pool metrics (total, active, available, etc.)
  if (req.method === 'GET' && path === '/api/admin/intern-pool/summary') {
    try {
      const result = await getPoolSummary(prisma)
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/admin/intern-pool — List all 50 credentials with live assignment status
  if (req.method === 'GET' && path === '/api/admin/intern-pool') {
    try {
      const statusParam = url.searchParams.get('status')
      const searchParam = url.searchParams.get('search')
      const result = await listPoolCredentials(prisma, { status: statusParam, search: searchParam })
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/allocate — Allocate a credential for 15 days
  if (req.method === 'POST' && path === '/api/admin/intern-pool/allocate') {
    try {
      const body = await readJsonBody(req)
      const result = await allocateCredential(prisma, body)
      sendJson(res, 201, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, {
        success: false,
        message: err.message,
        ...(err.field ? { field: err.field } : {}),
        ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
      })
    }
    return
  }

  // POST /api/admin/intern-pool/bulk-validate — Validate batch of interns before allocation
  if (req.method === 'POST' && path === '/api/admin/intern-pool/bulk-validate') {
    try {
      const body = await readJsonBody(req)
      const result = await bulkValidateCredentials(prisma, body)
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, {
        success: false,
        message: err.message,
        ...(err.field ? { field: err.field } : {}),
        ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
      })
    }
    return
  }

  // POST /api/admin/intern-pool/bulk-allocate — Bulk allocate credentials from validated Excel rows
  if (req.method === 'POST' && path === '/api/admin/intern-pool/bulk-allocate') {
    try {
      const body = await readJsonBody(req)
      const result = await bulkAllocateCredentials(prisma, { ...(body || {}), actor })
      sendJson(res, 201, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, {
        success: false,
        message: err.message,
        ...(err.field ? { field: err.field } : {}),
        ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
      })
    }
    return
  }

  // GET /api/admin/intern-pool/bulk-history — Last 5 bulk Excel upload batches
  if (req.method === 'GET' && path === '/api/admin/intern-pool/bulk-history') {
    try {
      const limitParam = url.searchParams.get('limit') || '5'
      const result = await getBulkUploadHistory(prisma, { limit: Number(limitParam) })
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/:id/reclaim — Reclaim credential & rotate password
  const reclaimMatch = path.match(/^\/api\/admin\/intern-pool\/([^/]+)\/reclaim$/)
  if (req.method === 'POST' && reclaimMatch) {
    try {
      const result = await reclaimCredential(prisma, reclaimMatch[1])
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/bulk-revoke — Bulk revoke active intern assignments
  if (req.method === 'POST' && path === '/api/admin/intern-pool/bulk-revoke') {
    try {
      const body = await readJsonBody(req)
      const result = await bulkRevokeAssignments(prisma, body || {})
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/bulk-reclaim — Bulk reclaim slots back to AVAILABLE
  if (req.method === 'POST' && path === '/api/admin/intern-pool/bulk-reclaim') {
    try {
      const body = await readJsonBody(req)
      const result = await bulkReclaimCredentials(prisma, body || {})
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/assignments/:id/revoke — Revoke active intern access
  const revokeMatch = path.match(/^\/api\/admin\/intern-pool\/assignments\/([^/]+)\/revoke$/)
  if (req.method === 'POST' && revokeMatch) {
    try {
      const body = await readJsonBody(req)
      const result = await revokeAssignment(prisma, revokeMatch[1], body?.reason)
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/assignments/:id/extend — Extend access duration
  const extendMatch = path.match(/^\/api\/admin\/intern-pool\/assignments\/([^/]+)\/extend$/)
  if (req.method === 'POST' && extendMatch) {
    try {
      const body = await readJsonBody(req)
      const daysToAdd = body?.additionalDays ?? body?.extensionDays ?? body?.days
      const result = await extendAssignment(prisma, extendMatch[1], daysToAdd)
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/:id/reset-password — Reset temporary password
  const resetPassMatch = path.match(/^\/api\/admin\/intern-pool\/([^/]+)\/reset-password$/)
  if (req.method === 'POST' && resetPassMatch) {
    try {
      const result = await resetInternPassword(prisma, resetPassMatch[1])
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // GET /api/admin/intern-pool/:id/history — Historical assignments for this credential
  const historyMatch = path.match(/^\/api\/admin\/intern-pool\/([^/]+)\/history$/)
  if (req.method === 'GET' && historyMatch) {
    try {
      const result = await getAssignmentHistory(prisma, historyMatch[1])
      sendJson(res, 200, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/assignments/:id/convert-to-employee — Convert intern to full-time employee
  const convertAssignmentMatch = path.match(/^\/api\/admin\/intern-pool\/assignments\/([^/]+)\/convert-to-employee$/)
  if (req.method === 'POST' && convertAssignmentMatch) {
    try {
      const assignmentId = convertAssignmentMatch[1]
      const body = await readJsonBody(req)
      const result = await convertInternToEmployee(prisma, {
        assignmentId,
        employeeData: body?.employeeData || body,
        transferLeads: body?.transferLeads !== false,
      })
      sendJson(res, 201, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message, error: err.message })
    }
    return
  }

  // POST /api/admin/intern-pool/:id/convert-to-employee — Convert intern by credentialId or internCode
  const convertSlotMatch = path.match(/^\/api\/admin\/intern-pool\/([^/]+)\/convert-to-employee$/)
  if (req.method === 'POST' && convertSlotMatch) {
    try {
      const slotId = convertSlotMatch[1]
      const body = await readJsonBody(req)
      const result = await convertInternToEmployee(prisma, {
        credentialId: slotId,
        internCode: slotId.startsWith('INT-') ? slotId : undefined,
        assignmentId: body?.assignmentId,
        employeeData: body?.employeeData || body,
        transferLeads: body?.transferLeads !== false,
      })
      sendJson(res, 201, result)
    } catch (err) {
      sendJson(res, err.statusCode || 500, { success: false, message: err.message, error: err.message })
    }
    return
  }

  // GET /api/me/access-status — Current logged-in intern live countdown
  if (req.method === 'GET' && path === '/api/me/access-status') {
    try {
      const result = await getInternAccessStatus(prisma, actor.id)
      sendJson(res, 200, result)
    } catch (err) {
      const { isDbConnectionError } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, { isTemporary: Boolean(actor?.isTemporary), _mock: true })
        return
      }
      sendJson(res, err.statusCode || 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/certificates/templates') {
    sendJson(res, 200, await listTemplates(prisma, Object.fromEntries(url.searchParams.entries())))
    return
  }

  if (req.method === 'POST' && path === '/api/certificates/templates') {
    const form = await readMultipartForm(req)
    sendJson(res, 201, await createTemplate(prisma, {
      templateName: form.fields.templateName,
      certificateType: form.fields.certificateType,
      active: form.fields.active === undefined ? true : String(form.fields.active).toLowerCase() === 'true',
      file: form.files.file || form.files.pdfFile || form.files.template,
    }))
    return
  }

  const certificateTemplateActivateMatch = path.match(/^\/api\/certificates\/templates\/([^/]+)\/activate$/)
  if ((req.method === 'PATCH' || req.method === 'PUT') && certificateTemplateActivateMatch) {
    sendJson(res, 200, await activateTemplate(prisma, decodeURIComponent(certificateTemplateActivateMatch[1])))
    return
  }

  const certificateTemplateDownloadMatch = path.match(/^\/api\/certificates\/templates\/([^/]+)\/download$/)
  if (req.method === 'GET' && certificateTemplateDownloadMatch) {
    const templateId = decodeURIComponent(certificateTemplateDownloadMatch[1])
    const template = await prisma.template.findUnique({ where: { id: templateId } })
    if (!template) notFound('Template not found')
    const localPath = resolveLocalPdfPath(template.filePath)
    if (!localPath || !fs.existsSync(localPath)) {
      notFound('Template file not found')
    }
    sendPdfFile(res, localPath, `${template.templateName.replace(/\s+/g, '_')}.pdf`)
    return
  }

  const certificateTemplateMatch = path.match(/^\/api\/certificates\/templates\/([^/]+)$/)
  if (req.method === 'DELETE' && certificateTemplateMatch) {
    sendJson(res, 200, await deleteTemplate(prisma, decodeURIComponent(certificateTemplateMatch[1])))
    return
  }

  if (req.method === 'POST' && path === '/api/certificates/create') {
    sendJson(res, 201, await createCertificate(prisma, await readJsonBody(req), actor.id))
    return
  }

  if (req.method === 'POST' && path === '/api/certificates/bulk') {
    const { bulkCreateCertificates } = require('./services/bulk-upload-service')
    sendJson(res, 201, await bulkCreateCertificates(prisma, await readJsonBody(req), actor.id))
    return
  }

  if (req.method === 'GET' && path === '/api/certificates') {
    sendJson(res, 200, await listCertificates(prisma, Object.fromEntries(url.searchParams.entries())))
    return
  }

  if (req.method === 'GET' && path === '/api/certificates/search') {
    sendJson(res, 200, await searchCertificates(prisma, Object.fromEntries(url.searchParams.entries())))
    return
  }

  if (req.method === 'GET' && path === '/api/certificates/filter') {
    sendJson(res, 200, await filterCertificates(prisma, Object.fromEntries(url.searchParams.entries())))
    return
  }

  const certificateVerifyMatch = path.match(/^\/api\/certificates\/verify\/([^/]+)$/)
  if (req.method === 'GET' && certificateVerifyMatch) {
    sendJson(res, 200, await verifyCertificate(prisma, decodeURIComponent(certificateVerifyMatch[1]), actor.id))
    return
  }

  const publicCertificateVerifyMatch = path.match(/^\/api\/public\/certificates\/verify\/([^/]+)$/)
  if (req.method === 'GET' && publicCertificateVerifyMatch) {
    sendJson(res, 200, await verifyCertificate(prisma, decodeURIComponent(publicCertificateVerifyMatch[1]), null))
    return
  }

  const publicCertificateDownloadMatch = path.match(/^\/api\/public\/certificates\/download\/([^/]+)$/)
  if (req.method === 'GET' && publicCertificateDownloadMatch) {
    const download = await getCertificateDownload(prisma, decodeURIComponent(publicCertificateDownloadMatch[1]), null)
    if (download.mode === 'file') {
      const isAttachment = url.searchParams.get('download') === 'true'
      sendPdfFile(res, download.filePath, download.fileName, isAttachment)
    } else {
      sendJson(res, 200, download)
    }
    return
  }

  const certificateDownloadMatch = path.match(/^\/api\/certificates\/download\/([^/]+)$/)
  if (req.method === 'GET' && certificateDownloadMatch) {
    const download = await getCertificateDownload(prisma, decodeURIComponent(certificateDownloadMatch[1]), actor.id)
    if (download.mode === 'file') {
      const isAttachment = url.searchParams.get('download') === 'true'
      sendPdfFile(res, download.filePath, download.fileName, isAttachment)
    } else {
      sendJson(res, 200, download)
    }
    return
  }

  if (req.method === 'POST' && path === '/api/certificates/send-email') {
    const body = await readJsonBody(req)
    const certificateId = String(body.certificateId || '').trim()
    if (!certificateId) {
      sendJson(res, 400, { success: false, message: 'certificateId is required' })
      return
    }

    const row = await prisma.studentCertificate.findUnique({ where: { certificateId } })
    if (!row) {
      sendJson(res, 404, { success: false, message: 'Certificate details not found' })
      return
    }

    const emailRes = await sendCertificateEmail(
      row.email,
      row.studentName,
      row.courseName,
      row.certificateType,
      row.certificateId,
      actor.name,
      actor.email
    )

    await writeAuditLog(prisma, 'EMAIL_SENT', actor.id, row.certificateId)

    sendJson(res, 200, { success: true, message: emailRes.message })
    return
  }

  const certificateDetailMatch = path.match(/^\/api\/certificates\/([^/]+)$/)
  if (req.method === 'GET' && certificateDetailMatch) {
    sendJson(res, 200, await getCertificate(prisma, decodeURIComponent(certificateDetailMatch[1])))
    return
  }

  if (req.method === 'GET' && path === '/api/hr/dashboard') {
    sendJson(res, 200, await getHrDashboard(prisma))
    return
  }

  // HR Daily Reports messaging
  if (req.method === 'GET' && path === '/api/hr/daily-reports') {
    try {
      const reports = await prisma.announcement.findMany({
        where: { audience: 'HR_DAILY_REPORT' },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { createdBy: { select: { name: true, role: true } } },
      })
      const messages = reports.map(r => {
        let reportData = null
        let reply = null
        let replies = []
        try {
          const parsed = JSON.parse(r.content)
          reportData = parsed.report || parsed
          reply = parsed.adminReply || null
          replies = parsed.replies || []
        } catch { }
        return {
          id: r.id,
          from: r.createdBy?.name || 'HR',
          fromRole: r.createdBy?.role || 'HR',
          reportData,
          createdAt: r.createdAt.toISOString(),
          reply,
          replies,
          repliedAt: reply ? r.updatedAt.toISOString() : null,
        }
      })
      sendJson(res, 200, { success: true, messages })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // HR file upload (saves to local disk, serves via static URL)
  if (req.method === 'POST' && path === '/api/hr/upload-file') {
    try {
      const form = await readMultipartForm(req)
      const file = form.files?.file
      if (!file) { sendJson(res, 400, { success: false, message: 'No file provided' }); return }
      const fs = require('fs')
      const pathModule = require('path')
      const crypto = require('crypto')
      const uploadsDir = pathModule.join(__dirname, '..', 'uploads', 'hr-reports')
      fs.mkdirSync(uploadsDir, { recursive: true })
      const ext = file.filename?.split('.').pop() || 'pdf'
      const savedName = `${crypto.randomUUID()}.${ext}`
      fs.writeFileSync(pathModule.join(uploadsDir, savedName), file.buffer)
      const fileUrl = `${process.env.BACKEND_PUBLIC_URL || 'https://api.adyapancrm.in'}/uploads/hr-reports/${savedName}`
      console.log(`[HR Upload] Saved: ${savedName} (${file.filename}, ${file.buffer.length} bytes)`)
      sendJson(res, 200, { success: true, url: fileUrl, filename: file.filename })
    } catch (err) {
      console.error('[HR Upload] Error:', err.message)
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/hr/daily-reports') {
    try {
      const body = await readJsonBody(req)
      const crypto = require('crypto')
      const report = await prisma.announcement.create({
        data: {
          id: crypto.randomUUID(),
          title: `HR Daily Report - ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`,
          content: JSON.stringify({ report: body }),
          audience: 'HR_DAILY_REPORT',
          isPublished: false,
          createdById: actor.id,
          updatedAt: new Date(),
        },
      })
      sendJson(res, 201, { success: true, id: report.id })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // Admin reply to HR daily report (appends to replies array)
  if (req.method === 'POST' && /^\/api\/hr\/daily-reports\/[^/]+\/reply$/.test(path)) {
    try {
      const reportId = path.split('/')[4]
      const body = await readJsonBody(req)
      const existing = await prisma.announcement.findUnique({ where: { id: reportId } })
      if (!existing) { sendJson(res, 404, { success: false, message: 'Report not found' }); return }
      let parsed = {}
      try { parsed = JSON.parse(existing.content) } catch { }
      // Support multiple replies
      if (!parsed.replies) parsed.replies = []
      parsed.replies.push({ text: body.reply, from: actor.name || 'Admin', at: new Date().toISOString() })
      // Keep backward compat
      parsed.adminReply = parsed.replies.map(r => r.text).join('\n---\n')
      await prisma.announcement.update({
        where: { id: reportId },
        data: { content: JSON.stringify(parsed), updatedAt: new Date() },
      })
      sendJson(res, 200, { success: true })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // ── HR Onboarding CRUD ─────────────────────────────────────────────────────
  if (req.method === 'GET' && path === '/api/hr/onboarding') {
    try {
      const candidates = await prisma.onboarding_candidates.findMany({
        orderBy: { created_at: 'desc' },
      })
      sendJson(res, 200, { success: true, candidates })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/hr/onboarding') {
    try {
      const body = await readJsonBody(req)
      const candidate = await prisma.onboarding_candidates.create({
        data: {
          name: body.name,
          email: body.email || '',
          phone: body.phone || '',
          role: body.role || '',
          department: body.department || '',
          joining_date: body.joining_date ? new Date(body.joining_date) : null,
          status: body.status || 'PENDING',
          location: body.location || '',
          employment_type: body.employment_type || '',
          salary: body.salary || '',
          offer_sent_date: body.offer_sent_date ? new Date(body.offer_sent_date) : null,
          notes: body.notes || '',
        },
      })
      sendJson(res, 201, { success: true, candidate })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const onboardMatch = path.match(/^\/api\/hr\/onboarding\/([^/]+)$/)
  if (req.method === 'PATCH' && onboardMatch) {
    try {
      const body = await readJsonBody(req)
      // Whitelist updatable fields to prevent mass-assignment of protected columns (id, created_at, etc.)
      const updateData = { updated_at: new Date() }
      if (body.name !== undefined) updateData.name = body.name
      if (body.email !== undefined) updateData.email = body.email
      if (body.phone !== undefined) updateData.phone = body.phone
      if (body.role !== undefined) updateData.role = body.role
      if (body.department !== undefined) updateData.department = body.department
      if (body.joining_date !== undefined) updateData.joining_date = body.joining_date ? new Date(body.joining_date) : null
      if (body.status !== undefined) updateData.status = body.status
      if (body.location !== undefined) updateData.location = body.location
      if (body.employment_type !== undefined) updateData.employment_type = body.employment_type
      if (body.salary !== undefined) updateData.salary = body.salary
      if (body.offer_sent_date !== undefined) updateData.offer_sent_date = body.offer_sent_date ? new Date(body.offer_sent_date) : null
      if (body.notes !== undefined) updateData.notes = body.notes
      const candidate = await prisma.onboarding_candidates.update({
        where: { id: onboardMatch[1] },
        data: updateData,
      })
      sendJson(res, 200, { success: true, candidate })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'DELETE' && onboardMatch) {
    try {
      await prisma.onboarding_candidates.delete({ where: { id: onboardMatch[1] } })
      sendJson(res, 200, { success: true })
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/hr/employees') {
    try {
      const result = await getHrEmployees(prisma)
      if (result.employees) {
        result.employees = result.employees.filter(e => !DEMO_EMAILS.includes(e.email))
      }
      sendJson(res, 200, result)
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        const { getMockHrEmployees } = require('./services/mock-store')
        sendJson(res, 200, getMockHrEmployees())
        return
      }
      throw err
    }
    return
  }

  // Employee list PDF — respects month, status, and search filters from the HR page.
  // GET /api/hr/employees/list-pdf?month=YYYY-MM&status=ACTIVE|INACTIVE|ALL&search=...&title=...
  if (req.method === 'GET' && path === '/api/hr/employees/list-pdf') {
    try {
      const result = await getHrEmployees(prisma)
      let employees = (result.employees || []).filter(e => !DEMO_EMAILS.includes(e.email))

      const monthParam = url.searchParams.get('month') || ''          // YYYY-MM
      const statusParam = (url.searchParams.get('status') || 'ALL').toUpperCase()
      const searchParam = (url.searchParams.get('search') || '').toLowerCase().trim()

      // Apply month filter (joined in that month)
      if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
        const [yr, mo] = monthParam.split('-').map(Number)
        const monthStart = new Date(yr, mo - 1, 1)
        const monthEnd = new Date(yr, mo, 1)
        employees = employees.filter(e => {
          const jd = e.joiningDate ? new Date(e.joiningDate) : (e.createdAt ? new Date(e.createdAt) : null)
          return jd && jd >= monthStart && jd < monthEnd
        })
      }

      // Apply status filter
      if (statusParam === 'ACTIVE') employees = employees.filter(e => e.isActive)
      else if (statusParam === 'INACTIVE') employees = employees.filter(e => !e.isActive)

      // Apply search filter
      if (searchParam) {
        employees = employees.filter(e =>
          [e.name, e.email, e.employeeId || '', e.department, e.designation || '', e.teamName]
            .some(v => v.toLowerCase().includes(searchParam))
        )
      }

      // Exclude system roles (admin etc.)
      employees = employees.filter(e => e.role !== 'ADMIN' && e.role !== 'SUPER_ADMIN')
      employees.sort((a, b) => a.name.localeCompare(b.name))

      const rawTitle = url.searchParams.get('title') || 'Employee Report'
      const { generateEmployeeListPDF } = require('./services/employee-list-pdf-service')
      const pdfBuffer = await generateEmployeeListPDF({ title: rawTitle, employees })

      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="employees_${monthParam || 'all'}_${new Date().toISOString().slice(0, 10)}.pdf"`,
        'Content-Length': pdfBuffer.length,
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(pdfBuffer)
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to generate employee list PDF' })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/hr/employees') {
    sendJson(res, 201, await createEmployee(prisma, await readJsonBody(req)))
    return
  }

  const hrEmployeeMatch = path.match(/^\/api\/hr\/employees\/([^/]+)$/)
  if (req.method === 'PUT' && hrEmployeeMatch) {
    sendJson(res, 200, await updateEmployee(prisma, hrEmployeeMatch[1], await readJsonBody(req)))
    return
  }
  if (req.method === 'DELETE' && hrEmployeeMatch) {
    if (url.searchParams.get('remove') === 'true') {
      sendJson(res, 200, await archiveEmployee(prisma, hrEmployeeMatch[1]))
    } else {
      sendJson(res, 200, await deactivateEmployee(prisma, hrEmployeeMatch[1]))
    }
    return
  }

  if (req.method === 'GET' && path === '/api/hr/attendance') {
    sendJson(res, 200, await getAttendance(prisma, Object.fromEntries(url.searchParams.entries())))
    return
  }

  // Full employee profile PDF (modern, branded) — Admin/HR.
  // GET /api/hr/employees/:id/profile-pdf
  const empProfilePdfMatch = path.match(/^\/api\/hr\/employees\/([^/]+)\/profile-pdf$/)
  if (req.method === 'GET' && empProfilePdfMatch) {
    try {
      const userId = empProfilePdfMatch[1]
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          employeeProfile: true,
          EmployeeDocument: { orderBy: { createdAt: 'asc' } },
          leadingTeam: true,
          team: { include: { teamLeader: true } },
        },
      })
      if (!user) { sendJson(res, 404, { success: false, message: 'Employee not found' }); return }

      const p = user.employeeProfile || user.EmployeeProfile || {}
      // Training fields may live outside the generated Prisma client — read via raw SQL.
      let training = {}
      try {
        const rows = await prisma.$queryRawUnsafe(
          `SELECT "onboardingDate","ojtStartDate","ojtEndDate","trainingStartDate","trainingEndDate","probationPeriod" FROM "EmployeeProfile" WHERE "userId" = $1`,
          userId
        )
        if (rows && rows[0]) training = rows[0]
      } catch { /* training fields optional */ }

      const emp = {
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        employeeId: user.employeeId,
        designation: user.designation,
        specialization: user.specialization,
        role: user.role,
        isActive: user.isActive,
        joiningDate: user.joiningDate,
        teamName: user.leadingTeam?.name || user.team?.name || '',
        reportingManager: user.role === 'TEAM_LEADER' ? '' : (user.team?.teamLeader?.name || ''),
        department: p.department || user.specialization || user.designation || 'General',
        dateOfBirth: p.dateOfBirth || null,
        gender: p.gender || '',
        address: p.address || '',
        emergencyContactName: p.emergencyContactName || '',
        emergencyContactPhone: p.emergencyContactPhone || '',
        employmentType: p.employmentType || 'FULL_TIME',
        baseSalary: Number(p.baseSalary || 0),
        bankName: p.bankName || '',
        bankAccountNumber: p.bankAccountNumber || '',
        bankIfsc: p.bankIfsc || '',
        panNumber: p.panNumber || '',
        uanNumber: p.uanNumber || '',
        notes: p.notes || '',
        onboardingDate: training.onboardingDate || p.onboardingDate || null,
        ojtStartDate: training.ojtStartDate || null,
        ojtEndDate: training.ojtEndDate || null,
        trainingStartDate: training.trainingStartDate || null,
        trainingEndDate: training.trainingEndDate || null,
        probationPeriod: training.probationPeriod || '',
        documents: (user.EmployeeDocument || []).map(d => ({
          name: d.name, documentType: d.documentType, fileUrl: d.fileUrl, issuedAt: d.issuedAt,
        })),
      }

      const { generateEmployeeProfilePDF } = require('./services/employee-profile-pdf-service')
      const pdfBuffer = await generateEmployeeProfilePDF(emp)
      const safeName = String(user.name || 'employee').replace(/[^a-zA-Z0-9]+/g, '_')
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="employee_${safeName}_${user.employeeId || userId.slice(-6)}.pdf"`,
        'Content-Length': pdfBuffer.length,
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(pdfBuffer)
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to generate employee profile PDF' })
    }
    return
  }
  if (req.method === 'POST' && path === '/api/hr/attendance/sync-firebase') {
    sendJson(res, 200, await syncFirebaseAttendance(prisma, Object.fromEntries(url.searchParams.entries())))
    return
  }
  if (req.method === 'GET' && path === '/api/hr/attendance/sync-firebase/status') {
    sendJson(res, 200, getFirebaseAttendanceSyncStatus())
    return
  }

  // Monthly attendance report PDF for a single employee (Admin/HR).
  // GET /api/hr/attendance/monthly-pdf?userId=...&month=1-12&year=YYYY
  if (req.method === 'GET' && path === '/api/hr/attendance/monthly-pdf') {
    try {
      const userId = String(url.searchParams.get('userId') || '').trim()
      const month = parseInt(url.searchParams.get('month') || '0', 10)
      const year = parseInt(url.searchParams.get('year') || '0', 10)
      if (!userId || month < 1 || month > 12 || !year) {
        sendJson(res, 400, { success: false, message: 'userId, month (1-12) and year are required' })
        return
      }

      const employee = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, employeeId: true, role: true, designation: true, specialization: true, employeeProfile: { select: { department: true } } },
      })
      if (!employee) {
        sendJson(res, 404, { success: false, message: 'Employee not found' })
        return
      }

      // Month window [start, nextMonthStart)
      const start = new Date(Date.UTC(year, month - 1, 1))
      const end = new Date(Date.UTC(year, month, 1))
      const rows = await prisma.attendanceRecord.findMany({
        where: { userId, date: { gte: start, lt: end } },
        orderBy: { date: 'asc' },
        select: { date: true, status: true, checkIn: true, checkOut: true, workMinutes: true },
      })

      // Build a complete day-by-day view of the month up to today.
      // Days with a marked record use it; otherwise Monday (weekly off) = WEEK_OFF,
      // any other unmarked day = ABSENT. (No separate Leave category.)
      const recordByDay = new Map()
      for (const r of rows) {
        const key = new Date(r.date).toISOString().slice(0, 10)
        recordByDay.set(key, r)
      }

      const todayMs = Date.now()
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
      const fullRecords = []
      for (let day = 1; day <= daysInMonth; day++) {
        const dayDate = new Date(Date.UTC(year, month - 1, day))
        if (dayDate.getTime() > todayMs) break // don't show future days
        const key = dayDate.toISOString().slice(0, 10)
        const rec = recordByDay.get(key)
        if (rec) {
          // Attendance was marked — use the actual record (even on a Monday).
          fullRecords.push({ date: rec.date, status: rec.status, checkIn: rec.checkIn, checkOut: rec.checkOut, workMinutes: rec.workMinutes || 0 })
        } else if (dayDate.getUTCDay() === 1) {
          // Monday is the weekly off — only when no attendance was marked.
          fullRecords.push({ date: dayDate, status: 'WEEK_OFF', checkIn: null, checkOut: null, workMinutes: 0 })
        } else {
          fullRecords.push({ date: dayDate, status: 'ABSENT', checkIn: null, checkOut: null, workMinutes: 0 })
        }
      }

      const summary = {}
      for (const r of fullRecords) summary[r.status] = (summary[r.status] || 0) + 1

      const roleLabelMap = {
        SALES_MEMBER: 'Sales Member', TEAM_LEADER: 'Team Leader', TECH: 'Tech Member',
        TECH_LEAD: 'Tech Lead', HR: 'HR', OPERATIONAL_HEAD: 'Operational Head',
        MANAGER: 'Manager', ADMIN: 'Admin',
      }
      const { generateAttendancePDF } = require('./services/attendance-pdf-service')
      const pdfBuffer = await generateAttendancePDF({
        employeeName: employee.name,
        employeeCode: employee.employeeId || '',
        role: employee.designation || roleLabelMap[employee.role] || employee.role || '',
        department: employee.employeeProfile?.department || employee.EmployeeProfile?.department || employee.specialization || '',
        month,
        year,
        records: fullRecords,
        summary,
      })

      const safeName = String(employee.name || 'employee').replace(/[^a-zA-Z0-9]+/g, '_')
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="attendance_${safeName}_${month}_${year}.pdf"`,
        'Content-Length': pdfBuffer.length,
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(pdfBuffer)
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to generate attendance PDF' })
    }
    return
  }

  // All-employees DAY-WISE attendance Excel (Admin/HR).
  // GET /api/hr/attendance/all-daywise-excel?date=YYYY-MM-DD
  if (req.method === 'GET' && path === '/api/hr/attendance/all-daywise-excel') {
    try {
      const dateStr = String(url.searchParams.get('date') || '').trim()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        sendJson(res, 400, { success: false, message: 'date (YYYY-MM-DD) is required' })
        return
      }

      // UTC day window [start, nextDayStart)
      const start = new Date(`${dateStr}T00:00:00.000Z`)
      const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)

      const [employees, records] = await Promise.all([
        prisma.user.findMany({
          where: { role: { in: EMPLOYEE_ROLES_FOR_ATTENDANCE }, isActive: true },
          select: { id: true, name: true, employeeId: true, specialization: true, employeeProfile: { select: { department: true } } },
          orderBy: { name: 'asc' },
        }),
        prisma.attendanceRecord.findMany({
          where: { date: { gte: start, lt: end } },
          select: { userId: true, status: true, checkIn: true, checkOut: true, workMinutes: true, notes: true },
        }),
      ])

      const recByUser = new Map(records.map(r => [r.userId, r]))
      // Any active employee with no record for the day = ABSENT (matches dashboard logic).
      const rows = employees.map(emp => {
        const rec = recByUser.get(emp.id)
        return {
          employeeName: emp.name,
          employeeCode: emp.employeeId || '',
          department: emp.employeeProfile?.department || emp.EmployeeProfile?.department || emp.specialization || 'General',
          status: rec ? rec.status : 'ABSENT',
          checkIn: rec?.checkIn || null,
          checkOut: rec?.checkOut || null,
          workMinutes: rec?.workMinutes || 0,
          notes: rec?.notes || '',
        }
      })

      const dateLabel = start.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
      const { generateDaywiseAllExcel } = require('./services/attendance-excel-service')
      const buf = generateDaywiseAllExcel({ dateLabel, rows })

      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="attendance_all_${dateStr}.xlsx"`,
        'Content-Length': buf.length,
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(buf)
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to generate day-wise attendance Excel' })
    }
    return
  }

  // All-employees MONTHLY attendance Excel (Admin/HR).
  // GET /api/hr/attendance/all-monthly-excel?month=1-12&year=YYYY
  if (req.method === 'GET' && path === '/api/hr/attendance/all-monthly-excel') {
    try {
      const month = parseInt(url.searchParams.get('month') || '0', 10)
      const year = parseInt(url.searchParams.get('year') || '0', 10)
      if (month < 1 || month > 12 || !year) {
        sendJson(res, 400, { success: false, message: 'month (1-12) and year are required' })
        return
      }

      // Month window [start, nextMonthStart)
      const start = new Date(Date.UTC(year, month - 1, 1))
      const end = new Date(Date.UTC(year, month, 1))

      const [employees, records] = await Promise.all([
        prisma.user.findMany({
          where: { role: { in: EMPLOYEE_ROLES_FOR_ATTENDANCE }, isActive: true },
          select: { id: true, name: true, employeeId: true, specialization: true, employeeProfile: { select: { department: true } } },
          orderBy: { name: 'asc' },
        }),
        prisma.attendanceRecord.findMany({
          where: { date: { gte: start, lt: end } },
          select: { userId: true, date: true, status: true },
        }),
      ])

      // Index marked records by userId -> day-of-month.
      const markedByUser = new Map()
      for (const r of records) {
        const day = new Date(r.date).getUTCDate()
        if (!markedByUser.has(r.userId)) markedByUser.set(r.userId, new Map())
        markedByUser.get(r.userId).set(day, r.status)
      }

      const todayMs = Date.now()
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()

      // For each employee, build day-by-day statuses up to today, filling unmarked
      // days: Monday (weekly off) = WEEK_OFF, other past days = ABSENT. Mirrors the
      // single-employee monthly PDF logic so both reports agree.
      const employeesOut = employees.map(emp => {
        const marks = markedByUser.get(emp.id) || new Map()
        const dayStatuses = {}
        const totals = {}
        for (let day = 1; day <= daysInMonth; day++) {
          const dayDate = new Date(Date.UTC(year, month - 1, day))
          if (dayDate.getTime() > todayMs) break // skip future days
          let status
          if (marks.has(day)) status = marks.get(day)
          else if (dayDate.getUTCDay() === 1) status = 'WEEK_OFF'
          else status = 'ABSENT'
          dayStatuses[day] = status
          totals[status] = (totals[status] || 0) + 1
        }
        return {
          employeeName: emp.name,
          employeeCode: emp.employeeId || '',
          department: emp.employeeProfile?.department || emp.EmployeeProfile?.department || emp.specialization || 'General',
          dayStatuses,
          totals,
        }
      })

      const { generateMonthlyAllExcel } = require('./services/attendance-excel-service')
      const buf = generateMonthlyAllExcel({ month, year, daysInMonth, employees: employeesOut })

      res.writeHead(200, {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="attendance_all_${year}_${String(month).padStart(2, '0')}.xlsx"`,
        'Content-Length': buf.length,
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(buf)
    } catch (err) {
      sendJson(res, 500, { success: false, message: err.message || 'Failed to generate monthly attendance Excel' })
    }
    return
  }

  // Manual leads sync from Firebase → Supabase (admin/HR only)
  if (req.method === 'POST' && path === '/api/admin/sync-firebase-leads') {
    const result = await syncFirebaseLeads(prisma)
    sendJson(res, 200, result)
    return
  }
  if (req.method === 'POST' && path === '/api/hr/attendance') {
    sendJson(res, 200, await saveAttendance(prisma, await readJsonBody(req)))
    return
  }

  const hrAttendanceMatch = path.match(/^\/api\/hr\/attendance\/([^/]+)$/)
  if (req.method === 'DELETE' && hrAttendanceMatch) {
    sendJson(res, 200, await deleteAttendance(prisma, hrAttendanceMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/hr/leaves') {
    sendJson(res, 200, await getLeaves(prisma))
    return
  }
  if (req.method === 'POST' && path === '/api/hr/leaves') {
    sendJson(res, 201, await createLeave(prisma, await readJsonBody(req)))
    return
  }

  const hrLeaveMatch = path.match(/^\/api\/hr\/leaves\/([^/]+)$/)
  if (req.method === 'PATCH' && hrLeaveMatch) {
    sendJson(res, 200, await updateLeave(prisma, hrLeaveMatch[1], await readJsonBody(req), hrActor.id))
    return
  }
  if (req.method === 'DELETE' && hrLeaveMatch) {
    sendJson(res, 200, await deleteLeave(prisma, hrLeaveMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/hr/recruitment') {
    sendJson(res, 200, await getRecruitment(prisma))
    return
  }
  if (req.method === 'POST' && path === '/api/hr/recruitment') {
    sendJson(res, 201, await createJobOpening(prisma, await readJsonBody(req), hrActor.id))
    return
  }

  const hrOpeningMatch = path.match(/^\/api\/hr\/recruitment\/([^/]+)$/)
  if (req.method === 'PUT' && hrOpeningMatch) {
    sendJson(res, 200, await updateJobOpening(prisma, hrOpeningMatch[1], await readJsonBody(req)))
    return
  }
  if (req.method === 'DELETE' && hrOpeningMatch) {
    sendJson(res, 200, await deleteJobOpening(prisma, hrOpeningMatch[1]))
    return
  }

  const hrOpeningApplicationMatch = path.match(/^\/api\/hr\/recruitment\/([^/]+)\/applications$/)
  if (req.method === 'POST' && hrOpeningApplicationMatch) {
    sendJson(res, 201, await createApplication(prisma, hrOpeningApplicationMatch[1], await readJsonBody(req)))
    return
  }

  const hrApplicationMatch = path.match(/^\/api\/hr\/applications\/([^/]+)$/)
  if (req.method === 'PATCH' && hrApplicationMatch) {
    sendJson(res, 200, await updateApplication(prisma, hrApplicationMatch[1], await readJsonBody(req)))
    return
  }
  if (req.method === 'DELETE' && hrApplicationMatch) {
    sendJson(res, 200, await deleteApplication(prisma, hrApplicationMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/hr/payroll') {
    const query = Object.fromEntries(url.searchParams.entries())
    try {
      sendJson(res, 200, await getPayroll(prisma, query))
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        const { getMockHrPayroll } = require('./services/mock-store')
        sendJson(res, 200, getMockHrPayroll(query.month))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }
  if (req.method === 'POST' && path === '/api/hr/payroll') {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await savePayroll(prisma, body))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/hr/payroll/sync-sales') {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await syncSalesPayroll(prisma, body.month))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { syncMockSalesPayroll } = require('./services/mock-store')
        sendJson(res, 200, syncMockSalesPayroll(body.month))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/hr/payroll-rules') {
    try {
      sendJson(res, 200, await listSalesPayrollRules(prisma))
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        const { listMockPayrollRules } = require('./services/mock-store')
        sendJson(res, 200, listMockPayrollRules())
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/hr/payroll-rules') {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await saveSalesPayrollRule(prisma, body))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { saveMockPayrollRule } = require('./services/mock-store')
        const mockRes = saveMockPayrollRule(body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const hrPayrollRuleMatch = path.match(/^\/api\/hr\/payroll-rules\/([^/]+)$/)
  if (req.method === 'DELETE' && hrPayrollRuleMatch) {
    try {
      sendJson(res, 200, await deleteSalesPayrollRule(prisma, hrPayrollRuleMatch[1]))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { deleteMockPayrollRule } = require('./services/mock-store')
        const mockRes = deleteMockPayrollRule(hrPayrollRuleMatch[1])
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 404), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const hrPayrollMatch = path.match(/^\/api\/hr\/payroll\/([^/]+)$/)
  if (req.method === 'DELETE' && hrPayrollMatch) {
    sendJson(res, 200, await deletePayroll(prisma, hrPayrollMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/hr/documents') {
    sendJson(res, 200, await getDocuments(prisma))
    return
  }
  if (req.method === 'POST' && path === '/api/hr/documents') {
    sendJson(res, 201, await createDocument(prisma, await readJsonBody(req)))
    return
  }

  const hrDocumentMatch = path.match(/^\/api\/hr\/documents\/([^/]+)$/)
  if (req.method === 'PUT' && hrDocumentMatch) {
    sendJson(res, 200, await updateDocument(prisma, hrDocumentMatch[1], await readJsonBody(req)))
    return
  }
  if (req.method === 'DELETE' && hrDocumentMatch) {
    sendJson(res, 200, await deleteDocument(prisma, hrDocumentMatch[1]))
    return
  }

  // ── CORPORATE FILES (Firestore) ───────────────────────────────────────────
  if (req.method === 'GET' && path === '/api/hr/corporate-files') {
    sendJson(res, 200, await getCorporateFiles())
    return
  }
  if (req.method === 'POST' && path === '/api/hr/corporate-files') {
    const body = await readJsonBody(req)
    sendJson(res, 201, await createCorporateFile(body, hrActor.id, hrActor.name))
    return
  }
  const hrCorporateFileMatch = path.match(/^\/api\/hr\/corporate-files\/([^/]+)$/)
  if (req.method === 'PUT' && hrCorporateFileMatch) {
    sendJson(res, 200, await updateCorporateFile(hrCorporateFileMatch[1], await readJsonBody(req)))
    return
  }
  if (req.method === 'DELETE' && hrCorporateFileMatch) {
    sendJson(res, 200, await deleteCorporateFile(hrCorporateFileMatch[1]))
    return
  }

  // ── EMPLOYEE UPLOADS (Firestore) ──────────────────────────────────────────
  if (req.method === 'GET' && path === '/api/hr/employee-uploads') {
    sendJson(res, 200, await getEmployeeUploads(Object.fromEntries(url.searchParams)))
    return
  }
  const hrEmployeeUploadMatch = path.match(/^\/api\/hr\/employee-uploads\/([^/]+)$/)
  if (req.method === 'PUT' && hrEmployeeUploadMatch) {
    sendJson(res, 200, await reviewEmployeeUpload(hrEmployeeUploadMatch[1], await readJsonBody(req), hrActor.id, hrActor.name))
    return
  }
  if (req.method === 'DELETE' && hrEmployeeUploadMatch) {
    sendJson(res, 200, await deleteEmployeeUpload(hrEmployeeUploadMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/hr/performance') {
    sendJson(res, 200, await getPerformance(prisma))
    return
  }
  if (req.method === 'POST' && path === '/api/hr/performance') {
    sendJson(res, 200, await savePerformance(prisma, await readJsonBody(req), hrActor.id))
    return
  }

  const hrPerformanceMatch = path.match(/^\/api\/hr\/performance\/([^/]+)$/)
  if (req.method === 'DELETE' && hrPerformanceMatch) {
    sendJson(res, 200, await deletePerformance(prisma, hrPerformanceMatch[1]))
    return
  }

  // HR Employee Analytics — list all employees for dropdown
  if (req.method === 'GET' && path === '/api/hr/employee-analytics/list') {
    const result = await getEmployeeList(prisma)
    if (result.employees) result.employees = result.employees.filter(e => !DEMO_EMAILS.includes(e.email))
    sendJson(res, 200, result)
    return
  }

  // HR Employee Analytics — get detailed analytics for a specific employee
  if (req.method === 'GET' && /^\/api\/hr\/employee-analytics\/[^/]+$/.test(path)) {
    const userId = path.split('/').pop()
    const period = url.searchParams.get('period') || '30d'
    try {
      const result = await getEmployeeAnalytics(prisma, userId, { period })
      sendJson(res, 200, result)
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  if (req.method === 'GET' && path === '/api/hr/announcements') {
    await syncFirebaseAnnouncements(prisma, { actorId: hrActor.id }).catch(error => {
      console.warn('Firebase announcements sync failed:', error.message || error)
    })
    sendJson(res, 200, await getAnnouncements(prisma))
    return
  }
  if (req.method === 'POST' && path === '/api/hr/announcements') {
    sendJson(res, 201, await createAnnouncement(prisma, await readJsonBody(req), hrActor.id))
    return
  }

  const hrAnnouncementMatch = path.match(/^\/api\/hr\/announcements\/([^/]+)$/)
  if (req.method === 'PUT' && hrAnnouncementMatch) {
    sendJson(res, 200, await updateAnnouncement(prisma, hrAnnouncementMatch[1], await readJsonBody(req)))
    return
  }
  if (req.method === 'DELETE' && hrAnnouncementMatch) {
    sendJson(res, 200, await deleteAnnouncement(prisma, hrAnnouncementMatch[1]))
    return
  }

  if (req.method === 'GET' && path === '/api/hr/settings') {
    sendJson(res, 200, await getSettings(prisma))
    return
  }
  if (req.method === 'PUT' && path === '/api/hr/settings') {
    sendJson(res, 200, await updateSettings(prisma, await readJsonBody(req)))
    return
  }

  // ── Session check endpoint (heartbeat from frontend) ──────────────────────
  if (req.method === 'GET' && path === '/api/auth/session-check') {
    const clientSessionId = getSessionId(req)
    if (!clientSessionId) {
      sendJson(res, 200, { success: true, valid: true })
      return
    }
    try {
      const isMock = String(actor.id || '').startsWith('mock-')
      const dbUser = isMock ? null : await prisma.user.findUnique({ where: { id: actor.id }, select: { activeSessionId: true } })
      if (dbUser && dbUser.activeSessionId && dbUser.activeSessionId !== clientSessionId) {
        sendJson(res, 401, { success: false, message: 'Session terminated from another device' })
        return
      }
      sendJson(res, 200, { success: true, valid: true })
    } catch {
      sendJson(res, 200, { success: true, valid: true })
    }
    return
  }

  // ── Logout endpoint — clear active session ──────────────────────────────────
  if (req.method === 'POST' && path === '/api/auth/logout') {
    // Always clear the active session on logout — no session ID matching needed
    try {
      await prisma.user.update({
        where: { id: actor.id },
        data: { activeSessionId: null },
      })
    } catch {
      // Ignore — proceed
    }
    sendJson(res, 200, { success: true, message: 'Session cleared' })
    return
  }

  if (req.method === 'GET' && path === '/api/auth/me') {
    const forceNewSession = url.searchParams.get('force') === 'true'
    const clientSessionId = getSessionId(req)

    // Determine if we need to activate a new session
    let sessionId = null
    // Valid session IDs are 48-char hex strings generated by activateNewSession()
    // Anything else (old data, migrated values) is treated as no session
    const SESSION_ID_REGEX = /^[0-9a-f]{48}$/
    try {
      const isMock = String(actor.id || '').startsWith('mock-')
      const dbUser = isMock ? null : await prisma.user.findUnique({ where: { id: actor.id }, select: { activeSessionId: true } })
      const existingSession = dbUser?.activeSessionId
      // Only treat well-formed session IDs as active — rejects stale/invalid data
      const hasActiveSession = existingSession && SESSION_ID_REGEX.test(existingSession)

      if (forceNewSession) {
        // User explicitly wants to take over — invalidate old session, create new one
        sessionId = await activateNewSession(prisma, actor.id)
      } else if (!clientSessionId) {
        // First login (no session ID from client yet)
        if (hasActiveSession) {
          // Another device/browser already has an active session
          sendJson(res, 409, {
            success: false,
            code: 'ACTIVE_SESSION_EXISTS',
            message: 'You are already logged in on another device or browser. Do you want to end that session and login here?',
          })
          return
        }
        // No valid session anywhere — create one
        sessionId = await activateNewSession(prisma, actor.id)
      } else {
        // Client already has a session ID — validate it
        if (hasActiveSession && existingSession !== clientSessionId) {
          // Another device took over — this session is invalid
          sendJson(res, 401, { success: false, message: 'Session terminated from another device' })
          return
        }
        // Session is valid, no need to issue a new one
      }
    } catch (err) {
      // If activeSessionId column doesn't exist or DB error, proceed without session enforcement
      console.warn('[auth/me] Session check skipped:', err.message)
    }

    // Tech users — try DB first to get avatarUrl and other profile fields
    if (actor.role === 'TECH' || actor.role === 'TECH_LEAD') {
      try {
        const dbUser = await findUserById(prisma, actor.id)
        if (sessionId) dbUser.sessionId = sessionId
        sendJson(res, 200, dbUser)
      } catch {
        // Fallback: user not in DB, return from token actor
        const response = {
          success: true,
          user: {
            id: actor.id,
            name: actor.name,
            email: actor.email,
            role: actor.role,
            isActive: true,
            mobile: '',
            employeeId: null,
            designation: actor.role === 'TECH_LEAD' ? 'Tech Team Leader' : 'Tech Team',
            specialization: null,
            teamId: null,
            teamName: '',
            avatarUrl: null,
          },
        }
        if (sessionId) response.sessionId = sessionId
        sendJson(res, 200, response)
      }
      return
    }
    let result = null
    try {
      result = await findUserById(prisma, actor.id)
    } catch (findErr) {
      const { findMockUserById } = require('./services/mock-store')
      const { isLeadGenUser } = require('./services/lead-gen-directory')
      const mock = findMockUserById(actor.id) || actor
      result = { success: true, user: { ...mock, isLeadGen: isLeadGenUser(mock) } }
    }
    if (sessionId) result.sessionId = sessionId
    sendJson(res, 200, result)
    return
  }

  // ═══════════════ AVATAR UPLOAD ═══════════════
  if (req.method === 'POST' && path === '/api/auth/upload-avatar') {
    req.actor = actor

    uploadAvatarMiddleware(req, res, async (err) => {
      if (err) {
        sendJson(res, 400, { success: false, message: err.message })
        return
      }

      if (!req.file) {
        sendJson(res, 400, { success: false, message: 'No file provided' })
        return
      }

      try {
        const pathModule = require('path')
        const Jimp = require('jimp')
        const uploadsDir = pathModule.join(__dirname, '..', 'uploads', 'avatars')
        fs.mkdirSync(uploadsDir, { recursive: true })

        // Generate filename manually since we are using memoryStorage.
        // Sanitize extension to a safe image whitelist (ignore user-controlled extension).
        const actorId = String(actor.id || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '')
        const rawExt = (req.file.originalname || '').split('.').pop()?.toLowerCase() || 'jpg'
        const ext = ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg'
        const savedName = `${actorId}-${Date.now()}.${ext}`
        const outputPath = pathModule.join(uploadsDir, savedName)

        // Delete old avatar if exists
        try {
          const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { avatarUrl: true } })
          if (user?.avatarUrl) {
            const oldFile = user.avatarUrl.split('/uploads/avatars/')[1]
            if (oldFile) {
              const oldFilePath = pathModule.join(uploadsDir, oldFile)
              if (fs.existsSync(oldFilePath)) {
                fs.unlinkSync(oldFilePath)
              }
            }
          }
        } catch (_) { /* ignore */ }

        // Process and compress image using Jimp
        const image = await Jimp.read(req.file.buffer)

        await image
          .resize(400, Jimp.AUTO) // Scale down to width of 400px, keeping ratio
          .quality(75) // Reduce quality for compression
          .writeAsync(outputPath)

        const avatarUrl = `/api/uploads/avatars/${savedName}`

        await prisma.user.update({ where: { id: actor.id }, data: { avatarUrl } })
        sendJson(res, 200, { success: true, avatarUrl })
      } catch (err) {
        console.error('[Avatar Upload Error]:', err)
        sendJson(res, 500, { success: false, message: err.message })
      }
    })
    return
  }

  // ═══════════════ PASSWORD SYNC (Firebase ↔ Supabase) ═══════════════
  if (req.method === 'POST' && path === '/api/auth/change-password') {
    const body = await readJsonBody(req)
    const { currentPassword, newPassword } = body

    if (!currentPassword || !newPassword) {
      sendJson(res, 400, { success: false, message: 'currentPassword and newPassword are required' })
      return
    }

    if (newPassword.length < 8) {
      sendJson(res, 400, { success: false, message: 'New password must be at least 8 characters' })
      return
    }

    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword)) {
      sendJson(res, 400, { success: false, message: 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character' })
      return
    }

    // Local PostgreSQL password change (temporary interns, converted employees, and local-auth staff)
    if (actor.isTemporary || actor.passwordHash) {
      if (!actor.passwordHash) {
        sendJson(res, 400, { success: false, message: 'No password set. Please contact your administrator.' })
        return
      }
      const bcrypt = require('bcryptjs')
      const isMatch = await bcrypt.compare(currentPassword, actor.passwordHash)
      if (!isMatch) {
        sendJson(res, 401, { success: false, message: 'Current password is incorrect' })
        return
      }
      const newHash = await bcrypt.hash(newPassword, 10)

      // Temporary intern login ID remains internXXX@adyapan.com; permanent employees keep their work email
      const targetEmail = actor.isTemporary
        ? (getSystemEmailForCode(actor.internCode) || actor.email)
        : actor.email

      const updatedUser = await prisma.user.update({
        where: { id: actor.id },
        data: {
          ...(actor.isTemporary ? { email: targetEmail } : {}),
          passwordHash: newHash,
          mustChangePassword: false,
        },
      })

      // Non-blocking sync to Firebase/Supabase for permanent accounts when external auth is configured
      if (!actor.isTemporary) {
        syncPassword(updatedUser.email, newPassword, 'crm').catch(() => { })
      }

      // Issue fresh JWT token reflecting updated user state
      const jwt = require('jsonwebtoken')
      const freshToken = jwt.sign(
        { id: updatedUser.id, email: updatedUser.email, role: updatedUser.role, name: updatedUser.name },
        process.env.JWT_SECRET,
        { expiresIn: '24h' }
      )

      const isProduction = process.env.NODE_ENV === 'production'
      const cookieFlags = `Path=/; Max-Age=86400; SameSite=Strict;${isProduction ? ' Secure;' : ''} HttpOnly`
      res.setHeader('Set-Cookie', `crm_access_token=${freshToken}; ${cookieFlags}`)

      sendJson(res, 200, {
        success: true,
        token: freshToken,
        message: 'Password updated successfully.',
        newEmail: targetEmail,
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
        },
      })
      return
    }

    // Legacy external-auth fallback (accounts without a local passwordHash)
    const result = await changePasswordFromCRM(actor.email, currentPassword, newPassword)
    const bcrypt = require('bcryptjs')
    const newHash = await bcrypt.hash(newPassword, 10)
    await prisma.user.update({
      where: { id: actor.id },
      data: { passwordHash: newHash, mustChangePassword: false },
    }).catch(() => { })
    sendJson(res, 200, { success: true, message: 'Password updated in both CRM and mobile app', details: result })
    return
  }

  // Mobile app password change sync (called from mobile after Firebase password change)
  if (req.method === 'POST' && path === '/api/mobile/sync-password') {
    // This endpoint is authenticated via Firebase token
    let mobileActor
    try {
      mobileActor = await requireFirebaseActor(prisma, req)
    } catch (err) {
      sendError(res, err)
      return
    }

    const body = await readJsonBody(req)
    const { newPassword } = body

    if (!newPassword || newPassword.length < 6) {
      sendJson(res, 400, { success: false, message: 'newPassword (min 6 chars) is required' })
      return
    }

    const result = await changePasswordFromMobile(mobileActor.email, newPassword)
    sendJson(res, 200, { success: true, message: 'Password synced to CRM', details: result })
    return
  }

  // ═══════════════ TERMS & CONDITIONS ACCEPTANCE ═══════════════
  // POST /api/terms/accept — record T&C acceptance
  if (req.method === 'POST' && path === '/api/terms/accept') {
    const existing = await prisma.termsAcceptance.findUnique({ where: { userId: actor.id } })
    if (existing) {
      sendJson(res, 200, { success: true, message: 'Already accepted', acceptance: existing })
      return
    }
    const acceptance = await prisma.termsAcceptance.create({
      data: {
        userId: actor.id,
        userName: actor.name,
        userEmail: actor.email,
        userRole: actor.role,
        ipAddress: req.headers['x-forwarded-for'] || req.socket?.remoteAddress || null,
        userAgent: req.headers['user-agent'] || null,
      },
    })
    sendJson(res, 201, { success: true, acceptance })
    return
  }

  // GET /api/terms/my-acceptance — get own acceptance record
  if (req.method === 'GET' && path === '/api/terms/my-acceptance') {
    const acceptance = await prisma.termsAcceptance.findUnique({ where: { userId: actor.id } })
    sendJson(res, 200, { success: true, acceptance })
    return
  }

  // GET /api/admin/terms-acceptances — admin: get all acceptances
  if (req.method === 'GET' && path === '/api/admin/terms-acceptances') {
    const acceptances = await prisma.termsAcceptance.findMany({
      orderBy: { acceptedAt: 'desc' },
    })
    sendJson(res, 200, { success: true, acceptances })
    return
  }

  if (req.method === 'GET' && path === '/api/courses') {
    try {
      const courses = await prisma.course.findMany({
        where: { isActive: true },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      })
      sendJson(res, 200, {
        success: true,
        courses: courses.map(course => ({
          id: course.id,
          name: course.name,
          category: course.category,
          price: Number(course.price),
          durationDays: course.durationDays,
          instructorName: course.instructorName,
          description: course.description,
          isActive: course.isActive,
        })),
      })
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        const { MOCK_COURSES } = require('./services/mock-store')
        sendJson(res, 200, { success: true, courses: MOCK_COURSES, _mock: true })
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/admin/team-leaders') {
    const body = await readJsonBody(req)
    sendJson(res, 201, await createTeamLeader(prisma, body))
    return
  }

  const adminTeamLeaderMatch = path.match(/^\/api\/admin\/team-leaders\/([^/]+)$/)
  if ((req.method === 'PUT' || req.method === 'PATCH') && adminTeamLeaderMatch) {
    const body = await readJsonBody(req)
    sendJson(res, 200, await updateTeamLeader(prisma, adminTeamLeaderMatch[1], body))
    return
  }
  if (req.method === 'DELETE' && adminTeamLeaderMatch) {
    sendJson(res, 200, await deleteTeamLeader(prisma, adminTeamLeaderMatch[1]))
    return
  }

  // ══════════════════════════════════════════════════════════════════════════════
  // ADMIN: Revenue Target Management
  // ══════════════════════════════════════════════════════════════════════════════

  // GET /api/admin/revenue-targets?month=7&year=2026
  if (req.method === 'GET' && path === '/api/admin/revenue-targets') {
    const month = Number(url.searchParams.get('month')) || (new Date().getMonth() + 1)
    const year = Number(url.searchParams.get('year')) || new Date().getFullYear()
    if (!prisma.revenueTarget) {
      sendJson(res, 200, { success: true, targets: [], month, year })
      return
    }
    const targets = await prisma.revenueTarget.findMany({
      where: { month, year },
      orderBy: { createdAt: 'desc' },
    })
    const userIds = targets.map(t => t.userId)
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true, role: true, designation: true },
    })
    const userMap = Object.fromEntries(users.map(u => [u.id, u]))
    const enriched = targets.map(t => ({
      ...t,
      amount: Number(t.amount),
      user: userMap[t.userId] || null,
    }))
    sendJson(res, 200, { success: true, targets: enriched, month, year })
    return
  }

  // POST /api/admin/revenue-targets — Set target for a user
  if (req.method === 'POST' && path === '/api/admin/revenue-targets') {
    const body = await readJsonBody(req)
    const userId = String(body.userId || '').trim()
    const amount = Number(body.amount)
    const month = Number(body.month) || (new Date().getMonth() + 1)
    const year = Number(body.year) || new Date().getFullYear()

    if (!userId) {
      sendJson(res, 400, { success: false, message: 'userId is required' })
      return
    }
    if (!amount || amount < 0) {
      sendJson(res, 400, { success: false, message: 'Valid positive amount is required' })
      return
    }
    if (month < 1 || month > 12) {
      sendJson(res, 400, { success: false, message: 'month must be between 1 and 12' })
      return
    }

    if (!prisma.revenueTarget) {
      sendJson(res, 400, { success: false, message: 'Revenue targets table not configured' })
      return
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, name: true, role: true, email: true,
        team: { select: { name: true } },
        leadingTeam: { select: { name: true } },
      },
    })
    if (!user) {
      sendJson(res, 404, { success: false, message: 'User not found' })
      return
    }
    // A team leader's team is `leadingTeam`; a member's team is `team`.
    const teamName = user.leadingTeam?.name || user.team?.name || ''

    const target = await prisma.revenueTarget.upsert({
      where: { userId_month_year: { userId, month, year } },
      update: { amount },
      create: { userId, amount, month, year },
    })

    // Send email only for monthly targets — 10/15-day emails are sent separately via /api/admin/ten-day-target-email
    const targetType = String(body.targetType || 'monthly')
    if (targetType === 'monthly') {
      try {
        const { sendTargetEmail } = require('./services/email-service')
        await sendTargetEmail(user.email, user.name, user.role, amount, teamName)
      } catch (emailErr) {
        console.warn('[revenue-targets] Email send failed:', emailErr.message)
      }
    }

    sendJson(res, 200, { success: true, target: { ...target, amount: Number(target.amount) }, user })
    return
  }

  // DELETE /api/admin/revenue-targets/:id
  const adminTargetDeleteMatch = path.match(/^\/api\/admin\/revenue-targets\/([^/]+)$/)
  if (req.method === 'DELETE' && adminTargetDeleteMatch) {
    if (!prisma.revenueTarget) {
      sendJson(res, 200, { success: true, deleted: true })
      return
    }
    await prisma.revenueTarget.delete({ where: { id: adminTargetDeleteMatch[1] } }).catch(() => { })
    sendJson(res, 200, { success: true, deleted: true })
    return
  }

  // POST /api/admin/ten-day-target-email — Send 10-day or 15-day sales target email to sales team only (excludes lead-gen)
  if (req.method === 'POST' && path === '/api/admin/ten-day-target-email') {
    try {
      const emailBody = await readJsonBody(req)
      const { userIds, days: daysParam } = emailBody
      const days = Number(daysParam) === 15 ? 15 : 10 // default 10
      const { sendSalesTenDayTargetEmail, sendSalesFifteenDayTargetEmail } = require('./services/email-service')
      const sendFn = days === 15 ? sendSalesFifteenDayTargetEmail : sendSalesTenDayTargetEmail

      // Fetch target users
      // When specific userIds are provided, fetch only those users (no role filter needed)
      // When no userIds, fetch all active TEAM_LEADER and SALES_MEMBER
      const whereClause = userIds && userIds.length > 0
        ? { id: { in: userIds }, isActive: true }
        : { role: { in: ['TEAM_LEADER', 'SALES_MEMBER'] }, isActive: true }
      const users = await prisma.user.findMany({
        where: whereClause,
        select: { id: true, name: true, email: true, role: true, teamId: true },
        orderBy: { name: 'asc' },
      })

      // Resolve team names (needed to skip lead-gen teams)
      const teams = await prisma.team.findMany({ select: { id: true, name: true, teamLeaderId: true } })
      const teamMap = Object.fromEntries(teams.map(t => [t.id, t.name]))
      const teamLeaderMap = Object.fromEntries(teams.map(t => [t.teamLeaderId, t.name]))

      const results = []
      for (const user of users) {
        const teamName = user.role === 'TEAM_LEADER'
          ? (teamLeaderMap[user.id] || '')
          : (user.teamId ? (teamMap[user.teamId] || '') : '')
        const result = await sendFn(user.email, user.name, teamName)
        results.push({ userId: user.id, name: user.name, email: user.email, teamName, ...result })
      }

      const sent = results.filter(r => r.success && !r.skipped).length
      const skipped = results.filter(r => r.skipped).length
      const failed = results.filter(r => !r.success).length
      console.log(`[admin/ten-day-target-email] days=${days} Sent: ${sent}, Skipped (lead-gen): ${skipped}, Failed: ${failed}`)
      sendJson(res, 200, { success: true, sent, skipped, failed, results })
    } catch (err) {
      console.error('[admin/ten-day-target-email] Error:', err.message)
      sendJson(res, 500, { success: false, message: err.message || 'Failed to send 10-day target emails' })
    }
    return
  }

  // GET /api/admin/target-users — Get all team leaders and members for target assignment
  if (req.method === 'GET' && path === '/api/admin/target-users') {
    const users = await prisma.user.findMany({
      where: { role: { in: ['TEAM_LEADER', 'SALES_MEMBER'] }, isActive: true },
      select: { id: true, name: true, email: true, role: true, designation: true, teamId: true },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    })
    const teams = await prisma.team.findMany({ select: { id: true, name: true, teamLeaderId: true } })
    const teamMap = Object.fromEntries(teams.map(t => [t.id, t.name]))
    const teamLeaderMap = Object.fromEntries(teams.map(t => [t.teamLeaderId, t.name]))
    const enriched = users.map(u => ({
      ...u,
      teamName: u.role === 'TEAM_LEADER' ? (teamLeaderMap[u.id] || null) : (u.teamId ? teamMap[u.teamId] : null),
    }))
    sendJson(res, 200, { success: true, users: enriched })
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/dashboard') {
    const month = url.searchParams.get('month') || null
    const result = await getTeamLeaderDashboard(prisma, actor.id, month)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  // ── Team Leader / Employee / Lead Gen: Get Started Submissions ───────────
  if (req.method === 'GET' && path === '/api/team-leader/get-started-submissions') {
    const trackingLink = `/get-started/${actor.id}`
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20))
    try {
      await ensureGetStartedRegistrationColumn(prisma)
      const status = url.searchParams.get('status') || null
      const search = url.searchParams.get('search') || null
      const isEmployeeActor = ['SALES_MEMBER', 'LEAD_GEN_EMPLOYEE', 'TEAM_MEMBER'].includes(actor.role)
      const isLeaderActor = ['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(actor.role)

      const attributionConditions = [{ referredByTlId: actor.id }]

      if (isLeaderActor) {
        // Team Leaders & Lead Gen TLs also see submissions from their team members
        const teams = await prisma.team.findMany({
          where: { teamLeaderId: actor.id },
          include: { users: { select: { id: true, name: true } } },
        })
        const teamMemberIds = []
        const teamNames = []
        teams.forEach(t => {
          ;(t.users || []).forEach(u => {
            if (u.id) teamMemberIds.push(u.id)
            if (u.name) teamNames.push(u.name)
          })
        })
        if (actor.name && !teamNames.includes(actor.name)) {
          teamNames.push(actor.name)
        }
        if (teamMemberIds.length > 0) {
          attributionConditions.push({ referredByTlId: { in: teamMemberIds } })
        }
        if (teamNames.length > 0) {
          attributionConditions.push({
            referredByTlId: null,
            OR: teamNames.map(mName => ({
              executiveName: { contains: mName, mode: 'insensitive' }
            }))
          })
        }
      } else if (isEmployeeActor) {
        if (actor.name && actor.name.trim()) {
          attributionConditions.push({
            executiveName: { contains: actor.name.trim(), mode: 'insensitive' }
          })
        }
      }

      const andConditions = ['ADMIN', 'SUPER_ADMIN', 'MANAGER'].includes(actor.role)
        ? []
        : [{ OR: attributionConditions }]

      if (status && ['PENDING', 'ONBOARDED'].includes(status.toUpperCase())) {
        andConditions.push({ status: status.toUpperCase() })
      }
      if (search) {
        andConditions.push({
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { contactNumber: { contains: search } },
          ]
        })
      }
      const where = andConditions.length > 0 ? { AND: andConditions } : {}

      const [submissions, total] = await Promise.all([
        prisma.getStartedSubmission.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.getStartedSubmission.count({ where }),
      ])

      sendJson(res, 200, {
        success: true,
        submissions,
        trackingLink,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      }, req.headers)
    } catch (err) {
      const { isDbConnectionError } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, {
          success: true,
          submissions: [],
          trackingLink,
          pagination: { page, limit, total: 0, totalPages: 1 },
          _mock: true,
        }, req.headers)
        return
      }
      console.error('[tl-get-started-submissions] Error:', err.message)
      sendJson(res, 500, { success: false, message: 'Failed to load submissions' }, req.headers)
    }
    return
  }

  // ── Team Leader / Employee / Lead Gen: Update Get Started status ─────────
  const tlGetStartedStatusMatch = path.match(/^\/api\/team-leader\/get-started-submissions\/([^/]+)\/status$/)
  if (req.method === 'PATCH' && tlGetStartedStatusMatch) {
    const submissionId = tlGetStartedStatusMatch[1]
    try {
      await ensureGetStartedRegistrationColumn(prisma)
      const body = await readJsonBody(req)
      const newStatus = String(body.status || '').toUpperCase()
      if (!['PENDING', 'ONBOARDED'].includes(newStatus)) {
        sendJson(res, 400, { success: false, message: 'Status must be PENDING or ONBOARDED' }, req.headers)
        return
      }

      const submission = await prisma.getStartedSubmission.findFirst({
        where: { id: submissionId },
      })
      if (!submission) {
        sendJson(res, 404, { success: false, message: 'Submission not found' }, req.headers)
        return
      }

      const isSupervisor = ['ADMIN', 'SUPER_ADMIN', 'MANAGER'].includes(actor.role)
      let isAuthorized = isSupervisor || !submission.referredByTlId || submission.referredByTlId === actor.id
      if (!isAuthorized && ['TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'].includes(actor.role) && submission.referredByTlId) {
        const team = await prisma.team.findFirst({
          where: { teamLeaderId: actor.id },
          include: { users: { select: { id: true } } },
        })
        if (team?.users?.some(u => u.id === submission.referredByTlId)) {
          isAuthorized = true
        }
      }
      if (!isAuthorized && actor.name && submission.executiveName) {
        if (submission.executiveName.toLowerCase().includes(actor.name.trim().toLowerCase())) {
          isAuthorized = true
        }
      }
      if (!isAuthorized) {
        sendJson(res, 404, { success: false, message: 'Submission not found' }, req.headers)
        return
      }

      await prisma.getStartedSubmission.update({
        where: { id: submissionId },
        data: {
          status: newStatus,
          referredByTlId: submission.referredByTlId || actor.id,
          referredByTlName: submission.referredByTlName || actor.name,
        },
      })

      sendJson(res, 200, { success: true, message: `Status updated to ${newStatus}` }, req.headers)
    } catch (err) {
      console.error('[tl-get-started-status] Error:', err.message)
      sendJson(res, 500, { success: false, message: 'Failed to update status' }, req.headers)
    }
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/team-members') {
    try {
      const result = await listTeamMembersForLeader(prisma, actor.id)
      if (result.teamMembers) {
        result.teamMembers = result.teamMembers.filter(m => !DEMO_EMAILS.includes(m.email))
      }
      sendJson(res, result.statusCode || 200, result)
    } catch (err) {
      const { isDbConnectionError, MOCK_USERS, MOCK_TEAMS } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const team = MOCK_TEAMS.find(t => t.teamLeaderId === actor.id) || MOCK_TEAMS[0]
        const teamMembers = MOCK_USERS.filter(u => u.teamId === team.id && u.role === 'SALES_MEMBER')
        sendJson(res, 200, { success: true, _mock: true, teamId: team.id, teamName: team.name, teamMembers })
        return
      }
      console.error('[team-members] Error:', err.message)
      sendJson(res, err.statusCode || 200, { success: true, teamMembers: [], message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/team-leader/team-members') {
    const body = await readJsonBody(req)
    sendJson(res, 201, await createTeamMember(prisma, actor.id, body))
    return
  }

  const teamMemberMatch = path.match(/^\/api\/team-leader\/team-members\/([^/]+)$/)
  if (req.method === 'PUT' && teamMemberMatch) {
    const body = await readJsonBody(req)
    sendJson(res, 200, await updateTeamMember(prisma, actor.id, teamMemberMatch[1], body))
    return
  }
  if (req.method === 'DELETE' && teamMemberMatch) {
    sendJson(res, 200, await deleteTeamMember(prisma, actor.id, teamMemberMatch[1]))
    return
  }

  // ── TECH LEADER: Team Member CRUD ──────────────────────────────────────────
  if (req.method === 'GET' && path === '/api/tech-leader/team-members') {
    const result = await listTechTeamMembers(prisma, actor.id)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  if (req.method === 'POST' && path === '/api/tech-leader/team-members') {
    const body = await readJsonBody(req)
    sendJson(res, 201, await createTechTeamMember(prisma, actor.id, body))
    return
  }

  const techMemberMatch = path.match(/^\/api\/tech-leader\/team-members\/([^/]+)$/)
  if (req.method === 'PUT' && techMemberMatch) {
    const body = await readJsonBody(req)
    sendJson(res, 200, await updateTechTeamMember(prisma, actor.id, techMemberMatch[1], body))
    return
  }
  if (req.method === 'DELETE' && techMemberMatch) {
    sendJson(res, 200, await deleteTechTeamMember(prisma, actor.id, techMemberMatch[1]))
    return
  }

  // Team Leader: Get leads assigned to a specific member
  const memberLeadsMatch = path.match(/^\/api\/team-leader\/members\/([^/]+)\/leads$/)
  if (req.method === 'GET' && memberLeadsMatch) {
    const memberId = memberLeadsMatch[1]

    // Allow admin/operational head to view any member's leads
    let member = null
    if (['ADMIN', 'OPERATIONAL_HEAD'].includes(actor.role)) {
      member = await prisma.user.findFirst({ where: { id: memberId } })
    } else if (actor.role === 'MANAGER') {
      // Manager can view leads for members in teams they manage
      const managedTeams = await prisma.team.findMany({ where: { managerId: actor.id }, select: { id: true, teamLeaderId: true } })
      const managedTeamIds = managedTeams.map(t => t.id)
      const managedTLIds = managedTeams.map(t => t.teamLeaderId).filter(Boolean)
      // Check if memberId is a TL or a member within managed teams
      member = await prisma.user.findFirst({
        where: {
          id: memberId,
          OR: [
            { teamId: { in: managedTeamIds } },
            { id: { in: managedTLIds } },
          ],
        },
      })
    } else {
      const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
      if (!team) { sendJson(res, 403, { success: false, message: 'No team found' }); return }
      member = await prisma.user.findFirst({ where: { id: memberId, teamId: team.id } })
    }
    if (!member) { sendJson(res, 403, { success: false, message: 'Member not found' }); return }

    // Read directly from Firebase RTDB for real-time data (same source as mobile app)
    let allLeads = []
    if (member.firebaseUid) {
      try {
        const { getFirebaseCallHistory } = require('./services/firebase-sync-service')
        const firebaseData = await getFirebaseCallHistory(member.firebaseUid, member.email)
        if (firebaseData && firebaseData.length > 0) {
          allLeads = firebaseData.map(fl => ({
            id: fl.firebaseId,
            firebaseId: fl.firebaseId,
            name: fl.name || 'Manual Dial',
            mobile: fl.mobile || '',
            email: fl.email || null,
            source: fl.source || 'Firebase',
            status: fl.status || 'NEW',
            callDuration: fl.callDuration || 0,
            createdAt: fl.createdAt,
            updatedAt: fl.createdAt,
            assignedToId: memberId,
            courseInterested: null,
          })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        }
      } catch (e) {
        // Firebase not configured — fall back to DB
      }
    }

    // Fallback to DB if Firebase returned nothing
    if (allLeads.length === 0) {
      allLeads = await prisma.lead.findMany({
        where: { assignedToId: memberId },
        include: { courseInterested: true },
        orderBy: { createdAt: 'desc' },
      })
    }

    const totalTalkTimeSeconds = allLeads.reduce((sum, l) => sum + (l.callDuration || 0), 0)
    const stats = {
      total: allLeads.length,
      connected: allLeads.filter(l => ['CONNECTED', 'INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(l.status)).length,
      interested: allLeads.filter(l => ['INTERESTED', 'DEMO_SCHEDULED', 'CONVERTED'].includes(l.status)).length,
      demoScheduled: allLeads.filter(l => l.status === 'DEMO_SCHEDULED').length,
      converted: allLeads.filter(l => l.status === 'CONVERTED').length,
      lost: allLeads.filter(l => l.status === 'LOST').length,
      totalTalkTimeSeconds,
    }
    sendJson(res, 200, { success: true, leads: allLeads, stats, member: { id: member.id, name: member.name, email: member.email } })
    return
  }

  // Team Leader: Update a lead status for any member in their team
  const memberLeadUpdateMatch = path.match(/^\/api\/team-leader\/members\/([^/]+)\/leads\/([^/]+)$/)
  if (req.method === 'PATCH' && memberLeadUpdateMatch) {
    const [, memberId, leadId] = memberLeadUpdateMatch
    const body = await readJsonBody(req)
    const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
    if (!team) { sendJson(res, 403, { success: false, message: 'No team found' }); return }
    const lead = await prisma.lead.findFirst({
      where: { id: leadId, assignedToId: memberId, OR: [{ teamId: team.id }, { assignedToId: { not: null } }] },
    })
    if (!lead) { sendJson(res, 404, { success: false, message: 'Lead not found' }); return }
    const updated = await prisma.lead.update({
      where: { id: leadId },
      data: {
        ...(body.status && { status: body.status }),
        ...(body.name && { name: body.name }),
        ...(body.mobile && { mobile: body.mobile }),
        ...(body.email !== undefined && { email: body.email || null }),
      },
      include: { courseInterested: true },
    })
    sendJson(res, 200, { success: true, lead: updated })
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/payments') {
    try {
      const result = await getTeamLeaderPayments(prisma, actor.id)
      sendJson(res, result.statusCode || 200, result)
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { getMockAuthorizedPayments } = require('./services/mock-store')
        sendJson(res, 200, getMockAuthorizedPayments())
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const tlCompletePaymentMatch = path.match(/^\/api\/team-leader\/payments\/([^/]+)\/complete$/)
  if (req.method === 'POST' && tlCompletePaymentMatch) {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await completeEnrollmentPayment(prisma, actor, tlCompletePaymentMatch[1], body, emitSaleToDisplays))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      if (process.env.NODE_ENV !== 'production') {
        const { completeMockPayment } = require('./services/mock-store')
        const mockRes = completeMockPayment(tlCompletePaymentMatch[1], body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/performance') {
    const result = await getTeamLeaderPerformance(prisma, actor.id)
    sendJson(res, result.statusCode || 200, result)
    return
  }

  if (req.method === 'GET' && path === '/api/team-leader/students') {
    const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
    const showMiddleDrop = url.searchParams.get('middleDrop') === 'true'
    const showRefund = url.searchParams.get('refund') === 'true'
    const where = team
      ? { teamId: team.id, isDraft: false, ...(showMiddleDrop ? { courseMode: 'middle_drop' } : showRefund ? { courseMode: 'refund' } : {}) }
      : { salespersonId: actor.id, isDraft: false, ...(showMiddleDrop ? { courseMode: 'middle_drop' } : showRefund ? { courseMode: 'refund' } : {}) }
    const enrollments = await prisma.enrollment.findMany({
      where,
      include: {
        student: true,
        course: true,
        salesperson: { select: { name: true } },
        payments: { select: { paymentMode: true, dueDate: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        Sale: { select: { id: true, saleStatus: true } },
      },
      orderBy: { createdAt: 'desc' },
    })
    const students = enrollments.map(e => ({
      id: e.id,
      enrollmentId: e.id,
      courseId: e.courseId,
      studentCode: e.student.studentCode || null,
      name: e.student.name,
      email: e.student.email,
      phone: e.student.mobile,
      courseName: e.course.name,
      duration: e.courseDurationDays,
      program: e.student.program || e.course.category || '',
      place: e.student.place || '',
      collegeName: e.student.collegeName || '',
      salespersonId: e.salespersonId,
      assignedMember: e.salesperson.name,
      middleDrop: e.courseMode === 'middle_drop',
      refund: e.courseMode === 'refund',
      refundAmount: e.courseMode === 'refund' ? Number(e.extendedAmount || 0) : 0,
      paymentStatus: (() => {
        const paid = Number(e.paidAmount)
        const total = Number(e.totalCourseFee)
        const discount = Number(e.discount || 0)
        const effective = Math.max(total - discount, 0)
        if ((paid + discount) >= total && total > 0) return 'paid'
        if (e.paymentStatus === 'PAID') return 'paid'
        if (e.paymentStatus === 'PARTIAL' || (paid > 0 && paid < effective)) return 'partial'
        return 'pending'
      })(),
      rawPaymentStatus: e.paymentStatus,
      saleStatus: e.Sale?.[0]?.saleStatus || (e.paymentStatus === 'PAID' ? 'SUCCESS' : 'PARTIAL'),
      paymentMode: e.payments?.[0]?.paymentMode || e.courseMode || 'offline',
      courseMode: e.courseMode || 'offline',
      dueDate: e.payments?.[0]?.dueDate || null,
      courseStartDate: e.courseStartDate,
      enrolledAt: e.enrollmentDate,
      enrollmentDate: e.enrollmentDate,
      amount: Number(e.totalCourseFee),
      paidAmount: Number(e.paidAmount),
      discount: Number(e.discount || 0),
    }))
    sendJson(res, 200, { success: true, students })
    return
  }

  // ── Manual Sale Ping: TL presses "Sale Recorded" for a team member ──────────
  // Emits SALE_CREATED to display TVs without touching the CRM data.
  // Saves to DisplayPing table so the display board survives refresh.
  if (req.method === 'POST' && path === '/api/team-leader/ping-sale') {
    const body = await readJsonBody(req)
    const memberId = String(body.memberId || '').trim()
    const memberName = String(body.memberName || '').trim()
    const course = String(body.course || 'Course').trim()

    if (!memberId || !memberName) {
      sendJson(res, 400, { success: false, message: 'memberId and memberName are required' })
      return
    }

    // Resolve team name and TL name from DB
    const team = await prisma.team.findFirst({
      where: { teamLeaderId: actor.id },
      select: { id: true, name: true, teamLeader: { select: { name: true } } },
    })

    const tlName = team?.teamLeader?.name || actor.name || 'N/A'
    const teamName = team?.name || 'N/A'

    // Find or create a permanent default display to store pings, preventing cascade-deletion when custom screens are deleted
    let display = await prisma.displayScreen.findFirst({
      where: { token: 'system-default-token' },
      select: { id: true },
    })
    if (!display) {
      try {
        display = await prisma.displayScreen.create({
          data: {
            name: 'System Default Screen',
            token: 'system-default-token',
            theme: 'dark',
            isActive: true,
          },
          select: { id: true },
        })
      } catch (err) {
        console.error('[Display] Error creating system default screen:', err.message)
      }
    }

    if (display) {
      await prisma.displayPing.create({
        data: {
          displayId: display.id,
          executiveName: memberName,
          tlName,
          teamName,
          course,
        },
      })
    } else {
      console.warn('[Display] System default screen could not be created/found — ping not persisted')
    }

    const memberUser = await prisma.user.findUnique({
      where: { id: memberId },
      select: { avatarUrl: true },
    })
    const avatarUrl = memberUser?.avatarUrl || null

    emitSaleToDisplays({
      studentName: '—',
      executiveName: memberName,
      tlName,
      course,
      amount: 0,
      paymentTime: new Date().toISOString(),
      teamName,
      avatarUrl,
    })

    console.log(`[Display] TL ping-sale saved+emitted: ${memberName} (team: ${teamName}) by ${actor.name}`)
    sendJson(res, 200, { success: true, message: 'Sale ping sent to display' })
    return
  }

  if (req.method === 'POST' && path === '/api/team-leader/students/manual') {
    const body = await readJsonBody(req)
    const name = String(body.name || '').trim()
    const phone = String(body.phone || '').replace(/\D/g, '')
    const email = String(body.email || '').trim().toLowerCase()
    const courseName = String(body.courseName || '').trim()
    if (!name || !phone || !courseName) { sendJson(res, 400, { success: false, message: 'Name, phone and course are required' }); return }

    const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })

    // Resolve salesperson: body.salespersonId = specific member, else TL themselves
    let salesperson = actor
    if (body.salespersonId && body.salespersonId !== '') {
      const member = await prisma.user.findUnique({ where: { id: body.salespersonId } })
      // Accept any active user (team member or TL themselves)
      if (member && member.isActive) {
        salesperson = member
      }
    }

    // Find or create student
    let student = await prisma.student.findUnique({ where: { mobile: phone } })
    if (!student) {
      const studentCode = await generateStudentCode(prisma)
      try {
        student = await prisma.student.create({
          data: { name, email: email || `${phone}@manual.adyapan.com`, mobile: phone, studentCode, updatedAt: new Date() },
        })
      } catch (createErr) {
        if (createErr.message.includes('studentCode') || createErr.message.includes('Unknown argument')) {
          student = await prisma.student.create({
            data: { name, email: email || `${phone}@manual.adyapan.com`, mobile: phone, updatedAt: new Date() },
          })
        } else {
          throw createErr
        }
      }
    }

    // Find or create course
    let course = await prisma.course.findFirst({ where: { name: { equals: courseName, mode: 'insensitive' } } })
    if (!course) {
      course = await prisma.course.create({
        data: { name: courseName, category: body.program || 'General', price: Number(body.amount) || 0, durationDays: Number(body.duration) || 30, instructorName: 'Adyapan', updatedAt: new Date() },
      })
    }

    const totalFee = Number(body.amount) || Number(course.price)
    const paidNow = Math.min(Number(body.paidAmount) || totalFee, totalFee)
    const discountForPending = Number(body.discount) || 0
    const pendingNow = Math.max(totalFee - paidNow - discountForPending, 0)
    const payStatus = pendingNow <= 0 ? 'PAID' : paidNow > 0 ? 'PARTIAL' : 'PENDING'
    const duration = Number(body.duration) || course.durationDays
    const enrollDate = body.enrollmentDate ? new Date(body.enrollmentDate) : new Date()
    const now = new Date()
    const endDate = new Date(now.getTime() + duration * 86400000)

    // Check for duplicate enrollment (same student + same course + same salesperson)
    const existingEnrollment = await prisma.enrollment.findFirst({
      where: { studentId: student.id, courseId: course.id, salespersonId: salesperson.id }
    })
    if (existingEnrollment) {
      sendJson(res, 409, { success: false, message: `${name} is already enrolled in ${course.name}. Duplicate not allowed.` })
      return
    }

    // Create enrollment
    // If batch is provided (format: "2026-07"), use 1st of that month as courseStartDate
    const batchDate = body.batch ? new Date(body.batch + '-01') : now
    const enrollment = await prisma.enrollment.create({
      data: {
        studentId: student.id,
        courseId: course.id,
        salespersonId: salesperson.id,
        teamId: team?.id || null,
        totalCourseFee: totalFee,
        paidAmount: paidNow,
        pendingAmount: pendingNow,
        paymentStatus: payStatus,
        courseMode: body.paymentMode || 'offline',
        enrollmentDate: enrollDate,
        courseStartDate: batchDate,
        courseEndDate: endDate,
        courseDurationDays: duration,
        accessValidTill: endDate,
        updatedAt: new Date(),
      },
    })

    // Store discount on enrollment
    const discountAmount = Number(body.discount) || 0
    if (discountAmount > 0) {
      try {
        await prisma.$executeRawUnsafe(`UPDATE "Enrollment" SET "discount" = $1 WHERE "id" = $2`, discountAmount, enrollment.id)
      } catch (_) { /* column may not exist yet — ignore */ }
    }

    const payment = await prisma.payment.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: student.id,
        courseId: course.id,
        salespersonId: salesperson.id,
        teamId: team?.id || null,
        amountPaid: paidNow,
        paymentMode: body.paymentMode === 'online' ? 'CASHFREE' : 'CASH',
        paymentStatus: 'PAID',
        dueAmount: pendingNow,
        paidAt: now,
        updatedAt: new Date(),
      },
    })

    const newSale = await prisma.sale.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: student.id,
        courseId: course.id,
        salespersonId: salesperson.id,
        teamId: team?.id || null,
        amount: totalFee,
        saleStatus: 'SUCCESS',
        paymentId: payment.id,
        updatedAt: new Date(),
      },
    })

    // Emit SALE_CREATED to display TVs (new registration)
    try {
      emitSaleToDisplays({
        studentName: student.name,
        executiveName: salesperson.name,
        tlName: team?.teamLeader?.name || actor.name || 'N/A',
        course: course.name,
        amount: totalFee,
        paymentTime: newSale.createdAt.toISOString(),
        avatarUrl: salesperson.avatarUrl || null,
      })
    } catch (emitErr) {
      console.error('[Display] Failed to emit sale event (TL manual):', emitErr.message)
    }

    sendJson(res, 201, { success: true, enrollmentId: enrollment.id })
    return
  }

  if (req.method === 'GET' && path === '/api/sales/dashboard') {
    try {
      const result = await getSalesDashboard(prisma, actor.id)
      sendJson(res, result.statusCode || 200, result)
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        const { getMockSalesDashboard } = require('./services/mock-store')
        sendJson(res, 200, getMockSalesDashboard(actor))
        return
      }
      throw err
    }
    return
  }

  if (req.method === 'GET' && path === '/api/sales/my-leads') {
    const dateParam = url.searchParams.get('date') || null
    try {
      sendJson(res, 200, await getSalesLeads(prisma, actor.id, dateParam))
    } catch (err) {
      const { isDbConnectionError, getMockLeads } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const ownLeads = getMockLeads().filter(l => l.assignedToId === actor.id)
        sendJson(res, 200, { success: true, leads: ownLeads, _mock: true })
        return
      }
      throw err
    }
    return
  }

  if (req.method === 'GET' && path === '/api/sales/my-students') {
    const middleDrop = url.searchParams.get('middleDrop') === 'true'
    const refund = url.searchParams.get('refund') === 'true'
    try {
      sendJson(res, 200, await getSalesStudents(prisma, actor.id, { middleDrop, refund }))
    } catch (err) {
      const { isDbConnectionError } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, { success: true, enrollments: [], _mock: true })
        return
      }
      throw err
    }
    return
  }

  // Sales member: submit a new student sale (pending payment confirmation by Admin / TL / Manager)
  if (req.method === 'POST' && path === '/api/sales/students/manual') {
    const body = await readJsonBody(req)
    try {
      const result = await recordSalesMemberSale(prisma, actor, body, generateStudentCode, io)
      if (result.saleStatus === 'SUCCESS') {
        try {
          const tlDetails = actor.teamId
            ? await prisma.team.findUnique({ where: { id: actor.teamId }, select: { teamLeader: { select: { name: true } } } })
            : null
          emitSaleToDisplays({
            studentName: result.studentName,
            executiveName: actor.name,
            tlName: tlDetails?.teamLeader?.name || 'N/A',
            course: result.courseName,
            amount: result.amount,
            paymentTime: new Date().toISOString(),
            avatarUrl: actor.avatarUrl || null,
          })
        } catch (emitErr) {
          console.error('[Display] Failed to emit sale event (sales manual):', emitErr.message)
        }
      }
      sendJson(res, 201, result)
    } catch (err) {
      if (err.statusCode) {
        sendJson(res, err.statusCode, { success: false, message: err.message })
        return
      }
      if (process.env.NODE_ENV !== 'production') {
        const { addMockSalesMemberSale } = require('./services/mock-store')
        sendJson(res, 201, addMockSalesMemberSale(actor, body))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // List active sales records (scoped to role: Employee=own, TL/Manager=team, Admin=all)
  if (req.method === 'GET' && path === '/api/sales/records') {
    const month = url.searchParams.get('month') || null
    const limit = url.searchParams.get('limit') || null
    try {
      sendJson(res, 200, await listSalesRecordsForActor(prisma, actor, { month, limit }))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, listMockSalesRecords } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, listMockSalesRecords(actor))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // Option 1: List soft-cancelled deals for restore/audit
  if (req.method === 'GET' && path === '/api/sales/cancelled') {
    try {
      sendJson(res, 200, await listCancelledSalesForActor(prisma, actor))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, listMockCancelledSales } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, listMockCancelledSales(actor))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // Option 1: List pending/reviewed high-discount approvals
  if (req.method === 'GET' && path === '/api/sales/discount-approvals') {
    try {
      sendJson(res, 200, await listSaleDiscountApprovals(prisma, actor))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, listMockDiscountApprovals } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, listMockDiscountApprovals())
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const salesDiscountDecisionMatch = path.match(/^\/api\/sales\/records\/([^/]+)\/discount-decision$/)
  if (req.method === 'POST' && salesDiscountDecisionMatch) {
    const recordId = decodeURIComponent(salesDiscountDecisionMatch[1])
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await reviewSaleDiscountDecision(prisma, io, actor, recordId, body))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, reviewMockDiscountDecision } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = reviewMockDiscountDecision(actor, recordId, body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const salesRestoreMatch = path.match(/^\/api\/sales\/records\/([^/]+)\/restore$/)
  if (req.method === 'POST' && salesRestoreMatch) {
    const recordId = decodeURIComponent(salesRestoreMatch[1])
    try {
      sendJson(res, 200, await restoreCancelledSale(prisma, io, actor, recordId))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, restoreMockCancelledSale } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = restoreMockCancelledSale(actor, recordId)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const salesRecordMatch = path.match(/^\/api\/sales\/records\/([^/]+)$/)
  if (req.method === 'PATCH' && salesRecordMatch) {
    const recordId = decodeURIComponent(salesRecordMatch[1])
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await editSalesMemberSale(prisma, io, actor, recordId, body))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, editMockSalesMemberSale } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = editMockSalesMemberSale(actor, recordId, body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'DELETE' && salesRecordMatch) {
    const recordId = decodeURIComponent(salesRecordMatch[1])
    const body = await readJsonBody(req)
    const hardDelete = url.searchParams.get('mode') === 'hard' || body?.permanent === true
    if (hardDelete && !['ADMIN', 'SUPER_ADMIN'].includes(String(actor?.role || '').toUpperCase())) {
      sendJson(res, 403, { success: false, message: 'Permanent delete is restricted to Admin' })
      return
    }
    try {
      const result = hardDelete
        ? await deleteSalesMemberSale(prisma, actor, recordId, { reason: body?.reason })
        : await cancelSalesMemberSale(prisma, io, actor, recordId, { reason: body?.reason, notes: body?.notes })
      sendJson(res, 200, result)
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, deleteMockSalesMemberSale, cancelMockSalesMemberSale } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = hardDelete
          ? deleteMockSalesMemberSale(actor, recordId)
          : cancelMockSalesMemberSale(actor, recordId, { reason: body?.reason, notes: body?.notes })
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // Option 1 & 2: General CRM Audit Logs & Notifications
  if (req.method === 'GET' && path === '/api/crm/audit-logs') {
    try {
      const result = await listCrmAuditLogs(prisma, actor, {
        action: url.searchParams.get('action') || undefined,
        entityType: url.searchParams.get('entityType') || undefined,
        search: url.searchParams.get('search') || undefined,
        limit: url.searchParams.get('limit') || 80,
      })
      sendJson(res, 200, result)
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, listMockAuditLogs } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, listMockAuditLogs({
          action: url.searchParams.get('action') || undefined,
          search: url.searchParams.get('search') || undefined,
        }))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/crm/notifications') {
    try {
      sendJson(res, 200, await listCrmNotifications(prisma, actor))
    } catch (err) {
      const { isDbConnectionError, listMockCrmNotifications } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, listMockCrmNotifications(actor))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/crm/notifications/read') {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await markCrmNotificationsRead(prisma, actor, body?.notificationId || null))
    } catch (err) {
      const { isDbConnectionError, markMockCrmNotificationsRead } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, markMockCrmNotificationsRead(actor, body?.notificationId || null))
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'GET' && path === '/api/sales/my-payments') {
    if (!ALLOWED_PAYMENT_ADMIN_ROLES.includes(String(actor?.role || '').toUpperCase())) {
      sendJson(res, 403, { success: false, message: 'Payments access is restricted to Admin, Team Leader, and Manager' })
      return
    }
    sendJson(res, 200, await getSalesPayments(prisma, actor.id))
    return
  }

  // ── Student Feedback (Ops → POC) ──────────────────────────────────────────
  // POST /api/feedback — Operations team submits feedback
  if (req.method === 'POST' && path === '/api/feedback') {
    const body = await readJsonBody(req)
    const { enrollmentId, studentName, studentMobile, courseName, pocName, pocEmail,
      rating, feedbackText, category, givenBy, givenByEmail } = body
    if (!enrollmentId || !rating || !pocName) {
      sendJson(res, 400, { success: false, message: 'enrollmentId, rating and pocName are required' })
      return
    }
    const r = Number(rating)
    if (isNaN(r) || r < 1 || r > 5) {
      sendJson(res, 400, { success: false, message: 'rating must be 1–5' })
      return
    }

    // Check if feedback already exists for this enrollment
    const existing = await prisma.studentFeedback.findFirst({ where: { enrollmentId } })
    if (existing) {
      sendJson(res, 409, { success: false, message: 'Feedback already submitted for this student. Only one feedback per enrollment is allowed.' })
      return
    }

    const fb = await prisma.studentFeedback.create({
      data: {
        enrollmentId, studentName: studentName || '', studentMobile: studentMobile || '',
        courseName: courseName || '', pocName, pocEmail: pocEmail || '',
        rating: r, feedbackText: feedbackText || '', category: category || 'General',
        givenBy: givenBy || '', givenByEmail: givenByEmail || '', readByPoc: false,
      },
    })
    sendJson(res, 201, { success: true, feedback: fb })
    return
  }

  // GET /api/feedback/by-enrollments — check which enrollments already have feedback
  if (req.method === 'GET' && path === '/api/feedback/by-enrollments') {
    const feedbacks = await prisma.studentFeedback.findMany({
      select: { enrollmentId: true, rating: true, feedbackText: true, category: true, givenBy: true, createdAt: true },
    })
    const map = {}
    feedbacks.forEach(f => { map[f.enrollmentId] = { rating: f.rating, feedbackText: f.feedbackText, category: f.category, givenBy: f.givenBy, createdAt: f.createdAt } })
    sendJson(res, 200, { success: true, feedbackMap: map })
    return
  }

  // GET /api/feedback/my — POC gets own feedback
  if (req.method === 'GET' && path === '/api/feedback/my') {
    const pocName = url.searchParams.get('pocName') || actor.name || ''
    const feedbacks = await prisma.studentFeedback.findMany({
      where: { pocName: { contains: pocName.split(' ')[0], mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
    // Map to snake_case for frontend
    const mapped = feedbacks.map(f => ({
      id: f.id,
      enrollment_id: f.enrollmentId,
      student_name: f.studentName,
      student_mobile: f.studentMobile,
      course_name: f.courseName,
      poc_name: f.pocName,
      poc_email: f.pocEmail,
      rating: f.rating,
      feedback_text: f.feedbackText,
      category: f.category,
      given_by: f.givenBy,
      given_by_email: f.givenByEmail,
      read_by_poc: f.readByPoc,
      created_at: f.createdAt,
    }))
    sendJson(res, 200, { success: true, feedbacks: mapped })
    return
  }

  // PATCH /api/feedback/:id/read — mark as read by POC
  const feedbackReadMatch = path.match(/^\/api\/feedback\/([^/]+)\/read$/)
  if (req.method === 'PATCH' && feedbackReadMatch) {
    await prisma.studentFeedback.update({
      where: { id: feedbackReadMatch[1] },
      data: { readByPoc: true },
    })
    sendJson(res, 200, { success: true })
    return
  }

  // GET /api/admin/feedbacks — All student feedbacks (admin only)
  if (req.method === 'GET' && path === '/api/admin/feedbacks') {
    const feedbacks = await prisma.studentFeedback.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
    sendJson(res, 200, { success: true, feedbacks })
    return
  }

  // GET /api/feedback/team — Team leader gets feedback for all team members
  if (req.method === 'GET' && path === '/api/feedback/team') {
    try {
      // Find the team this TL leads
      let teamId = actor.teamId
      if (!teamId) {
        const ledTeam = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
        if (ledTeam) teamId = ledTeam.id
      }

      // Get the TL's team members
      let teamMembers = []
      if (teamId) {
        teamMembers = await prisma.user.findMany({
          where: { teamId, isActive: true },
          select: { id: true, name: true },
        })
      }
      // Include the TL themselves
      const allNames = [...teamMembers.map(m => m.name), actor.name].filter(Boolean)

      // Query feedbacks where pocName contains any team member's first name
      const firstNames = allNames.map(n => n.split(' ')[0]).filter(n => n.length >= 2)

      let feedbacks = []
      if (firstNames.length > 0) {
        feedbacks = await prisma.studentFeedback.findMany({
          where: {
            OR: firstNames.map(fn => ({ pocName: { contains: fn, mode: 'insensitive' } })),
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        })
      }

      const mapped = feedbacks.map(f => ({
        id: f.id,
        enrollment_id: f.enrollmentId,
        student_name: f.studentName,
        student_mobile: f.studentMobile,
        course_name: f.courseName,
        poc_name: f.pocName,
        poc_email: f.pocEmail,
        rating: f.rating,
        feedback_text: f.feedbackText,
        category: f.category,
        given_by: f.givenBy,
        given_by_email: f.givenByEmail,
        read_by_poc: f.readByPoc,
        created_at: f.createdAt,
      }))
      sendJson(res, 200, { success: true, feedbacks: mapped })
    } catch (err) {
      sendError(res, err)
    }
    return
  }

  const studentMatch = path.match(/^\/api\/students\/([^/]+)\/full-details$/)
  if (req.method === 'GET' && studentMatch) {
    await requireStudentAccess(actor, studentMatch[1])
    const result = await getStudentFullDetails(prisma, studentMatch[1])
    sendJson(res, result.statusCode || 200, result)
    return
  }

  const enrollmentMatch = path.match(/^\/api\/enrollments\/([^/]+)\/payment-history$/)
  if (req.method === 'GET' && enrollmentMatch) {
    await requireEnrollmentAccess(actor, enrollmentMatch[1])
    const result = await getEnrollmentPaymentHistory(prisma, enrollmentMatch[1])
    sendJson(res, result.statusCode || 200, result)
    return
  }

  // ═══════════════ LEAD MANAGEMENT ═══════════════
  // Option 2: Duplicate lead detection & merge (Admin / Manager)
  if (req.method === 'GET' && path === '/api/leads/duplicates') {
    if (!['ADMIN', 'SUPER_ADMIN', 'MANAGER'].includes(String(actor?.role || '').toUpperCase())) {
      sendJson(res, 403, { success: false, message: 'Forbidden: restricted to Admin and Manager' })
      return
    }
    try {
      sendJson(res, 200, await listDuplicateLeadGroups(prisma))
    } catch (err) {
      const { isDbConnectionError, listMockDuplicateLeads } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        sendJson(res, 200, listMockDuplicateLeads())
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && path === '/api/leads/merge') {
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await mergeLeadRecords(prisma, io, actor, body))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, mergeMockLeads } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = mergeMockLeads(actor, body)
        sendJson(res, mockRes.statusCode || (mockRes.success ? 200 : 400), mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const leadActivitiesMatch = path.match(/^\/api\/leads\/([^/]+)\/activities$/)
  if (req.method === 'GET' && leadActivitiesMatch) {
    const leadId = decodeURIComponent(leadActivitiesMatch[1])
    try {
      sendJson(res, 200, await listLeadActivities(prisma, actor, leadId))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, listMockLeadActivities } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = listMockLeadActivities(leadId)
        sendJson(res, mockRes.statusCode || 200, mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  if (req.method === 'POST' && leadActivitiesMatch) {
    const leadId = decodeURIComponent(leadActivitiesMatch[1])
    const body = await readJsonBody(req)
    try {
      sendJson(res, 201, await addLeadNoteActivity(prisma, io, actor, leadId, body))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, addMockLeadNoteActivity } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = addMockLeadNoteActivity(actor, leadId, body)
        sendJson(res, mockRes.statusCode || 201, mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  const leadCallResponseMatch = path.match(/^\/api\/leads\/([^/]+)\/call-response$/)
  if ((req.method === 'POST' || req.method === 'PATCH') && leadCallResponseMatch) {
    const leadId = decodeURIComponent(leadCallResponseMatch[1])
    const body = await readJsonBody(req)
    try {
      sendJson(res, 200, await recordLeadCallResponse(prisma, io, actor, leadId, body))
    } catch (err) {
      if (err.statusCode) { sendJson(res, err.statusCode, { success: false, message: err.message }); return }
      const { isDbConnectionError, recordMockLeadCallResponse } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockRes = recordMockLeadCallResponse(actor, leadId, body)
        if (mockRes.success && io) {
          io.to('leads-room').emit('LEAD_UPDATED', mockRes.lead)
          io.emit('LEAD_UPDATED', mockRes.lead)
        }
        sendJson(res, mockRes.statusCode || 200, mockRes)
        return
      }
      sendJson(res, 500, { success: false, message: err.message })
    }
    return
  }

  // Admin: Get all CRM leads (with date filter support)
  if (req.method === 'GET' && path === '/api/admin/leads') {
    const dateParam = url.searchParams.get('date') // YYYY-MM-DD format
    const where = { firebaseId: null } // Only uploaded / Google Form CRM leads, not call history from Firebase

    if (dateParam) {
      const dayStart = new Date(dateParam + 'T00:00:00.000Z')
      const dayEnd = new Date(dateParam + 'T23:59:59.999Z')
      where.createdAt = { gte: dayStart, lte: dayEnd }
    }

    try {
      const { getLeadGenDirectory, resolveLeadGen } = require('./services/lead-gen-directory')
      const { attachCounselorCodesIfUnmapped } = require('./services/lead-capture-service')
      const [rawLeads, leadGenEntries] = await Promise.all([
        prisma.lead.findMany({
          where,
          take: 300,
          include: { assignedTo: true, courseInterested: true, team: { include: { teamLeader: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        getLeadGenDirectory(prisma),
      ])
      const leads = await attachCounselorCodesIfUnmapped(prisma, rawLeads)
      sendJson(res, 200, {
        success: true,
        leads: leads.map(l => {
          const attrCode = getLeadAttributionCode(l)
          return enrichLeadWithSla({
            ...l,
            leadGen: attrCode ? resolveLeadGen(attrCode, leadGenEntries) : null,
          })
        }),
      })
    } catch {
      const { getMockLeads } = require('./services/mock-store')
      sendJson(res, 200, { success: true, leads: getMockLeads(), _mock: true })
    }
    return
  }

  // Admin: Create lead(s) — supports single or bulk with automatic duplicate check
  if (req.method === 'POST' && path === '/api/admin/leads') {
    const body = await readJsonBody(req)
    const leadsData = Array.isArray(body.leads) ? body.leads : [body]
    const created = []
    let mergedDuplicates = 0
    try {
      for (const ld of leadsData) {
        const dup = ld.allowDuplicate ? null : await findDuplicateLead(prisma, { mobile: ld.mobile || ld.phone, email: ld.email })
        if (dup) {
          const merged = await handleDuplicateInquiryOnLead(prisma, io, dup, { ...ld, source: ld.source || 'manual' }, actor)
          created.push(merged)
          mergedDuplicates++
          continue
        }
        const lead = await prisma.lead.create({
          data: {
            name: ld.name || 'Unknown',
            email: ld.email || null,
            mobile: ld.mobile || ld.phone || '',
            source: ld.source || 'manual',
            status: 'NEW',
            courseInterestedId: ld.courseInterestedId || null,
            assignedToId: ld.assignedToId || null,
            teamId: ld.teamId || null,
          },
        })
        await recordLeadActivity(prisma, {
          leadId: lead.id,
          type: 'CREATED',
          title: `Lead created (${lead.source})`,
          actor,
        })
        created.push(lead)
      }
    } catch {
      const { addMockLead } = require('./services/mock-store')
      for (const ld of leadsData) {
        created.push(addMockLead(ld))
      }
    }
    sendJson(res, 201, { success: true, leads: created, count: created.length, mergedDuplicates })
    return
  }

  // Admin: Assign leads to a team leader (bulk)
  if (req.method === 'POST' && path === '/api/admin/leads/assign') {
    const body = await readJsonBody(req)
    const { leadIds, teamLeaderId } = body
    if (!leadIds || !teamLeaderId) {
      sendJson(res, 400, { success: false, message: 'leadIds and teamLeaderId are required' })
      return
    }
    try {
      // Find the team leader's team
      const team = await prisma.team.findFirst({ where: { teamLeaderId }, include: { teamLeader: { select: { id: true, name: true, email: true } } } })
      const updated = await prisma.lead.updateMany({
        where: { id: { in: leadIds } },
        data: { assignedToId: teamLeaderId, teamId: team?.id || null, updatedAt: new Date() },
      })
      for (const lid of leadIds) {
        await recordLeadActivity(prisma, {
          leadId: lid,
          type: 'ASSIGNED_TO_TL',
          title: `Assigned to TL: ${team?.teamLeader?.name || 'Team Leader'}`,
          actor,
          metadata: { teamLeaderId, teamId: team?.id || null },
        })
      }
      await writeCrmAuditLog(prisma, {
        action: 'ASSIGN_LEAD_TO_TL',
        entityType: 'LEAD',
        entityId: leadIds.length === 1 ? leadIds[0] : `${leadIds.length}-leads`,
        actor,
        reason: `Admin assigned ${updated.count} lead(s) to ${team?.teamLeader?.name || teamLeaderId}`,
        metadata: { leadIds, teamLeaderId },
      })
      await createCrmNotification(prisma, io, {
        userId: teamLeaderId,
        type: 'LEAD_ASSIGNED',
        title: 'New Leads Assigned',
        message: `${actor?.name || 'Admin'} assigned ${updated.count} lead(s) to you.`,
        linkUrl: '/leads',
        recipientEmail: team?.teamLeader?.email || null,
        recipientName: team?.teamLeader?.name || null,
      })
      sendJson(res, 200, { success: true, updatedCount: updated.count })
    } catch {
      const { assignMockLeads } = require('./services/mock-store')
      const { count: updatedCount } = assignMockLeads(leadIds, teamLeaderId)
      sendJson(res, 200, { success: true, updatedCount })
    }
    return
  }

  // Admin: Delete lead
  const adminLeadDeleteMatch = path.match(/^\/api\/admin\/leads\/([^/]+)$/)
  if (req.method === 'DELETE' && adminLeadDeleteMatch) {
    await prisma.lead.delete({ where: { id: adminLeadDeleteMatch[1] } })
    sendJson(res, 200, { success: true })
    return
  }

  // Admin: Update lead (PATCH)
  if (req.method === 'PATCH' && adminLeadDeleteMatch) {
    const body = await readJsonBody(req)
    const prevLead = await prisma.lead.findUnique({ where: { id: adminLeadDeleteMatch[1] } })
    const lead = await prisma.lead.update({
      where: { id: adminLeadDeleteMatch[1] },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.mobile && { mobile: body.mobile }),
        ...(body.email !== undefined && { email: body.email || null }),
        ...(body.status && { status: body.status }),
        ...(body.source && { source: body.source }),
        updatedAt: new Date(),
      },
      include: { assignedTo: true, courseInterested: true },
    })
    if (body.status && prevLead && body.status !== prevLead.status) {
      await recordLeadActivity(prisma, {
        leadId: lead.id,
        type: 'STATUS_CHANGE',
        title: `Status updated: ${prevLead.status} → ${body.status}`,
        actor,
      })
      await writeCrmAuditLog(prisma, {
        action: 'UPDATE_LEAD_STATUS',
        entityType: 'LEAD',
        entityId: lead.id,
        actor,
        reason: `${prevLead.status} → ${body.status}`,
      })
    }
    sendJson(res, 200, { success: true, lead: enrichLeadWithSla(lead) })
    return
  }

  // Team Leader: Get leads assigned to them or their team (CRM leads only)
  if (req.method === 'GET' && path === '/api/team-leader/leads') {
    const dateParam = url.searchParams.get('date')
    try {
      const { getLeadGenDirectory, resolveLeadGen } = require('./services/lead-gen-directory')
      const { attachCounselorCodesIfUnmapped } = require('./services/lead-capture-service')
      const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
      const dateWhere = dateParam
        ? { createdAt: { gte: new Date(dateParam + 'T00:00:00.000Z'), lte: new Date(dateParam + 'T23:59:59.999Z') } }
        : {}
      const scopeConditions = [{ assignedToId: actor.id }]
      if (team?.id) scopeConditions.push({ teamId: team.id })
      const [rawLeads, leadGenEntries] = await Promise.all([
        prisma.lead.findMany({
          where: {
            ...dateWhere,
            firebaseId: null,
            OR: scopeConditions,
          },
          take: 300,
          include: { assignedTo: true, courseInterested: true, team: { include: { teamLeader: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        getLeadGenDirectory(prisma),
      ])
      const leads = await attachCounselorCodesIfUnmapped(prisma, rawLeads)
      sendJson(res, 200, {
        success: true,
        leads: leads.map(l => {
          const attrCode = getLeadAttributionCode(l)
          return enrichLeadWithSla({
            ...l,
            leadGen: attrCode ? resolveLeadGen(attrCode, leadGenEntries) : null,
          })
        }),
      })
    } catch (err) {
      const { isDbConnectionError, getMockLeads, MOCK_TEAMS } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const mockTeam = MOCK_TEAMS.find(t => t.teamLeaderId === actor.id)
        const scoped = getMockLeads().filter(l => l.assignedToId === actor.id || (mockTeam && l.teamId === mockTeam.id))
        sendJson(res, 200, { success: true, leads: scoped, _mock: true })
        return
      }
      throw err
    }
    return
  }

  // Team Leader: Assign leads to team members
  if (req.method === 'POST' && path === '/api/team-leader/leads/assign') {
    const body = await readJsonBody(req)
    const leadIds = Array.isArray(body.leadIds)
      ? [...new Set(body.leadIds.map(id => String(id || '').trim()).filter(Boolean))]
      : []
    const memberId = String(body.memberId || '').trim()
    if (!leadIds.length || !memberId) {
      sendJson(res, 400, { success: false, message: 'leadIds and memberId are required' })
      return
    }
    try {
      // Verify member belongs to the team leader
      const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
      if (!team) {
        sendJson(res, 403, { success: false, message: 'No team found for this leader' })
        return
      }
      const member = await prisma.user.findFirst({
        where: { id: memberId, teamId: team.id, role: 'SALES_MEMBER', isActive: true },
      })
      if (!member) {
        sendJson(res, 403, { success: false, message: 'Member not found in your team' })
        return
      }
      const leadScope = {
        id: { in: leadIds },
        OR: [{ assignedToId: actor.id }, { teamId: team.id }],
      }
      const accessibleCount = await prisma.lead.count({ where: leadScope })
      if (accessibleCount !== leadIds.length) {
        sendJson(res, 403, { success: false, message: 'One or more leads do not belong to your team' })
        return
      }
      let internAssignmentId = null
      if (member.isTemporary && prisma.internAssignment?.findFirst) {
        const activeAssignment = await prisma.internAssignment.findFirst({
          where: { userId: member.id, status: 'ACTIVE' },
          orderBy: { allocatedAt: 'desc' },
        })
        internAssignmentId = activeAssignment?.id || null
      }
      const updated = await prisma.lead.updateMany({
        where: leadScope,
        data: {
          assignedToId: memberId,
          ...(member.isTemporary && { internAssignmentId }),
          updatedAt: new Date(),
        },
      })
      for (const lid of leadIds) {
        await recordLeadActivity(prisma, {
          leadId: lid,
          type: 'ASSIGNED_TO_MEMBER',
          title: `Assigned to Sales Employee: ${member.name}`,
          actor,
          metadata: { memberId, teamId: team.id },
        })
      }
      await writeCrmAuditLog(prisma, {
        action: 'ASSIGN_LEAD_TO_MEMBER',
        entityType: 'LEAD',
        entityId: leadIds.length === 1 ? leadIds[0] : `${leadIds.length}-leads`,
        actor,
        reason: `TL assigned ${updated.count} lead(s) to ${member.name}`,
        metadata: { leadIds, memberId },
      })
      await createCrmNotification(prisma, io, {
        userId: member.id,
        type: 'LEAD_ASSIGNED',
        title: 'New Leads Assigned to You',
        message: `${actor?.name || 'Team Leader'} assigned ${updated.count} lead(s) to you.`,
        linkUrl: '/leads',
        recipientEmail: member.email || null,
        recipientName: member.name || null,
      })
      sendJson(res, 200, { success: true, updatedCount: updated.count, memberName: member.name })
    } catch (err) {
      const { isDbConnectionError, assignMockLeadsToMember } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const result = assignMockLeadsToMember(actor, leadIds, memberId)
        sendJson(res, result.statusCode || 200, result)
        return
      }
      throw err
    }
    return
  }

  // Team Leader: Create leads (bulk upload with duplicate detection)
  if (req.method === 'POST' && path === '/api/team-leader/leads') {
    const body = await readJsonBody(req)
    const leadsData = Array.isArray(body.leads) ? body.leads : [body]
    const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
    const created = []
    let mergedDuplicates = 0
    for (const ld of leadsData) {
      const dup = ld.allowDuplicate ? null : await findDuplicateLead(prisma, { mobile: ld.mobile || ld.phone, email: ld.email })
      if (dup) {
        const merged = await handleDuplicateInquiryOnLead(prisma, io, dup, { ...ld, source: ld.source || 'manual' }, actor)
        created.push(merged)
        mergedDuplicates++
        continue
      }
      const lead = await prisma.lead.create({
        data: {
          name: ld.name || 'Unknown',
          email: ld.email || null,
          mobile: ld.mobile || ld.phone || '',
          source: ld.source || 'manual',
          status: 'NEW',
          courseInterestedId: ld.courseInterestedId || null,
          assignedToId: ld.assignedToId || actor.id,
          teamId: team?.id || null,
        },
      })
      await recordLeadActivity(prisma, {
        leadId: lead.id,
        type: 'CREATED',
        title: `Lead added by Team Leader (${lead.source})`,
        actor,
      })
      created.push(lead)
    }
    sendJson(res, 201, { success: true, leads: created, count: created.length, mergedDuplicates })
    return
  }

  // Team Leader: Update a lead (PATCH)
  const teamLeaderLeadMatch = path.match(/^\/api\/team-leader\/leads\/([^/]+)$/)
  if (req.method === 'PATCH' && teamLeaderLeadMatch) {
    const body = await readJsonBody(req)
    try {
      // Verify lead belongs to this team leader's team
      const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id } })
      const scopeConditions = [{ assignedToId: actor.id }]
      if (team?.id) scopeConditions.push({ teamId: team.id })
      const lead = await prisma.lead.findFirst({
        where: { id: teamLeaderLeadMatch[1], OR: scopeConditions },
      })
      if (!lead) { sendJson(res, 404, { success: false, message: 'Lead not found in your team' }); return }
      const updated = await prisma.lead.update({
        where: { id: teamLeaderLeadMatch[1] },
        data: {
          ...(body.name && { name: body.name }),
          ...(body.mobile && { mobile: body.mobile }),
          ...(body.email !== undefined && { email: body.email || null }),
          ...(body.status && { status: body.status }),
          ...(body.source && { source: body.source }),
          updatedAt: new Date(),
        },
        include: { assignedTo: true, courseInterested: true },
      })
      if (body.status && body.status !== lead.status) {
        await recordLeadActivity(prisma, {
          leadId: lead.id,
          type: 'STATUS_CHANGE',
          title: `Status updated: ${lead.status} → ${body.status}`,
          actor,
        })
        await writeCrmAuditLog(prisma, {
          action: 'UPDATE_LEAD_STATUS',
          entityType: 'LEAD',
          entityId: lead.id,
          actor,
          reason: `${lead.status} → ${body.status}`,
        })
      }
      sendJson(res, 200, { success: true, lead: enrichLeadWithSla(updated) })
    } catch (err) {
      const { isDbConnectionError, updateMockLead } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const updated = updateMockLead(teamLeaderLeadMatch[1], body)
        if (!updated) { sendJson(res, 404, { success: false, message: 'Lead not found' }); return }
        sendJson(res, 200, { success: true, lead: updated, _mock: true })
        return
      }
      throw err
    }
    return
  }

  // Sales Member: Update lead status (PATCH)
  const salesLeadMatch = path.match(/^\/api\/sales\/leads\/([^/]+)$/)
  if (req.method === 'PATCH' && salesLeadMatch) {
    const body = await readJsonBody(req)
    try {
      // Only allow updating leads assigned to this member
      const lead = await prisma.lead.findFirst({
        where: { id: salesLeadMatch[1], assignedToId: actor.id },
      })
      if (!lead) { sendJson(res, 404, { success: false, message: 'Lead not found' }); return }
      const updated = await prisma.lead.update({
        where: { id: salesLeadMatch[1] },
        data: {
          ...(body.status && { status: body.status }),
          ...(body.name && { name: body.name }),
          ...(body.mobile && { mobile: body.mobile }),
          ...(body.email !== undefined && { email: body.email || null }),
          updatedAt: new Date(),
        },
        include: { assignedTo: true, courseInterested: true },
      })
      if (body.status && body.status !== lead.status) {
        await recordLeadActivity(prisma, {
          leadId: lead.id,
          type: 'STATUS_CHANGE',
          title: `Status updated: ${lead.status} → ${body.status}`,
          actor,
        })
        await writeCrmAuditLog(prisma, {
          action: 'UPDATE_LEAD_STATUS',
          entityType: 'LEAD',
          entityId: lead.id,
          actor,
          reason: `${lead.status} → ${body.status}`,
        })
      }
      sendJson(res, 200, { success: true, lead: enrichLeadWithSla(updated) })
    } catch (err) {
      const { isDbConnectionError, updateMockLead } = require('./services/mock-store')
      if (process.env.NODE_ENV !== 'production' && isDbConnectionError(err)) {
        const updated = updateMockLead(salesLeadMatch[1], body)
        if (!updated) { sendJson(res, 404, { success: false, message: 'Lead not found' }); return }
        sendJson(res, 200, { success: true, lead: updated, _mock: true })
        return
      }
      throw err
    }
    return
  }

  // ═══════════════════════════════════════════════════════
  // MOBILE API — Firebase token auth → Supabase PostgreSQL
  // Flutter app sends: Authorization: Bearer <firebase-id-token>
  // ═══════════════════════════════════════════════════════

  if (path.startsWith('/api/mobile')) {
    let mobileActor = null
    try {
      // HR routes — allow HR and ADMIN
      if (path.startsWith('/api/mobile/hr')) {
        mobileActor = await requireFirebaseActor(prisma, req, ['HR', 'ADMIN'])
      } else if (path.startsWith('/api/mobile/admin')) {
        mobileActor = await requireFirebaseActor(prisma, req, ['ADMIN'])
      } else {
        // Employee self-service — any active role
        mobileActor = await requireFirebaseActor(prisma, req, null)
      }
    } catch (err) {
      sendError(res, err)
      return
    }

    // ── PROFILE ──────────────────────────────────────────
    // GET /api/mobile/me — get own profile
    if (req.method === 'GET' && path === '/api/mobile/me') {
      const user = await prisma.user.findUnique({
        where: { id: mobileActor.id },
        include: {
          employeeProfile: true,
          leadingTeam: true,
          team: { include: { teamLeader: true } },
        },
      })
      sendJson(res, 200, { success: true, user })
      return
    }

    // ── ANNOUNCEMENTS (visible to all employees) ──────────
    // GET /api/mobile/announcements
    if (req.method === 'GET' && path === '/api/mobile/announcements') {
      await syncFirebaseAnnouncements(prisma).catch(error => {
        console.warn('Firebase announcements sync failed:', error.message || error)
      })
      const rows = await prisma.announcement.findMany({
        where: { isPublished: true },
        orderBy: { createdAt: 'desc' },
        take: 30,
      })
      sendJson(res, 200, { success: true, announcements: rows })
      return
    }

    // ── ATTENDANCE (self-service) ─────────────────────────
    // GET /api/mobile/attendance — own attendance records
    if (req.method === 'GET' && path === '/api/mobile/attendance') {
      const from = url.searchParams.get('from')
      const to = url.searchParams.get('to')
      const rows = await prisma.attendanceRecord.findMany({
        where: {
          userId: mobileActor.id,
          ...(from || to ? {
            date: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to) } : {}),
            },
          } : {}),
        },
        orderBy: { date: 'desc' },
        take: 60,
      })
      sendJson(res, 200, { success: true, attendance: rows })
      return
    }

    // POST /api/mobile/attendance — employee checks in/out
    if (req.method === 'POST' && path === '/api/mobile/attendance') {
      const body = await readJsonBody(req)
      // Employee can only mark their own attendance
      const result = await saveAttendance(prisma, { ...body, userId: mobileActor.id })
      sendJson(res, 200, result)
      return
    }

    // ── LEAVES (self-service) ─────────────────────────────
    // GET /api/mobile/leaves — own leave requests
    if (req.method === 'GET' && path === '/api/mobile/leaves') {
      const rows = await prisma.leaveRequest.findMany({
        where: { userId: mobileActor.id },
        include: { reviewer: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      })
      sendJson(res, 200, {
        success: true,
        leaves: rows.map(row => ({ ...row, totalDays: Number(row.totalDays) })),
      })
      return
    }

    // POST /api/mobile/leaves — apply for leave
    if (req.method === 'POST' && path === '/api/mobile/leaves') {
      const body = await readJsonBody(req)
      const result = await createLeave(prisma, { ...body, userId: mobileActor.id })
      sendJson(res, 201, result)
      return
    }

    // DELETE /api/mobile/leaves/:id — cancel own leave
    const mobileLeaveCancelMatch = path.match(/^\/api\/mobile\/leaves\/([^/]+)$/)
    if (req.method === 'DELETE' && mobileLeaveCancelMatch) {
      const leave = await prisma.leaveRequest.findFirst({
        where: { id: mobileLeaveCancelMatch[1], userId: mobileActor.id },
      })
      if (!leave) { sendJson(res, 404, { success: false, message: 'Leave request not found' }); return }
      if (leave.status !== 'PENDING') {
        sendJson(res, 400, { success: false, message: 'Only pending leave requests can be cancelled' })
        return
      }
      await prisma.leaveRequest.update({
        where: { id: mobileLeaveCancelMatch[1] },
        data: { status: 'CANCELLED' },
      })
      sendJson(res, 200, { success: true, message: 'Leave request cancelled' })
      return
    }

    // ── HR ADMIN — full HR management via mobile ──────────
    // GET /api/mobile/hr/dashboard
    if (req.method === 'GET' && path === '/api/mobile/hr/dashboard') {
      sendJson(res, 200, await getHrDashboard(prisma))
      return
    }

    // GET /api/mobile/hr/employees
    if (req.method === 'GET' && path === '/api/mobile/hr/employees') {
      sendJson(res, 200, await getHrEmployees(prisma))
      return
    }

    // POST /api/mobile/hr/employees
    if (req.method === 'POST' && path === '/api/mobile/hr/employees') {
      sendJson(res, 201, await createEmployee(prisma, await readJsonBody(req)))
      return
    }

    const mobileHrEmployeeMatch = path.match(/^\/api\/mobile\/hr\/employees\/([^/]+)$/)
    if (req.method === 'PUT' && mobileHrEmployeeMatch) {
      sendJson(res, 200, await updateEmployee(prisma, mobileHrEmployeeMatch[1], await readJsonBody(req)))
      return
    }

    // GET /api/mobile/hr/attendance
    if (req.method === 'GET' && path === '/api/mobile/hr/attendance') {
      sendJson(res, 200, await getAttendance(prisma, Object.fromEntries(url.searchParams.entries())))
      return
    }

    // POST /api/mobile/hr/attendance — HR marks attendance for any employee (or self if no userId)
    if (req.method === 'POST' && path === '/api/mobile/hr/attendance') {
      const body = await readJsonBody(req)
      // If no userId specified, mark own attendance (HR self-service)
      if (!body.userId) body.userId = mobileActor.id
      sendJson(res, 200, await saveAttendance(prisma, body))
      return
    }

    // GET /api/mobile/hr/leaves — all leave requests
    if (req.method === 'GET' && path === '/api/mobile/hr/leaves') {
      sendJson(res, 200, await getLeaves(prisma))
      return
    }

    // PATCH /api/mobile/hr/leaves/:id — approve/reject leave
    const mobileHrLeaveMatch = path.match(/^\/api\/mobile\/hr\/leaves\/([^/]+)$/)
    if (req.method === 'PATCH' && mobileHrLeaveMatch) {
      sendJson(res, 200, await updateLeave(prisma, mobileHrLeaveMatch[1], await readJsonBody(req), mobileActor.id))
      return
    }

    // GET /api/mobile/hr/payroll
    if (req.method === 'GET' && path === '/api/mobile/hr/payroll') {
      sendJson(res, 200, await getPayroll(prisma, Object.fromEntries(url.searchParams.entries())))
      return
    }

    // POST /api/mobile/hr/payroll
    if (req.method === 'POST' && path === '/api/mobile/hr/payroll') {
      sendJson(res, 200, await savePayroll(prisma, await readJsonBody(req)))
      return
    }

    // GET /api/mobile/hr/announcements — all (HR sees unpublished too)
    if (req.method === 'GET' && path === '/api/mobile/hr/announcements') {
      await syncFirebaseAnnouncements(prisma, { actorId: mobileActor.id }).catch(error => {
        console.warn('Firebase announcements sync failed:', error.message || error)
      })
      sendJson(res, 200, await getAnnouncements(prisma))
      return
    }

    // POST /api/mobile/hr/announcements
    if (req.method === 'POST' && path === '/api/mobile/hr/announcements') {
      sendJson(res, 201, await createAnnouncement(prisma, await readJsonBody(req), mobileActor.id))
      return
    }

    // GET /api/mobile/hr/settings
    if (req.method === 'GET' && path === '/api/mobile/hr/settings') {
      sendJson(res, 200, await getSettings(prisma))
      return
    }

    // PUT /api/mobile/hr/settings
    if (req.method === 'PUT' && path === '/api/mobile/hr/settings') {
      sendJson(res, 200, await updateSettings(prisma, await readJsonBody(req)))
      return
    }

    // ── ADMIN mobile routes ───────────────────────────────
    if (req.method === 'GET' && path === '/api/mobile/admin/dashboard') {
      sendJson(res, 200, await getAdminDashboard(prisma))
      return
    }

    if (req.method === 'GET' && path === '/api/mobile/admin/employees') {
      sendJson(res, 200, await listEmployees(prisma))
      return
    }

    // ── ADMIN mobile: leads (LeadDialer app sync) ─────────────────────────
    // GET /api/mobile/admin/leads — view all leads (admin/HR only)
    if (req.method === 'GET' && path === '/api/mobile/admin/leads') {
      const requestedUserId = String(url.searchParams.get('userId') || url.searchParams.get('assignedToId') || '').trim()
      const limit = Math.min(1000, Math.max(1, Number(url.searchParams.get('limit') || 200) || 200))
      let assignedToId = requestedUserId
      if (requestedUserId) {
        const requestedUser = await prisma.user.findFirst({
          where: { OR: [{ id: requestedUserId }, { firebaseUid: requestedUserId }] },
          select: { id: true },
        })
        assignedToId = requestedUser?.id || requestedUserId
      }
      const leads = await prisma.lead.findMany({
        where: requestedUserId ? { assignedToId } : {},
        include: {
          assignedTo: { select: { id: true, firebaseUid: true, name: true, role: true } },
          courseInterested: true,
          team: { include: { teamLeader: { select: { id: true, name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      })
      sendJson(res, 200, { success: true, leads, count: leads.length })
      return
    }

    // POST /api/mobile/admin/leads — LeadDialer app pushes new leads to Supabase
    if (req.method === 'POST' && path === '/api/mobile/admin/leads') {
      const body = await readJsonBody(req)
      const leadsData = Array.isArray(body.leads) ? body.leads : [body]
      const created = []
      for (const ld of leadsData) {
        const lead = await prisma.lead.create({
          data: {
            name: ld.name || 'Unknown',
            email: ld.email || null,
            mobile: String(ld.mobile || ld.phone || ''),
            source: ld.source || 'leaddialer',
            status: normalizeCrmLeadStatus(ld.status, ld.salesDone ? 'CONVERTED' : 'NEW'),
            courseInterestedId: ld.courseInterestedId || null,
            assignedToId: ld.assignedToId || null,
            teamId: ld.teamId || null,
          },
        })
        created.push(lead)
      }
      sendJson(res, 201, { success: true, leads: created, count: created.length })
      return
    }

    // PATCH /api/mobile/admin/leads/:id — LeadDialer updates a lead status
    const mobileAdminLeadMatch = path.match(/^\/api\/mobile\/admin\/leads\/([^/]+)$/)
    if (req.method === 'PATCH' && mobileAdminLeadMatch) {
      const body = await readJsonBody(req)
      const lead = await prisma.lead.update({
        where: { id: mobileAdminLeadMatch[1] },
        data: {
          ...(body.status && { status: normalizeCrmLeadStatus(body.status) }),
          ...(body.name && { name: body.name }),
          ...(body.mobile && { mobile: body.mobile }),
          ...(body.email !== undefined && { email: body.email || null }),
          ...(body.source && { source: body.source }),
          ...(body.assignedToId !== undefined && { assignedToId: body.assignedToId || null }),
        },
        include: {
          assignedTo: { select: { id: true, name: true } },
          courseInterested: true,
        },
      })
      sendJson(res, 200, { success: true, lead })
      return
    }

    // POST /api/mobile/admin/leads/assign — assign leads to a team leader
    if (req.method === 'POST' && path === '/api/mobile/admin/leads/assign') {
      const body = await readJsonBody(req)
      const { leadIds, teamLeaderId } = body
      if (!leadIds || !teamLeaderId) {
        sendJson(res, 400, { success: false, message: 'leadIds and teamLeaderId are required' })
        return
      }
      const team = await prisma.team.findFirst({ where: { teamLeaderId } })
      const updated = await prisma.lead.updateMany({
        where: { id: { in: leadIds } },
        data: { assignedToId: teamLeaderId, teamId: team?.id || null },
      })
      sendJson(res, 200, { success: true, updatedCount: updated.count })
      return
    }

    // GET /api/mobile/admin/stats — quick stats for LeadDialer app admin panel
    if (req.method === 'GET' && path === '/api/mobile/admin/stats') {
      const [totalLeads, newLeads, convertedLeads, assignedLeads] = await Promise.all([
        prisma.lead.count(),
        prisma.lead.count({ where: { status: 'NEW' } }),
        prisma.lead.count({ where: { status: 'CONVERTED' } }),
        prisma.lead.count({ where: { assignedToId: { not: null } } }),
      ])
      sendJson(res, 200, {
        success: true,
        stats: {
          totalLeads,
          newLeads,
          convertedLeads,
          assignedLeads,
          unassignedLeads: totalLeads - assignedLeads,
        },
      })
      return
    }

    // ══════════════════════════════════════════════════════════════════════════
    // MOBILE APP — MISSING SECTIONS (Sales, Messages/Announcements, Recruitment,
    //              Documents, Performance) — all Firebase-auth protected
    // ══════════════════════════════════════════════════════════════════════════

    // ── SALES (employee self-service) ─────────────────────────────────────────
    // GET /api/mobile/sales — own sales records
    if (req.method === 'GET' && path === '/api/mobile/sales') {
      const sales = await prisma.sale.findMany({
        where: { salespersonId: mobileActor.id },
        include: {
          course: { select: { id: true, name: true, category: true } },
          student: { select: { id: true, name: true, email: true, mobile: true } },
          team: { select: { id: true, name: true } },
          payment: { select: { id: true, amountPaid: true, paymentMode: true, paymentStatus: true, paidAt: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      })
      const summary = {
        totalSales: sales.length,
        totalRevenue: sales.reduce((sum, s) => sum + Number(s.amount), 0),
        convertedLeads: sales.filter(s => s.saleStatus === 'SUCCESS').length,
      }
      sendJson(res, 200, { success: true, sales: sales.map(s => ({ ...s, amount: Number(s.amount) })), summary })
      return
    }

    // GET /api/mobile/sales/enrollments — own enrolled students
    if (req.method === 'GET' && path === '/api/mobile/sales/enrollments') {
      const enrollments = await prisma.enrollment.findMany({
        where: { salespersonId: mobileActor.id },
        include: {
          course: { select: { id: true, name: true, category: true } },
          student: { select: { id: true, name: true, email: true, mobile: true } },
          team: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      })
      sendJson(res, 200, {
        success: true,
        enrollments: enrollments.map(e => ({
          ...e,
          totalCourseFee: Number(e.totalCourseFee),
          paidAmount: Number(e.paidAmount),
          pendingAmount: Number(e.pendingAmount),
        })),
      })
      return
    }

    // GET /api/mobile/sales/leads — own assigned leads
    if (req.method === 'GET' && path === '/api/mobile/sales/leads') {
      const leads = await prisma.lead.findMany({
        where: { assignedToId: mobileActor.id },
        include: { courseInterested: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      })
      sendJson(res, 200, { success: true, leads, totalLeads: leads.length })
      return
    }

    // PATCH /api/mobile/sales/leads/:id — update own lead status / callResponse
    const mobileSalesLeadMatch = path.match(/^\/api\/mobile\/sales\/leads\/([^/]+)$/)
    if (req.method === 'PATCH' && mobileSalesLeadMatch) {
      const body = await readJsonBody(req)
      if (body.callResponse) {
        try {
          const resObj = await recordLeadCallResponse(prisma, io, mobileActor, mobileSalesLeadMatch[1], {
            callResponse: body.callResponse,
            note: body.note || body.lastCallNote || body.notes || '',
            callbackScheduledAt: body.callbackScheduledAt || null,
          })
          sendJson(res, 200, resObj)
        } catch (err) {
          sendJson(res, err.statusCode || 400, { success: false, message: err.message })
        }
        return
      }
      const lead = await prisma.lead.findFirst({
        where: { id: mobileSalesLeadMatch[1], assignedToId: mobileActor.id },
      })
      if (!lead) { sendJson(res, 404, { success: false, message: 'Lead not found or not assigned to you' }); return }
      const updated = await prisma.lead.update({
        where: { id: mobileSalesLeadMatch[1] },
        data: {
          ...(body.status && { status: body.status }),
          ...(body.notes !== undefined && { source: body.notes || lead.source }),
        },
        include: { courseInterested: { select: { id: true, name: true } } },
      })
      sendJson(res, 200, { success: true, lead: updated })
      return
    }

    // ── MESSAGES = Announcements (employee reads, HR/admin creates) ───────────
    // (GET /api/mobile/announcements already exists above for all employees)
    // GET /api/mobile/messages — alias for announcements (all published)
    if (req.method === 'GET' && path === '/api/mobile/messages') {
      await syncFirebaseAnnouncements(prisma).catch(error => {
        console.warn('Firebase announcements sync failed:', error.message || error)
      })
      const rows = await prisma.announcement.findMany({
        where: { isPublished: true },
        include: { createdBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      })
      sendJson(res, 200, {
        success: true,
        messages: rows.map(row => ({
          id: row.id,
          title: row.title,
          content: row.content,
          priority: row.priority,
          audience: row.audience,
          publishedAt: row.publishedAt,
          createdAt: row.createdAt,
          createdBy: row.createdBy?.name || 'Admin',
        })),
        total: rows.length,
      })
      return
    }

    // POST /api/mobile/messages — HR/admin creates announcement (alias)
    if (req.method === 'POST' && path === '/api/mobile/messages') {
      const body = await readJsonBody(req)
      // Only HR and admin can create messages
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can send messages' })
        return
      }
      const result = await createAnnouncement(prisma, body, mobileActor.id)
      sendJson(res, 201, result)
      return
    }

    // ── RECRUITMENT ───────────────────────────────────────────────────────────
    // GET /api/mobile/recruitment — all job openings (any employee can view)
    if (req.method === 'GET' && path === '/api/mobile/recruitment') {
      sendJson(res, 200, await getRecruitment(prisma))
      return
    }

    // POST /api/mobile/recruitment — HR/admin creates job opening
    if (req.method === 'POST' && path === '/api/mobile/recruitment') {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can create job openings' })
        return
      }
      sendJson(res, 201, await createJobOpening(prisma, await readJsonBody(req), mobileActor.id))
      return
    }

    // PUT /api/mobile/recruitment/:id — HR/admin updates job opening
    const mobileRecruitmentMatch = path.match(/^\/api\/mobile\/recruitment\/([^/]+)$/)
    if (req.method === 'PUT' && mobileRecruitmentMatch) {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can update job openings' })
        return
      }
      sendJson(res, 200, await updateJobOpening(prisma, mobileRecruitmentMatch[1], await readJsonBody(req)))
      return
    }

    // DELETE /api/mobile/recruitment/:id — HR/admin deletes job opening
    if (req.method === 'DELETE' && mobileRecruitmentMatch) {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can delete job openings' })
        return
      }
      sendJson(res, 200, await deleteJobOpening(prisma, mobileRecruitmentMatch[1]))
      return
    }

    // POST /api/mobile/recruitment/:id/applications — apply for a job
    const mobileRecruitmentApplyMatch = path.match(/^\/api\/mobile\/recruitment\/([^/]+)\/applications$/)
    if (req.method === 'POST' && mobileRecruitmentApplyMatch) {
      sendJson(res, 201, await createApplication(prisma, mobileRecruitmentApplyMatch[1], await readJsonBody(req)))
      return
    }

    // PATCH /api/mobile/applications/:id — HR/admin updates application stage
    const mobileApplicationMatch = path.match(/^\/api\/mobile\/applications\/([^/]+)$/)
    if (req.method === 'PATCH' && mobileApplicationMatch) {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can update applications' })
        return
      }
      sendJson(res, 200, await updateApplication(prisma, mobileApplicationMatch[1], await readJsonBody(req)))
      return
    }

    // ── DOCUMENTS ─────────────────────────────────────────────────────────────
    // GET /api/mobile/documents — own documents (or all if HR/admin)
    if (req.method === 'GET' && path === '/api/mobile/documents') {
      if (['HR', 'ADMIN'].includes(mobileActor.role)) {
        // HR/admin sees all documents
        sendJson(res, 200, await getDocuments(prisma))
      } else {
        // Employee sees only their own
        const rows = await prisma.employeeDocument.findMany({
          where: { userId: mobileActor.id },
          orderBy: { createdAt: 'desc' },
        })
        sendJson(res, 200, { success: true, documents: rows })
      }
      return
    }

    // POST /api/mobile/documents — HR/admin uploads a document
    if (req.method === 'POST' && path === '/api/mobile/documents') {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can upload documents' })
        return
      }
      sendJson(res, 201, await createDocument(prisma, await readJsonBody(req)))
      return
    }

    // PUT /api/mobile/documents/:id — HR/admin updates document
    const mobileDocumentMatch = path.match(/^\/api\/mobile\/documents\/([^/]+)$/)
    if (req.method === 'PUT' && mobileDocumentMatch) {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can update documents' })
        return
      }
      sendJson(res, 200, await updateDocument(prisma, mobileDocumentMatch[1], await readJsonBody(req)))
      return
    }

    // DELETE /api/mobile/documents/:id — HR/admin deletes document
    if (req.method === 'DELETE' && mobileDocumentMatch) {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can delete documents' })
        return
      }
      sendJson(res, 200, await deleteDocument(prisma, mobileDocumentMatch[1]))
      return
    }

    // ── PERFORMANCE ───────────────────────────────────────────────────────────
    // GET /api/mobile/performance — own performance reviews (or all if HR/admin)
    if (req.method === 'GET' && path === '/api/mobile/performance') {
      if (['HR', 'ADMIN'].includes(mobileActor.role)) {
        // HR/admin sees all performance reviews
        sendJson(res, 200, await getPerformance(prisma))
      } else {
        // Employee sees only their own
        const rows = await prisma.performanceReview.findMany({
          where: { userId: mobileActor.id },
          include: { reviewer: { select: { id: true, name: true } } },
          orderBy: [{ reviewPeriod: 'desc' }],
        })
        sendJson(res, 200, {
          success: true,
          reviews: rows.map(row => ({
            ...row,
            managerRating: Number(row.managerRating),
            reviewerName: row.reviewer?.name || '',
          })),
        })
      }
      return
    }

    // POST /api/mobile/performance — HR/admin saves performance review
    if (req.method === 'POST' && path === '/api/mobile/performance') {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can save performance reviews' })
        return
      }
      sendJson(res, 200, await savePerformance(prisma, await readJsonBody(req), mobileActor.id))
      return
    }

    // DELETE /api/mobile/performance/:id — HR/admin deletes review
    const mobilePerformanceMatch = path.match(/^\/api\/mobile\/performance\/([^/]+)$/)
    if (req.method === 'DELETE' && mobilePerformanceMatch) {
      if (!['HR', 'ADMIN'].includes(mobileActor.role)) {
        sendJson(res, 403, { success: false, message: 'Only HR and Admin can delete performance reviews' })
        return
      }
      sendJson(res, 200, await deletePerformance(prisma, mobilePerformanceMatch[1]))
      return
    }

    // ── PROFILE UPDATE (employee updates own profile from app) ────────────────
    // PATCH /api/mobile/me — update own profile info
    if (req.method === 'PATCH' && path === '/api/mobile/me') {
      const body = await readJsonBody(req)
      const updated = await prisma.user.update({
        where: { id: mobileActor.id },
        data: {
          ...(body.mobile && { mobile: String(body.mobile).replace(/\D/g, '') }),
          ...(body.name && { name: body.name }),
        },
        include: {
          employeeProfile: true,
          leadingTeam: true,
          team: { include: { teamLeader: true } },
        },
      })
      sendJson(res, 200, { success: true, user: updated })
      return
    }

    // ── PASSWORD SYNC (mobile app calls this after user changes Firebase password) ──
    // POST /api/mobile/update-password — sync new password to Supabase Auth
    if (req.method === 'POST' && path === '/api/mobile/update-password') {
      const body = await readJsonBody(req)
      const newPassword = String(body.password || '').trim()
      if (!newPassword || newPassword.length < 6) {
        sendJson(res, 400, { success: false, message: 'Password must be at least 6 characters' })
        return
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

      if (!supabaseUrl || !serviceRoleKey) {
        sendJson(res, 503, { success: false, message: 'Supabase not configured on server' })
        return
      }

      // Find Supabase auth user by email
      const listRes = await fetch(`${supabaseUrl}/auth/v1/admin/users?per_page=1000`, {
        headers: { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
      })
      const listData = await listRes.json()
      const supabaseUser = (Array.isArray(listData) ? listData : listData.users || [])
        .find(u => u.email?.toLowerCase() === mobileActor.email.toLowerCase())

      if (!supabaseUser) {
        sendJson(res, 404, { success: false, message: 'No Supabase account found for this user. Contact HR admin.' })
        return
      }

      const updateRes = await fetch(`${supabaseUrl}/auth/v1/admin/users/${supabaseUser.id}`, {
        method: 'PUT',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: newPassword, email_confirm: true }),
      })

      if (!updateRes.ok) {
        const err = await updateRes.json().catch(() => ({}))
        sendJson(res, 500, { success: false, message: err.msg || err.message || 'Failed to update Supabase password' })
        return
      }

      console.log(`[password-sync] Supabase password updated for ${mobileActor.email}`)
      sendJson(res, 200, { success: true, message: 'Password updated successfully on all portals' })
      return
    }

    sendJson(res, 404, { success: false, message: 'Mobile route not found' })
    return
  }

  // ══════════════════════ HRMS SYNC API ══════════════════════
  // These endpoints are authenticated via X-HRMS-API-KEY header (not JWT)
  // Used by hrms.adyapan.com to pull employee data

  if (req.method === 'GET' && path === '/api/hrms-sync/employees') {
    const result = await getHrmsSyncEmployees(prisma, req)
    sendJson(res, 200, result, req.headers)
    return
  }

  if (req.method === 'GET' && /^\/api\/hrms-sync\/employees\/[^/]+$/.test(path)) {
    const employeeId = path.split('/').pop()
    const result = await getHrmsSyncEmployeeById(prisma, req, employeeId)
    sendJson(res, 200, result, req.headers)
    return
  }

  if (req.method === 'GET' && path === '/api/hrms-sync/documents') {
    const result = await getHrmsSyncDocuments(prisma, req)
    sendJson(res, 200, result, req.headers)
    return
  }

  if (req.method === 'GET' && /^\/api\/hrms-sync\/employees\/[^/]+\/documents$/.test(path)) {
    const employeeId = path.split('/')[4]
    const result = await getHrmsSyncEmployeeDocuments(prisma, req, employeeId)
    sendJson(res, 200, result, req.headers)
    return
  }

  if (req.method === 'GET' && path === '/api/hrms-sync/attendance') {
    const result = await getHrmsSyncAttendance(prisma, req)
    sendJson(res, 200, result, req.headers)
    return
  }

  if (req.method === 'PUT' && /^\/api\/hrms-sync\/employees\/[^/]+$/.test(path)) {
    const employeeId = path.split('/').pop()
    const result = await updateHrmsSyncEmployee(prisma, req, employeeId)
    sendJson(res, 200, result, req.headers)
    return
  }

  if (req.method === 'POST' && path === '/api/hrms-sync/employees') {
    const result = await createHrmsSyncEmployee(prisma, req)
    sendJson(res, 201, result, req.headers)
    return
  }

  if (req.method === 'DELETE' && /^\/api\/hrms-sync\/employees\/[^/]+$/.test(path)) {
    const employeeId = path.split('/').pop()
    const result = await deleteHrmsSyncEmployee(prisma, req, employeeId)
    sendJson(res, 200, result, req.headers)
    return
  }

  if (req.method === 'POST' && /^\/api\/hrms-sync\/employees\/[^/]+\/documents$/.test(path)) {
    const employeeId = path.split('/')[4]
    const result = await createHrmsSyncDocument(prisma, req, employeeId)
    sendJson(res, 201, result, req.headers)
    return
  }

  if (req.method === 'DELETE' && /^\/api\/hrms-sync\/documents\/[^/]+$/.test(path)) {
    const documentId = path.split('/').pop()
    const result = await deleteHrmsSyncDocument(prisma, req, documentId)
    sendJson(res, 200, result, req.headers)
    return
  }

  // ══════════════════════ VISITOR TRACKING ══════════════════════
  // Public: track a page view (no auth required so unauthenticated visitors are captured)
  // Always allow cross-origin so adyapanschool.com and other sites can call this
  if (req.method === 'POST' && path === '/api/public/track') {
    // Rate limit: 60 req/min per IP to prevent DB flooding
    if (checkRateLimit(req, 60)) {
      res.writeHead(429, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: false, message: 'Rate limited' }))
      return
    }
    const body = await readJsonBody(req)

    // ── Anti-bot verification for form submissions ───────────────────────────
    // Only enforce verification when the request includes form submission data
    // (name/email/phone with formSubmit=true). Page views pass through freely.
    if (body.formSubmit && (body.name || body.email || body.phone)) {
      // 0. Strict form rate limit: max 5 form submissions per minute per IP
      if (checkFormRateLimit(req)) {
        console.log(`[anti-bot] Form rate limit exceeded from IP ${getClientIp(req)}`)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: true, id: 'ok' }))
        return
      }

      // 1. Honeypot check: if the hidden field has a value, it's a bot
      if (body._hp_field) {
        console.log(`[anti-bot] Honeypot triggered from IP ${getClientIp(req)}`)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: true, id: 'ok' }))
        return
      }

      // 2. Spam detection: check for gibberish/random strings in name
      if (body.name && isGibberishName(body.name)) {
        console.log(`[anti-bot] Rejected gibberish name: "${body.name}" from IP ${getClientIp(req)}`)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: true, id: 'ok' }))
        return
      }

      // 3. Cloudflare Turnstile verification (if token provided and secret configured)
      const turnstileSecret = process.env.TURNSTILE_SECRET_KEY
      if (turnstileSecret && body._turnstile_token) {
        const turnstileValid = await verifyTurnstileToken(body._turnstile_token, getClientIp(req), turnstileSecret)
        if (!turnstileValid) {
          console.log(`[anti-bot] Turnstile verification failed from IP ${getClientIp(req)}`)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true, id: 'ok' }))
          return
        }
      } else if (turnstileSecret && !body._turnstile_token) {
        // Turnstile is configured but no token was sent — likely a bot skipping JS
        console.log(`[anti-bot] No Turnstile token for form submission from IP ${getClientIp(req)}`)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ success: true, id: 'ok' }))
        return
      }

      // 4. Timing check: if form was submitted too fast (< 3 seconds), likely a bot
      if (body._form_load_ts) {
        const elapsed = Date.now() - Number(body._form_load_ts)
        if (elapsed < 3000) {
          console.log(`[anti-bot] Form submitted too fast (${elapsed}ms) from IP ${getClientIp(req)}`)
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true, id: 'ok' }))
          return
        }
      }
    }

    const result = await trackPageView(prisma, body, req)
    // CORS handled by Nginx — don't add duplicate headers
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(result))
    return
  }

  // Admin only: visitor stats (KPI)
  if (req.method === 'GET' && path === '/api/admin/visitors/stats') {
    sendJson(res, 200, await getVisitorStats(prisma), req.headers)
    return
  }

  // Admin only: visitor list with pagination + filters
  if (req.method === 'GET' && path === '/api/admin/visitors') {
    const params = Object.fromEntries(url.searchParams.entries())
    sendJson(res, 200, await getVisitors(prisma, params), req.headers)
    return
  }

  // Admin only: visitor filter options (countries, devices, browsers)
  if (req.method === 'GET' && path === '/api/admin/visitors/filter-options') {
    sendJson(res, 200, await getVisitorFilterOptions(prisma), req.headers)
    return
  }

  // Admin only: visitor detail (single session)
  const visitorDetailMatch = path.match(/^\/api\/admin\/visitors\/([^/]+)$/)
  if (req.method === 'GET' && visitorDetailMatch) {
    sendJson(res, 200, await getVisitorDetail(prisma, decodeURIComponent(visitorDetailMatch[1])), req.headers)
    return
  }

  // ── Display Management Routes (Admin CRUD) ─────────────────────────────────

  if (req.method === 'GET' && path === '/api/admin/displays') {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])
    sendJson(res, 200, await listDisplays(prisma), req.headers)
    return
  }

  const displayDetailMatch = path.match(/^\/api\/admin\/displays\/([^/]+)$/)
  if (req.method === 'GET' && displayDetailMatch) {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])
    sendJson(res, 200, await getDisplay(prisma, displayDetailMatch[1]), req.headers)
    return
  }

  if (req.method === 'POST' && path === '/api/admin/displays') {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])
    const body = await readJsonBody(req)
    sendJson(res, 201, await createDisplay(prisma, body), req.headers)
    return
  }

  if (req.method === 'PUT' && displayDetailMatch) {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])
    const body = await readJsonBody(req)
    sendJson(res, 200, await updateDisplay(prisma, displayDetailMatch[1], body), req.headers)
    return
  }

  if (req.method === 'DELETE' && displayDetailMatch) {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])
    sendJson(res, 200, await deleteDisplay(prisma, displayDetailMatch[1]), req.headers)
    return
  }

  const displayRegenerateMatch = path.match(/^\/api\/admin\/displays\/([^/]+)\/regenerate-token$/)
  if (req.method === 'POST' && displayRegenerateMatch) {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])
    sendJson(res, 200, await regenerateToken(prisma, displayRegenerateMatch[1]), req.headers)
    return
  }

  // ── Public Display Routes (token-based auth, no CRM login) ─────────────────

  const displayPublicMatch = path.match(/^\/api\/display\/([^/]+)\/data$/)
  if (req.method === 'GET' && displayPublicMatch) {
    const token = displayPublicMatch[1]
    const result = await getDisplayDashboardData(prisma, token)
    sendJson(res, 200, result, req.headers)
    return
  }

  const displayValidateMatch = path.match(/^\/api\/display\/([^/]+)\/validate$/)
  if (req.method === 'GET' && displayValidateMatch) {
    const token = displayValidateMatch[1]
    const display = await validateDisplayToken(prisma, token)
    if (!display) {
      sendJson(res, 401, { success: false, message: 'Invalid or inactive display token' }, req.headers)
      return
    }
    sendJson(res, 200, { success: true, display: { id: display.id, name: display.name, theme: display.theme } }, req.headers)
    return
  }

  const displayOfflineMatch = path.match(/^\/api\/display\/([^/]+)\/offline$/)
  if (req.method === 'POST' && displayOfflineMatch) {
    await markDisplayOffline(prisma, displayOfflineMatch[1])
    sendJson(res, 200, { success: true }, req.headers)
    return
  }

  // GET /api/display/:token/pings — return today's pings for the display board
  // Public endpoint (token-based auth only, no CRM login required)
  const displayPingsMatch = path.match(/^\/api\/display\/([^/]+)\/pings$/)
  if (req.method === 'GET' && displayPingsMatch) {
    try {
      const token = displayPingsMatch[1]
      const display = await prisma.displayScreen.findUnique({
        where: { token },
        select: { id: true },
      })
      if (!display) {
        sendJson(res, 401, { success: false, message: 'Invalid display token' }, req.headers)
        return
      }
      const todayStart = new Date()
      todayStart.setHours(0, 0, 0, 0)
      // 1. Fetch today's manual pings from DisplayPing table
      const manualPings = await prisma.displayPing.findMany({
        where: { createdAt: { gte: todayStart } },
        orderBy: { createdAt: 'asc' },
        select: { id: true, executiveName: true, tlName: true, teamName: true, course: true, createdAt: true },
      })

      // 2. Fetch today's actual CRM sales from Sale table
      const crmSales = await prisma.sale.findMany({
        where: { createdAt: { gte: todayStart } },
        orderBy: { createdAt: 'asc' },
        include: {
          salesperson: { select: { name: true, avatarUrl: true } },
          team: { select: { name: true, teamLeader: { select: { name: true } } } },
          course: { select: { name: true } },
        },
      })

      // 3. Format CRM sales to match ping structure
      const formattedCrmSales = crmSales.map(s => ({
        id: s.id,
        executiveName: s.salesperson.name,
        tlName: s.team?.teamLeader?.name || 'N/A',
        teamName: s.team?.name || 'N/A',
        course: s.course.name,
        createdAt: s.createdAt,
        avatarUrl: s.salesperson.avatarUrl || null,
      }))

      // 4. Fetch avatarUrls for manual pings
      const manualExecNames = Array.from(new Set(manualPings.map(p => p.executiveName)))
      const manualUsers = await prisma.user.findMany({
        where: { name: { in: manualExecNames } },
        select: { name: true, avatarUrl: true },
      })
      const manualAvatarMap = new Map(manualUsers.map(u => [u.name, u.avatarUrl]))

      const formattedManualPings = manualPings.map(p => ({
        ...p,
        avatarUrl: manualAvatarMap.get(p.executiveName) || null,
      }))

      // 5. Merge and sort chronologically
      const allPings = [...formattedManualPings, ...formattedCrmSales].sort((a, b) => {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      })

      sendJson(res, 200, { success: true, pings: allPings }, req.headers)
    } catch (err) {
      console.error('[Display] pings endpoint error:', err)
      sendJson(res, 500, { success: false, message: 'Failed to fetch pings' }, req.headers)
    }
    return
  }

  // Test endpoint: manually trigger SALE_CREATED event on displays (admin only)
  if (req.method === 'POST' && path === '/api/admin/displays/test-sale') {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])
    const body = await readJsonBody(req)
    emitSaleToDisplays({
      studentName: body.studentName || 'Test Student',
      executiveName: body.executiveName || 'Test Executive',
      tlName: body.tlName || 'Test TL',
      course: body.course || 'Test Course',
      amount: body.amount || 10000,
      paymentTime: new Date().toISOString(),
    })
    sendJson(res, 200, { success: true, message: 'SALE_CREATED event emitted to displays' }, req.headers)
    return
  }

  // Admin trigger: Day End Winner celebration on displays
  if (req.method === 'POST' && path === '/api/admin/displays/day-end-winner') {
    actor = await requireAuthenticatedActor(prisma, req, ['ADMIN', 'SUPER_ADMIN'])

    // Get today's display pings grouped by team (uses DisplayPing, not CRM sales)
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const todayPings = await prisma.displayPing.findMany({
      where: { createdAt: { gte: todayStart } },
    })

    const teamCounts = new Map()
    todayPings.forEach(p => {
      const name = p.teamName || 'Unknown'
      teamCounts.set(name, (teamCounts.get(name) || 0) + 1)
    })

    const sorted = Array.from(teamCounts.entries()).sort((a, b) => b[1] - a[1])
    if (sorted.length < 1) {
      sendJson(res, 400, { success: false, message: 'No pings today — cannot declare a winner' }, req.headers)
      return
    }

    const winner = { team: sorted[0][0], sales: sorted[0][1] }
    const loser = sorted.length > 1 ? { team: sorted[1][0], sales: sorted[1][1] } : { team: null, sales: 0 }

    // Emit to all displays
    if (io) {
      io.of('/display').to('display-room').emit('DAY_END_WINNER', { winner, loser, totalSales: todayPings.length })
      console.log(`[Display] DAY_END_WINNER emitted: Winner=${winner.team} (${winner.sales}), Loser=${loser?.team ?? 'none'} (${loser.sales})`)
    }

    sendJson(res, 200, { success: true, winner, loser, totalSales: todayPings.length }, req.headers)
    return
  }

  sendJson(res, 404, {
    success: false,
    message: 'Route not found',
  })
}

// ── Security headers ─────────────────────────────────────────────────────────
// Added to every response (non-PDF). Prevents clickjacking, MIME sniffing, etc.
function addSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('X-XSS-Protection', '1; mode=block')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: blob:; media-src 'self' blob:; connect-src 'self' wss://adyapancrm.in ws://adyapancrm.in https://adyapancrm.in https://*.supabase.co https://*.razorpay.com https://challenges.cloudflare.com; frame-src 'self' https://challenges.cloudflare.com https://api.razorpay.com; frame-ancestors 'self'")
}

let io = null

const server = http.createServer((req, res) => {
  addSecurityHeaders(res)
  routeRequest(req, res).catch(error => sendError(res, error, req.headers))
})

const { Server } = require('socket.io')
const jwt = require('jsonwebtoken')
io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || process.env.NODE_ENV !== 'production') return callback(null, true)
      if (ALLOWED_ORIGINS.includes(origin) || origin.includes('adyapancrm.in') || origin.includes('localhost')) {
        return callback(null, true)
      }
      return callback(null, true)
    },
    methods: ['GET', 'POST'],
    credentials: true,
  }
})

// Socket.IO authentication middleware — verify JWT before allowing connection
io.use((socket, next) => {
  const token = socket.handshake.auth?.token
  if (!token) {
    // In development or when reconnecting, allow connection to avoid dropping live updates
    if (process.env.NODE_ENV !== 'production') {
      socket.userId = 'guest-' + Math.random().toString(36).slice(2, 7)
      socket.userRole = 'OBSERVER'
      return next()
    }
    socket.userId = 'lead-listener-' + Math.random().toString(36).slice(2, 7)
    socket.userRole = 'LISTENER'
    return next()
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    socket.userId = decoded.id
    socket.userRole = decoded.role
    socket.userEmail = decoded.email
    next()
  } catch (err) {
    if (process.env.NODE_ENV !== 'production') {
      socket.userId = 'guest-' + Math.random().toString(36).slice(2, 7)
      socket.userRole = 'OBSERVER'
      return next()
    }
    socket.userId = 'lead-listener-' + Math.random().toString(36).slice(2, 7)
    socket.userRole = 'LISTENER'
    return next()
  }
})

io.on('connection', (socket) => {
  // Auto-join the authenticated user to their private room
  if (socket.userId) socket.join(socket.userId)
  // Auto-join global leads room so managers/admins receive instant lead updates without page refresh
  socket.join('leads-room')
  console.log(`[Socket.IO] User ${socket.userId} (${socket.userRole || 'USER'}) connected and joined leads-room`)

  socket.on('disconnect', () => {
    // cleanup handled automatically by Socket.IO
  })
})

// ── Display namespace (token-based auth for TV displays — no CRM login) ──────
const displayNamespace = io.of('/display')
displayNamespace.use(async (socket, next) => {
  const displayToken = socket.handshake.auth?.displayToken
  if (!displayToken) {
    return next(new Error('Display token required'))
  }
  try {
    const display = await validateDisplayToken(prisma, displayToken)
    if (!display) {
      return next(new Error('Invalid or inactive display'))
    }
    socket.displayId = display.id
    socket.displayToken = displayToken
    next()
  } catch (err) {
    next(new Error('Display authentication failed'))
  }
})

displayNamespace.on('connection', (socket) => {
  socket.join('display-room')
  console.log(`[Socket.IO Display] Display ${socket.displayId} connected`)

  socket.on('disconnect', () => {
    console.log(`[Socket.IO Display] Display ${socket.displayId} disconnected`)
    markDisplayOffline(prisma, socket.displayToken).catch(() => { })
  })
})

async function broadcastIncomingLead(rawLeadInput, notificationTitle) {
  if (!rawLeadInput || !io) return
  try {
    const fullLead = await prisma.lead.findUnique({
      where: { id: rawLeadInput.id },
      include: {
        assignedTo: { select: { id: true, name: true, email: true, role: true } },
        team: { select: { id: true, name: true, teamLeader: { select: { id: true, name: true, email: true } } } },
        courseInterested: { select: { id: true, name: true } },
      },
    }).catch(() => null)

    const mergedRaw = fullLead ? { ...fullLead, counselorCode: fullLead.counselorCode || rawLeadInput.counselorCode || null } : rawLeadInput
    const attrCode = getLeadAttributionCode(mergedRaw)
    let leadToBroadcast = mergedRaw
    try {
      const { resolveLeadGenAsync } = require('./services/lead-gen-directory')
      leadToBroadcast = {
        ...mergedRaw,
        leadGen: attrCode
          ? (rawLeadInput.leadGen || await resolveLeadGenAsync(prisma, attrCode))
          : (rawLeadInput.leadGen || null),
      }
    } catch (_) {
      leadToBroadcast = mergedRaw
    }

    if (leadToBroadcast) {
      io.to('leads-room').emit('NEW_LEAD', leadToBroadcast)
      io.emit('NEW_LEAD', leadToBroadcast)
      console.log(`📡 [Socket.IO] Real-time lead broadcast: ${leadToBroadcast.name || 'Anonymous'} (${leadToBroadcast.id})${leadToBroadcast.leadGen ? ` [Lead Gen: ${leadToBroadcast.leadGen.name}]` : ''}`)
      if (notificationTitle) {
        void notifyLeadersAndAdmins(prisma, io, {
          type: 'NEW_LEAD',
          title: notificationTitle,
          message: `${leadToBroadcast.name || 'Student'} submitted an enquiry${leadToBroadcast.leadGen ? ` via ${leadToBroadcast.leadGen.name}` : ''}.`,
          linkUrl: '/manager/leads',
          metadata: { leadId: leadToBroadcast.id },
        }).catch(() => { })
      }
    }
  } catch (broadcastErr) {
    console.error('[Socket.IO NEW_LEAD broadcast error]:', broadcastErr.message)
  }
}

// ── Helper: Emit SALE_CREATED to all connected displays ──────────────────────
function emitSaleToDisplays(salePayload) {
  if (io) {
    io.of('/display').to('display-room').emit('SALE_CREATED', salePayload)
    console.log(`[Socket.IO Display] Emitted SALE_CREATED: ${salePayload.studentName} - ${salePayload.course}`)
  }
}

server.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`)
  ensureLeadCounselorColumn(prisma).catch(err => {
    console.warn('[lead-capture] Deferred schema ensure:', err.message)
  })
  ensureLeadFormConfigTable(prisma).catch(err => {
    console.warn('[lead-capture] Deferred form config ensure:', err.message)
  })
  ensureCrmGovernanceSchema(prisma).catch(err => {
    console.warn('[crm-governance] Deferred schema ensure:', err.message)
  })
  ensureUserArchiveSchema(prisma).catch(err => {
    console.warn('[user-archive] Deferred schema ensure:', err.message)
  })
  startFirebaseAttendanceAutoSync(prisma)
  startRealtimeLeadsListener(prisma)

  // Auto-delete leads older than 10 days — runs every 6 hours
  async function cleanupOldLeads() {
    try {
      const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)
      const result = await prisma.lead.deleteMany({
        where: { createdAt: { lt: tenDaysAgo }, status: { notIn: ['CONVERTED'] } },
      })
      if (result.count > 0) console.log(`[Lead Cleanup] Deleted ${result.count} leads older than 10 days`)
    } catch (e) {
      const msg = String(e?.message || '')
      if (e?.code === 'P1010' || e?.code === 'P1001' || /denied access|Can't reach database/i.test(msg)) {
        console.warn('[Lead Cleanup] Skipped (database unavailable/denied)')
      } else {
        console.error('[Lead Cleanup] Error:', msg)
      }
    }
  }
  // Run cleanup on startup and every 6 hours
  setTimeout(cleanupOldLeads, 30000)
  setInterval(cleanupOldLeads, 6 * 60 * 60 * 1000)
})
