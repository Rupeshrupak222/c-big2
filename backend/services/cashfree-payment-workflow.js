const crypto = require('crypto')

const DAY_MS = 24 * 60 * 60 * 1000
const CASHFREE_API_VERSION = '2023-08-01'

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

function addDays(date, days) {
  return new Date(date.getTime() + Number(days) * DAY_MS)
}

function getCashfreeBaseUrl() {
  return process.env.CASHFREE_ENV === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg'
}

function getCashfreeHeaders() {
  return {
    'Content-Type': 'application/json',
    'x-client-id': process.env.CASHFREE_APP_ID || '',
    'x-client-secret': process.env.CASHFREE_SECRET_KEY || '',
    'x-api-version': process.env.CASHFREE_API_VERSION || CASHFREE_API_VERSION,
  }
}

function hasCashfreeCredentials() {
  return Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY)
}

function paymentConfigurationError() {
  const error = new Error('Cashfree payment verification is not configured')
  error.statusCode = 503
  return error
}

function assertOrderMatchesEnrollment(cashfreeOrderId, enrollmentId) {
  const expectedPrefix = `adyapan_${enrollmentId}_`
  if (!cashfreeOrderId.startsWith(expectedPrefix)) {
    const error = new Error('Cashfree order does not belong to this enrollment')
    error.statusCode = 400
    throw error
  }
}

function isCashfreeProduction() {
  return process.env.CASHFREE_ENV === 'production'
}

function cashfreePublicUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return null

  try {
    const url = new URL(value.trim())
    if (isCashfreeProduction() && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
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

function verifyCashfreeWebhookSignature({ rawBody, timestamp, signature, secret }) {
  if (!rawBody || !timestamp || !signature || !secret) return false
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}${rawBody}`)
    .digest('base64')

  if (expected.length !== signature.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

function requireString(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    const error = new Error(`${field} is required`)
    error.statusCode = 400
    throw error
  }
  return value.trim()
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

function requireEmail(value) {
  const email = requireString(value, 'email').toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const error = new Error('email must be a valid email address')
    error.statusCode = 400
    throw error
  }
  return email
}

function normalizeMobile(value) {
  const mobile = requireString(value, 'mobile').replace(/\D/g, '')
  if (mobile.length !== 10) {
    const error = new Error('mobile must be exactly 10 digits')
    error.statusCode = 400
    throw error
  }
  return mobile
}

function requireAmount(value, field = 'amount') {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    const error = new Error(`${field} must be a positive number`)
    error.statusCode = 400
    throw error
  }
  return amount
}

function getRegistrationFeeForCoursePrice(coursePrice) {
  const price = Number(coursePrice)

  if (price === 3000) return 1000
  if ([3500, 5000, 50000].includes(price)) return 1500
  return 2000
}

function resolveFeeType(value) {
  const feeType = String(value || 'COURSE_FEE').trim().toUpperCase()
  if (!['REGISTRATION', 'COURSE_FEE', 'INSTALLMENT', 'PENDING_FEE'].includes(feeType)) {
    const error = new Error('feeType must be REGISTRATION, COURSE_FEE, INSTALLMENT, or PENDING_FEE')
    error.statusCode = 400
    throw error
  }
  return feeType
}

async function findTeamSalesperson(prisma, { teamLeaderId, salespersonId }) {
  const leaderId = requireString(teamLeaderId, 'teamLeaderId')
  const memberId = requireString(salespersonId, 'salespersonId')

  const team = await prisma.team.findFirst({
    where: { teamLeaderId: leaderId },
    include: { teamLeader: true },
  })

  if (!team || !team.teamLeader?.isActive) {
    const error = new Error('Active team leader team is required')
    error.statusCode = 404
    throw error
  }

  if (memberId === leaderId) {
    return { team, salesperson: team.teamLeader }
  }

  const salesperson = await prisma.user.findUnique({ where: { id: memberId } })
  if (!salesperson || salesperson.role !== 'SALES_MEMBER' || salesperson.teamId !== team.id || !salesperson.isActive) {
    const error = new Error('Salesperson must be an active member of this team leader team')
    error.statusCode = 400
    throw error
  }

  return { team, salesperson }
}

async function findOrCreatePaymentStudent(prisma, input) {
  const name = formatPersonName(input.studentName || input.name)
  if (!/^[A-Z][a-z]*(?: [A-Z][a-z]*)*$/.test(name)) {
    const error = new Error('studentName must contain letters only and start with a capital letter')
    error.statusCode = 400
    throw error
  }
  const mobile = normalizeMobile(input.mobile || input.phone)
  const email = requireEmail(input.email)

  const existing = await prisma.student.findFirst({
    where: {
      OR: [
        { mobile },
        { email },
      ],
    },
  })

  if (existing) {
    return prisma.student.update({
      where: { id: existing.id },
      data: {
        name,
        mobile: existing.mobile || mobile,
        email: existing.email || email,
      },
    })
  }

  return prisma.student.create({
    data: {
      name,
      email,
      mobile,
    },
  })
}

function buildRegisterPaymentUrl(baseUrl, order) {
  const origin = requireString(baseUrl || process.env.FRONTEND_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000', 'paymentBaseUrl')
    .replace(/\/+$/, '')
  const url = new URL('/pay/register', origin)
  url.searchParams.set('session', order.paymentSessionId)
  url.searchParams.set('order', order.cashfreeOrderId)
  url.searchParams.set('enrollment', order.enrollmentId)
  return url.toString()
}

async function createTeamLeaderRegistrationPaymentLink(prisma, teamLeaderId, input) {
  const { salesperson } = await findTeamSalesperson(prisma, {
    teamLeaderId,
    salespersonId: input.salespersonId,
  })
  const student = await findOrCreatePaymentStudent(prisma, input)
  const order = await createCashfreeOrderWithEnrollment(prisma, {
    studentId: student.id,
    courseId: input.courseId,
    salespersonId: salesperson.id,
    feeType: 'REGISTRATION',
    returnUrl: input.returnUrl,
    notifyUrl: input.notifyUrl,
  })
  const paymentLink = buildRegisterPaymentUrl(input.paymentBaseUrl, order)

  return {
    ...order,
    student,
    amount: Number(order.order?.order_amount || 0),
    paymentLink,
  }
}

async function createCashfreeOrderWithEnrollment(prisma, input) {
  const salespersonId = requireString(input.salespersonId, 'salespersonId')
  const courseId = requireString(input.courseId, 'courseId')
  const feeType = resolveFeeType(input.feeType)
  const studentId = input.studentId ? String(input.studentId).trim() : null
  const leadId = input.leadId ? String(input.leadId).trim() : null

  if (!studentId && !leadId) {
    const error = new Error('studentId or leadId is required')
    error.statusCode = 400
    throw error
  }

  const salesperson = await prisma.user.findUnique({ where: { id: salespersonId } })
  if (!salesperson || !['SALES_MEMBER', 'TEAM_LEADER'].includes(salesperson.role) || !salesperson.isActive) {
    const error = new Error('Valid active salesperson or team leader is required')
    error.statusCode = 400
    throw error
  }

  const course = await prisma.course.findUnique({ where: { id: courseId } })
  if (!course || !course.isActive) {
    const error = new Error('Valid active course is required')
    error.statusCode = 400
    throw error
  }

  const amount = feeType === 'REGISTRATION'
    ? getRegistrationFeeForCoursePrice(course.price)
    : requireAmount(input.amount)

  let student = null
  let lead = null

  if (studentId) {
    student = await prisma.student.findUnique({ where: { id: studentId } })
  }

  if (!student && leadId) {
    lead = await prisma.lead.findUnique({ where: { id: leadId } })
    if (!lead) {
      const error = new Error('Lead not found')
      error.statusCode = 404
      throw error
    }

    const email = lead.email || `${lead.mobile}@lead.adyapan.local`
    student = await prisma.student.upsert({
      where: { email },
      update: {
        name: lead.name,
        mobile: lead.mobile,
        createdFromLeadId: lead.id,
      },
      create: {
        name: lead.name,
        email,
        mobile: lead.mobile,
        createdFromLeadId: lead.id,
      },
    })
  }

  if (!student) {
    const error = new Error('Student not found')
    error.statusCode = 404
    throw error
  }

  const now = new Date()
  const courseEndDate = addDays(now, course.durationDays)
  const enrollment = await prisma.enrollment.findFirst({
    where: {
      studentId: student.id,
      courseId: course.id,
      salespersonId: salesperson.id,
    },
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
      courseStartDate: now,
      courseEndDate,
      courseDurationDays: course.durationDays,
      accessValidTill: courseEndDate,
      updatedAt: now,
    },
  })

  const metadata = {
    project: 'ADYAPAN_CRM',
    studentId: student.id,
    leadId: leadId || '',
    courseId: course.id,
    salespersonId: salesperson.id,
    enrollmentId: savedEnrollment.id,
    feeType,
    amount: amount.toString(),
  }

  const order = await createCashfreeOrder({
    amount,
    metadata,
    customer: {
      id: student.id,
      name: student.name,
      email: student.email,
      phone: student.mobile,
    },
    returnUrl: input.returnUrl,
    notifyUrl: input.notifyUrl,
  })

  return {
    success: true,
    order,
    paymentSessionId: order.payment_session_id,
    cashfreeOrderId: order.order_id,
    enrollmentId: savedEnrollment.id,
    studentId: student.id,
    courseId: course.id,
    salespersonId: salesperson.id,
    feeType,
  }
}

async function createCashfreeOrder({ amount, metadata, customer, returnUrl, notifyUrl }) {
  const orderId = `adyapan_${metadata.enrollmentId}_${Date.now()}`

  if (!hasCashfreeCredentials()) {
    return {
      order_id: orderId,
      order_amount: amount,
      order_currency: 'INR',
      payment_session_id: `session_local_${Date.now()}`,
      order_status: 'ACTIVE',
      order_tags: metadata,
      mode: 'local_stub',
    }
  }

  const orderMeta = {}
  // Callback destinations are an application configuration boundary. Never let a
  // sales request redirect a payer or make Cashfree post customer data elsewhere.
  const cashfreeReturnUrl = cashfreePublicUrl(process.env.CASHFREE_RETURN_URL)
  const cashfreeNotifyUrl = cashfreePublicUrl(process.env.CASHFREE_NOTIFY_URL)
  if (cashfreeReturnUrl) orderMeta.return_url = cashfreeReturnUrl
  if (cashfreeNotifyUrl) orderMeta.notify_url = cashfreeNotifyUrl

  const body = {
    order_id: orderId,
    order_amount: amount,
    order_currency: 'INR',
    customer_details: {
      customer_id: customer.id,
      customer_name: customer.name,
      customer_email: customer.email,
      customer_phone: customer.phone,
    },
    order_meta: orderMeta,
    order_note: `Adyapan CRM ${metadata.feeType}`,
    order_tags: metadata,
  }

  const response = await fetch(`${getCashfreeBaseUrl()}/orders`, {
    method: 'POST',
    headers: getCashfreeHeaders(),
    body: JSON.stringify(body),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload.message || payload.error_description || 'Cashfree order creation failed')
    error.statusCode = response.status
    throw error
  }

  return payload
}

async function fetchCashfreeOrderPayments(orderId) {
  if (!hasCashfreeCredentials()) return []

  const response = await fetch(`${getCashfreeBaseUrl()}/orders/${encodeURIComponent(orderId)}/payments`, {
    method: 'GET',
    headers: getCashfreeHeaders(),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload.message || payload.error_description || 'Cashfree payment verification failed')
    error.statusCode = response.status
    throw error
  }

  return Array.isArray(payload) ? payload : []
}

async function recordSuccessfulPayment(prisma, input) {
  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')
  const cashfreeOrderId = requireString(input.cashfreeOrderId, 'cashfreeOrderId')
  const cashfreePaymentId = requireString(input.cashfreePaymentId, 'cashfreePaymentId')
  const amountPaid = requireAmount(input.amountPaid)

  return prisma.$transaction(async (tx) => {
    const duplicate = await tx.payment.findFirst({
      where: {
        OR: [
          { cashfreePaymentId },
          { cashfreeOrderId, paymentStatus: 'PAID' },
        ],
      },
      include: { sale: true },
    })

    if (duplicate) {
      return { success: true, idempotent: true, payment: duplicate, sale: duplicate.sale }
    }

    const enrollment = await tx.enrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        course: true,
        student: true,
        salesperson: true,
      },
    })

    if (!enrollment) {
      const error = new Error('Enrollment not found')
      error.statusCode = 404
      throw error
    }

    if (!['SALES_MEMBER', 'TEAM_LEADER'].includes(enrollment.salesperson.role)) {
      const error = new Error('Enrollment salesperson must be a sales member or team leader')
      error.statusCode = 400
      throw error
    }

    const teamId = enrollment.salesperson.teamId
    const paidAmount = toNumber(enrollment.paidAmount) + amountPaid
    const totalCourseFee = toNumber(enrollment.totalCourseFee)
    const pendingAmount = Math.max(totalCourseFee - paidAmount, 0)
    const paymentStatus = calculateEnrollmentPaymentStatus({
      paidAmount,
      totalCourseFee,
      dueDate: input.dueDate || null,
    })
    const courseStartDate = enrollment.courseStartDate || new Date()
    const courseEndDate = addDays(courseStartDate, enrollment.course.durationDays)

    const updatedEnrollment = await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        teamId,
        paidAmount,
        pendingAmount,
        paymentStatus,
        courseDurationDays: enrollment.course.durationDays,
        courseEndDate,
        accessValidTill: courseEndDate,
      },
    })

    const payment = await tx.payment.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        salespersonId: enrollment.salespersonId,
        teamId,
        amountPaid,
        paymentMode: input.paymentMode || 'CASHFREE',
        paymentStatus: 'PAID',
        cashfreeOrderId,
        cashfreePaymentId,
        cashfreeSignature: input.cashfreeSignature || null,
        dueAmount: pendingAmount,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
      },
    })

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

    const lead = await tx.lead.findFirst({
      where: {
        OR: [
          { student: { id: enrollment.studentId } },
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

async function verifyAndRecordCashfreePayment(prisma, input) {
  if (!hasCashfreeCredentials()) throw paymentConfigurationError()

  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')
  const cashfreeOrderId = requireString(input.cashfreeOrderId || input.order_id, 'cashfreeOrderId')
  assertOrderMatchesEnrollment(cashfreeOrderId, enrollmentId)
  const verifiedPayments = await fetchCashfreeOrderPayments(cashfreeOrderId)
  const successful = verifiedPayments.find(payment => payment.payment_status === 'SUCCESS')

  if (!successful) {
    const error = new Error('Cashfree payment is not successful')
    error.statusCode = 400
    throw error
  }

  const cashfreePaymentId = input.cashfreePaymentId || successful?.cf_payment_id || `cf_local_${Date.now()}`
  const amountPaid = input.amountPaid || successful?.payment_amount

  return recordSuccessfulPayment(prisma, {
    ...input,
    enrollmentId,
    cashfreeOrderId,
    cashfreePaymentId: String(cashfreePaymentId),
    amountPaid: successful.payment_amount,
    paymentMode: 'CASHFREE',
    paidAt: successful?.payment_time || input.paidAt || new Date(),
  })
}

async function handleCashfreeWebhook(prisma, { rawBody, timestamp, signature }) {
  const secret = process.env.CASHFREE_WEBHOOK_SECRET

  // Always require webhook signature verification — reject if secret is not configured
  if (!secret) {
    const error = new Error('CASHFREE_WEBHOOK_SECRET is not configured. Cannot process webhooks securely.')
    error.statusCode = 503
    throw error
  }

  const valid = verifyCashfreeWebhookSignature({ rawBody, timestamp, signature, secret })
  if (!valid) {
    const error = new Error('Invalid Cashfree webhook signature')
    error.statusCode = 400
    throw error
  }

  const event = JSON.parse(rawBody)
  const eventType = String(event.type || event.event || '').toUpperCase()
  const order = event.data?.order || event.order || {}
  const payment = event.data?.payment || event.payment || {}
  const tags = order.order_tags || event.data?.order_tags || {}

  if (eventType.includes('FAILED')) {
    return markPaymentFailed(prisma, { order, payment, tags })
  }

  if (!eventType.includes('SUCCESS') && payment.payment_status !== 'SUCCESS') {
    return { success: true, ignored: true, reason: eventType || payment.payment_status || 'unsupported_event' }
  }

  const enrollmentId = tags.enrollmentId || event.data?.customer_details?.enrollmentId
  const cashfreeOrderId = order.order_id || payment.order_id
  const cashfreePaymentId = payment.cf_payment_id || payment.payment_id || cashfreeOrderId
  const amountPaid = Number(payment.payment_amount || order.order_amount || tags.amount || 0)

  const verifiedEnrollmentId = requireString(enrollmentId, 'enrollmentId')
  const verifiedOrderId = requireString(cashfreeOrderId, 'cashfreeOrderId')
  assertOrderMatchesEnrollment(verifiedOrderId, verifiedEnrollmentId)

  return recordSuccessfulPayment(prisma, {
    enrollmentId: verifiedEnrollmentId,
    cashfreeOrderId: verifiedOrderId,
    cashfreePaymentId: String(cashfreePaymentId),
    amountPaid,
    paidAt: payment.payment_time || new Date(),
    cashfreeSignature: signature,
  })
}

async function markPaymentFailed(prisma, { order = {}, payment = {}, tags = {} }) {
  const enrollmentId = tags.enrollmentId
  if (!enrollmentId) return { success: true, ignored: true, reason: 'missing_enrollment' }

  return prisma.$transaction(async (tx) => {
    const cashfreeOrderId = order.order_id || payment.order_id || null
    const cashfreePaymentId = payment.cf_payment_id || payment.payment_id || null

    if (cashfreePaymentId || cashfreeOrderId) {
      const duplicate = await tx.payment.findFirst({
        where: {
          OR: [
            ...(cashfreePaymentId ? [{ cashfreePaymentId: String(cashfreePaymentId) }] : []),
            ...(cashfreeOrderId ? [{ cashfreeOrderId, paymentStatus: 'FAILED' }] : []),
          ],
        },
      })
      if (duplicate) return { success: true, idempotent: true, payment: duplicate }
    }

    const enrollment = await tx.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { salesperson: true },
    })
    if (!enrollment) return { success: true, ignored: true, reason: 'missing_enrollment' }

    const successfulPayment = await tx.payment.findFirst({
      where: { enrollmentId, paymentStatus: 'PAID' },
      select: { id: true },
    })
    if (successfulPayment) {
      return { success: true, ignored: true, reason: 'enrollment_already_has_successful_payment' }
    }

    await tx.enrollment.update({
      where: { id: enrollmentId },
      data: { paymentStatus: 'FAILED', teamId: enrollment.salesperson.teamId },
    })

    const paymentRecord = await tx.payment.create({
      data: {
        enrollmentId,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        salespersonId: enrollment.salespersonId,
        teamId: enrollment.salesperson.teamId,
        amountPaid: Number(payment.payment_amount || order.order_amount || 0),
        paymentMode: 'CASHFREE',
        paymentStatus: 'FAILED',
        cashfreeOrderId,
        cashfreePaymentId: cashfreePaymentId ? String(cashfreePaymentId) : null,
        dueAmount: enrollment.pendingAmount,
      },
    })

    return { success: true, payment: paymentRecord }
  })
}

async function recordManualPayment(prisma, input) {
  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')
  const amountPaid = requireAmount(input.amountPaid, 'amountPaid')
  const paymentMode = requireString(input.paymentMode, 'paymentMode')
  const paidAt = input.paidAt ? new Date(input.paidAt) : new Date()
  const notes = input.notes || null

  const allowedModes = ['CASH', 'UPI', 'BANK_TRANSFER']
  if (!allowedModes.includes(paymentMode)) {
    const error = new Error('Invalid payment mode for manual payment. Allowed: CASH, UPI, BANK_TRANSFER')
    error.statusCode = 400
    throw error
  }

  return prisma.$transaction(async (tx) => {
    const enrollment = await tx.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { salesperson: true, course: true },
    })

    if (!enrollment) {
      const error = new Error('Enrollment not found')
      error.statusCode = 404
      throw error
    }

    const teamId = enrollment.salesperson?.teamId || enrollment.teamId || null
    const newPaidAmount = toNumber(enrollment.paidAmount) + amountPaid
    const totalCourseFee = toNumber(enrollment.totalCourseFee)
    const newPendingAmount = Math.max(totalCourseFee - newPaidAmount, 0)

    const paymentStatus = calculateEnrollmentPaymentStatus({
      paidAmount: newPaidAmount,
      totalCourseFee,
    })

    // Update enrollment
    await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        paidAmount: newPaidAmount,
        pendingAmount: newPendingAmount,
        paymentStatus,
      },
    })

    // Create payment record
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

    // Create sale record
    const sale = await tx.sale.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        salespersonId: enrollment.salespersonId,
        teamId,
        amount: amountPaid,
        saleStatus: calculateSaleStatus({ paidAmount: newPaidAmount, totalCourseFee }),
        paymentId: payment.id,
      },
    })

    return { success: true, payment, sale }
  })
}

module.exports = {
  addDays,
  assertOrderMatchesEnrollment,
  calculateEnrollmentPaymentStatus,
  calculateSaleStatus,
  createCashfreeOrderWithEnrollment,
  createTeamLeaderRegistrationPaymentLink,
  getRegistrationFeeForCoursePrice,
  handleCashfreeWebhook,
  recordSuccessfulPayment,
  recordManualPayment,
  verifyAndRecordCashfreePayment,
  verifyCashfreeWebhookSignature,
  buildRegisterPaymentUrl,
}
