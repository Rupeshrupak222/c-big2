const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const test = require('node:test')
const {
  calculateEnrollmentPaymentStatus,
  calculateSaleStatus,
  getRegistrationFeeForCoursePrice,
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
  assert.equal(getRegistrationFeeForCoursePrice(50000), 1500)
  assert.equal(getRegistrationFeeForCoursePrice(15000), 2000)
})

test('verifies Cashfree webhook signature', () => {
  const secret = 'webhook_secret'
  const timestamp = '1780000000'
  const rawBody = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK' })
  const signature = crypto.createHmac('sha256', secret).update(`${timestamp}${rawBody}`).digest('base64')

  assert.equal(verifyCashfreeWebhookSignature({ rawBody, timestamp, signature, secret }), true)
  assert.equal(verifyCashfreeWebhookSignature({ rawBody, timestamp, signature: 'bad', secret }), false)
})
