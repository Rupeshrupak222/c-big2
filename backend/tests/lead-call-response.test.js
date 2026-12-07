const test = require('node:test')
const assert = require('node:assert/strict')

const {
  CALL_RESPONSE_OPTIONS,
  normalizeCallResponseMeta,
  recordLeadCallResponse,
} = require('../services/lead-governance-service')

function createCallResponseMockPrisma(seedLeads = []) {
  const leads = seedLeads.map(l => ({ ...l }))
  const activities = []
  const auditLogs = []
  const callbacks = []

  const prisma = {
    $executeRawUnsafe: async (sql, ...args) => {
      if (String(sql).includes('UPDATE "Lead" SET "callResponse"') && args.length >= 5) {
        const [resp, at, attempts, note, id] = args
        const row = leads.find(l => l.id === id)
        if (row) {
          row.callResponse = resp
          row.lastCallAt = at
          row.callAttempts = attempts
          row.lastCallNote = note
        }
      }
      return 1
    },
    $queryRaw: async () => [],
    $queryRawUnsafe: async () => [],
    lead: {
      fields: {
        counselorCode: { name: 'counselorCode' },
        callResponse: { name: 'callResponse' },
      },
      findUnique: async ({ where }) => leads.find(l => l.id === where?.id) || null,
      update: async ({ where, data }) => {
        const idx = leads.findIndex(l => l.id === where.id)
        if (idx === -1) return null
        leads[idx] = { ...leads[idx], ...data }
        return leads[idx]
      },
    },
    team: {
      findFirst: async () => null,
    },
    leadActivity: {
      create: async ({ data }) => {
        activities.push(data)
        return data
      },
      findMany: async ({ where }) => activities.filter(a => a.leadId === where?.leadId),
    },
    crmAuditLog: {
      create: async ({ data }) => {
        auditLogs.push(data)
        return data
      },
    },
    callbackReminder: {
      create: async ({ data }) => {
        const row = { id: `cb-${callbacks.length + 1}`, ...data, status: 'PENDING', createdAt: new Date(), updatedAt: new Date() }
        callbacks.push(row)
        return row
      },
      findMany: async ({ where }) => callbacks.filter(c => c.leadId === where?.leadId),
    },
  }

  return { prisma, leads, activities, auditLogs, callbacks }
}

test('All 13 manager-approved call responses are defined and normalize cleanly', () => {
  const expectedLabels = [
    'Call Picked',
    'Not Picked',
    'Busy',
    'Call Back Later',
    'Paid',
    'Hold',
    'Wrong Number',
    'Unavailable',
    'Not Interested',
    'Repeat Lead',
    'Junk Lead',
    'Followup',
    'Interested',
  ]
  assert.equal(CALL_RESPONSE_OPTIONS.length, 13)
  for (const label of expectedLabels) {
    const meta = normalizeCallResponseMeta(label.toLowerCase())
    assert.ok(meta, `Expected response option for "${label}"`)
    assert.equal(meta.label, label)
  }
})

test('Call Picked promotes NEW -> CONNECTED and Wrong Number does NOT change Lead.status', async () => {
  const actor = { id: 'emp-1', name: 'Sales Emp', role: 'SALES_MEMBER' }
  const { prisma, leads } = createCallResponseMockPrisma([
    {
      id: 'lead-1',
      name: 'Riya Verma',
      mobile: '9876543210',
      status: 'NEW',
      assignedToId: 'emp-1',
      callAttempts: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: 'lead-2',
      name: 'Karan Singh',
      mobile: '9123456789',
      status: 'CONNECTED',
      assignedToId: 'emp-1',
      callAttempts: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])

  const picked = await recordLeadCallResponse(prisma, null, actor, 'lead-1', {
    callResponse: 'CALL_PICKED',
    note: 'Shared brochure on WhatsApp',
  })
  assert.equal(picked.success, true)
  assert.equal(leads[0].status, 'CONNECTED')
  assert.equal(leads[0].callResponse, 'CALL_PICKED')
  assert.equal(leads[0].callAttempts, 1)

  const wrong = await recordLeadCallResponse(prisma, null, actor, 'lead-2', {
    callResponse: 'WRONG_NUMBER',
  })
  assert.equal(wrong.success, true)
  assert.equal(leads[1].callResponse, 'WRONG_NUMBER')
  assert.equal(leads[1].status, 'CONNECTED')
  assert.equal(leads[1].callAttempts, 2)
})

test('Call Back Later requires Date/Time and creates CallbackReminder; Hold requires note', async () => {
  const actor = { id: 'emp-1', name: 'Sales Emp', role: 'SALES_MEMBER' }
  const { prisma, leads, callbacks } = createCallResponseMockPrisma([
    {
      id: 'lead-3',
      name: 'Dev Patel',
      mobile: '9988776655',
      status: 'CONNECTED',
      assignedToId: 'emp-1',
      callAttempts: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ])

  await assert.rejects(
    () => recordLeadCallResponse(prisma, null, actor, 'lead-3', { callResponse: 'HOLD', note: '' }),
    err => err.statusCode === 400
  )

  await assert.rejects(
    () => recordLeadCallResponse(prisma, null, actor, 'lead-3', { callResponse: 'CALL_BACK_LATER' }),
    err => err.statusCode === 400
  )

  const cbTime = new Date(Date.now() + 3600000).toISOString()
  const savedCb = await recordLeadCallResponse(prisma, null, actor, 'lead-3', {
    callResponse: 'CALL_BACK_LATER',
    note: 'Ask after 6 PM',
    callbackScheduledAt: cbTime,
  })
  assert.equal(savedCb.success, true)
  assert.equal(leads[0].callResponse, 'CALL_BACK_LATER')
  assert.equal(callbacks.length, 1)

  const savedHold = await recordLeadCallResponse(prisma, null, actor, 'lead-3', {
    callResponse: 'HOLD',
    note: 'Waiting for parent consent',
  })
  assert.equal(savedHold.success, true)
  assert.equal(leads[0].callResponse, 'HOLD')
  assert.equal(leads[0].lastCallNote, 'Waiting for parent consent')
  assert.equal(leads[0].callAttempts, 2)
})
