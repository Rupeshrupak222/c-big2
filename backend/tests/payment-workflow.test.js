const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const test = require('node:test')
const {
  calculateEnrollmentPaymentStatus,
  calculateSaleStatus,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} = require('../services/payment-workflow')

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

test('verifies Razorpay payment signature', () => {
  const secret = 'test_secret'
  const orderId = 'order_123'
  const paymentId = 'pay_123'
  const signature = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex')

  assert.equal(verifyRazorpayPaymentSignature({ orderId, paymentId, signature, secret }), true)
  assert.equal(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: 'bad', secret }), false)
})

test('verifies Razorpay webhook signature', () => {
  const secret = 'webhook_secret'
  const rawBody = JSON.stringify({ event: 'payment.captured' })
  const signature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')

  assert.equal(verifyRazorpayWebhookSignature({ rawBody, signature, secret }), true)
  assert.equal(verifyRazorpayWebhookSignature({ rawBody, signature: 'bad', secret }), false)
})
