/**
 * Google Forms → CRM Lead Integration Service
 *
 * Handles incoming webhook submissions from Google Apps Script:
 *   1. Validates the API secret (constant-time comparison)
 *   2. Validates and normalizes the payload (phone, email, required fields)
 *   3. Duplicate prevention — Level 1: Google submission ID (idempotency)
 *   4. Duplicate prevention — Level 2: phone number (repeat enquiry detection)
 *   5. Creates a Lead with status NEW, source 'google_form'
 *   6. Logs every submission (success, duplicate, failure) to GoogleFormsLeadLog
 *
 * Designed to be called from the webhook route handler in server.js.
 */

const crypto = require('crypto')
const { isLeadGenUser, getLeadGenDirectory, resolveLeadGen } = require('./lead-gen-directory')
const { recordLeadActivity, handleDuplicateInquiryOnLead, normalizePhone10 } = require('./lead-governance-service')

// ── Constants ─────────────────────────────────────────────────────────────────

const SOURCE = 'google_form'

// Processing status values stored in GoogleFormsLeadLog.processingStatus
const STATUS = {
  CREATED: 'CREATED',
  DUPLICATE_SUBMISSION: 'DUPLICATE_SUBMISSION',
  DUPLICATE_PHONE: 'DUPLICATE_PHONE',
  FAILED: 'FAILED',
  RETRYING: 'RETRYING',
}

// ── Validation helpers ────────────────────────────────────────────────────────

/**
 * Constant-time string comparison to prevent timing attacks on the API secret.
 * @param {string} a - The received secret
 * @param {string} b - The expected secret from env
 * @returns {boolean}
 */
function safeCompare(a, b) {
  const aBuf = Buffer.from(String(a || ''), 'utf8')
  const bBuf = Buffer.from(String(b || ''), 'utf8')
  if (aBuf.length !== bBuf.length) {
    // Still run comparison to keep timing constant-ish
    crypto.timingSafeEqual(aBuf, aBuf)
    return false
  }
  return crypto.timingSafeEqual(aBuf, bBuf)
}

/**
 * Normalize a phone number to digits only (Indian format assumed: strip +91, spaces, dashes).
 * @param {string} raw
 * @returns {string} digits-only phone, or '' if empty
 */
function normalizePhone(raw) {
  if (!raw) return ''
  let digits = String(raw).replace(/\D/g, '')
  // Strip leading country code 91 if the remaining length is 12 (91 + 10 digits)
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2)
  }
  // Strip leading 0 if present (landline area-code prefix)
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1)
  }
  return digits
}

/**
 * Validate a normalized phone number — must be 10 digits for Indian mobiles.
 * @param {string} phone - normalized (digits only)
 * @returns {{ valid: boolean, message?: string }}
 */
function validatePhone(phone) {
  if (!phone) return { valid: false, message: 'Phone number is required' }
  if (phone.length < 10) return { valid: false, message: 'Phone number is too short (minimum 10 digits)' }
  if (phone.length > 15) return { valid: false, message: 'Phone number is too long' }
  return { valid: true }
}

/**
 * Normalize an email address to lowercase, trimmed. Returns null for empty.
 * @param {string} raw
 * @returns {string|null}
 */
function normalizeEmail(raw) {
  if (!raw) return null
  const trimmed = String(raw).trim().toLowerCase()
  if (!trimmed) return null
  // Basic format check
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null
  return trimmed
}

/**
 * Trim and sanitize a name. Returns 'Unknown' if empty.
 * @param {string} raw
 * @returns {string}
 */
function normalizeName(raw) {
  if (!raw) return 'Unknown'
  const trimmed = String(raw).trim()
  return trimmed || 'Unknown'
}

/**
 * Trim the course field. Returns null if empty.
 * @param {string} raw
 * @returns {string|null}
 */
function normalizeCourse(raw) {
  if (!raw) return null
  const trimmed = String(raw).trim()
  return trimmed || null
}

// ── Log helper ─────────────────────────────────────────────────────────────────

/**
 * Upsert a GoogleFormsLeadLog row. If a log already exists for this
 * (googleFormId, googleSubmissionId) pair, update it; otherwise create a new one.
 *
 * @param {object} prisma - Prisma client
 * @param {object} entry - Log data
 * @param {string} entry.googleFormId
 * @param {string} entry.googleSubmissionId
 * @param {string|null} entry.leadId
 * @param {string} entry.processingStatus - one of STATUS values
 * @param {number|null} entry.httpStatus
 * @param {string|null} entry.errorMessage
 * @param {number} entry.retryCount
 * @returns {Promise<object>} the upserted log row
 */
async function upsertLog(prisma, entry) {
  let targetLeadId = entry.leadId || null

  // Prevent unique constraint collision on leadId across different submissions
  if (targetLeadId) {
    const existingWithLeadId = await prisma.googleFormsLeadLog.findUnique({
      where: { leadId: targetLeadId },
    }).catch(() => null)
    if (existingWithLeadId && (existingWithLeadId.googleSubmissionId !== entry.googleSubmissionId || existingWithLeadId.googleFormId !== entry.googleFormId)) {
      targetLeadId = null
    }
  }

  const data = {
    googleFormId: entry.googleFormId,
    googleSubmissionId: entry.googleSubmissionId,
    leadId: targetLeadId,
    processingStatus: entry.processingStatus,
    httpStatus: entry.httpStatus ?? null,
    errorMessage: entry.errorMessage || null,
    retryCount: entry.retryCount || 0,
    lastRetryAt: entry.retryCount > 0 ? new Date() : null,
  }

  return prisma.googleFormsLeadLog.upsert({
    where: {
      googleFormId_googleSubmissionId: {
        googleFormId: entry.googleFormId,
        googleSubmissionId: entry.googleSubmissionId,
      },
    },
    create: data,
    update: {
      leadId: data.leadId,
      processingStatus: data.processingStatus,
      httpStatus: data.httpStatus,
      errorMessage: data.errorMessage,
      retryCount: data.retryCount,
      lastRetryAt: data.lastRetryAt,
    },
  })
}

// ── Main handler ──────────────────────────────────────────────────────────────

/**
 * Process a Google Forms webhook submission.
 *
 * @param {object} prisma - Prisma client instance
 * @param {object} params
 * @param {object} params.body - Parsed JSON body from the request
 * @param {string} params.secret - The API secret from the request body
 * @returns {Promise<{ statusCode: number, body: object }>}
 */
async function processGoogleFormsWebhook(prisma, { body, secret }) {
  // ── 1. Authenticate with API secret ────────────────────────────────────────
  const expectedSecret = process.env.GOOGLE_FORMS_WEBHOOK_SECRET || ''

  if (!expectedSecret) {
    console.error('[google-forms] GOOGLE_FORMS_WEBHOOK_SECRET is not configured')
    return {
      statusCode: 503,
      body: { success: false, message: 'Integration not configured on the server' },
    }
  }

  if (!secret || !safeCompare(secret, expectedSecret)) {
    return {
      statusCode: 401,
      body: { success: false, message: 'Invalid API secret' },
    }
  }

  // ── 2. Extract and validate payload ────────────────────────────────────────
  const source = String(body.source || SOURCE)
  const formId = String(body.formId || '').trim()
  const submissionId = String(body.submissionId || '').trim()
  const submittedAt = body.submittedAt ? new Date(body.submittedAt) : null
  const leadData = body.lead || {}

  const name = normalizeName(leadData.name)
  const email = normalizeEmail(leadData.email)
  const phone = normalizePhone(leadData.phone || leadData.mobile)
  const course = normalizeCourse(leadData.course)

  // FRD v1.0 Section 5.2 College & Student metadata fields
  const personalEmail = normalizeEmail(leadData.personalEmail || leadData.personal_email)
  const whatsappNumber = normalizePhone(leadData.whatsappNumber || leadData.whatsapp || leadData.whatsapp_number)
  const collegeName = (leadData.collegeName || leadData.college || leadData.college_name || '').trim() || null
  const branchDepartment = (leadData.branchDepartment || leadData.branch || leadData.department || leadData.branch_department || '').trim() || null
  const yearOfStudy = (leadData.yearOfStudy || leadData.year || leadData.year_of_study || '').trim() || null
  const interestedDomains = Array.isArray(leadData.interestedDomains || leadData.domains || leadData.interested_domains)
    ? (leadData.interestedDomains || leadData.domains || leadData.interested_domains).filter(Boolean).join(', ')
    : ((leadData.interestedDomains || leadData.domains || leadData.interested_domains || '').trim() || null)
  const preferredLanguages = Array.isArray(leadData.preferredLanguages || leadData.languages || leadData.preferred_languages)
    ? (leadData.preferredLanguages || leadData.languages || leadData.preferred_languages).filter(Boolean).join(', ')
    : ((leadData.preferredLanguages || leadData.languages || leadData.preferred_languages || '').trim() || null)
  const crName = (leadData.crName || leadData.cr_name || '').trim() || null
  const crNumber = normalizePhone(leadData.crNumber || leadData.cr_number || leadData.crMobile || leadData.crPhone)
  const rawReferralCode = (leadData.referralCode || leadData.referral_code || leadData.referral || '').trim() || null
  const leadGenEntries = rawReferralCode ? await getLeadGenDirectory(prisma) : []
  let leadGenInfo = rawReferralCode ? resolveLeadGen(rawReferralCode, leadGenEntries) : null
  if (rawReferralCode && (!leadGenInfo || leadGenInfo.isUnregistered) && prisma && typeof prisma.user?.findFirst === 'function') {
    const cleanCode = rawReferralCode.toUpperCase().replace(/\s+/g, '')
    const matchedDbEmp = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [
          { employeeId: { equals: cleanCode, mode: 'insensitive' } },
          { internCode: { equals: cleanCode, mode: 'insensitive' } },
          { email: { equals: rawReferralCode, mode: 'insensitive' } },
          { name: { equals: rawReferralCode, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        employeeId: true,
        internCode: true,
        isTemporary: true,
        team: { select: { teamLeader: { select: { name: true, employeeId: true } } } },
      },
    }).catch(() => null)
    if (matchedDbEmp) {
      leadGenInfo = {
        id: matchedDbEmp.id,
        code: (matchedDbEmp.employeeId || matchedDbEmp.internCode || cleanCode).toUpperCase(),
        internCode: matchedDbEmp.internCode || null,
        isTemporary: Boolean(matchedDbEmp.isTemporary),
        name: matchedDbEmp.name,
        email: matchedDbEmp.email,
        teamLeader: matchedDbEmp.team?.teamLeader?.name || null,
        teamLeaderCode: matchedDbEmp.team?.teamLeader?.employeeId || null,
      }
    }
  }
  const referralCode = leadGenInfo ? leadGenInfo.code : rawReferralCode

  // Validate mandatory fields
  if (!formId) {
    return {
      statusCode: 400,
      body: { success: false, message: 'formId is required' },
    }
  }

  if (!submissionId) {
    return {
      statusCode: 400,
      body: { success: false, message: 'submissionId is required' },
    }
  }

  const phoneCheck = validatePhone(phone)
  if (!phoneCheck.valid) {
    // Log the failed attempt
    await upsertLog(prisma, {
      googleFormId: formId,
      googleSubmissionId: submissionId,
      processingStatus: STATUS.FAILED,
      httpStatus: 400,
      errorMessage: phoneCheck.message,
      retryCount: 0,
    }).catch((e) => console.error('[google-forms] Failed to log invalid phone:', e.message))

    return {
      statusCode: 400,
      body: { success: false, message: phoneCheck.message },
    }
  }

  // ── 3. Level 1: Idempotency — check existing submission ID ───────────────────
  // First check the log table for a previous submission with this ID
  const existingLog = await prisma.googleFormsLeadLog.findUnique({
    where: {
      googleFormId_googleSubmissionId: {
        googleFormId: formId,
        googleSubmissionId: submissionId,
      },
    },
    include: { lead: true },
  }).catch(() => null)

  // Also check the Lead table directly (in case log was cleared but lead remains)
  const existingLead = await prisma.lead.findUnique({
    where: { googleSubmissionId: submissionId },
  }).catch(() => null)

  if (existingLog || existingLead) {
    // This is a retry of a previously processed submission — return the existing lead
    const lead = existingLog?.lead || existingLead
    const processingStatus = existingLog?.processingStatus || (existingLead ? STATUS.CREATED : STATUS.FAILED)

    // Auto-update lead name & collegeName if the existing lead had an incorrect name (e.g. was set to college name)
    if (lead && name && name !== 'Unknown') {
      const updateData = {}
      if (lead.name !== name) updateData.name = name
      if (collegeName && lead.collegeName !== collegeName) updateData.collegeName = collegeName
      if (Object.keys(updateData).length > 0) {
        await prisma.lead.update({
          where: { id: lead.id },
          data: updateData,
        }).catch((e) => console.error('[google-forms] Failed to update lead fields:', e.message))
        Object.assign(lead, updateData)
      }
    }

    // Update the log to reflect this retry was received again
    if (existingLog) {
      await upsertLog(prisma, {
        googleFormId: formId,
        googleSubmissionId: submissionId,
        leadId: existingLog.leadId,
        processingStatus: STATUS.DUPLICATE_SUBMISSION,
        httpStatus: 200,
        errorMessage: 'Duplicate submission — same submissionId received again',
        retryCount: (existingLog.retryCount || 0) + 1,
      }).catch((e) => console.error('[google-forms] Failed to log duplicate:', e.message))
    }

    return {
      statusCode: 200,
      body: {
        success: true,
        message: 'Duplicate submission — lead already exists',
        duplicate: true,
        leadId: lead?.id || null,
        lead: lead || null,
      },
    }
  }

  // ── 4. Level 2: Phone / email duplicate check ─────────────────────────────────
  // Look for an existing lead with the same phone number (or email) created within window.
  const duplicateWindowDays = Math.max(1, Number(process.env.GOOGLE_FORMS_DUPLICATE_DAYS) || 30)
  const duplicateCutoff = new Date(Date.now() - duplicateWindowDays * 24 * 60 * 60 * 1000)
  const cleanPhone10 = normalizePhone10(phone)

  let existingByPhone = await prisma.lead.findFirst({
    where: {
      mobile: phone,
      createdAt: { gte: duplicateCutoff },
    },
    orderBy: { createdAt: 'desc' },
  }).catch(() => null)

  if (!existingByPhone) {
    const dupOrMatchers = []
    if (cleanPhone10 && cleanPhone10 !== phone) dupOrMatchers.push({ mobile: cleanPhone10 })
    if (cleanPhone10) dupOrMatchers.push({ mobile: { endsWith: cleanPhone10 } })
    if (email) dupOrMatchers.push({ email: { equals: email, mode: 'insensitive' } })
    if (dupOrMatchers.length > 0) {
      existingByPhone = await prisma.lead.findFirst({
        where: {
          createdAt: { gte: duplicateCutoff },
          OR: dupOrMatchers,
        },
        orderBy: { createdAt: 'desc' },
      }).catch(() => null)
    }
  }

  if (existingByPhone) {
    const mergedLead = await handleDuplicateInquiryOnLead(prisma, null, existingByPhone, {
      name,
      email,
      mobile: phone,
      collegeName,
      branchDepartment,
      yearOfStudy,
      courseName: course,
      source,
    })

    // This is a repeat enquiry — don't create a duplicate, return the existing lead
    await upsertLog(prisma, {
      googleFormId: formId,
      googleSubmissionId: submissionId,
      leadId: existingByPhone.id,
      processingStatus: STATUS.DUPLICATE_PHONE,
      httpStatus: 200,
      errorMessage: `Duplicate phone/email — existing lead found (created ${existingByPhone.createdAt.toISOString()})`,
      retryCount: 0,
    }).catch((e) => console.error('[google-forms] Failed to log phone duplicate:', e.message))

    return {
      statusCode: 200,
      body: {
        success: true,
        message: 'A lead with this phone number already exists (repeat enquiry logged)',
        duplicate: true,
        duplicateType: 'phone',
        leadId: existingByPhone.id,
        lead: mergedLead || existingByPhone,
      },
    }
  }

  // ── 5. Create the Lead ──────────────────────────────────────────────────────
  // Resolve courseInterestedId if a course name was provided
  let courseInterestedId = null
  if (course) {
    const courseMatch = await prisma.course.findFirst({
      where: {
        OR: [
          { name: { equals: course, mode: 'insensitive' } },
          { name: { contains: course, mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    }).catch(() => null)

    if (courseMatch) {
      courseInterestedId = courseMatch.id
    }
  }

  // Only assign immediately when an explicit non-Lead-Gen sales executive email is provided
  // (never auto-assign from Google Form script owner `submittedBy` or Lead Gen team members,
  // so Lead Gen submissions stay in Manager's Unassigned Pool for Sales TL distribution).
  let assignedToId = null
  let teamId = null
  let internAssignmentId = null
  const employeeEmail = normalizeEmail(body.executiveEmail || body.employeeEmail || body.collectedBy)
  if (employeeEmail) {
    const matchedUser = await prisma.user.findUnique({
      where: { email: employeeEmail },
      select: {
        id: true,
        teamId: true,
        role: true,
        email: true,
        employeeId: true,
        internCode: true,
        isTemporary: true,
        designation: true,
        specialization: true,
        team: { select: { name: true } },
      },
    }).catch(() => null)

    if (matchedUser && !isLeadGenUser(matchedUser)) {
      assignedToId = matchedUser.id
      teamId = matchedUser.teamId
      if (matchedUser.isTemporary && prisma.internAssignment?.findFirst) {
        const activeSalesAsgn = await prisma.internAssignment.findFirst({
          where: { userId: matchedUser.id, status: 'ACTIVE', expiresAt: { gt: new Date() } },
          orderBy: { allocatedAt: 'desc' },
          select: { id: true },
        }).catch(() => null)
        if (activeSalesAsgn) internAssignmentId = activeSalesAsgn.id
      }
    }
  }

  // Attribute Google Form referral leads from temporary Lead Gen interns to their active assignment
  // so slot reuse isolates leads between consecutive interns.
  if (!internAssignmentId && (leadGenInfo?.isTemporary || (referralCode && /^INT-\d+$/i.test(String(referralCode).trim()))) && prisma.internAssignment?.findFirst) {
    const targetInternCode = String(leadGenInfo?.internCode || leadGenInfo?.code || referralCode).trim().toUpperCase()
    const activeLeadGenAsgn = await prisma.internAssignment.findFirst({
      where: {
        internCode: targetInternCode,
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
      },
      orderBy: { allocatedAt: 'desc' },
      select: { id: true },
    }).catch(() => null)
    if (activeLeadGenAsgn) {
      internAssignmentId = activeLeadGenAsgn.id
    }
  }

  try {
    const leadCreateData = {
      name,
      email,
      mobile: phone,
      source: SOURCE,
      status: 'NEW',
      googleFormId: formId,
      googleSubmissionId: submissionId,
      formSubmittedAt: submittedAt,
      personalEmail,
      whatsappNumber,
      collegeName,
      branchDepartment,
      yearOfStudy,
      interestedDomains,
      preferredLanguages,
      crName,
      crNumber,
      referralCode,
    }

    if (courseInterestedId) {
      leadCreateData.courseInterested = { connect: { id: courseInterestedId } }
    }
    if (assignedToId) {
      leadCreateData.assignedTo = { connect: { id: assignedToId } }
    }
    if (teamId) {
      leadCreateData.team = { connect: { id: teamId } }
    }
    if (internAssignmentId) {
      leadCreateData.internAssignment = { connect: { id: internAssignmentId } }
    }

    const lead = await prisma.lead.create({
      data: leadCreateData,
    })

    // Log success
    await upsertLog(prisma, {
      googleFormId: formId,
      googleSubmissionId: submissionId,
      leadId: lead.id,
      processingStatus: STATUS.CREATED,
      httpStatus: 201,
      errorMessage: null,
      retryCount: 0,
    })

    await recordLeadActivity(prisma, {
      leadId: lead.id,
      type: 'CREATED',
      title: 'Google Form Lead Received',
      description: leadGenInfo
        ? `Attributed to ${leadGenInfo.name} (${leadGenInfo.code})`
        : 'Direct Google Form submission',
      metadata: { formId, submissionId, referralCode: referralCode || null },
    })

    console.log(`[google-forms] Lead created: ${lead.id} from form ${formId} submission ${submissionId}${leadGenInfo ? ` (Lead Gen: ${leadGenInfo.name} - ${leadGenInfo.code})` : ''}`)

    const enrichedLead = {
      ...lead,
      leadGen: leadGenInfo || (referralCode ? resolveLeadGen(referralCode, leadGenEntries) : null),
    }

    return {
      statusCode: 201,
      body: {
        success: true,
        message: 'Lead created successfully',
        leadId: lead.id,
        lead: enrichedLead,
      },
    }
  } catch (err) {
    // Handle unique constraint violation (race condition — two concurrent submissions)
    if (err.code === 'P2002') {
      // Fetch the lead that won the race
      const raceWinner = await prisma.lead.findUnique({
        where: { googleSubmissionId: submissionId },
      }).catch(() => null)

      await upsertLog(prisma, {
        googleFormId: formId,
        googleSubmissionId: submissionId,
        leadId: raceWinner?.id || null,
        processingStatus: STATUS.DUPLICATE_SUBMISSION,
        httpStatus: 200,
        errorMessage: 'Concurrent submission — duplicate prevented by unique constraint',
        retryCount: 0,
      }).catch(() => {})

      return {
        statusCode: 200,
        body: {
          success: true,
          message: 'Duplicate submission — lead already exists',
          duplicate: true,
          leadId: raceWinner?.id || null,
          lead: raceWinner,
        },
      }
    }

    // Offline mock dev mode fallback (non-production only)
    if (
      process.env.NODE_ENV !== 'production' &&
      err.message &&
      (err.message.includes("Can't reach database server") ||
        err.message.includes('connect') ||
        err.message.includes('denied access') ||
        err.message.includes('Authentication failed') ||
        err.message.includes('permission denied') ||
        err.message.includes('ETIMEDOUT'))
    ) {
      const { addMockLead } = require('./mock-store')
      const mockLead = addMockLead({
        name,
        email,
        mobile: phone,
        source: SOURCE,
        status: 'NEW',
        collegeName,
        branchDepartment,
        yearOfStudy,
        whatsappNumber,
        googleFormId: formId,
        googleSubmissionId: submissionId,
        referralCode,
        courseInterestedId,
      })
      const enrichedMockLead = {
        ...mockLead,
        leadGen: leadGenInfo || mockLead.leadGen || null,
      }
      console.log(`[google-forms] (Fallback Mode) Lead created successfully: ${mockLead.id}${enrichedMockLead.leadGen ? ` (Lead Gen: ${enrichedMockLead.leadGen.name} - ${enrichedMockLead.leadGen.code})` : ''}`)
      return {
        statusCode: 201,
        body: {
          success: true,
          message: 'Lead created successfully',
          leadId: mockLead.id,
          lead: enrichedMockLead,
        },
      }
    }

    // Other database errors
    console.error('[google-forms] Failed to create lead:', err.message)

    await upsertLog(prisma, {
      googleFormId: formId,
      googleSubmissionId: submissionId,
      processingStatus: STATUS.FAILED,
      httpStatus: 500,
      errorMessage: err.message,
      retryCount: 0,
    }).catch(() => {})

    return {
      statusCode: 500,
      body: { success: false, message: 'Failed to create lead' },
    }
  }
}

// ── Admin: List integration logs ──────────────────────────────────────────────

/**
 * Fetch Google Forms integration logs with optional filters.
 *
 * @param {object} prisma - Prisma client
 * @param {object} options
 * @param {string} [options.status] - Filter by processing status
 * @param {string} [options.formId] - Filter by Google Form ID
 * @param {number} [options.limit=50] - Max results
 * @param {number} [options.offset=0] - Pagination offset
 * @returns {Promise<object>} { logs, total, summary }
 */
async function getIntegrationLogs(prisma, { status, formId, limit = 50, offset = 0 } = {}) {
  const where = {}
  if (status) where.processingStatus = status
  if (formId) where.googleFormId = formId

  const [logs, total, summary] = await Promise.all([
    prisma.googleFormsLeadLog.findMany({
      where,
      include: {
        lead: {
          select: { id: true, name: true, mobile: true, email: true, status: true, source: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
      skip: offset,
    }),
    prisma.googleFormsLeadLog.count({ where }),
    prisma.googleFormsLeadLog.groupBy({
      by: ['processingStatus'],
      _count: { _all: true },
    }),
  ])

  // Format summary as a simple object: { CREATED: 5, FAILED: 2, ... }
  const summaryMap = {}
  for (const row of summary) {
    summaryMap[row.processingStatus] = row._count._all
  }

  return { logs, total, summary: summaryMap }
}

// ── Admin: Get failed submissions for retry ───────────────────────────────────

/**
 * List submissions that failed and could be retried.
 * The Google Apps Script handles its own retry via a stored ledger, but this
 * endpoint lets admins see what failed server-side.
 *
 * @param {object} prisma - Prisma client
 * @param {number} [options.limit=50]
 * @returns {Promise<object>} { failedSubmissions }
 */
async function getFailedSubmissions(prisma, { limit = 50 } = {}) {
  const failed = await prisma.googleFormsLeadLog.findMany({
    where: {
      processingStatus: STATUS.FAILED,
    },
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 200),
  })

  return { failedSubmissions: failed }
}

module.exports = {
  processGoogleFormsWebhook,
  getIntegrationLogs,
  getFailedSubmissions,
  // Export helpers for testing
  normalizePhone,
  normalizeEmail,
  normalizeName,
  validatePhone,
  safeCompare,
  SOURCE,
  STATUS,
}
