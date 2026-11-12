const test = require('node:test')
const assert = require('node:assert/strict')
const {
  normalizePhone,
  normalizeEmail,
  normalizeName,
  validatePhone,
  safeCompare,
  SOURCE,
  STATUS,
  processGoogleFormsWebhook,
} = require('../services/google-forms-service')

test('Google Forms Service: Phone Normalization', () => {
  assert.equal(normalizePhone('+91 98765 43210'), '9876543210')
  assert.equal(normalizePhone('919876543210'), '9876543210')
  assert.equal(normalizePhone('09876543210'), '9876543210')
  assert.equal(normalizePhone('98765-43210'), '9876543210')
  assert.equal(normalizePhone('9876543210'), '9876543210')
})

test('Google Forms Service: Phone Validation', () => {
  assert.equal(validatePhone('9876543210').valid, true)
  assert.equal(validatePhone('').valid, false)
  assert.equal(validatePhone('12345').valid, false)
})

test('Google Forms Service: Email Normalization', () => {
  assert.equal(normalizeEmail('  TEST@Example.COM  '), 'test@example.com')
  assert.equal(normalizeEmail('invalid-email'), null)
  assert.equal(normalizeEmail(''), null)
})

test('Google Forms Service: Name Normalization', () => {
  assert.equal(normalizeName('  Jane Doe  '), 'Jane Doe')
  assert.equal(normalizeName(''), 'Unknown')
  assert.equal(normalizeName(null), 'Unknown')
})

test('Google Forms Service: Constant-time Secret Comparison', () => {
  assert.equal(safeCompare('my-secret-key', 'my-secret-key'), true)
  assert.equal(safeCompare('my-secret-key', 'wrong-key'), false)
  assert.equal(safeCompare('', 'wrong-key'), false)
})

test('Google Forms Service: Webhook Authentication Failure', async () => {
  process.env.GOOGLE_FORMS_WEBHOOK_SECRET = 'valid-test-secret'
  const mockPrisma = {}
  const res = await processGoogleFormsWebhook(mockPrisma, {
    body: {},
    secret: 'wrong-secret',
  })
  assert.equal(res.statusCode, 401)
  assert.equal(res.body.success, false)
})

test('Google Forms Service: Validation failure on missing formId', async () => {
  process.env.GOOGLE_FORMS_WEBHOOK_SECRET = 'valid-test-secret'
  const mockPrisma = {}
  const res = await processGoogleFormsWebhook(mockPrisma, {
    body: { submissionId: 'sub_123' },
    secret: 'valid-test-secret',
  })
  assert.equal(res.statusCode, 400)
  assert.match(res.body.message, /formId is required/)
})

test('Google Forms Service: Mock successful Lead creation & deduplication', async () => {
  process.env.GOOGLE_FORMS_WEBHOOK_SECRET = 'valid-test-secret'
  const createdLogs = []
  const createdLeads = []

  const mockPrisma = {
    googleFormsLeadLog: {
      findUnique: async () => null,
      upsert: async ({ create }) => {
        createdLogs.push(create)
        return create
      },
    },
    lead: {
      findUnique: async () => null,
      findFirst: async () => null,
      create: async ({ data }) => {
        const lead = { id: 'lead_test_1', ...data }
        createdLeads.push(lead)
        return lead
      },
    },
    course: {
      findFirst: async () => ({ id: 'course_123' }),
    },
  }

  const res = await processGoogleFormsWebhook(mockPrisma, {
    body: {
      formId: 'form_abc',
      submissionId: 'sub_xyz',
      submittedAt: new Date().toISOString(),
      lead: {
        name: 'Rahul Sharma',
        email: 'rahul@example.com',
        phone: '+91 98765 43210',
        course: 'Full Stack Web Development',
      },
    },
    secret: 'valid-test-secret',
  })

  assert.equal(res.statusCode, 201)
  assert.equal(res.body.success, true)
  assert.equal(createdLeads.length, 1)
  assert.equal(createdLeads[0].mobile, '9876543210')
  assert.equal(createdLeads[0].source, SOURCE)
  assert.equal(createdLeads[0].status, 'NEW')
  assert.equal(createdLeads[0].assignedToId, null) // Must be unassigned for manager triage
})

