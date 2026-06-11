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

function requireAmount(value, field = 'amount') {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    const error = new Error(`${field} must be a positive number`)
    error.statusCode = 400
    throw error
  }
  return amount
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

async function createCashfreeOrderWithEnrollment(prisma, input) {
  const salespersonId = requireString(input.salespersonId, 'salespersonId')
  const courseId = requireString(input.courseId, 'courseId')
  const amount = requireAmount(input.amount)
  const feeType = resolveFeeType(input.feeType)
  const studentId = input.studentId ? String(input.studentId).trim() : null
  const leadId = input.leadId ? String(input.leadId).trim() : null

  if (!studentId && !leadId) {
    const error = new Error('studentId or leadId is required')
    error.statusCode = 400
    throw error
  }

  const salesperson = await prisma.user.findUnique({ where: { id: salespersonId } })
  if (!salesperson || salesperson.role !== 'SALES_MEMBER' || !salesperson.isActive) {
    const error = new Error('Valid active SALES_MEMBER salesperson is required')
    error.statusCode = 400
    throw error
  }

  const course = await prisma.course.findUnique({ where: { id: courseId } })
  if (!course || !course.isActive) {
    const error = new Error('Valid active course is required')
    error.statusCode = 400
    throw error
  }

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
    order_meta: {
      return_url: returnUrl || process.env.CASHFREE_RETURN_URL || '',
      notify_url: notifyUrl || process.env.CASHFREE_NOTIFY_URL || '',
    },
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

    if (enrollment.salesperson.role !== 'SALES_MEMBER') {
      const error = new Error('Enrollment salesperson must be a SALES_MEMBER')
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
  const cashfreeOrderId = requireString(input.cashfreeOrderId || input.order_id, 'cashfreeOrderId')
  const verifiedPayments = await fetchCashfreeOrderPayments(cashfreeOrderId)
  const successful = verifiedPayments.find(payment => payment.payment_status === 'SUCCESS')

  if (hasCashfreeCredentials() && !successful) {
    const error = new Error('Cashfree payment is not successful')
    error.statusCode = 400
    throw error
  }

  const cashfreePaymentId = input.cashfreePaymentId || successful?.cf_payment_id || `cf_local_${Date.now()}`
  const amountPaid = input.amountPaid || successful?.payment_amount

  return recordSuccessfulPayment(prisma, {
    ...input,
    cashfreeOrderId,
    cashfreePaymentId: String(cashfreePaymentId),
    amountPaid,
    paymentMode: 'CASHFREE',
    paidAt: successful?.payment_time || input.paidAt || new Date(),
  })
}

async function handleCashfreeWebhook(prisma, { rawBody, timestamp, signature }) {
  const secret = process.env.CASHFREE_WEBHOOK_SECRET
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

  return recordSuccessfulPayment(prisma, {
    enrollmentId,
    cashfreeOrderId,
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

module.exports = {
  addDays,
  calculateEnrollmentPaymentStatus,
  calculateSaleStatus,
  createCashfreeOrderWithEnrollment,
  handleCashfreeWebhook,
  recordSuccessfulPayment,
  verifyAndRecordCashfreePayment,
  verifyCashfreeWebhookSignature,
}
