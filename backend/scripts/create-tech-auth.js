const path = require('path')
const crypto = require('crypto')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const USERS = [
  { email: 'gulshan@adyapan.com',    name: 'Gulshan Kumar' },
  { email: 'meetpatle@adyapan.com',  name: 'Meet Patle' },
  { email: 'sathyamani@adyapan.com', name: 'MSri Satya Sai Manikanta' },
]

async function createUser(email, name) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase not configured')
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const password = `Ady@${crypto.randomBytes(5).toString('hex')}!`
  const res = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST', headers,
    body: JSON.stringify({ email, password, email_confirm: true,
      user_metadata: { name }, app_metadata: { role: 'tech' } }),
  })
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.msg || e.message || `HTTP ${res.status}`) }
  return password
}

async function main() {
  console.log('')
  for (const u of USERS) {
    try {
      const pwd = await createUser(u.email, u.name)
      console.log(`✅ Created  ${u.email.padEnd(30)}  password: ${pwd}`)
    } catch (err) {
      console.error(`❌ ${u.email}: ${err.message}`)
    }
  }
  console.log('')
}
main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
