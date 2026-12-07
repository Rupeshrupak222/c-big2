const crypto = require('crypto')
const {
  getSaleGovernanceMap,
  writeCrmAuditLog,
  evaluateDiscountGovernance,
  resolveSaleTarget,
  assertSaleMutableByActor,
  cancelSalesMemberSale,
  restoreCancelledSale,
  listCancelledSalesForActor,
  listSalesRecordsForActor,
  editSalesMemberSale,
  listSaleDiscountApprovals,
  reviewSaleDiscountDecision,
} = require('./crm-governance-service')

const ALLOWED_PAYMENT_ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER', 'MANAGER']
const VALID_PAYMENT_MODES = ['CASHFREE', 'RAZORPAY', 'CASH', 'UPI', 'BANK_TRANSFER']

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

function normalizePaymentMode(modeInput, fallback = 'CASH') {
  const raw = String(modeInput || '').trim().toUpperCase()
  if (VALID_PAYMENT_MODES.includes(raw)) return raw
  if (raw === 'ONLINE' || raw === 'MANUAL_LINK') return 'CASHFREE'
  if (raw === 'OFFLINE') return 'CASH'
  if (raw === 'CARD' || raw === 'BANK' || raw === 'NEFT' || raw === 'IMPS' || raw === 'RTGS') return 'BANK_TRANSFER'
  if (!raw && VALID_PAYMENT_MODES.includes(fallback)) return fallback
  if (!raw) return 'CASH'
  throw makeError(`paymentMode must be one of: ${VALID_PAYMENT_MODES.join(', ')}`)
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

async function resolveCourseForPayment(prisma, { courseIdInput, courseNameInput, fallbackPrice, program, durationDays }) {
  let course = null
  if (courseIdInput) {
    course = await prisma.course.findUnique({ where: { id: courseIdInput } })
  }
  if (!course && courseNameInput) {
    course = await prisma.course.findFirst({ where: { name: { equals: courseNameInput, mode: 'insensitive' } } })
  }
  if (!course) {
    if (!courseNameInput) throw makeError('Selected course was not found in database', 404)
    const priceNum = Number(fallbackPrice)
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      throw makeError('Valid course amount is required for a custom course')
    }
    course = await prisma.course.create({
      data: {
        name: courseNameInput,
        category: String(program || 'General').trim() || 'General',
        price: priceNum,
        durationDays: Math.max(1, Number(durationDays) || 30),
        instructorName: 'Adyapan',
        updatedAt: new Date(),
      },
    })
  }
  return course
}

async function findOrCreateStudentRecord(prisma, { name, mobile, email }, generateStudentCode) {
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
  return student
}

/**
 * Record a new sale submitted by a Sales Employee (Option A: Payment Pending Verification).
 * Courses and pricing are resolved dynamically from Postgres Course records (zero hardcoding).
 */
async function recordSalesMemberSale(prisma, actor, body, generateStudentCode, io = null) {
  const name = String(body.name || body.studentName || '').trim()
  const rawMobile = String(body.phone || body.mobile || '').replace(/\D/g, '')
  const mobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile
  const email = String(body.email || '').trim().toLowerCase()
  const courseIdInput = String(body.courseId || '').trim()
  const courseNameInput = String(body.courseName || '').trim()

  if (!name) throw makeError('Student name is required')
  if (!/^\d{10}$/.test(mobile)) throw makeError('A valid 10-digit student mobile number is required')
  if (!courseIdInput && !courseNameInput) throw makeError('Please select a course')

  const course = await resolveCourseForPayment(prisma, {
    courseIdInput,
    courseNameInput,
    fallbackPrice: body.amount,
    program: body.program || body.category,
    durationDays: body.duration,
  })

  const totalFee = body.amount !== undefined && body.amount !== '' ? Number(body.amount) : Number(course.price)
  if (!Number.isFinite(totalFee) || totalFee <= 0) {
    throw makeError('Sale amount must be greater than 0')
  }
  const discount = Math.max(0, Number(body.discount) || 0)
  const netFee = Math.max(0, totalFee - discount)
  const duration = Math.max(1, Number(body.duration) || Number(course.durationDays) || 30)

  const student = await findOrCreateStudentRecord(prisma, { name, mobile, email }, generateStudentCode)

  const rawDate = body.enrollmentDate ?? body.registrationDate
  const enrollmentDate = rawDate && String(rawDate).trim()
    ? (/^\d{4}-\d{2}-\d{2}$/.test(String(rawDate).trim()) ? new Date(`${String(rawDate).trim()}T00:00:00.000Z`) : new Date(String(rawDate).trim()))
    : now
  const safeEnrollmentDate = Number.isNaN(enrollmentDate.getTime()) ? now : enrollmentDate
  const endDate = new Date(safeEnrollmentDate.getTime() + duration * 86400000)
  const isZeroFee = netFee === 0
  const paymentMode = normalizePaymentMode(body.paymentMode, 'CASH')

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
        enrollmentDate: safeEnrollmentDate,
        courseMode: String(body.paymentMode || 'offline').trim() || 'offline',
        courseStartDate: safeEnrollmentDate,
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
        paymentMode,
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

  const gov = await evaluateDiscountGovernance(prisma, io, {
    enrollment: created.enrollment,
    sale: created.sale,
    actor,
  })

  return {
    success: true,
    enrollmentId: created.enrollment.id,
    paymentId: created.payment.id,
    saleId: created.sale.id,
    studentName: student.name,
    courseName: course.name,
    amount: netFee,
    discount,
    discountPct: gov.discountPct,
    discountApprovalStatus: gov.discountApprovalStatus,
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

  const [paymentsRaw, enrollments] = await Promise.all([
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

  const payments = paymentsRaw.filter(p => !p.enrollment?.isDraft && p.paymentStatus !== 'FAILED')
  const govMap = await getSaleGovernanceMap(prisma, payments.map(p => p.enrollmentId))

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
    payments: payments.map(p => {
      const gov = govMap.get(p.enrollmentId) || null
      return {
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
        discount: toNumber(p.enrollment?.discount),
        discountPct: gov?.discountPct ?? 0,
        discountApprovalStatus: gov?.discountApprovalStatus || 'NONE',
        enrollmentPaidAmount: toNumber(p.enrollment?.paidAmount),
        enrollmentPendingAmount: toNumber(p.enrollment?.pendingAmount),
        enrollmentStatus: p.enrollment?.paymentStatus || null,
        saleStatus: p.Sale?.saleStatus || null,
        paymentMode: p.paymentMode,
        paymentStatus: p.paymentStatus,
        cashfreeOrderId: p.cashfreeOrderId,
        cashfreePaymentId: p.cashfreePaymentId,
        razorpayPaymentId: p.razorpayPaymentId,
        enrollmentDate: p.enrollment?.enrollmentDate || null,
        courseStartDate: p.enrollment?.courseStartDate || null,
        duration: p.enrollment?.courseDurationDays || null,
        courseMode: p.enrollment?.courseMode || 'offline',
        program: p.course?.category || '',
        dueDate: p.dueDate,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
      }
    }),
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

  return settleExistingEnrollmentPayment(prisma, actor, enrollment, targetPayment, {
    ...input,
    amountPaid: remainingDue > 0 ? Math.min(requestedAmount, remainingDue) : 0,
  }, emitSaleToDisplays)
}

async function settleExistingEnrollmentPayment(prisma, actor, enrollment, targetPayment, input = {}, emitSaleToDisplays = null) {
  if (enrollment.isDraft) {
    throw makeError('This sale was cancelled. Restore it before collecting payment.', 400)
  }

  const gov = (await getSaleGovernanceMap(prisma, [enrollment.id])).get(enrollment.id)
  if (gov?.discountApprovalStatus === 'PENDING') {
    throw makeError(`Discount (${gov.discountPct}%) awaits Team Leader or Manager approval before collecting payment.`, 400)
  }
  if (gov?.discountApprovalStatus === 'REJECTED') {
    throw makeError('This deal discount was rejected. Edit the sale discount or get approval before collecting payment.', 400)
  }

  const existingDiscount = toNumber(enrollment.discount)
  const addDiscount = Math.max(0, Number(input.discount) || 0)
  const netBeforeAddDiscount = Math.max(0, toNumber(enrollment.totalCourseFee) - existingDiscount)
  const alreadyPaid = toNumber(enrollment.paidAmount)
  const outstanding = Math.max(0, netBeforeAddDiscount - alreadyPaid)

  if (input.strictOutstanding && outstanding <= 0) {
    throw makeError('This enrollment has no outstanding balance. Fee is fully paid.', 409)
  }
  if (addDiscount > outstanding) {
    throw makeError(`Discount (₹${addDiscount}) exceeds remaining due (₹${outstanding})`, 422)
  }

  const requestedAmount = Number(input.amountPaid ?? 0)
  if (!Number.isFinite(requestedAmount) || requestedAmount < 0) {
    throw makeError('Valid payment amount is required')
  }
  if (input.requirePositive && requestedAmount <= 0 && addDiscount <= 0) {
    throw makeError('Payment amount must be greater than 0')
  }
  if ((requestedAmount + addDiscount) > outstanding && outstanding > 0) {
    throw makeError(`Payment plus discount exceeds remaining due (₹${outstanding})`, 422)
  }

  const collectNow = requestedAmount
  const newDiscount = existingDiscount + addDiscount
  const newNetFee = Math.max(0, toNumber(enrollment.totalCourseFee) - newDiscount)
  const newPaid = alreadyPaid + collectNow
  const newPending = Math.max(0, newNetFee - newPaid)
  const newEnrollmentStatus = newPending <= 0 ? 'PAID' : newPaid > 0 ? 'PARTIAL' : 'PENDING'
  const newSaleStatus = newPending <= 0 ? 'SUCCESS' : 'PARTIAL'
  const paidDate = input.paidAt ? new Date(input.paidAt) : new Date()
  if (Number.isNaN(paidDate.getTime())) throw makeError('Invalid paidAt date')

  const validMode = normalizePaymentMode(input.paymentMode, targetPayment?.paymentMode || 'CASH')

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
          paidAt: paidDate,
          updatedAt: new Date(),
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
          dueDate: paidDate,
          paidAt: paidDate,
          updatedAt: new Date(),
        },
      })
    }

    const updatedEnrollment = await tx.enrollment.update({
      where: { id: enrollment.id },
      data: {
        discount: newDiscount,
        paidAmount: newPaid,
        pendingAmount: newPending,
        paymentStatus: newEnrollmentStatus,
        updatedAt: new Date(),
      },
    })

    const existingSale = await tx.sale.findFirst({ where: { enrollmentId: enrollment.id } })
    if (existingSale) {
      await tx.sale.updateMany({
        where: { enrollmentId: enrollment.id },
        data: { saleStatus: newSaleStatus, amount: newNetFee, updatedAt: new Date() },
      })
    } else {
      await tx.sale.create({
        data: {
          enrollmentId: enrollment.id,
          studentId: enrollment.studentId,
          courseId: enrollment.courseId,
          salespersonId: enrollment.salespersonId,
          teamId: enrollment.teamId || null,
          amount: newNetFee,
          saleStatus: newSaleStatus,
          paymentId: updatedPayment.id,
          updatedAt: new Date(),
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
        amount: newNetFee,
        paymentTime: paidDate.toISOString(),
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

async function completePaymentAuditWrapper(prisma, actor, idInput, input, emitSaleToDisplays) {
  const result = await completeEnrollmentPayment(prisma, actor, idInput, input, emitSaleToDisplays)
  if (result?.success) {
    await writeCrmAuditLog(prisma, {
      action: 'COMPLETE_PAYMENT',
      entityType: 'PAYMENT',
      entityId: result.paymentId || result.enrollmentId,
      actor,
      reason: input?.paymentMode ? `Completed via ${input.paymentMode}` : 'Payment completed',
      metadata: {
        enrollmentId: result.enrollmentId,
        paidAmount: result.paidAmount,
        pendingAmount: result.pendingAmount,
        saleStatus: result.saleStatus,
      },
    })
  }
  return result
}

/**
 * List scoped enrollments, active courses, and scoped team salespeople
 * for the Add Payment modal (Admin, Team Leader, Manager only).
 */
async function getAuthorizedPaymentOptions(prisma, actor) {
  const role = normalizeRole(actor)
  const teamIds = await resolveScopeTeamIds(prisma, actor)

  let enrollScopeWhere = { isDraft: false, courseMode: { notIn: ['middle_drop', 'refund'] } }
  let salespersonWhere = { isActive: true, role: { in: ['SALES_MEMBER', 'TEAM_LEADER', 'LEAD_GEN_TEAM_LEADER'] } }
  if (teamIds !== null) {
    if (teamIds.length > 0) {
      enrollScopeWhere = {
        ...enrollScopeWhere,
        ...(role === 'MANAGER'
          ? { teamId: { in: teamIds } }
          : { OR: [{ teamId: { in: teamIds } }, { salespersonId: actor.id }] }),
      }
      salespersonWhere = {
        isActive: true,
        OR: [
          { id: actor.id },
          { teamId: { in: teamIds } },
          { managedTeam: { id: { in: teamIds } } },
        ],
      }
    } else if (role === 'MANAGER') {
      return { success: true, enrollments: [], courses: [], salespeople: [] }
    } else {
      enrollScopeWhere = { ...enrollScopeWhere, salespersonId: actor.id }
      salespersonWhere = { isActive: true, id: actor.id }
    }
  }

  const [enrollments, courses, salespeople] = await Promise.all([
    prisma.enrollment.findMany({
      where: enrollScopeWhere,
      include: { student: true, course: true, salesperson: true },
      orderBy: [{ pendingAmount: 'desc' }, { createdAt: 'desc' }],
      take: 300,
    }),
    prisma.course.findMany({
      where: { isActive: true },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
    }),
    prisma.user.findMany({
      where: salespersonWhere,
      include: { team: true },
      orderBy: { name: 'asc' },
    }),
  ])

  return {
    success: true,
    enrollments: enrollments.map(e => ({
      enrollmentId: e.id,
      studentId: e.studentId,
      studentCode: e.student?.studentCode || null,
      studentName: e.student?.name || 'Student',
      studentMobile: e.student?.mobile || '',
      courseId: e.courseId,
      courseName: e.course?.name || 'Course',
      totalCourseFee: toNumber(e.totalCourseFee),
      discount: toNumber(e.discount),
      paidAmount: toNumber(e.paidAmount),
      pendingAmount: Math.max(0, toNumber(e.totalCourseFee) - toNumber(e.discount) - toNumber(e.paidAmount)),
      paymentStatus: e.paymentStatus,
      salespersonId: e.salespersonId,
      salespersonName: e.salesperson?.name || '',
    })),
    courses: courses.map(c => ({
      id: c.id,
      name: c.name,
      category: c.category,
      price: toNumber(c.price),
      durationDays: c.durationDays,
    })),
    salespeople: salespeople.map(u => ({
      id: u.id,
      name: u.name,
      role: u.role,
      teamId: u.teamId || null,
      teamName: u.team?.name || null,
    })),
  }
}

/**
 * Add / Record a payment directly by Admin, Team Leader, or Manager.
 * Supports both (1) adding a payment against an existing student enrollment and
 * (2) creating a direct paid/partial student enrollment + PAID Payment + Sale.
 */
async function createAuthorizedPayment(prisma, actor, body = {}, generateStudentCode = null, emitSaleToDisplays = null) {
  const role = normalizeRole(actor)
  const teamIds = await resolveScopeTeamIds(prisma, actor)

  if (body.enrollmentId) {
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: String(body.enrollmentId).trim() },
      include: {
        student: true,
        course: true,
        salesperson: true,
        team: { include: { teamLeader: true } },
        payments: { orderBy: { createdAt: 'desc' } },
      },
    })
    if (!enrollment) throw makeError('Enrollment not found', 404)

    if (teamIds !== null) {
      const inScope = role === 'MANAGER'
        ? Boolean(enrollment.teamId && teamIds.includes(enrollment.teamId))
        : Boolean((enrollment.teamId && teamIds.includes(enrollment.teamId)) || enrollment.salespersonId === actor.id)
      if (!inScope) {
        throw makeError('Forbidden: enrollment is outside your team scope', 403)
      }
    }

    const unpaidPayment = enrollment.payments.find(p => p.paymentStatus !== 'PAID') || null
    return settleExistingEnrollmentPayment(
      prisma,
      actor,
      enrollment,
      unpaidPayment,
      { ...body, strictOutstanding: true, requirePositive: true },
      emitSaleToDisplays,
    )
  }

  // Case B: Direct new student + course payment
  const name = String(body.studentName || body.name || '').trim()
  const rawMobile = String(body.mobile || body.phone || '').replace(/\D/g, '')
  const mobile = rawMobile.length > 10 ? rawMobile.slice(-10) : rawMobile
  const email = String(body.email || '').trim().toLowerCase()
  const courseIdInput = String(body.courseId || '').trim()
  const courseNameInput = String(body.courseName || '').trim()

  if (!name) throw makeError('Student name is required')
  if (!/^\d{10}$/.test(mobile)) throw makeError('A valid 10-digit student mobile number is required')
  if (!courseIdInput && !courseNameInput) throw makeError('Please select a course')

  let salesperson = actor
  let assignedTeamId = actor.teamId || (teamIds && teamIds.length === 1 ? teamIds[0] : null)
  if (body.salespersonId && String(body.salespersonId).trim() !== '' && String(body.salespersonId).trim() !== actor.id) {
    const candidate = await prisma.user.findUnique({ where: { id: String(body.salespersonId).trim() } })
    if (!candidate || !candidate.isActive) throw makeError('Selected salesperson is invalid or inactive', 404)
    if (teamIds !== null) {
      const allowedCandidate = candidate.id === actor.id || (candidate.teamId && teamIds.includes(candidate.teamId))
      if (!allowedCandidate) {
        throw makeError('Forbidden: selected salesperson is outside your team scope', 403)
      }
    }
    salesperson = candidate
    assignedTeamId = candidate.teamId || assignedTeamId
  }

  const course = await resolveCourseForPayment(prisma, {
    courseIdInput,
    courseNameInput,
    fallbackPrice: body.totalCourseFee ?? body.amount ?? body.amountPaid,
    program: body.program || body.category,
    durationDays: body.duration,
  })

  const totalFee =
    body.totalCourseFee !== undefined && body.totalCourseFee !== ''
      ? Number(body.totalCourseFee)
      : body.amount !== undefined && body.amount !== ''
        ? Number(body.amount)
        : Number(course.price)
  if (!Number.isFinite(totalFee) || totalFee <= 0) {
    throw makeError('Total course fee must be greater than 0')
  }

  const discount = Math.max(0, Number(body.discount) || 0)
  if (discount > totalFee) throw makeError('Discount cannot exceed total course fee', 422)
  const netFee = Math.max(0, totalFee - discount)

  const paidNow =
    body.amountPaid !== undefined && body.amountPaid !== ''
      ? Number(body.amountPaid)
      : netFee
  if (!Number.isFinite(paidNow) || paidNow <= 0) {
    throw makeError('Paid amount must be greater than 0')
  }
  if (paidNow > netFee) {
    throw makeError(`Paid amount (₹${paidNow}) exceeds net course fee (₹${netFee})`, 422)
  }

  const paymentMode = normalizePaymentMode(body.paymentMode, 'CASH')
  const paidDate = body.paidAt ? new Date(body.paidAt) : new Date()
  if (Number.isNaN(paidDate.getTime())) throw makeError('Invalid paidAt date')

  const duration = Math.max(1, Number(body.duration) || Number(course.durationDays) || 30)
  const endDate = new Date(paidDate.getTime() + duration * 86400000)
  const pendingNow = Math.max(0, netFee - paidNow)
  const enrollStatus = pendingNow <= 0 ? 'PAID' : 'PARTIAL'
  const saleStatus = pendingNow <= 0 ? 'SUCCESS' : 'PARTIAL'

  const student = await findOrCreateStudentRecord(prisma, { name, mobile, email }, generateStudentCode)

  const created = await prisma.$transaction(async tx => {
    const enrollment = await tx.enrollment.create({
      data: {
        studentId: student.id,
        courseId: course.id,
        salespersonId: salesperson.id,
        teamId: assignedTeamId,
        totalCourseFee: totalFee,
        discount,
        paidAmount: paidNow,
        pendingAmount: pendingNow,
        paymentStatus: enrollStatus,
        courseMode: paymentMode === 'CASH' ? 'offline' : 'online',
        enrollmentDate: paidDate,
        courseStartDate: paidDate,
        courseEndDate: endDate,
        courseDurationDays: duration,
        accessValidTill: endDate,
        updatedAt: new Date(),
      },
    })

    const payment = await tx.payment.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: student.id,
        courseId: course.id,
        salespersonId: salesperson.id,
        teamId: assignedTeamId,
        amountPaid: paidNow,
        paymentMode,
        paymentStatus: 'PAID',
        dueAmount: pendingNow,
        dueDate: paidDate,
        paidAt: paidDate,
        updatedAt: new Date(),
      },
    })

    const sale = await tx.sale.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: student.id,
        courseId: course.id,
        salespersonId: salesperson.id,
        teamId: assignedTeamId,
        amount: netFee,
        saleStatus,
        paymentId: payment.id,
        updatedAt: new Date(),
      },
    })

    return { enrollment, payment, sale }
  })

  if (saleStatus === 'SUCCESS' && typeof emitSaleToDisplays === 'function') {
    try {
      const teamRow = assignedTeamId
        ? await prisma.team.findUnique({ where: { id: assignedTeamId }, include: { teamLeader: true } })
        : null
      emitSaleToDisplays({
        studentName: student.name,
        executiveName: salesperson.name || actor.name,
        tlName: teamRow?.teamLeader?.name || (role === 'TEAM_LEADER' ? actor.name : 'N/A'),
        course: course.name,
        amount: netFee,
        paymentTime: paidDate.toISOString(),
        avatarUrl: salesperson.avatarUrl || null,
      })
    } catch { /* non-blocking */ }
  }

  return {
    success: true,
    enrollmentId: created.enrollment.id,
    paymentId: created.payment.id,
    saleId: created.sale.id,
    studentName: student.name,
    courseName: course.name,
    paidAmount: paidNow,
    pendingAmount: pendingNow,
    paymentStatus: created.payment.paymentStatus,
    enrollmentStatus: enrollStatus,
    saleStatus,
  }
}

/**
 * Permanently delete an unverified/unpaid sale record and its linked pending enrollment rows.
 * Non-admin sales members may only delete their own pending sales; Admins may delete any sale record.
 */
async function deleteSalesMemberSale(prisma, actor, recordId, { reason = null } = {}) {
  const role = normalizeRole(actor)
  if (!['SALES_MEMBER', 'ADMIN', 'SUPER_ADMIN'].includes(role)) {
    throw makeError('Forbidden: insufficient role to delete sale record', 403)
  }
  const target = await resolveSaleTarget(prisma, recordId)
  await assertSaleMutableByActor(prisma, actor, target, { allowAdminsWhenPaid: true })

  const { cleanId, sale, enrollment, linkedSales } = target
  const enrollmentId = enrollment?.id || sale?.enrollmentId || null
  await prisma.$transaction(async (tx) => {
    if (enrollmentId) {
      await tx.sale.deleteMany({ where: { enrollmentId } })
      if (tx.paymentLink) {
        await tx.paymentLink.deleteMany({ where: { enrollmentId } })
      }
      await tx.payment.deleteMany({ where: { enrollmentId } })
      await tx.enrollment.delete({ where: { id: enrollmentId } })
    } else if (sale) {
      await tx.sale.delete({ where: { id: sale.id } })
    }
  })

  await writeCrmAuditLog(prisma, {
    action: 'DELETE_SALE',
    entityType: 'ENROLLMENT',
    entityId: enrollmentId || cleanId,
    actor,
    reason: reason || 'Permanent sale deletion',
    metadata: {
      saleId: sale?.id || linkedSales[0]?.id || cleanId,
      studentName: enrollment?.student?.name || null,
    },
  })

  return {
    success: true,
    deletedSaleId: sale?.id || linkedSales[0]?.id || cleanId,
    deletedEnrollmentId: enrollmentId,
    message: 'Sale record deleted successfully',
  }
}

module.exports = {
  ALLOWED_PAYMENT_ADMIN_ROLES,
  VALID_PAYMENT_MODES,
  resolveCourseForPayment,
  normalizePaymentMode,
  recordSalesMemberSale,
  deleteSalesMemberSale,
  cancelSalesMemberSale,
  restoreCancelledSale,
  listCancelledSalesForActor,
  listSalesRecordsForActor,
  editSalesMemberSale: (prisma, io, actor, recordId, body) =>
    editSalesMemberSale(prisma, io, actor, recordId, body, { resolveCourseForPayment, normalizePaymentMode }),
  listSaleDiscountApprovals,
  reviewSaleDiscountDecision,
  getAuthorizedPaymentsForActor,
  completeEnrollmentPayment: completePaymentAuditWrapper,
  getAuthorizedPaymentOptions,
  createAuthorizedPayment,
}
