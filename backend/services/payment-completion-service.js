const crypto = require('crypto')

const ALLOWED_PAYMENT_ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER']

function makeError(message, statusCode = 400) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}

function toNumber(v) {
  return v === null || v === undefined ? 0 : Number(v)
}

function normalizeRole(actor) {
  return String(actor?.role || '').trim().toUpperCase()
}

async function resolveScopeTeamIds(prisma, actor) {
  const role = normalizeRole(actor)
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
    return null // company-wide access
  }
  if (role === 'TEAM_LEADER' || role === 'LEAD_GEN_TEAM_LEADER') {
    const team = await prisma.team.findFirst({ where: { teamLeaderId: actor.id }, select: { id: true } })
    return team ? [team.id] : []
  }
  if (role === 'MANAGER') {
    const rows = await prisma.team.findMany({ where: { managerId: actor.id }, select: { id: true } }).catch(() => [])
    return rows.map(t => t.id)
  }
  throw makeError('Forbidden: payment management is restricted to Admin, Team Leader, and Manager', 403)
}

/**
 * Record a new sale submitted by a Sales Employee (Option A: Payment Pending Verification).
 * Courses and pricing are resolved dynamically from Postgres Course records (zero hardcoding).
 */
async function recordSalesMemberSale(prisma, actor, body, generateStudentCode) {
  const name = String(body.name || body.studentName || '').trim()
  const rawMobile = String(body.phone || body.mobile || '').replace(/\D/g, '')
  const mobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile
  const email = String(body.email || '').trim().toLowerCase()
  const courseIdInput = String(body.courseId || '').trim()
  const courseNameInput = String(body.courseName || '').trim()

  if (!name) throw makeError('Student name is required')
  if (!/^\d{10}$/.test(mobile)) throw makeError('A valid 10-digit student mobile number is required')
  if (!courseIdInput && !courseNameInput) throw makeError('Please select a course')

  let course = null
  if (courseIdInput) {
    course = await prisma.course.findUnique({ where: { id: courseIdInput } })
  }
  if (!course && courseNameInput) {
    course = await prisma.course.findFirst({ where: { name: { equals: courseNameInput, mode: 'insensitive' } } })
  }
  if (!course) {
    if (!courseNameInput) throw makeError('Selected course was not found in database', 404)
    const fallbackPrice = Number(body.amount)
    if (!Number.isFinite(fallbackPrice) || fallbackPrice <= 0) {
      throw makeError('Valid sale amount is required for a custom course')
    }
    course = await prisma.course.create({
      data: {
        name: courseNameInput,
        category: String(body.program || body.category || 'General').trim() || 'General',
        price: fallbackPrice,
        durationDays: Math.max(1, Number(body.duration) || 30),
        instructorName: 'Adyapan',
        updatedAt: new Date(),
      },
    })
  }

  const totalFee = body.amount !== undefined && body.amount !== '' ? Number(body.amount) : Number(course.price)
  if (!Number.isFinite(totalFee) || totalFee <= 0) {
    throw makeError('Sale amount must be greater than 0')
  }
  const discount = Math.max(0, Number(body.discount) || 0)
  const netFee = Math.max(0, totalFee - discount)
  const duration = Math.max(1, Number(body.duration) || Number(course.durationDays) || 30)

  let student = await prisma.student.findUnique({ where: { mobile } })
  if (!student) {
    const studentCode = generateStudentCode ? await generateStudentCode(prisma) : null
    try {
      student = await prisma.student.create({
        data: {
          name,
          email: email || `${mobile}@manual.adyapan.com`,
          mobile,
          ...(studentCode ? { studentCode } : {}),
          updatedAt: new Date(),
        },
      })
    } catch (createErr) {
      if (String(createErr.message || '').includes('studentCode') || String(createErr.message || '').includes('Unknown argument')) {
        student = await prisma.student.create({
          data: {
            name,
            email: email || `${mobile}@manual.adyapan.com`,
            mobile,
            updatedAt: new Date(),
          },
        })
      } else {
        throw createErr
      }
    }
  }

  const now = new Date()
  const endDate = new Date(now.getTime() + duration * 86400000)
  const isZeroFee = netFee === 0

  const created = await prisma.$transaction(async tx => {
    const enrollment = await tx.enrollment.create({
      data: {
        studentId: student.id,
        courseId: course.id,
        salespersonId: actor.id,
        teamId: actor.teamId || null,
        totalCourseFee: totalFee,
        discount,
        paidAmount: 0,
        pendingAmount: netFee,
        paymentStatus: isZeroFee ? 'PAID' : 'PENDING',
        courseMode: String(body.paymentMode || 'offline').trim() || 'offline',
        courseStartDate: now,
        courseEndDate: endDate,
        courseDurationDays: duration,
        accessValidTill: endDate,
        updatedAt: now,
      },
    })

    const payment = await tx.payment.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: student.id,
        courseId: course.id,
        salespersonId: actor.id,
        teamId: actor.teamId || null,
        amountPaid: 0,
        paymentMode: body.paymentMode === 'online' ? 'CASHFREE' : 'CASH',
        paymentStatus: isZeroFee ? 'PAID' : 'CREATED',
        dueAmount: netFee,
        dueDate: now,
        paidAt: isZeroFee ? now : null,
        updatedAt: now,
      },
    })

    const sale = await tx.sale.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: student.id,
        courseId: course.id,
        salespersonId: actor.id,
        teamId: actor.teamId || null,
        amount: netFee,
        saleStatus: isZeroFee ? 'SUCCESS' : 'PARTIAL',
        paymentId: payment.id,
        updatedAt: now,
      },
    })

    return { enrollment, payment, sale }
  })

  return {
    success: true,
    enrollmentId: created.enrollment.id,
    paymentId: created.payment.id,
    saleId: created.sale.id,
    studentName: student.name,
    courseName: course.name,
    amount: netFee,
    paymentStatus: created.payment.paymentStatus,
    saleStatus: created.sale.saleStatus,
    pendingApproval: !isZeroFee,
  }
}

/**
 * Fetch payments & summary scoped strictly to Admin, Team Leader, or Manager.
 */
async function getAuthorizedPaymentsForActor(prisma, actor, options = {}) {
  const role = normalizeRole(actor)
  if (!ALLOWED_PAYMENT_ADMIN_ROLES.includes(role)) {
    throw makeError('Forbidden: payment management is restricted to Admin, Team Leader, and Manager', 403)
  }

  const teamIds = await resolveScopeTeamIds(prisma, actor)
  let dateWhere = {}
  if (options.month) {
    const m = String(options.month).match(/^(\d{4})-(\d{2})/)
    if (m) {
      const yr = Number(m[1])
      const mo = Number(m[2])
      dateWhere = {
        createdAt: {
          gte: new Date(Date.UTC(yr, mo - 1, 1)),
          lte: new Date(Date.UTC(yr, mo, 0, 23, 59, 59, 999)),
        },
      }
    }
  }

  let scopePaymentWhere = {}
  let scopeEnrollWhere = { isDraft: false }
  if (teamIds !== null) {
    if (teamIds.length > 0) {
      scopePaymentWhere = role === 'MANAGER' ? { teamId: { in: teamIds } } : { OR: [{ teamId: { in: teamIds } }, { salespersonId: actor.id }] }
      scopeEnrollWhere = role === 'MANAGER' ? { isDraft: false, teamId: { in: teamIds } } : { isDraft: false, OR: [{ teamId: { in: teamIds } }, { salespersonId: actor.id }] }
    } else if (role === 'MANAGER') {
      return { success: true, payments: [], summary: { collected: 0, pending: 0, overdue: 0, total: 0 } }
    } else {
      scopePaymentWhere = { salespersonId: actor.id }
      scopeEnrollWhere = { isDraft: false, salespersonId: actor.id }
    }
  }

  const [payments, enrollments] = await Promise.all([
    prisma.payment.findMany({
      where: { ...scopePaymentWhere, ...dateWhere },
      include: {
        student: true,
        course: true,
        salesperson: true,
        team: true,
        enrollment: true,
        Sale: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    }),
    prisma.enrollment.findMany({
      where: scopeEnrollWhere,
      select: { totalCourseFee: true, discount: true, paidAmount: true, pendingAmount: true, courseMode: true, enrollmentDate: true },
    }),
  ])

  let collected = 0
  let pending = 0
  let overdue = 0
  const nowMs = Date.now()
  for (const e of enrollments) {
    if (e.courseMode === 'middle_drop') continue
    const fee = toNumber(e.totalCourseFee)
    const discount = toNumber(e.discount)
    const paid = toNumber(e.paidAmount)
    const rem = Math.max(0, fee - discount - paid)
    collected += paid
    pending += rem
    if (rem > 0 && (nowMs - new Date(e.enrollmentDate).getTime()) / 86400000 > 10) {
      overdue += rem
    }
  }

  return {
    success: true,
    payments: payments.map(p => ({
      id: p.id,
      enrollmentId: p.enrollmentId,
      studentId: p.studentId,
      studentCode: p.student?.studentCode || null,
      studentName: p.student?.name || null,
      studentEmail: p.student?.email || null,
      studentMobile: p.student?.mobile || null,
      courseId: p.courseId,
      courseName: p.course?.name || null,
      courseCategory: p.course?.category || null,
      salespersonId: p.salespersonId,
      salespersonName: p.salesperson?.name || null,
      teamId: p.teamId,
      teamName: p.team?.name || null,
      amountPaid: toNumber(p.amountPaid),
      dueAmount: toNumber(p.dueAmount),
      totalCourseFee: toNumber(p.enrollment?.totalCourseFee),
      enrollmentPaidAmount: toNumber(p.enrollment?.paidAmount),
      enrollmentPendingAmount: toNumber(p.enrollment?.pendingAmount),
      enrollmentStatus: p.enrollment?.paymentStatus || null,
      saleStatus: p.Sale?.saleStatus || null,
      paymentMode: p.paymentMode,
      paymentStatus: p.paymentStatus,
      cashfreeOrderId: p.cashfreeOrderId,
      cashfreePaymentId: p.cashfreePaymentId,
      razorpayPaymentId: p.razorpayPaymentId,
      dueDate: p.dueDate,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
    summary: { collected, pending, overdue, total: collected + pending },
  }
}

/**
 * Complete / confirm a payment by Payment ID or Enrollment ID (Admin, TL, Manager only).
 * Persists Payment -> PAID, updates Enrollment paid/pending, and marks linked Sale -> SUCCESS.
 */
async function completeEnrollmentPayment(prisma, actor, idInput, input = {}, emitSaleToDisplays = null) {
  const role = normalizeRole(actor)
  if (!ALLOWED_PAYMENT_ADMIN_ROLES.includes(role)) {
    throw makeError('Forbidden: only Admin, Team Leader, or Manager can complete payments', 403)
  }

  let targetPayment = await prisma.payment.findUnique({
    where: { id: idInput },
    include: {
      enrollment: { include: { student: true, course: true, salesperson: true, team: { include: { teamLeader: true } } } },
    },
  })

  let enrollment = targetPayment?.enrollment || null
  if (!enrollment) {
    enrollment = await prisma.enrollment.findUnique({
      where: { id: idInput },
      include: {
        student: true,
        course: true,
        salesperson: true,
        team: { include: { teamLeader: true } },
        payments: { orderBy: { createdAt: 'desc' } },
      },
    })
    if (!enrollment) throw makeError('Payment or enrollment not found', 404)
    targetPayment = enrollment.payments.find(p => p.paymentStatus !== 'PAID') || enrollment.payments[0] || null
  }

  const teamIds = await resolveScopeTeamIds(prisma, actor)
  if (teamIds !== null) {
    const inScope = role === 'MANAGER'
      ? Boolean(enrollment.teamId && teamIds.includes(enrollment.teamId))
      : Boolean((enrollment.teamId && teamIds.includes(enrollment.teamId)) || enrollment.salespersonId === actor.id)
    if (!inScope) {
      throw makeError('Forbidden: payment is outside your team scope', 403)
    }
  }

  const netFee = Math.max(0, toNumber(enrollment.totalCourseFee) - toNumber(enrollment.discount))
  const alreadyPaid = toNumber(enrollment.paidAmount)
  const remainingDue = Math.max(0, netFee - alreadyPaid)

  const requestedAmount =
    input.amountPaid !== undefined && input.amountPaid !== null && input.amountPaid !== ''
      ? Number(input.amountPaid)
      : remainingDue

  if (!Number.isFinite(requestedAmount) || requestedAmount < 0) {
    throw makeError('Valid payment amount is required')
  }

  const collectNow = remainingDue > 0 ? Math.min(requestedAmount, remainingDue) : 0
  const newPaid = alreadyPaid + collectNow
  const newPending = Math.max(0, netFee - newPaid)
  const newEnrollmentStatus = newPending <= 0 ? 'PAID' : newPaid > 0 ? 'PARTIAL' : 'PENDING'
  const newSaleStatus = newPending <= 0 ? 'SUCCESS' : 'PARTIAL'
  const now = new Date()

  const validMode = ['CASHFREE', 'RAZORPAY', 'MANUAL_LINK', 'UPI', 'CASH', 'CARD'].includes(String(input.paymentMode || '').toUpperCase())
    ? String(input.paymentMode).toUpperCase()
    : (targetPayment?.paymentMode || 'CASH')

  const outcome = await prisma.$transaction(async tx => {
    let updatedPayment
    if (targetPayment && targetPayment.paymentStatus !== 'PAID' && toNumber(targetPayment.amountPaid) === 0) {
      updatedPayment = await tx.payment.update({
        where: { id: targetPayment.id },
        data: {
          amountPaid: collectNow,
          dueAmount: newPending,
          paymentStatus: 'PAID',
          paymentMode: validMode,
          paidAt: now,
          updatedAt: now,
        },
      })
    } else {
      updatedPayment = await tx.payment.create({
        data: {
          enrollmentId: enrollment.id,
          studentId: enrollment.studentId,
          courseId: enrollment.courseId,
          salespersonId: enrollment.salespersonId,
          teamId: enrollment.teamId || null,
          amountPaid: collectNow,
          paymentMode: validMode,
          paymentStatus: 'PAID',
          dueAmount: newPending,
          dueDate: now,
          paidAt: now,
          updatedAt: now,
        },
      })
    }

    const updatedEnrollment = await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        paidAmount: newPaid,
        pendingAmount: newPending,
        paymentStatus: newEnrollmentStatus,
        updatedAt: now,
      },
    })

    const existingSale = await tx.sale.findFirst({ where: { enrollmentId: enrollment.id } })
    if (existingSale) {
      await tx.sale.updateMany({
        where: { enrollmentId: enrollment.id },
        data: { saleStatus: newSaleStatus, amount: netFee, updatedAt: now },
      })
    } else {
      await tx.sale.create({
        data: {
          enrollmentId: enrollment.id,
          studentId: enrollment.studentId,
          courseId: enrollment.courseId,
          salespersonId: enrollment.salespersonId,
          teamId: enrollment.teamId || null,
          amount: netFee,
          saleStatus: newSaleStatus,
          paymentId: updatedPayment.id,
          updatedAt: now,
        },
      })
    }

    return { updatedPayment, updatedEnrollment }
  })

  if (newSaleStatus === 'SUCCESS' && typeof emitSaleToDisplays === 'function') {
    try {
      emitSaleToDisplays({
        studentName: enrollment.student?.name || 'Student',
        executiveName: enrollment.salesperson?.name || actor.name,
        tlName: enrollment.team?.teamLeader?.name || 'N/A',
        course: enrollment.course?.name || 'Course',
        amount: netFee,
        paymentTime: now.toISOString(),
        avatarUrl: enrollment.salesperson?.avatarUrl || null,
      })
    } catch { /* non-blocking */ }
  }

  return {
    success: true,
    enrollmentId: enrollment.id,
    paymentId: outcome.updatedPayment.id,
    paidAmount: newPaid,
    pendingAmount: newPending,
    paymentStatus: outcome.updatedPayment.paymentStatus,
    enrollmentStatus: newEnrollmentStatus,
    saleStatus: newSaleStatus,
  }
}

module.exports = {
  ALLOWED_PAYMENT_ADMIN_ROLES,
  recordSalesMemberSale,
  getAuthorizedPaymentsForActor,
  completeEnrollmentPayment,
}
