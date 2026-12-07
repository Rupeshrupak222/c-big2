const test = require('node:test')
const assert = require('node:assert/strict')

const {
  getDiscountApprovalThresholdPct,
  computeDiscountPct,
  cancelSalesMemberSale,
  restoreCancelledSale,
  listSalesRecordsForActor,
  editSalesMemberSale,
  reviewSaleDiscountDecision,
} = require('../services/crm-governance-service')
const {
  evaluateLeadSla,
  normalizePhone10,
  addLeadNoteActivity,
  mergeLeadRecords,
} = require('../services/lead-governance-service')
const {
  resolveCourseForPayment,
  normalizePaymentMode,
} = require('../services/payment-completion-service')
const {
  addMockSalesMemberSale,
  cancelMockSalesMemberSale,
  restoreMockCancelledSale,
  listMockCancelledSales,
  listMockSalesRecords,
  editMockSalesMemberSale,
  reviewMockDiscountDecision,
  listMockAuditLogs,
  addMockLead,
  listMockDuplicateLeads,
  mergeMockLeads,
} = require('../services/mock-store')

test('Option 1: computeDiscountPct & threshold enforcement', () => {
  assert.equal(computeDiscountPct(10000, 2000), 20)
  assert.equal(computeDiscountPct(10000, 0), 0)
  assert.ok(getDiscountApprovalThresholdPct() >= 0)
})

test('Option 1: cancelSalesMemberSale soft-cancels pending sale, logs audit, and restoreCancelledSale reactivates it', async () => {
  const ops = []
  const enrollments = new Map([
    ['enr-soft-1', {
      id: 'enr-soft-1',
      salespersonId: 'emp-1',
      teamId: 'team-1',
      totalCourseFee: 20000,
      discount: 1000,
      paidAmount: 0,
      paymentStatus: 'PENDING',
      isDraft: false,
      student: { name: 'Riya', mobile: '9988776655', email: 'riya@test.com' },
      course: { name: 'Data Science', price: 20000 },
      salesperson: { id: 'emp-1', name: 'Emp One', email: 'emp@test.com' },
    }],
  ])

  const prisma = {
    sale: {
      findUnique: async () => ({ id: 'sale-soft-1', enrollmentId: 'enr-soft-1', salespersonId: 'emp-1', saleStatus: 'PARTIAL', amount: 19000 }),
      findMany: async () => [{ id: 'sale-soft-1', salespersonId: 'emp-1', saleStatus: 'PARTIAL', amount: 19000 }],
    },
    enrollment: {
      findUnique: async ({ where }) => enrollments.get(where.id) || null,
    },
    payment: {
      findMany: async () => [{ id: 'pay-1', paymentStatus: 'CREATED', amountPaid: 0, dueAmount: 19000, paymentMode: 'CASH' }],
    },
    crmAuditLog: {
      create: async ({ data }) => { ops.push(['audit', data.action, data.reason]); return data },
    },
    saleGovernance: {
      findMany: async () => [],
      upsert: async ({ create }) => { ops.push(['gov', Boolean(create.cancelledAt)]); return create },
    },
    $transaction: async (fn) => {
      const tx = {
        enrollment: {
          update: async ({ where, data }) => {
            const cur = enrollments.get(where.id)
            Object.assign(cur, data)
            ops.push(['enrollment.update', data.isDraft])
            return cur
          },
        },
        sale: {
          updateMany: async ({ data }) => { ops.push(['sale.updateMany', data.saleStatus]) },
        },
        payment: {
          updateMany: async ({ data }) => { ops.push(['payment.updateMany', data.paymentStatus]) },
        },
      }
      return fn(tx)
    },
  }

  const cancelRes = await cancelSalesMemberSale(prisma, null, { id: 'emp-1', name: 'Emp One', role: 'SALES_MEMBER' }, 'sale-soft-1', {
    reason: 'Duplicate Entry',
    notes: 'Entered twice by mistake',
  })
  assert.equal(cancelRes.success, true)
  assert.equal(enrollments.get('enr-soft-1').isDraft, true)
  assert.ok(ops.some(o => o[0] === 'audit' && o[1] === 'CANCEL_SALE' && o[2] === 'Duplicate Entry'))

  const restoreRes = await restoreCancelledSale(prisma, null, { id: 'emp-1', name: 'Emp One', role: 'SALES_MEMBER' }, 'enr-soft-1')
  assert.equal(restoreRes.success, true)
  assert.equal(enrollments.get('enr-soft-1').isDraft, false)
  assert.ok(ops.some(o => o[0] === 'audit' && o[1] === 'RESTORE_SALE'))
})

test('Option 1: editSalesMemberSale updates pending sale and triggers approval on high discount', async () => {
  let savedEnrollment = {
    id: 'enr-edit-1',
    studentId: 'stu-1',
    courseId: 'course-1',
    salespersonId: 'emp-1',
    teamId: 'team-1',
    totalCourseFee: 20000,
    discount: 0,
    paidAmount: 0,
    paymentStatus: 'PENDING',
    courseMode: 'offline',
    isDraft: false,
    student: { id: 'stu-1', name: 'Old Name', mobile: '9123456789', email: 'old@test.com' },
    course: { id: 'course-1', name: 'Python', price: 20000 },
    salesperson: { id: 'emp-1', name: 'Emp One', email: 'emp@test.com' },
  }
  const govStore = new Map()
  const auditLogs = []

  const prisma = {
    sale: {
      findUnique: async () => ({ id: 'sale-edit-1', enrollmentId: 'enr-edit-1', salespersonId: 'emp-1', saleStatus: 'PARTIAL' }),
      findMany: async () => [{ id: 'sale-edit-1', salespersonId: 'emp-1', saleStatus: 'PARTIAL' }],
    },
    enrollment: { findUnique: async () => savedEnrollment },
    payment: { findMany: async () => [{ id: 'pay-1', paymentStatus: 'CREATED', paymentMode: 'CASH' }] },
    course: { findUnique: async () => ({ id: 'course-1', name: 'Python', price: 20000 }) },
    team: { findFirst: async () => ({ id: 'team-1' }) },
    saleGovernance: {
      findMany: async () => Array.from(govStore.values()),
      upsert: async ({ where, create, update }) => {
        const next = govStore.has(where.enrollmentId) ? { ...govStore.get(where.enrollmentId), ...update } : { ...create }
        govStore.set(where.enrollmentId, next)
        return next
      },
    },
    crmAuditLog: {
      create: async ({ data }) => { auditLogs.push(data); return data },
    },
    $transaction: async (fn) => fn({
      student: { update: async () => ({}) },
      enrollment: {
        update: async ({ data }) => {
          savedEnrollment = { ...savedEnrollment, ...data }
          return savedEnrollment
        },
      },
      payment: { updateMany: async () => ({}) },
      sale: { updateMany: async () => ({}) },
    }),
  }

  const editRes = await editSalesMemberSale(
    prisma,
    null,
    { id: 'emp-1', name: 'Emp One', role: 'SALES_MEMBER' },
    'sale-edit-1',
    { name: 'Updated Name', phone: '9123456789', courseId: 'course-1', amount: 20000, discount: 6000, paymentMode: 'offline' },
    { resolveCourseForPayment, normalizePaymentMode }
  )
  assert.equal(editRes.success, true)
  assert.equal(editRes.discountPct, 30)
  assert.equal(editRes.discountApprovalStatus, 'PENDING')
  assert.ok(auditLogs.some(l => l.action === 'EDIT_SALE'))

  const approveRes = await reviewSaleDiscountDecision(prisma, null, { id: 'tl-1', name: 'Sales TL', role: 'TEAM_LEADER' }, 'enr-edit-1', {
    decision: 'APPROVED',
    note: 'Approved scholarship discount',
  })
  assert.equal(approveRes.discountApprovalStatus, 'APPROVED')
  assert.ok(auditLogs.some(l => l.action === 'DISCOUNT_APPROVED'))
})

test('Option 1: Mock store cancel, restore, edit, discount approval, and audit log round-trip', () => {
  const emp = { id: 'mock-emp-01', name: 'Demo Employee', role: 'SALES_MEMBER' }
  const tl = { id: 'mock-lead-01', name: 'Team Leader', role: 'TEAM_LEADER' }
  const created = addMockSalesMemberSale(emp, {
    name: 'Governance Mock Student',
    phone: '9898989898',
    courseId: 'course-03',
    amount: 20000,
    discount: 5000,
  })
  assert.equal(created.discountApprovalStatus, 'PENDING')

  const edited = editMockSalesMemberSale(emp, created.saleId, { amount: 20000, discount: 4000 })
  assert.equal(edited.discountPct, 20)
  assert.equal(edited.discountApprovalStatus, 'PENDING')

  const approved = reviewMockDiscountDecision(tl, created.enrollmentId, { decision: 'APPROVED', note: 'OK' })
  assert.equal(approved.discountApprovalStatus, 'APPROVED')

  const cancelled = cancelMockSalesMemberSale(emp, created.saleId, { reason: 'Wrong Course Selected' })
  assert.equal(cancelled.success, true)
  assert.ok(listMockCancelledSales(emp).cancelledSales.some(c => c.enrollmentId === created.enrollmentId))

  const restored = restoreMockCancelledSale(emp, created.enrollmentId)
  assert.equal(restored.success, true)

  const logs = listMockAuditLogs({ search: 'Governance' })
  assert.ok(logs.logs.length >= 1)
})

test('Option 2: evaluateLeadSla classifies OK, AT_RISK, and BREACHED accurately', () => {
  const now = new Date()
  const fresh = evaluateLeadSla({ status: 'NEW', createdAt: now.toISOString(), updatedAt: now.toISOString(), assignedToId: 'u1' }, now)
  assert.equal(fresh.slaStatus, 'OK')

  const fiveHoursAgo = new Date(now.getTime() - 5 * 3600000)
  const breachedUnassigned = evaluateLeadSla({ status: 'NEW', createdAt: fiveHoursAgo.toISOString(), updatedAt: fiveHoursAgo.toISOString() }, now)
  assert.equal(breachedUnassigned.slaStatus, 'BREACHED')

  const convertedOld = evaluateLeadSla({ status: 'CONVERTED', createdAt: fiveHoursAgo.toISOString(), updatedAt: fiveHoursAgo.toISOString() }, now)
  assert.equal(convertedOld.slaStatus, 'OK')
  assert.equal(normalizePhone10('+91 98765-43210'), '9876543210')
})

test('Option 2: addLeadNoteActivity & mergeLeadRecords persist timeline and merge duplicates', async () => {
  const activities = []
  let leadRow = {
    id: 'lead-1',
    name: 'Asha',
    mobile: '9876543210',
    email: 'asha@test.com',
    status: 'NEW',
    assignedToId: 'emp-1',
    teamId: 'team-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  }
  const dupRow = { id: 'lead-2', name: 'Asha Duplicate', mobile: '9876543210', email: null, status: 'NEW', source: 'manual', createdAt: new Date() }
  let deletedIds = []

  const prisma = {
    lead: {
      findUnique: async ({ where }) => (where.id === 'lead-1' ? leadRow : null),
      findMany: async () => [dupRow],
      update: async ({ data }) => { leadRow = { ...leadRow, ...data }; return leadRow },
    },
    leadActivity: {
      create: async ({ data }) => { activities.push(data); return data },
      findMany: async () => [...activities],
    },
    crmAuditLog: { create: async ({ data }) => data },
    crmNotification: { create: async ({ data }) => data },
    $transaction: async (fn) => fn({
      lead: {
        update: async ({ data }) => { leadRow = { ...leadRow, ...data }; return leadRow },
        deleteMany: async ({ where }) => { deletedIds = where.id.in },
      },
      callbackReminder: { updateMany: async () => ({}) },
      googleFormsLeadLog: { updateMany: async () => ({}) },
      student: { updateMany: async () => ({}) },
      leadActivity: { updateMany: async () => ({}) },
    }),
  }

  const noteRes = await addLeadNoteActivity(prisma, null, { id: 'emp-1', name: 'Emp One', role: 'SALES_MEMBER' }, 'lead-1', {
    note: 'Spoke on phone, interested in Data Science',
    outcome: 'Interested',
    nextStatus: 'INTERESTED',
  })
  assert.equal(noteRes.lead.status, 'INTERESTED')
  assert.ok(activities.some(a => a.type === 'STATUS_CHANGE'))
  assert.ok(activities.some(a => a.type === 'CALL_NOTE'))

  const mergeRes = await mergeLeadRecords(prisma, null, { id: 'mgr-1', name: 'Manager', role: 'MANAGER' }, {
    primaryLeadId: 'lead-1',
    duplicateLeadIds: ['lead-2'],
  })
  assert.equal(mergeRes.mergedCount, 1)
  assert.deepEqual(deletedIds, ['lead-2'])

  // Mock store duplicate scan + merge smoke check
  const m1 = addMockLead({ name: 'Dup Mock 1', mobile: '9000011111', source: 'manual' })
  const m2 = addMockLead({ name: 'Dup Mock 2', mobile: '9000011111', source: 'google_form' })
  const groups = listMockDuplicateLeads()
  assert.ok(groups.groups.some(g => g.matchValue === '9000011111'))
  const mMerge = mergeMockLeads({ id: 'mock-mgr-01', role: 'MANAGER', name: 'Mgr' }, { primaryLeadId: m1.id, duplicateLeadIds: [m2.id] })
  assert.equal(mMerge.mergedCount, 1)
})

test('Sales records listing scopes by role and returns editable fields for TL, Manager, and Admin', async () => {
  const capturedWheres = []
  const sampleEnrollment = {
    id: 'enr-list-1',
    courseId: 'course-1',
    salespersonId: 'emp-1',
    teamId: 'team-1',
    totalCourseFee: 25000,
    discount: 2500,
    paidAmount: 0,
    pendingAmount: 22500,
    paymentStatus: 'PENDING',
    courseMode: 'online',
    createdAt: new Date('2026-12-01T10:00:00Z'),
    student: { name: 'Kiran', mobile: '9988776655', email: 'kiran@test.com' },
    course: { name: 'Full Stack' },
    salesperson: { id: 'emp-1', name: 'Emp One' },
    team: { id: 'team-1', name: 'Alpha Team' },
    payments: [{ id: 'pay-1', paymentMode: 'CASHFREE', paymentStatus: 'CREATED', createdAt: new Date() }],
    Sale: [{ id: 'sale-list-1', amount: 22500, saleStatus: 'PARTIAL' }],
  }

  const prisma = {
    team: {
      findFirst: async () => ({ id: 'team-1' }),
      findMany: async () => [{ id: 'team-1' }],
    },
    enrollment: {
      findMany: async ({ where }) => {
        capturedWheres.push(where)
        return [sampleEnrollment]
      },
    },
    saleGovernance: {
      findMany: async () => [{ enrollmentId: 'enr-list-1', discountPct: 10, discountApprovalStatus: 'APPROVED' }],
    },
  }

  const tlRes = await listSalesRecordsForActor(prisma, { id: 'tl-1', role: 'TEAM_LEADER' })
  assert.equal(tlRes.success, true)
  assert.equal(tlRes.salesRecords.length, 1)
  assert.equal(tlRes.salesRecords[0].studentMobile, '9988776655')
  assert.equal(tlRes.salesRecords[0].courseId, 'course-1')
  assert.equal(tlRes.salesRecords[0].totalCourseFee, 25000)
  assert.equal(tlRes.salesRecords[0].discount, 2500)
  assert.equal(tlRes.salesRecords[0].paymentMode, 'CASHFREE')
  assert.deepEqual(capturedWheres[0].OR, [{ teamId: { in: ['team-1'] } }, { salespersonId: 'tl-1' }])

  const mgrRes = await listSalesRecordsForActor(prisma, { id: 'mgr-1', role: 'MANAGER' })
  assert.equal(mgrRes.success, true)
  assert.deepEqual(capturedWheres[1].OR, [{ teamId: { in: ['team-1'] } }, { salespersonId: 'mgr-1' }])

  const adminRes = await listSalesRecordsForActor(prisma, { id: 'adm-1', role: 'ADMIN' })
  assert.equal(adminRes.success, true)
  assert.equal(capturedWheres[2].OR, undefined)

  await assert.rejects(
    () => listSalesRecordsForActor(prisma, { id: 'hr-1', role: 'HR' }),
    (err) => err.statusCode === 403,
  )

  const mockRes = listMockSalesRecords({ id: 'adm-1', role: 'ADMIN' })
  assert.equal(mockRes.success, true)
  assert.ok(Array.isArray(mockRes.salesRecords))
})

test('Leadership roles can edit paid/verified sales, update registration date, and change payment status', async () => {
  let enrollmentRow = {
    id: 'enr-edit-status-1',
    studentId: 'stu-1',
    courseId: 'course-1',
    salespersonId: 'emp-1',
    teamId: 'team-1',
    totalCourseFee: 20000,
    discount: 2000,
    paidAmount: 18000,
    pendingAmount: 0,
    paymentStatus: 'PAID',
    courseMode: 'online',
    isDraft: false,
    enrollmentDate: new Date('2026-12-01T00:00:00Z'),
    createdAt: new Date('2026-12-01T00:00:00Z'),
    student: { id: 'stu-1', name: 'Neha', mobile: '9988776655', email: 'neha@test.com' },
    course: { id: 'course-1', name: 'Data Science', price: 20000 },
    salesperson: { id: 'emp-1', name: 'Emp One', email: 'emp@test.com' },
    team: { id: 'team-1', name: 'Alpha', teamLeaderId: 'tl-1' },
  }
  let saleRow = { id: 'sale-edit-1', enrollmentId: 'enr-edit-status-1', salespersonId: 'emp-1', saleStatus: 'SUCCESS', amount: 18000, courseId: 'course-1' }
  let paymentRows = [{ id: 'pay-edit-1', enrollmentId: 'enr-edit-status-1', paymentStatus: 'PAID', amountPaid: 18000, dueAmount: 0, paymentMode: 'CASHFREE', paidAt: new Date() }]

  const prisma = {
    team: {
      findFirst: async () => ({ id: 'team-1' }),
      findMany: async () => [{ id: 'team-1' }],
    },
    sale: {
      findUnique: async ({ where }) => (where.id === 'sale-edit-1' ? saleRow : null),
      findMany: async () => [saleRow],
      updateMany: async ({ data }) => { saleRow = { ...saleRow, ...data }; return { count: 1 } },
    },
    enrollment: {
      findUnique: async ({ where }) => (where.id === 'enr-edit-status-1' ? enrollmentRow : null),
      update: async ({ data }) => { enrollmentRow = { ...enrollmentRow, ...data }; return enrollmentRow },
    },
    payment: {
      findMany: async () => paymentRows,
      update: async ({ data }) => { paymentRows[0] = { ...paymentRows[0], ...data }; return paymentRows[0] },
      updateMany: async () => ({ count: 0 }),
    },
    student: { update: async ({ data }) => { enrollmentRow.student = { ...enrollmentRow.student, ...data }; return enrollmentRow.student } },
    saleGovernance: { findMany: async () => [], findUnique: async () => null, upsert: async ({ create }) => create },
    crmAuditLog: { create: async ({ data }) => data },
    crmNotification: { create: async ({ data }) => data },
  }
  prisma.$transaction = async (fn) => fn(prisma)

  // Sales member cannot modify paid sale
  await assert.rejects(
    () => editSalesMemberSale(
      prisma,
      null,
      { id: 'emp-1', role: 'SALES_MEMBER', name: 'Emp One' },
      'enr-edit-status-1',
      { name: 'Neha', phone: '9988776655', amount: 20000, discount: 2000, paymentMode: 'online', paymentStatus: 'PENDING' },
      { resolveCourseForPayment: async () => enrollmentRow.course, normalizePaymentMode },
    ),
    (err) => err.statusCode === 400,
  )

  // Team Leader can change paid/verified -> Partially Completed and update registration date
  const partialRes = await editSalesMemberSale(
    prisma,
    null,
    { id: 'tl-1', role: 'TEAM_LEADER', name: 'TL One' },
    'enr-edit-status-1',
    {
      name: 'Neha Sharma',
      phone: '9988776655',
      amount: 20000,
      discount: 2000,
      paymentMode: 'online',
      enrollmentDate: '2026-12-03',
      paymentStatus: 'PARTIAL',
      paidAmount: 8000,
    },
    { resolveCourseForPayment: async () => enrollmentRow.course, normalizePaymentMode },
  )
  assert.equal(partialRes.paymentStatus, 'PARTIAL')
  assert.equal(partialRes.saleStatus, 'PARTIAL')
  assert.equal(partialRes.paidAmount, 8000)
  assert.equal(partialRes.pendingAmount, 10000)
  assert.equal(enrollmentRow.enrollmentDate.toISOString().slice(0, 10), '2026-12-03')

  // Manager can change to Completed (PAID, PARTIAL)
  const completedRes = await editSalesMemberSale(
    prisma,
    null,
    { id: 'mgr-1', role: 'MANAGER', name: 'Mgr One' },
    'enr-edit-status-1',
    { name: 'Neha Sharma', phone: '9988776655', amount: 20000, discount: 2000, paymentMode: 'online', paymentStatus: 'COMPLETED' },
    { resolveCourseForPayment: async () => enrollmentRow.course, normalizePaymentMode },
  )
  assert.equal(completedRes.paymentStatus, 'PAID')
  assert.equal(completedRes.saleStatus, 'PARTIAL')
  assert.equal(completedRes.paidAmount, 18000)

  // Admin can change to Verified (PAID, SUCCESS)
  const verifiedRes = await editSalesMemberSale(
    prisma,
    null,
    { id: 'adm-1', role: 'ADMIN', name: 'Admin' },
    'enr-edit-status-1',
    { name: 'Neha Sharma', phone: '9988776655', amount: 20000, discount: 2000, paymentMode: 'online', paymentStatus: 'VERIFIED' },
    { resolveCourseForPayment: async () => enrollmentRow.course, normalizePaymentMode },
  )
  assert.equal(verifiedRes.paymentStatus, 'PAID')
  assert.equal(verifiedRes.saleStatus, 'SUCCESS')
})
