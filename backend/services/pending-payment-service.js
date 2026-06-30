/**
 * Pending Payment Link Service
 * 
 * Handles creation, management, and tracking of pending (balance) payment links.
 * After a student pays registration fee, a pending payment link is generated
 * for the remaining course fee.
 *
 * Flow:
 *  1. Team Leader / Admin generates a pending payment link for an enrollment
 *  2. Link is shared via WhatsApp / Email / Copy
 *  3. Student opens /pay/balance/{linkId} and pays via Cashfree
 *  4. Webhook updates enrollment.paidAmount and marks link as PAID
 */

const {
  createCashfreeOrderWithEnrollment,
  buildRegisterPaymentUrl,
  recordSuccessfulPayment,
} = require('./cashfree-payment-workflow')

function serviceError(message, statusCode = 400) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function requireString(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw serviceError(`${field} is required`)
  }
  return value.trim()
}

function requirePositiveNumber(value, field) {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) {
    throw serviceError(`${field} must be a positive number`)
  }
  return num
}

/**
 * Generate a pending (balance) payment link for an enrollment
 */
async function createPendingPaymentLink(prisma, input) {
  const enrollmentId = requireString(input.enrollmentId, 'enrollmentId')
  const requestedAmount = input.amount ? requirePositiveNumber(input.amount, 'amount') : null
  const sentVia = input.sentVia || null // EMAIL, WHATSAPP, SMS, MANUAL

  // Load enrollment with related data
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      student: true,
      course: true,
      salesperson: true,
    },
  })

  if (!enrollment) {
    throw serviceError('Enrollment not found', 404)
  }

  const pendingAmount = Number(enrollment.pendingAmount)
  if (pendingAmount <= 0) {
    throw serviceError('This enrollment has no pending amount. Fee is fully paid.')
  }

  // Use requested amount or full pending amount
  const linkAmount = requestedAmount
    ? Math.min(requestedAmount, pendingAmount)
    : pendingAmount

  if (linkAmount <= 0) {
    throw serviceError('Payment link amount must be greater than zero')
  }

  // Expire any existing ACTIVE links for this enrollment (one active link at a time)
  await prisma.paymentLink.updateMany({
    where: {
      enrollmentId,
      status: 'ACTIVE',
    },
    data: {
      status: 'EXPIRED',
    },
  })

  // Create Cashfree order for the pending amount
  const orderResult = await createCashfreeOrderWithEnrollment(prisma, {
    studentId: enrollment.studentId,
    courseId: enrollment.courseId,
    salespersonId: enrollment.salespersonId,
    feeType: 'PENDING_FEE',
    amount: linkAmount,
    returnUrl: input.returnUrl,
    notifyUrl: input.notifyUrl,
  })

  // Build the payment link URL
  const baseUrl = (
    input.paymentBaseUrl ||
    process.env.FRONTEND_PUBLIC_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '')

  // Create PaymentLink record in DB
  const paymentLink = await prisma.paymentLink.create({
    data: {
      enrollmentId,
      studentId: enrollment.studentId,
      courseId: enrollment.courseId,
      salespersonId: enrollment.salespersonId,
      teamId: enrollment.salesperson?.teamId || null,
      amount: linkAmount,
      feeType: 'PENDING_FEE',
      status: 'ACTIVE',
      cashfreeOrderId: orderResult.cashfreeOrderId,
      paymentSessionId: orderResult.paymentSessionId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      sentVia,
      sentAt: sentVia ? new Date() : null,
      linkUrl: null, // Set below
    },
  })

  // Build student-facing URL: /pay/balance/{linkId}
  const studentPayUrl = `${baseUrl}/pay/balance/${paymentLink.id}`

  // Update link with the generated URL
  await prisma.paymentLink.update({
    where: { id: paymentLink.id },
    data: { linkUrl: studentPayUrl },
  })

  return {
    success: true,
    paymentLink: studentPayUrl,
    linkId: paymentLink.id,
    amount: linkAmount,
    pendingAmount,
    studentName: enrollment.student.name,
    studentMobile: enrollment.student.mobile,
    studentEmail: enrollment.student.email,
    courseName: enrollment.course.name,
    cashfreeOrderId: orderResult.cashfreeOrderId,
    paymentSessionId: orderResult.paymentSessionId,
    expiresAt: paymentLink.expiresAt,
  }
}

/**
 * Get payment link details (public - for student to view and pay)
 */
async function getPaymentLinkPublic(prisma, linkId) {
  const link = await prisma.paymentLink.findUnique({
    where: { id: linkId },
    include: {
      student: { select: { name: true, email: true, mobile: true } },
      course: { select: { name: true, category: true, price: true } },
      enrollment: {
        select: {
          totalCourseFee: true,
          paidAmount: true,
          pendingAmount: true,
          paymentStatus: true,
        },
      },
    },
  })

  if (!link) {
    throw serviceError('Payment link not found', 404)
  }

  // Check if expired
  if (link.status === 'EXPIRED' || (link.expiresAt && new Date(link.expiresAt) < new Date())) {
    return {
      success: false,
      expired: true,
      message: 'This payment link has expired. Please contact your counselor for a new link.',
    }
  }

  if (link.status === 'PAID') {
    return {
      success: false,
      alreadyPaid: true,
      message: 'This payment has already been completed successfully.',
      paidAt: link.paidAt,
    }
  }

  if (link.status === 'CANCELLED') {
    return {
      success: false,
      cancelled: true,
      message: 'This payment link has been cancelled. Please contact your counselor.',
    }
  }

  return {
    success: true,
    linkId: link.id,
    amount: Number(link.amount),
    studentName: link.student.name,
    courseName: link.course.name,
    coursePrice: Number(link.course.price),
    totalCourseFee: Number(link.enrollment.totalCourseFee),
    paidAmount: Number(link.enrollment.paidAmount),
    pendingAmount: Number(link.enrollment.pendingAmount),
    paymentSessionId: link.paymentSessionId,
    cashfreeOrderId: link.cashfreeOrderId,
    expiresAt: link.expiresAt,
  }
}

/**
 * List all payment links for a specific enrollment
 */
async function getPaymentLinksForEnrollment(prisma, enrollmentId) {
  const links = await prisma.paymentLink.findMany({
    where: { enrollmentId },
    orderBy: { createdAt: 'desc' },
    include: {
      student: { select: { name: true, mobile: true, email: true } },
      course: { select: { name: true } },
    },
  })

  return links.map(link => ({
    id: link.id,
    amount: Number(link.amount),
    status: link.status,
    feeType: link.feeType,
    sentVia: link.sentVia,
    sentAt: link.sentAt,
    paidAt: link.paidAt,
    expiresAt: link.expiresAt,
    linkUrl: link.linkUrl,
    createdAt: link.createdAt,
    studentName: link.student.name,
    studentMobile: link.student.mobile,
    courseName: link.course.name,
  }))
}

/**
 * List all pending payment links (for admin/team-leader dashboard)
 */
async function listPendingPaymentLinks(prisma, filters = {}) {
  const where = { status: 'ACTIVE' }

  if (filters.teamId) where.teamId = filters.teamId
  if (filters.salespersonId) where.salespersonId = filters.salespersonId
  if (filters.studentId) where.studentId = filters.studentId

  const links = await prisma.paymentLink.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      student: { select: { name: true, mobile: true, email: true } },
      course: { select: { name: true } },
      enrollment: {
        select: {
          totalCourseFee: true,
          paidAmount: true,
          pendingAmount: true,
        },
      },
    },
  })

  return links.map(link => ({
    id: link.id,
    amount: Number(link.amount),
    status: link.status,
    feeType: link.feeType,
    sentVia: link.sentVia,
    sentAt: link.sentAt,
    linkUrl: link.linkUrl,
    expiresAt: link.expiresAt,
    createdAt: link.createdAt,
    studentName: link.student.name,
    studentMobile: link.student.mobile,
    studentEmail: link.student.email,
    courseName: link.course.name,
    totalCourseFee: Number(link.enrollment.totalCourseFee),
    paidAmount: Number(link.enrollment.paidAmount),
    pendingAmount: Number(link.enrollment.pendingAmount),
  }))
}

/**
 * Mark payment link as paid (called from webhook after successful payment)
 */
async function markPaymentLinkPaid(prisma, orderId) {
  // Check both cashfreeOrderId and razorpayOrderId
  const link = await prisma.paymentLink.findFirst({
    where: {
      status: 'ACTIVE',
      OR: [
        { cashfreeOrderId: orderId },
        { razorpayOrderId: orderId },
      ],
    },
  })

  if (!link) return null // not a payment link order

  await prisma.paymentLink.update({
    where: { id: link.id },
    data: {
      status: 'PAID',
      paidAt: new Date(),
    },
  })

  return link
}

/**
 * Cancel an active payment link
 */
async function cancelPaymentLink(prisma, linkId) {
  const link = await prisma.paymentLink.findUnique({
    where: { id: linkId },
  })

  if (!link) throw serviceError('Payment link not found', 404)
  if (link.status !== 'ACTIVE') throw serviceError('Only active links can be cancelled')

  return prisma.paymentLink.update({
    where: { id: linkId },
    data: { status: 'CANCELLED' },
  })
}

/**
 * Resend a payment link (update sentVia and sentAt)
 */
async function resendPaymentLink(prisma, linkId, sentVia) {
  const link = await prisma.paymentLink.findUnique({
    where: { id: linkId },
  })

  if (!link) throw serviceError('Payment link not found', 404)
  if (link.status !== 'ACTIVE') throw serviceError('Can only resend active links')

  await prisma.paymentLink.update({
    where: { id: linkId },
    data: {
      sentVia: sentVia || 'MANUAL',
      sentAt: new Date(),
    },
  })

  return {
    success: true,
    linkUrl: link.linkUrl,
    sentVia,
  }
}

/**
 * Get payment summary for a student (all enrollments + payment history)
 */
async function getStudentPaymentSummary(prisma, studentId) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      enrollments: {
        include: {
          course: { select: { name: true, category: true, price: true } },
          payments: {
            orderBy: { paidAt: 'desc' },
            select: {
              id: true,
              amountPaid: true,
              paymentMode: true,
              paymentStatus: true,
              paidAt: true,
              createdAt: true,
              cashfreeOrderId: true,
            },
          },
          paymentLinks: {
            where: { status: 'ACTIVE' },
            select: {
              id: true,
              amount: true,
              linkUrl: true,
              expiresAt: true,
              createdAt: true,
            },
          },
        },
        orderBy: { enrollmentDate: 'desc' },
      },
    },
  })

  if (!student) throw serviceError('Student not found', 404)

  const enrollmentSummaries = student.enrollments.map(enrollment => ({
    enrollmentId: enrollment.id,
    courseName: enrollment.course.name,
    courseCategory: enrollment.course.category,
    totalCourseFee: Number(enrollment.totalCourseFee),
    paidAmount: Number(enrollment.paidAmount),
    pendingAmount: Number(enrollment.pendingAmount),
    paymentStatus: enrollment.paymentStatus,
    enrollmentDate: enrollment.enrollmentDate,
    payments: enrollment.payments.map(p => ({
      id: p.id,
      amount: Number(p.amountPaid),
      mode: p.paymentMode,
      status: p.paymentStatus,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
    activePaymentLinks: enrollment.paymentLinks.map(l => ({
      id: l.id,
      amount: Number(l.amount),
      linkUrl: l.linkUrl,
      expiresAt: l.expiresAt,
    })),
  }))

  const totalFee = enrollmentSummaries.reduce((sum, e) => sum + e.totalCourseFee, 0)
  const totalPaid = enrollmentSummaries.reduce((sum, e) => sum + e.paidAmount, 0)
  const totalPending = enrollmentSummaries.reduce((sum, e) => sum + e.pendingAmount, 0)

  return {
    studentId: student.id,
    studentName: student.name,
    studentEmail: student.email,
    studentMobile: student.mobile,
    totalFee,
    totalPaid,
    totalPending,
    enrollments: enrollmentSummaries,
  }
}

module.exports = {
  createPendingPaymentLink,
  getPaymentLinkPublic,
  getPaymentLinksForEnrollment,
  listPendingPaymentLinks,
  markPaymentLinkPaid,
  cancelPaymentLink,
  resendPaymentLink,
  getStudentPaymentSummary,
}
