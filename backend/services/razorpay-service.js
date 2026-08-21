/**
 * Razorpay Payment Service
 * 
 * Handles all Razorpay payment operations:
 * - Order creation (registration, balance, installment)
 * - Payment verification (signature check)
 * - Webhook processing
 * - Refund processing
 */
const crypto = require('crypto')
const Razorpay = require('razorpay')

// ── Razorpay Instance ─────────────────────────────────────────────────────────

let razorpayInstance = null

function getRazorpay() {
  if (razorpayInstance) return razorpayInstance

  const key_id = process.env.RAZORPAY_KEY_ID
  const key_secret = process.env.RAZORPAY_KEY_SECRET

  if (!key_id || !key_secret) {
    throw serviceError('Razorpay credentials not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)', 503)
  }

  razorpayInstance = new Razorpay({ key_id, key_secret })
  return razorpayInstance
}

function hasRazorpayCredentials() {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
}

// ── Helpers ───────────────────────────────────────────────────────────────────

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

function requireAmount(value, field = 'amount') {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw serviceError(`${field} must be a positive number`)
  }
  return amount
}

function toNumber(value) {
  if (value === null || value === undefined) return 0
  return Number(value)
}

// ── Order Creation ────────────────────────────────────────────────────────────

/**
 * Create a Razorpay order
 * @param {number} amount - Amount in INR (will be converted to paise)
 * @param {object} notes - Metadata to attach to the order
 * @param {string} receipt - Unique receipt ID
 * @returns {object} Razorpay order object
 */
async function createRazorpayOrder({ amount, notes = {}, receipt }) {
  if (!hasRazorpayCredentials()) {
    // Local stub for development
    const orderId = `order_local_${Date.now()}`
    return {
      id: orderId,
      entity: 'order',
      amount: Math.round(amount * 100),
      amount_paid: 0,
      amount_due: Math.round(amount * 100),
      currency: 'INR',
      receipt: receipt || orderId,
      status: 'created',
      notes,
      created_at: Math.floor(Date.now() / 1000),
      _mode: 'local_stub',
    }
  }

  const razorpay = getRazorpay()

  const orderOptions = {
    amount: Math.round(amount * 100), // Razorpay expects paise
    currency: 'INR',
    receipt: receipt || `rcpt_${Date.now()}`,
    notes,
    payment_capture: 1, // Auto-capture
  }

  try {
    const order = await razorpay.orders.create(orderOptions)
    return order
  } catch (err) {
    // Razorpay SDK wraps errors — extract message properly
    const message = err?.error?.description || err?.message || JSON.stringify(err)
    console.error('[Razorpay] Order creation failed:', message)
    throw serviceError(`Razorpay order creation failed: ${message}`, 502)
  }
}

// ── Payment Verification ──────────────────────────────────────────────────────

/**
 * Verify Razorpay payment signature
 * Used after client-side checkout completes
 */
function verifyPaymentSignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  const secret = process.env.RAZORPAY_KEY_SECRET
  if (!secret) throw serviceError('Razorpay secret not configured', 503)

  const body = `${razorpay_order_id}|${razorpay_payment_id}`
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex')

  // Use timing-safe comparison to prevent signature brute-force via timing attacks
  const expected = Buffer.from(expectedSignature, 'hex')
  const received = Buffer.from(razorpay_signature, 'hex')
  if (expected.length !== received.length) return false
  return crypto.timingSafeEqual(expected, received)
}

// ── Webhook Verification ──────────────────────────────────────────────────────

/**
 * Verify Razorpay webhook signature
 */
function verifyWebhookSignature(rawBody, signature) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!webhookSecret) {
    console.warn('[Razorpay] RAZORPAY_WEBHOOK_SECRET not set — skipping verification in dev')
    return process.env.NODE_ENV !== 'production'
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex')

  // Use timing-safe comparison to prevent signature brute-force via timing attacks
  const expected = Buffer.from(expectedSignature, 'hex')
  const received = Buffer.from(signature, 'hex')
  if (expected.length !== received.length) return false
  return crypto.timingSafeEqual(expected, received)
}

// ── Refund ────────────────────────────────────────────────────────────────────

/**
 * Create a refund for a payment
 */
async function createRefund({ paymentId, amount, notes = {} }) {
  if (!hasRazorpayCredentials()) {
    return { id: `rfnd_local_${Date.now()}`, payment_id: paymentId, amount: Math.round(amount * 100), status: 'processed' }
  }

  const razorpay = getRazorpay()
  const refundOptions = {
    amount: amount ? Math.round(amount * 100) : undefined, // partial refund in paise, undefined = full refund
    notes,
  }

  return razorpay.payments.refund(paymentId, refundOptions)
}

// ── Fetch Payment Details ─────────────────────────────────────────────────────

async function fetchPaymentDetails(paymentId) {
  if (!hasRazorpayCredentials()) return null
  const razorpay = getRazorpay()
  return razorpay.payments.fetch(paymentId)
}

async function fetchOrderDetails(orderId) {
  if (!hasRazorpayCredentials()) return null
  const razorpay = getRazorpay()
  return razorpay.orders.fetch(orderId)
}

module.exports = {
  createRazorpayOrder,
  createRefund,
  fetchOrderDetails,
  fetchPaymentDetails,
  getRazorpay,
  hasRazorpayCredentials,
  verifyPaymentSignature,
  verifyWebhookSignature,
}
