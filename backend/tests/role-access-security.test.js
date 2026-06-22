const assert = require('node:assert/strict')
const test = require('node:test')
const {
  getAuthenticatedActor,
  requireAuthenticatedActor,
} = require('../services/auth-service')

const originalFetch = global.fetch
const originalEnv = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
}

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'publishable-key'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon-key'

test.afterEach(() => {
  global.fetch = originalFetch
})

test.after(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = originalEnv.url
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalEnv.key
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = originalEnv.anonKey
})

function request(token) {
  return { headers: token ? { authorization: `Bearer ${token}` } : {} }
}

function prismaFor(user) {
  return {
    user: {
      findUnique: async ({ where }) => where.email === user?.email ? user : null,
    },
  }
}

function authResponse({ email, role, ok = true }) {
  global.fetch = async () => ({
    ok,
    json: async () => ({ email, app_metadata: { role } }),
    text: async () => '',
  })
}

test('rejects requests without a Supabase bearer token', async () => {
  await assert.rejects(
    () => getAuthenticatedActor(prismaFor(null), request()),
    error => error.statusCode === 401,
  )
})

test('rejects invalid or expired Supabase sessions', async () => {
  authResponse({ ok: false })
  await assert.rejects(
    () => getAuthenticatedActor(prismaFor(null), request('expired')),
    error => error.statusCode === 401,
  )
})

test('rejects inactive database accounts', async () => {
  authResponse({ email: 'member@adyapan.com', role: 'sales_member' })
  await assert.rejects(
    () => getAuthenticatedActor(prismaFor({
      email: 'member@adyapan.com',
      role: 'SALES_MEMBER',
      isActive: false,
    }), request('valid')),
    error => error.statusCode === 403,
  )
})

test('uses the live database role instead of stale Auth role metadata', async () => {
  authResponse({ email: 'member@adyapan.com', role: 'admin' })
  const actor = await getAuthenticatedActor(prismaFor({
    email: 'member@adyapan.com',
    role: 'SALES_MEMBER',
    isActive: true,
  }), request('valid'))
  assert.equal(actor.role, 'SALES_MEMBER')
})

test('prevents an employee token from entering the admin portal', async () => {
  authResponse({ email: 'member@adyapan.com', role: 'sales_member' })
  await assert.rejects(
    () => requireAuthenticatedActor(prismaFor({
      id: 'employee-id',
      email: 'member@adyapan.com',
      role: 'SALES_MEMBER',
      isActive: true,
    }), request('valid'), ['ADMIN']),
    error => error.statusCode === 403,
  )
})

test('accepts only the matching live database role', async () => {
  authResponse({ email: 'leader@adyapan.com', role: 'teamlead' })
  const actor = await requireAuthenticatedActor(prismaFor({
    id: 'leader-id',
    email: 'leader@adyapan.com',
    role: 'TEAM_LEADER',
    isActive: true,
  }), request('valid'), ['TEAM_LEADER'])

  assert.equal(actor.id, 'leader-id')
  assert.equal(actor.role, 'TEAM_LEADER')
})

test('accepts legacy team leader auth metadata variants', async () => {
  authResponse({ email: 'leader@adyapan.com', role: 'team_leader' })
  const actor = await requireAuthenticatedActor(prismaFor({
    id: 'leader-id',
    email: 'leader@adyapan.com',
    role: 'TEAM_LEADER',
    isActive: true,
  }), request('valid'), ['TEAM_LEADER'])

  assert.equal(actor.id, 'leader-id')
  assert.equal(actor.role, 'TEAM_LEADER')
})
