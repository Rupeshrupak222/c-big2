const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const test = require('node:test')
const {
  calculateEnrollmentPaymentStatus,
  calculateSaleStatus,
  getRegistrationFeeForCoursePrice,
  assertOrderMatchesEnrollment,
  verifyAndRecordCashfreePayment,
  verifyCashfreeWebhookSignature,
} = require('../services/cashfree-payment-workflow')

test('calculates enrollment payment status from paid and pending values', () => {
  assert.equal(calculateEnrollmentPaymentStatus({ paidAmount: 0, totalCourseFee: 15000 }), 'PENDING')
  assert.equal(calculateEnrollmentPaymentStatus({ paidAmount: 5000, totalCourseFee: 15000 }), 'PARTIAL')
  assert.equal(calculateEnrollmentPaymentStatus({ paidAmount: 15000, totalCourseFee: 15000 }), 'PAID')
  assert.equal(calculateEnrollmentPaymentStatus({ paidAmount: 1000, totalCourseFee: 15000, failed: true }), 'FAILED')
})

test('marks overdue enrollment when due date has crossed and amount is pending', () => {
  const now = new Date('2026-06-11T12:00:00.000Z')
  const dueDate = new Date('2026-06-01T12:00:00.000Z')
  assert.equal(calculateEnrollmentPaymentStatus({ paidAmount: 5000, totalCourseFee: 15000, dueDate, now }), 'OVERDUE')
})

test('calculates sale status from payment progress', () => {
  assert.equal(calculateSaleStatus({ paidAmount: 5000, totalCourseFee: 15000 }), 'PARTIAL')
  assert.equal(calculateSaleStatus({ paidAmount: 15000, totalCourseFee: 15000 }), 'SUCCESS')
  assert.equal(calculateSaleStatus({ paidAmount: 15000, totalCourseFee: 15000, refunded: true }), 'REFUNDED')
})

test('calculates registration fee from course price', () => {
  assert.equal(getRegistrationFeeForCoursePrice(3000), 1000)
  assert.equal(getRegistrationFeeForCoursePrice(3500), 1500)
  assert.equal(getRegistrationFeeForCoursePrice(5000), 1500)
  assert.equal(getRegistrationFeeForCoursePrice(15000), 2000)
  // Offline courses always ₹8,000 regardless of price
  assert.equal(getRegistrationFeeForCoursePrice(45000, 'OFFLINE'), 8000)
  assert.equal(getRegistrationFeeForCoursePrice(60000, 'OFFLINE'), 8000)
  assert.equal(getRegistrationFeeForCoursePrice(80000, 'OFFLINE'), 8000)
  // Old behaviour: 50000 online should default to 2000, not 1500
  assert.equal(getRegistrationFeeForCoursePrice(50000, 'ONLINE'), 2000)
})

test('verifies Cashfree webhook signature', () => {
  const secret = 'webhook_secret'
  const timestamp = '1780000000'
  const rawBody = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK' })
  const signature = crypto.createHmac('sha256', secret).update(`${timestamp}${rawBody}`).digest('base64')

  assert.equal(verifyCashfreeWebhookSignature({ rawBody, timestamp, signature, secret }), true)
  assert.equal(verifyCashfreeWebhookSignature({ rawBody, timestamp, signature: 'bad', secret }), false)
})

test('binds Cashfree orders to the enrollment encoded into the order ID', () => {
  assert.doesNotThrow(() => assertOrderMatchesEnrollment('adyapan_enrollment-1_123', 'enrollment-1'))
  assert.throws(
    () => assertOrderMatchesEnrollment('adyapan_other-enrollment_123', 'enrollment-1'),
    error => error.statusCode === 400,
  )
})

test('never settles a payment when Cashfree credentials are absent', async () => {
  const originalAppId = process.env.CASHFREE_APP_ID
  const originalSecret = process.env.CASHFREE_SECRET_KEY
  delete process.env.CASHFREE_APP_ID
  delete process.env.CASHFREE_SECRET_KEY

  try {
    await assert.rejects(
      () => verifyAndRecordCashfreePayment(null, {
        enrollmentId: 'enrollment-1',
        cashfreeOrderId: 'adyapan_enrollment-1_123',
      }),
      error => error.statusCode === 503,
    )
  } finally {
    if (originalAppId === undefined) delete process.env.CASHFREE_APP_ID
    else process.env.CASHFREE_APP_ID = originalAppId
    if (originalSecret === undefined) delete process.env.CASHFREE_SECRET_KEY
    else process.env.CASHFREE_SECRET_KEY = originalSecret
  }
})
