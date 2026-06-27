/**
 * Operations Service
 * Handles post-sales operations: enrollment tracking, payment reminders, batch views
 */

const ONLINE_MODES = new Set(['CASHFREE'])

function daysOld(date) {
  const now = Date.now()
  const created = new Date(date).getTime()
  return Math.floor((now - created) / (1000 * 60 * 60 * 24))
}

function getBatch(date) {
  const d = new Date(date)
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })
}

function enrollmentShape(enrollment) {
  const latestPayment = enrollment.payments?.[0]
  const isOnline = latestPayment ? ONLINE_MODES.has(latestPayment.paymentMode) : false
  const days = daysOld(enrollment.enrollmentDate)

  // Auto compute hold status: if pending payment > 10 days, treat as ON_HOLD
  let paymentStatus = enrollment.paymentStatus
  if (paymentStatus !== 'PAID' && days > 10) {
    paymentStatus = 'ON_HOLD'
  }

  return {
    id: enrollment.id,
    studentName: enrollment.student?.name || '',
    studentEmail: enrollment.student?.email || '',
    studentMobile: enrollment.student?.mobile || '',
    courseName: enrollment.course?.name || '',
    courseCategory: enrollment.course?.category || '',
    totalCourseFee: Number(enrollment.totalCourseFee),
    paidAmount: Number(enrollment.paidAmount),
    pendingAmount: Number(enrollment.pendingAmount),
    paymentStatus,
    paymentMode: latestPayment?.paymentMode || 'CASH',
    enrollmentDate: enrollment.enrollmentDate,
    courseStartDate: enrollment.courseStartDate,
    daysOld: days,
    batch: getBatch(enrollment.courseStartDate),
    isOnline,
    salespersonName: enrollment.salesperson?.name || '',
  }
}

async function getOperationsDashboard(prisma) {
  const enrollments = await prisma.enrollment.findMany({
    include: {
      student: true,
      course: true,
      salesperson: { select: { name: true } },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { enrollmentDate: 'desc' },
  })

  const shaped = enrollments.map(enrollmentShape)

  const totalEnrollments = shaped.length
  const paidEnrollments = shaped.filter(e => e.paymentStatus === 'PAID').length
  const pendingEnrollments = shaped.filter(e => ['PENDING', 'PARTIAL'].includes(e.paymentStatus)).length
  const overdueEnrollments = shaped.filter(e => e.paymentStatus === 'OVERDUE').length
  const onHoldEnrollments = shaped.filter(e => e.paymentStatus === 'ON_HOLD').length
  const totalRevenue = shaped.reduce((sum, e) => sum + e.paidAmount, 0)
  const pendingRevenue = shaped.reduce((sum, e) => sum + e.pendingAmount, 0)

  // Reminders
  const unpaid = shaped.filter(e => !['PAID', 'ON_HOLD'].includes(e.paymentStatus))
  const remindersDay5 = unpaid.filter(e => e.daysOld >= 5 && e.daysOld < 7).length
  const remindersDay7 = unpaid.filter(e => e.daysOld >= 7 && e.daysOld <= 10).length
  const remindersOverdue = shaped.filter(e => e.paymentStatus === 'ON_HOLD').length

  return {
    success: true,
    stats: {
      totalEnrollments,
      paidEnrollments,
      pendingEnrollments,
      overdueEnrollments,
      onHoldEnrollments,
      totalRevenue,
      pendingRevenue,
      remindersDay5,
      remindersDay7,
      remindersOverdue,
    },
  }
}

async function getOperationsEnrollments(prisma) {
  const enrollments = await prisma.enrollment.findMany({
    include: {
      student: true,
      course: true,
      salesperson: { select: { name: true } },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { enrollmentDate: 'desc' },
  })

  return {
    success: true,
    enrollments: enrollments.map(enrollmentShape),
  }
}

async function getOperationsReminders(prisma) {
  const enrollments = await prisma.enrollment.findMany({
    where: { paymentStatus: { not: 'PAID' } },
    include: {
      student: true,
      course: true,
      salesperson: { select: { name: true } },
      payments: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { enrollmentDate: 'asc' },
  })

  const shaped = enrollments.map(enrollmentShape)

  // Auto-update hold status in DB for >10 days
  const toHold = shaped.filter(e => e.daysOld > 10 && e.paymentStatus === 'ON_HOLD')
  for (const e of toHold) {
    await prisma.enrollment.updateMany({
      where: { id: e.id, paymentStatus: { not: 'PAID' } },
      data: { paymentStatus: 'OVERDUE' },
    }).catch(() => {})
  }

  const unpaid = shaped.filter(e => !['PAID'].includes(e.paymentStatus))

  return {
    success: true,
    day5: unpaid.filter(e => e.daysOld >= 5 && e.daysOld < 7),
    day7: unpaid.filter(e => e.daysOld >= 7 && e.daysOld <= 10),
    hold: shaped.filter(e => e.daysOld > 10),
  }
}

module.exports = {
  getOperationsDashboard,
  getOperationsEnrollments,
  getOperationsReminders,
}
