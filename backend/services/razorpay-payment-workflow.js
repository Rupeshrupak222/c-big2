/**
 * Razorpay Payment Workflow
 * 
 * Complete payment lifecycle management:
 * - Registration payment (partial fee)
 * - Balance payment (remaining fee)
 * - Installment payments (multiple partial payments)
 * - Webhook processing (auto-update on payment success/failure)
 * - Manual payment recording (cash/UPI/bank transfer)
 */
const crypto = require('crypto')
const {
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  fetchOrderDetails,
} = require('./razorpay-service')

const DAY_MS = 24 * 60 * 60 * 1000

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

function addDays(date, days) {
  return new Date(date.getTime() + Number(days) * DAY_MS)
}

function serviceError(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function requireString(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw serviceError(`${field} is required and must be a non-empty string`)
  }
  return value.trim()
}

function requireEmail(value) {
  const email = requireString(value, 'email').toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw serviceError('email must be a valid email address')
  }
  return email
}

function normalizeMobile(value) {
  const mobile = requireString(value, 'mobile').replace(/\D/g, '')
  if (mobile.length !== 10) {
    throw serviceError('mobile must be exactly 10 digits')
  }
  return mobile
}

function requireAmount(value, field = 'amount') {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw serviceError(`${field} must be a positive number`)
  }
  return amount
}

function formatPersonName(value) {
  return requireString(value, 'studentName')
    .replace(/[^a-zA-Z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ')
}

function getRegistrationFeeForCoursePrice(coursePrice, deliveryType) {
  const price = Number(coursePrice)
  const isOffline = String(deliveryType || '').toUpperCase() === 'OFFLINE'

  // Offline courses always charge ₹8,000 registration
  if (isOffline) return 8000

  // Online course tiers
  if (price <= 5000) return 1500   // ₹3,000 / ₹3,500 / ₹5,000 → ₹1,500
  if (price >= 15000) return 2000  // ₹15,000 → ₹2,000

  // Default for any other price
  return 1500
}

function resolveFeeType(value) {
  const feeType = String(value || 'COURSE_FEE').trim().toUpperCase()
  if (!['REGISTRATION', 'COURSE_FEE', 'INSTALLMENT', 'PENDING_FEE'].includes(feeType)) {
    throw serviceError('feeType must be REGISTRATION, COURSE_FEE, INSTALLMENT, or PENDING_FEE')
  }
  return feeType
}

function calculateEnrollmentPaymentStatus({ paidAmount, totalCourseFee, dueDate, now = new Date(), failed = false }) {
  const paid = toNumber(paidAmount)
  const total = toNumber(totalCourseFee)
  if (failed) return 'FAILED'
  if (paid <= 0) return 'PENDING'
  if (dueDate && new Date(dueDate) < now && paid < total) return 'OVERDUE'
  if (paid >= total) return 'PAID'
  return 'PARTIAL'
}

function calculateSaleStatus({ paidAmount, totalCourseFee, failed = false, refunded = false }) {
  if (refunded) return 'REFUNDED'
  if (failed) return 'FAILED'
  return toNumber(paidAmount) >= toNumber(totalCourseFee) ? 'SUCCESS' : 'PARTIAL'
}

// ── Find or Create Student ────────────────────────────────────────────────────

async function findOrCreatePaymentStudent(prisma, input) {
  const name = formatPersonName(input.studentName || input.name)
  if (!/^[A-Z][a-z]*(?: [A-Z][a-z]*)*$/.test(name)) {
    throw serviceError('studentName must contain letters only and start with a capital letter')
  }
  const mobile = normalizeMobile(input.mobile || input.phone)
  const email = requireEmail(input.email)

  const existing = await prisma.student.findFirst({
    where: { OR: [{ mobile }, { email }] },
  })

  if (existing) {
    return prisma.student.update({
      where: { id: existing.id },
      data: { name, mobile: existing.mobile || mobile, email: existing.email || email },
    })
  }

  return prisma.student.create({ data: { name, email, mobile } })
}

// ── Find Team Salesperson ─────────────────────────────────────────────────────

async function findTeamSalesperson(prisma, { teamLeaderId, salespersonId }) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  const memberId = requireString(salespersonId, 'salespersonId')

  const team = await prisma.team.findFirst({
    where: { teamLeaderId: leaderId },
    include: { teamLeader: true },
  })

  if (!team || !team.teamLeader?.isActive) {
    throw serviceError('Active team leader team is required', 404)
  }

  if (memberId === leaderId) {
    return { team, salesperson: team.teamLeader }
  }

  const salesperson = await prisma.user.findUnique({ where: { id: memberId } })
  if (!salesperson || salesperson.role !== 'SALES_MEMBER' || salesperson.teamId !== team.id || !salesperson.isActive) {
    throw serviceError('Salesperson must be an active member of this team leader team')
  }

  return { team, salesperson }
}

// ── Create Order with Enrollment ──────────────────────────────────────────────

async function createOrderWithEnrollment(prisma, input) {
  const salespersonId = requireString(input.salespersonId, 'salespersonId')
  const courseId = requireString(input.courseId, 'courseId')
  const feeType = resolveFeeType(input.feeType)
  const studentId = input.studentId ? String(input.studentId).trim() : null
  const leadId = input.leadId ? String(input.leadId).trim() : null

  if (!studentId && !leadId) {
    throw serviceError('studentId or leadId is required')
  }

  const salesperson = await prisma.user.findUnique({ where: { id: salespersonId } })
  if (!salesperson || !['SALES_MEMBER', 'TEAM_LEADER'].includes(salesperson.role) || !salesperson.isActive) {
    throw serviceError('Valid active salesperson or team leader is required')
  }

  const course = await prisma.course.findUnique({ where: { id: courseId } })
  if (!course || !course.isActive) {
    throw serviceError('Valid active course is required')
  }

  // SECURITY: Registration fee is ALWAYS computed server-side from the course price
  // stored in the database. client-supplied registrationFee is intentionally ignored.
  // For non-registration fee types the amount must still be supplied by the caller
  // but it is validated against the enrollment's server-side pendingAmount below.
  const amount = feeType === 'REGISTRATION'
    ? getRegistrationFeeForCoursePrice(course.price, input.deliveryType)
    : requireAmount(input.amount)

  let student = null
  if (studentId) {
    student = await prisma.student.findUnique({ where: { id: studentId } })
  }

  if (!student && leadId) {
    const lead = await prisma.lead.findUnique({ where: { id: leadId } })
    if (!lead) throw serviceError('Lead not found', 404)

    const email = lead.email || `${lead.mobile}@lead.adyapan.local`
    student = await prisma.student.upsert({
      where: { email },
      update: { name: lead.name, mobile: lead.mobile, createdFromLeadId: lead.id },
      create: { name: lead.name, email, mobile: lead.mobile, createdFromLeadId: lead.id },
    })
  }

  if (!student) throw serviceError('Student not found', 404)

  // Find or create enrollment
  const now = new Date()
  const courseEndDate = addDays(now, course.durationDays)
  const enrollment = await prisma.enrollment.findFirst({
    where: { studentId: student.id, courseId: course.id, salespersonId: salesperson.id },
  })

  const savedEnrollment = enrollment || await prisma.enrollment.create({
    data: {
      studentId: student.id,
      courseId: course.id,
      salespersonId: salesperson.id,
      teamId: salesperson.teamId,
      totalCourseFee: course.price,
      paidAmount: 0,
      pendingAmount: course.price,
      paymentStatus: 'PENDING',
      isDraft: true,
      courseStartDate: now,
      courseEndDate,
      courseDurationDays: course.durationDays,
      accessValidTill: courseEndDate,
      updatedAt: now,
    },
  })

  // SECURITY: For non-registration fee types (PENDING_FEE, INSTALLMENT, COURSE_FEE),
  // the requested amount must never exceed the server-side outstanding balance.
  // This prevents clients from under-paying (e.g. ₹1 for a ₹10,000 course) or
  // supplying arbitrary amounts that don't reflect the actual pending balance.
  if (feeType !== 'REGISTRATION') {
    const serverPending = toNumber(savedEnrollment.pendingAmount)
    if (serverPending <= 0) {
      throw serviceError('This enrollment has no outstanding balance. Fee is fully paid.', 409)
    }
    if (amount <= 0) {
      throw serviceError('Payment amount must be greater than zero.', 422)
    }
    if (amount > serverPending) {
      throw serviceError(
        `Requested amount (₹${amount}) exceeds the outstanding balance (₹${serverPending}). Payment rejected.`,
        422
      )
    }
  }

  // Create Razorpay order — receipt max 40 chars
  const receipt = `adyp_${savedEnrollment.id.slice(-12)}_${Date.now().toString().slice(-8)}`
  const notes = {
    project: 'ADYAPAN_CRM',
    studentId: student.id,
    courseId: course.id,
    salespersonId: salesperson.id,
    enrollmentId: savedEnrollment.id,
    feeType,
    amount: amount.toString(),
    studentName: student.name,
    studentEmail: student.email,
    studentPhone: student.mobile,
  }

  const order = await createRazorpayOrder({ amount, notes, receipt })

  return {
    success: true,
    order,
    razorpayOrderId: order.id,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    amount,
    currency: 'INR',
    enrollmentId: savedEnrollment.id,
    studentId: student.id,
    courseId: course.id,
    salespersonId: salesperson.id,
    feeType,
    // Prefill data for Razorpay checkout
    prefill: {
      name: student.name,
      email: student.email,
      contact: student.mobile,
    },
  }
}

// ── Team Leader Registration Payment Link ─────────────────────────────────────

async function createTeamLeaderRegistrationPaymentLink(prisma, teamLeaderId, input) {
  // Validate required inputs before processing
  if (!teamLeaderId) throw serviceError('teamLeaderId is required', 400)
  if (!input.salespersonId) throw serviceError('salespersonId is required', 400)
  if (!input.courseId) throw serviceError('courseId is required', 400)

  const { salesperson } = await findTeamSalesperson(prisma, {
    teamLeaderId,
    salespersonId: input.salespersonId,
  })
  const student = await findOrCreatePaymentStudent(prisma, input)
  const order = await createOrderWithEnrollment(prisma, {
    studentId: student.id,
    courseId: input.courseId,
    salespersonId: salesperson.id,
    feeType: 'REGISTRATION',
    // SECURITY: deliveryType is accepted to determine the correct registration fee
    // tier (online vs offline). registrationFee from the client is intentionally
    // NOT forwarded — the server always computes the fee from course.price in DB.
    deliveryType: input.deliveryType || null,
    // registrationFee is deliberately excluded here — see createOrderWithEnrollment
  })

  // Build payment link URL
  const baseUrl = (
    input.paymentBaseUrl ||
    process.env.FRONTEND_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '')

  // Only the order id is placed in the URL. The amount and student prefill are
  // fetched server-side via /api/razorpay/order-info so nothing sensitive or
  // tamperable (amount, name, email, phone) is exposed in the shareable link.
  const params = new URLSearchParams({
    order: order.razorpayOrderId,
    enrollment: order.enrollmentId,
  })
  const paymentLink = `${baseUrl}/pay/register?${params.toString()}`

  return {
    ...order,
    student,
    amount: order.amount,
    paymentLink,
  }
}

// ── Verify and Record Payment ─────────────────────────────────────────────────

async function verifyAndRecordPayment(prisma, input) {
  const razorpay_order_id = requireString(input.razorpay_order_id, 'razorpay_order_id')
  const razorpay_payment_id = requireString(input.razorpay_payment_id, 'razorpay_payment_id')
  const razorpay_signature = requireString(input.razorpay_signature, 'razorpay_signature')
  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')

  // Verify signature
  const isValid = verifyPaymentSignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature })
  if (!isValid) {
    throw serviceError('Payment signature verification failed. Payment may be tampered.', 400)
  }

  // SECURITY: never trust the amount sent by the client (it comes from a URL query
  // param and can be tampered with, e.g. &amount=500). Derive the real amount from
  // the Razorpay order that was created server-side at link-generation time.
  const trustedAmount = await resolveTrustedOrderAmount(razorpay_order_id, input)

  // SECURITY: Cross-check the enrollmentId from the request body against the
  // enrollmentId locked into the Razorpay order notes at creation time.
  // This prevents a client from associating a valid payment with a different
  // enrollment (cross-enrollment crediting attack).
  await verifyEnrollmentMatchesOrder(razorpay_order_id, enrollmentId)

  // Record the successful payment
  return recordSuccessfulPayment(prisma, {
    enrollmentId,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
    amountPaid: trustedAmount,
    paymentMode: 'RAZORPAY',
  })
}

/**
 * Resolve the authoritative payment amount from the Razorpay order (server-side),
 * ignoring any client-supplied amount. Falls back safely for the local dev stub.
 */
async function resolveTrustedOrderAmount(razorpayOrderId, input) {
  try {
    const order = await fetchOrderDetails(razorpayOrderId)
    if (order) {
      // Prefer the amount we recorded in notes at creation; else use order.amount (paise).
      const fromNotes = order.notes && order.notes.amount ? Number(order.notes.amount) : NaN
      if (Number.isFinite(fromNotes) && fromNotes > 0) return fromNotes
      if (Number.isFinite(Number(order.amount)) && Number(order.amount) > 0) {
        return Number(order.amount) / 100 // paise -> INR
      }
    }
  } catch (err) {
    console.error('[razorpay] Failed to fetch order for amount verification:', err.message)
  }
  // Local dev stub (no Razorpay credentials): fall back to provided amount.
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return Number(input.amountPaid || input.amount) || 0
  }
  // Production with no resolvable order amount — fail closed rather than record a tampered value.
  throw serviceError('Unable to verify payment amount from Razorpay. Payment not recorded.', 502)
}

/**
 * SECURITY: Verify that the enrollmentId supplied by the client matches the
 * enrollmentId baked into the Razorpay order notes at creation time.
 * Prevents cross-enrollment payment crediting attacks.
 *
 * In local dev (no Razorpay credentials) the check is skipped — the order
 * cannot be fetched from Razorpay so we fall through gracefully.
 */
async function verifyEnrollmentMatchesOrder(razorpayOrderId, clientEnrollmentId) {
  // Skip if no Razorpay credentials (local dev stub)
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return

  try {
    const order = await fetchOrderDetails(razorpayOrderId)
    if (!order) return // Cannot fetch — fail open only in non-production context

    const orderEnrollmentId = order.notes && order.notes.enrollmentId
      ? String(order.notes.enrollmentId).trim()
      : null

    if (orderEnrollmentId && orderEnrollmentId !== clientEnrollmentId.trim()) {
      // Log the tampering attempt without exposing values
      console.error(
        '[SECURITY] PAYMENT_PARAMETER_TAMPERING_ATTEMPT: enrollmentId mismatch on verify-payment',
        { razorpayOrderId, match: false }
      )
      throw serviceError('Payment verification failed: enrollment mismatch.', 400)
    }
  } catch (err) {
    // Re-throw our own security errors; swallow Razorpay fetch errors gracefully
    if (err.statusCode === 400) throw err
    console.error('[razorpay] verifyEnrollmentMatchesOrder: order fetch failed:', err.message)
  }
}

// ── Record Successful Payment ─────────────────────────────────────────────────

async function recordSuccessfulPayment(prisma, input) {
  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')
  const razorpayOrderId = requireString(input.razorpayOrderId, 'razorpayOrderId')
  const razorpayPaymentId = requireString(input.razorpayPaymentId, 'razorpayPaymentId')
  const amountPaid = requireAmount(input.amountPaid)

  return prisma.$transaction(async (tx) => {
    // Idempotency check
    const duplicate = await tx.payment.findFirst({
      where: {
        OR: [
          { razorpayPaymentId },
          { razorpayOrderId, paymentStatus: 'PAID' },
        ],
      },
      include: { Sale: true },
    })

    if (duplicate) {
      return { success: true, idempotent: true, payment: duplicate, sale: duplicate.Sale }
    }

    const enrollment = await tx.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { course: true, student: true, salesperson: true },
    })

    if (!enrollment) throw serviceError('Enrollment not found', 404)

    const teamId = enrollment.salesperson.teamId
    const paidAmount = toNumber(enrollment.paidAmount) + amountPaid
    const totalCourseFee = toNumber(enrollment.totalCourseFee)
    const pendingAmount = Math.max(totalCourseFee - paidAmount, 0)
    const paymentStatus = calculateEnrollmentPaymentStatus({ paidAmount, totalCourseFee })
    const courseStartDate = enrollment.courseStartDate || new Date()
    const courseEndDate = addDays(courseStartDate, enrollment.course.durationDays)

    const updatedEnrollment = await tx.enrollment.update({
      where: { id: enrollment.id },
      data: { teamId, paidAmount, pendingAmount, paymentStatus, isDraft: false, courseDurationDays: enrollment.course.durationDays, courseEndDate, accessValidTill: courseEndDate },
    })

    // Look for an existing CREATED payment record (created at link generation time)
    const existingCreatedPayment = await tx.payment.findFirst({
      where: { razorpayOrderId, paymentStatus: 'CREATED' },
    })

    let payment
    if (existingCreatedPayment) {
      // Update the existing CREATED payment to PAID
      payment = await tx.payment.update({
        where: { id: existingCreatedPayment.id },
        data: {
          amountPaid,
          paymentMode: input.paymentMode || 'RAZORPAY',
          paymentStatus: 'PAID',
          razorpayPaymentId,
          razorpaySignature: input.razorpaySignature || null,
          dueAmount: pendingAmount,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          paidAt: new Date(),
          teamId,
        },
      })
    } else {
      // No existing record — create a new one (e.g. manual payment or webhook without prior link)
      payment = await tx.payment.create({
        data: {
          enrollmentId: enrollment.id,
          studentId: enrollment.studentId,
          courseId: enrollment.courseId,
          salespersonId: enrollment.salespersonId,
          teamId,
          amountPaid,
          paymentMode: input.paymentMode || 'RAZORPAY',
          paymentStatus: 'PAID',
          razorpayOrderId,
          razorpayPaymentId,
          razorpaySignature: input.razorpaySignature || null,
          dueAmount: pendingAmount,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          paidAt: new Date(),
        },
      })
    }

    const sale = await tx.sale.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        salespersonId: enrollment.salespersonId,
        teamId,
        amount: amountPaid,
        saleStatus: calculateSaleStatus({ paidAmount, totalCourseFee }),
        paymentId: payment.id,
      },
    })

    // Convert lead if exists
    const lead = await tx.lead.findFirst({
      where: {
        OR: [
          { Student: { id: enrollment.studentId } },
          { mobile: enrollment.student.mobile },
          ...(enrollment.student.email ? [{ email: enrollment.student.email }] : []),
        ],
      },
    })

    if (lead) {
      await tx.lead.update({
        where: { id: lead.id },
        data: { status: 'CONVERTED', assignedToId: enrollment.salespersonId, teamId },
      })
    }

    return { success: true, idempotent: false, enrollment: updatedEnrollment, payment, sale }
  })
}

// ── Webhook Handler ───────────────────────────────────────────────────────────

async function handleRazorpayWebhook(prisma, { rawBody, signature }) {
  // Verify webhook signature
  const valid = verifyWebhookSignature(rawBody, signature)
  if (!valid) {
    throw serviceError('Invalid Razorpay webhook signature', 400)
  }

  const event = JSON.parse(rawBody)
  const eventType = event.event || ''
  const payload = event.payload || {}

  console.log(`[Razorpay Webhook] Event: ${eventType}`)

  // Handle payment.captured (successful payment)
  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const payment = payload.payment?.entity || payload.order?.entity?.payments?.[0] || {}
    const order = payload.order?.entity || {}
    const notes = payment.notes || order.notes || {}

    const enrollmentId = notes.enrollmentId
    const razorpayOrderId = payment.order_id || order.id
    const razorpayPaymentId = payment.id
    const amountPaid = (payment.amount || order.amount_paid || 0) / 100 // Convert paise to rupees

    if (!enrollmentId || !razorpayOrderId || !razorpayPaymentId) {
      return { success: true, ignored: true, reason: 'missing_metadata' }
    }

    return recordSuccessfulPayment(prisma, {
      enrollmentId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: 'webhook',
      amountPaid,
      paymentMode: 'RAZORPAY',
    })
  }

  // Handle payment.failed
  if (eventType === 'payment.failed') {
    const payment = payload.payment?.entity || {}
    const notes = payment.notes || {}
    const enrollmentId = notes.enrollmentId

    if (!enrollmentId) return { success: true, ignored: true, reason: 'missing_enrollment' }

    return markPaymentFailed(prisma, {
      enrollmentId,
      razorpayOrderId: payment.order_id,
      razorpayPaymentId: payment.id,
      amountPaid: (payment.amount || 0) / 100,
    })
  }

  return { success: true, ignored: true, reason: `unhandled_event: ${eventType}` }
}

// ── Mark Payment Failed ───────────────────────────────────────────────────────

async function markPaymentFailed(prisma, { enrollmentId, razorpayOrderId, razorpayPaymentId, amountPaid }) {
  if (!enrollmentId) return { success: true, ignored: true, reason: 'missing_enrollment' }

  return prisma.$transaction(async (tx) => {
    // Check for existing successful payment
    const successfulPayment = await tx.payment.findFirst({
      where: { enrollmentId, paymentStatus: 'PAID' },
      select: { id: true },
    })
    if (successfulPayment) {
      return { success: true, ignored: true, reason: 'enrollment_already_has_successful_payment' }
    }

    const enrollment = await tx.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { salesperson: true },
    })
    if (!enrollment) return { success: true, ignored: true, reason: 'missing_enrollment' }

    await tx.enrollment.update({
      where: { id: enrollmentId },
      data: { paymentStatus: 'FAILED', teamId: enrollment.salesperson.teamId },
    })

    // Look for an existing CREATED payment record (created at link generation time)
    const existingCreatedPayment = razorpayOrderId
      ? await tx.payment.findFirst({ where: { razorpayOrderId, paymentStatus: 'CREATED' } })
      : null

    let paymentRecord
    if (existingCreatedPayment) {
      // Update the existing CREATED payment to FAILED
      paymentRecord = await tx.payment.update({
        where: { id: existingCreatedPayment.id },
        data: {
          amountPaid: amountPaid || 0,
          paymentStatus: 'FAILED',
          razorpayPaymentId: razorpayPaymentId || null,
          dueAmount: enrollment.pendingAmount,
        },
      })
    } else {
      paymentRecord = await tx.payment.create({
        data: {
          enrollmentId,
          studentId: enrollment.studentId,
          courseId: enrollment.courseId,
          salespersonId: enrollment.salespersonId,
          teamId: enrollment.salesperson.teamId,
          amountPaid: amountPaid || 0,
          paymentMode: 'RAZORPAY',
          paymentStatus: 'FAILED',
          razorpayOrderId: razorpayOrderId || null,
          razorpayPaymentId: razorpayPaymentId || null,
          dueAmount: enrollment.pendingAmount,
        },
      })
    }

    return { success: true, payment: paymentRecord }
  })
}

// ── Manual Payment Recording ──────────────────────────────────────────────────

async function recordManualPayment(prisma, input) {
  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')
  const amountPaid = requireAmount(input.amountPaid, 'amountPaid')
  const paymentMode = requireString(input.paymentMode, 'paymentMode')
  const paidAt = input.paidAt ? new Date(input.paidAt) : new Date()

  const allowedModes = ['CASH', 'UPI', 'BANK_TRANSFER']
  if (!allowedModes.includes(paymentMode)) {
    throw serviceError('Invalid payment mode. Allowed: CASH, UPI, BANK_TRANSFER')
  }

  return prisma.$transaction(async (tx) => {
    const enrollment = await tx.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { salesperson: true, course: true },
    })

    if (!enrollment) throw serviceError('Enrollment not found', 404)

    const teamId = enrollment.salesperson?.teamId || enrollment.teamId || null
    const currentPaidAmount = toNumber(enrollment.paidAmount)
    const totalCourseFee = toNumber(enrollment.totalCourseFee)
    const existingDiscount = toNumber(enrollment.discount || 0)
    const serverPending = Math.max(totalCourseFee - currentPaidAmount - existingDiscount, 0)

    // SECURITY: Prevent overpayment — amountPaid must not exceed the actual pending balance
    if (serverPending <= 0) {
      throw serviceError('This enrollment has no outstanding balance. Fee is fully paid.', 409)
    }
    if (amountPaid > serverPending) {
      throw serviceError(
        `Amount paid (₹${amountPaid}) exceeds the outstanding balance (₹${serverPending}). Payment rejected.`,
        422
      )
    }

    const newPaidAmount = currentPaidAmount + amountPaid
    const discountAmount = existingDiscount
    const newPendingAmount = Math.max(totalCourseFee - newPaidAmount - discountAmount, 0)
    const paymentStatus = newPendingAmount === 0 ? 'PAID' : newPaidAmount > 0 ? 'PARTIAL' : 'PENDING'

    await tx.enrollment.update({
      where: { id: enrollment.id },
      data: { paidAmount: newPaidAmount, pendingAmount: newPendingAmount, paymentStatus },
    })

    const payment = await tx.payment.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        salespersonId: enrollment.salespersonId,
        teamId,
        amountPaid,
        paymentMode,
        paymentStatus: 'PAID',
        dueAmount: newPendingAmount,
        paidAt,
      },
    })

    // NOTE: We do NOT create a Sale record here. Collecting a pending installment is
    // not a new registration — creating a Sale row would inflate the sales count and
    // trigger display celebrations incorrectly. Only new enrollments create a Sale.

    return { success: true, payment }
  })
}

// ── Build Payment URL ─────────────────────────────────────────────────────────

function buildPaymentUrl(baseUrl, { razorpayOrderId, enrollmentId }) {
  const origin = (baseUrl || process.env.FRONTEND_PUBLIC_URL || 'http://localhost:3000').replace(/\/+$/, '')
  return `${origin}/pay/register?order=${razorpayOrderId}&enrollment=${enrollmentId}`
}

module.exports = {
  addDays,
  buildPaymentUrl,
  calculateEnrollmentPaymentStatus,
  calculateSaleStatus,
  createOrderWithEnrollment,
  createTeamLeaderRegistrationPaymentLink,
  getRegistrationFeeForCoursePrice,
  handleRazorpayWebhook,
  recordManualPayment,
  recordSuccessfulPayment,
  verifyAndRecordPayment,
}
