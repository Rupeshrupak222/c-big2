const test = require('node:test')
const assert = require('node:assert/strict')

const { deleteSalesMemberSale } = require('../services/payment-completion-service')
const {
  addMockSalesMemberSale,
  deleteMockSalesMemberSale,
  getMockSalesDashboard,
} = require('../services/mock-store')

function createMockPrisma({ sale = null, enrollment = null, linkedSales = null, linkedPayments = null } = {}) {
  const ops = []
  const tx = {
    sale: {
      deleteMany: async ({ where }) => { ops.push(['sale.deleteMany', where]) },
      delete: async ({ where }) => { ops.push(['sale.delete', where]) },
    },
    paymentLink: {
      deleteMany: async ({ where }) => { ops.push(['paymentLink.deleteMany', where]) },
    },
    payment: {
      deleteMany: async ({ where }) => { ops.push(['payment.deleteMany', where]) },
    },
    enrollment: {
      delete: async ({ where }) => { ops.push(['enrollment.delete', where]) },
    },
  }
  const prisma = {
    sale: {
      findUnique: async ({ where }) => (sale && sale.id === where.id ? sale : null),
      findMany: async () => linkedSales ?? (sale ? [sale] : []),
    },
    enrollment: {
      findUnique: async ({ where }) => (enrollment && enrollment.id === where.id ? enrollment : null),
    },
    payment: {
      findMany: async () => linkedPayments ?? [],
    },
    $transaction: async (fn) => fn(tx),
  }
  return { prisma, ops }
}

test('deleteSalesMemberSale removes owning sales member pending sale and linked records in FK order', async () => {
  const { prisma, ops } = createMockPrisma({
    sale: { id: 'sale-1', enrollmentId: 'enr-1', salespersonId: 'emp-1', saleStatus: 'PENDING' },
    enrollment: { id: 'enr-1', salespersonId: 'emp-1', paidAmount: 0, paymentStatus: 'PENDING' },
    linkedPayments: [{ id: 'pay-1', paymentStatus: 'PENDING' }],
  })

  const res = await deleteSalesMemberSale(prisma, { id: 'emp-1', role: 'SALES_MEMBER' }, 'sale-1')
  assert.equal(res.success, true)
  assert.equal(res.deletedSaleId, 'sale-1')
  assert.equal(res.deletedEnrollmentId, 'enr-1')
  assert.deepEqual(
    ops.map(([step]) => step),
    ['sale.deleteMany', 'paymentLink.deleteMany', 'payment.deleteMany', 'enrollment.delete']
  )
})

test('deleteSalesMemberSale also resolves pending sale when passed enrollment id directly', async () => {
  const { prisma, ops } = createMockPrisma({
    sale: { id: 'sale-2', enrollmentId: 'enr-2', salespersonId: 'emp-1', saleStatus: 'PENDING' },
    enrollment: { id: 'enr-2', salespersonId: 'emp-1', paidAmount: 0, paymentStatus: 'PENDING' },
  })

  const res = await deleteSalesMemberSale(prisma, { id: 'emp-1', role: 'SALES_MEMBER' }, 'enr-2')
  assert.equal(res.success, true)
  assert.equal(res.deletedEnrollmentId, 'enr-2')
  assert.equal(ops.at(-1)[0], 'enrollment.delete')
})

test('deleteSalesMemberSale rejects deleting another employee sale with 403', async () => {
  const { prisma } = createMockPrisma({
    sale: { id: 'sale-3', enrollmentId: 'enr-3', salespersonId: 'emp-owner', saleStatus: 'PENDING' },
    enrollment: { id: 'enr-3', salespersonId: 'emp-owner', paidAmount: 0, paymentStatus: 'PENDING' },
  })

  await assert.rejects(
    () => deleteSalesMemberSale(prisma, { id: 'emp-other', role: 'SALES_MEMBER' }, 'sale-3'),
    err => err.statusCode === 403
  )
})

test('deleteSalesMemberSale rejects verified or paid sale for non-admin sales member with 400', async () => {
  const { prisma } = createMockPrisma({
    sale: { id: 'sale-paid', enrollmentId: 'enr-paid', salespersonId: 'emp-1', saleStatus: 'SUCCESS' },
    enrollment: { id: 'enr-paid', salespersonId: 'emp-1', paidAmount: 15000, paymentStatus: 'PAID' },
    linkedPayments: [{ id: 'pay-paid', paymentStatus: 'PAID' }],
  })

  await assert.rejects(
    () => deleteSalesMemberSale(prisma, { id: 'emp-1', role: 'SALES_MEMBER' }, 'sale-paid'),
    err => err.statusCode === 400
  )
})

test('deleteSalesMemberSale allows ADMIN to delete any sale record', async () => {
  const { prisma, ops } = createMockPrisma({
    sale: { id: 'sale-paid', enrollmentId: 'enr-paid', salespersonId: 'emp-1', saleStatus: 'SUCCESS' },
    enrollment: { id: 'enr-paid', salespersonId: 'emp-1', paidAmount: 15000, paymentStatus: 'PAID' },
  })

  const res = await deleteSalesMemberSale(prisma, { id: 'admin-1', role: 'ADMIN' }, 'sale-paid')
  assert.equal(res.success, true)
  assert.equal(ops.length, 4)
})

test('deleteSalesMemberSale returns 404 for unknown id and 403 for unauthorized role', async () => {
  const { prisma } = createMockPrisma()
  await assert.rejects(
    () => deleteSalesMemberSale(prisma, { id: 'emp-1', role: 'SALES_MEMBER' }, 'missing-id'),
    err => err.statusCode === 404
  )
  await assert.rejects(
    () => deleteSalesMemberSale(prisma, { id: 'hr-1', role: 'HR' }, 'sale-1'),
    err => err.statusCode === 403
  )
})

test('deleteMockSalesMemberSale adds then deletes pending mock sale and protects seeded paid sale', () => {
  const actor = { id: 'mock-emp-01', name: 'Demo Employee', role: 'SALES_MEMBER' }
  const created = addMockSalesMemberSale(actor, {
    name: 'Temporary Student',
    email: 'temp.delete@example.com',
    phone: '9999988888',
    courseId: 'course-03',
    amount: 25000,
  })
  assert.equal(created.success, true)
  const createdId = created.saleId

  const beforeDash = getMockSalesDashboard(actor)
  assert.ok(beforeDash.recentSales.some(s => s.id === createdId))

  const otherForbidden = deleteMockSalesMemberSale({ id: 'mock-emp-other', role: 'SALES_MEMBER' }, createdId)
  assert.equal(otherForbidden.success, false)
  assert.equal(otherForbidden.statusCode, 403)

  const deleted = deleteMockSalesMemberSale(actor, createdId)
  assert.equal(deleted.success, true)
  assert.equal(deleted.deletedSaleId, createdId)

  const afterDash = getMockSalesDashboard(actor)
  assert.equal(afterDash.recentSales.some(s => s.id === createdId), false)

  const lockedPaid = deleteMockSalesMemberSale(actor, 'sale-mock-01')
  assert.equal(lockedPaid.success, false)
  assert.equal(lockedPaid.statusCode, 400)
})
