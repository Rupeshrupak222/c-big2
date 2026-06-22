const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const UPDATES = [
  { email: 'poojitha@adyapan.com', password: 'ADYpoo@888',  name: 'Poojitha Kunchala' },
  { email: 'shweta7424@gmail.com', password: 'Shweta#1',    name: 'Shweta Yadav' },
]

async function update(email, password, name) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const listRes = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, { headers })
  const users = (await listRes.json())
  const existing = (Array.isArray(users) ? users : users.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())
  if (!existing) throw new Error(`User not found: ${email}`)
  const res = await fetch(`${url}/auth/v1/admin/users/${existing.id}`, {
    method: 'PUT', headers,
    body: JSON.stringify({ password, email_confirm: true,
      user_metadata: { ...(existing.user_metadata || {}), name },
      app_metadata: { ...(existing.app_metadata || {}), role: 'tech' } }),
  })
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.msg || e.message) }
}

async function main() {
  for (const u of UPDATES) {
    try {
      await update(u.email, u.password, u.name)
      console.log(`✅ ${u.email.padEnd(35)} → ${u.password}`)
    } catch (e) { console.error(`❌ ${u.email}: ${e.message}`) }
  }
}
main().catch(console.error)
