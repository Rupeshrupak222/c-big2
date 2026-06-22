const path = require('path')
const crypto = require('crypto')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const MEMBERS = [
  { email: 'poojitha@adyapan.com',  name: 'Poojitha Kunchala', password: `Ady@${crypto.randomBytes(5).toString('hex')}!` },
  { email: 'meetpatle@adyapan.com', name: 'Meet Patle',        password: `Ady@${crypto.randomBytes(5).toString('hex')}!` },
  { email: 'shweta7424@gmail.com',  name: 'Shweta Yadav',      password: `Ady@${crypto.randomBytes(5).toString('hex')}!` },
]

async function upsert(email, password, name) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

  const listRes = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, { headers })
  const listData = await listRes.json()
  const existing = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())

  const body = { email, password, email_confirm: true,
    user_metadata: { ...(existing?.user_metadata || {}), name },
    app_metadata: { ...(existing?.app_metadata || {}), role: 'tech' } }

  const res = await fetch(
    existing ? `${url}/auth/v1/admin/users/${existing.id}` : `${url}/auth/v1/admin/users`,
    { method: existing ? 'PUT' : 'POST', headers, body: JSON.stringify(body) }
  )
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.msg || e.message || `HTTP ${res.status}`) }
  return existing ? 'updated' : 'created'
}

async function main() {
  console.log('\nSetting up Tech Team logins...\n')
  for (const m of MEMBERS) {
    try {
      const status = await upsert(m.email, m.password, m.name)
      console.log(`✅ ${status.padEnd(8)} ${m.email.padEnd(35)} password: ${m.password}`)
    } catch (err) {
      console.error(`❌ ${m.email}: ${err.message}`)
    }
  }
  console.log('\nPortal: Tech Team login\n')
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 })
