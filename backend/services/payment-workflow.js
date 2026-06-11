const crypto = require('crypto')

const DAY_MS = 24 * 60 * 60 * 1000

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

function addDays(date, days) {
  return new Date(date.getTime() + Number(days) * DAY_MS)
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

function verifyRazorpayPaymentSignature({ orderId, paymentId, signature, secret }) {
  if (!orderId || !paymentId || !signature || !secret) return false
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')

  if (expected.length !== signature.length) return false
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
}

function verifyRazorpayWebhookSignature({ rawBody, signature, secret }) {
  if (!rawBody || !signature || !secret) return false
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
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

async function createRazorpayOrderWithEnrollment(prisma, input) {
  const salespersonId = requireString(input.salespersonId, 'salespersonId')
  const courseId = requireString(input.courseId, 'courseId')
  const amount = requireAmount(input.amount)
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

  const notes = {
    studentId: student.id,
    leadId: leadId || '',
    courseId: course.id,
    salespersonId: salesperson.id,
    enrollmentId: savedEnrollment.id,
  }

  const order = await createRazorpayOrder({
    amountInPaise: Math.round(amount * 100),
    notes,
  })

  return {
    success: true,
    order,
    enrollmentId: savedEnrollment.id,
    studentId: student.id,
    courseId: course.id,
    salespersonId: salesperson.id,
  }
}

async function createRazorpayOrder({ amountInPaise, notes }) {
  const keyId = process.env.RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET

  if (!keyId || !keySecret) {
    return {
      id: `order_local_${Date.now()}`,
      amount: amountInPaise,
      currency: 'INR',
      receipt: `rcpt_${Date.now()}`,
      status: 'created',
      notes,
      mode: 'local_stub',
    }
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `rcpt_${Date.now()}`,
      notes,
    }),
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error(payload.error?.description || 'Razorpay order creation failed')
    error.statusCode = response.status
    throw error
  }

  return payload
}

async function recordSuccessfulPayment(prisma, input) {
  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')
  const razorpayOrderId = requireString(input.razorpayOrderId, 'razorpayOrderId')
  const razorpayPaymentId = requireString(input.razorpayPaymentId, 'razorpayPaymentId')
  const amountPaid = requireAmount(input.amountPaid)

  return prisma.$transaction(async (tx) => {
    const duplicate = await tx.payment.findFirst({
      where: {
        OR: [
          { razorpayPaymentId },
          { razorpayOrderId, paymentStatus: 'PAID' },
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
        paymentMode: input.paymentMode || 'RAZORPAY',
        paymentStatus: 'PAID',
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: input.razorpaySignature || null,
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

async function verifyAndRecordPayment(prisma, input) {
  const secret = process.env.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_SECRET
  const valid = verifyRazorpayPaymentSignature({
    orderId: input.razorpayOrderId,
    paymentId: input.razorpayPaymentId,
    signature: input.razorpaySignature,
    secret,
  })

  if (!valid) {
    const error = new Error('Invalid Razorpay payment signature')
    error.statusCode = 400
    throw error
  }

  return recordSuccessfulPayment(prisma, input)
}

async function handleRazorpayWebhook(prisma, { rawBody, signature }) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  const valid = verifyRazorpayWebhookSignature({ rawBody, signature, secret })

  if (!valid) {
    const error = new Error('Invalid Razorpay webhook signature')
    error.statusCode = 400
    throw error
  }

  const event = JSON.parse(rawBody)
  const paymentEntity = event.payload?.payment?.entity
  const orderEntity = event.payload?.order?.entity

  if (!paymentEntity && !orderEntity) {
    return { success: true, ignored: true, reason: 'unsupported_event' }
  }

  if (event.event === 'payment.failed') {
    return markPaymentFailed(prisma, paymentEntity)
  }

  if (event.event !== 'payment.captured' && event.event !== 'order.paid') {
    return { success: true, ignored: true, reason: event.event }
  }

  const notes = paymentEntity?.notes || orderEntity?.notes || {}
  const enrollmentId = notes.enrollmentId
  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id
  const razorpayPaymentId = paymentEntity?.id
  const amountPaid = Number(paymentEntity?.amount || orderEntity?.amount_paid || 0) / 100

  return recordSuccessfulPayment(prisma, {
    enrollmentId,
    razorpayOrderId,
    razorpayPaymentId,
    amountPaid,
    paidAt: paymentEntity?.created_at ? new Date(paymentEntity.created_at * 1000) : new Date(),
  })
}

async function markPaymentFailed(prisma, paymentEntity) {
  const notes = paymentEntity?.notes || {}
  const enrollmentId = notes.enrollmentId
  if (!enrollmentId) return { success: true, ignored: true, reason: 'missing_enrollment' }

  return prisma.$transaction(async (tx) => {
    if (paymentEntity?.id || paymentEntity?.order_id) {
      const duplicate = await tx.payment.findFirst({
        where: {
          OR: [
            ...(paymentEntity?.id ? [{ razorpayPaymentId: paymentEntity.id }] : []),
            ...(paymentEntity?.order_id ? [{ razorpayOrderId: paymentEntity.order_id, paymentStatus: 'FAILED' }] : []),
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

    const payment = await tx.payment.create({
      data: {
        enrollmentId,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        salespersonId: enrollment.salespersonId,
        teamId: enrollment.salesperson.teamId,
        amountPaid: Number(paymentEntity?.amount || 0) / 100,
        paymentMode: 'RAZORPAY',
        paymentStatus: 'FAILED',
        razorpayOrderId: paymentEntity?.order_id || null,
        razorpayPaymentId: paymentEntity?.id || null,
        dueAmount: enrollment.pendingAmount,
      },
    })

    return { success: true, payment }
  })
}

module.exports = {
  addDays,
  calculateEnrollmentPaymentStatus,
  calculateSaleStatus,
  createRazorpayOrderWithEnrollment,
  recordSuccessfulPayment,
  verifyAndRecordPayment,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  handleRazorpayWebhook,
}
