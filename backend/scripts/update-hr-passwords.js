const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const CREDENTIALS = [
  { email: 'pavitra@adyapan.com', password: 'ADYpavi@54@123',  name: 'Pavithra Golusu', role: 'hr' },
  { email: 'nitisha@adyapan.com', password: 'ADYasdfg@432@12', name: 'Gunna Nithisha',  role: 'hr' },
  { email: 'veena@adyapan.com',   password: 'ADYveen@32@12@3', name: 'Abbu Veena',      role: 'hr' },
]

async function update(cred) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase not configured')

  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

  // Find existing user
  const listRes = await fetch(`${url}/auth/v1/admin/users?email=${encodeURIComponent(cred.email)}`, { headers })
  const listData = await listRes.json()
  const existing = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === cred.email.toLowerCase())

  if (!existing) {
    // Create if doesn't exist
    const res = await fetch(`${url}/auth/v1/admin/users`, {
      method: 'POST', headers,
      body: JSON.stringify({ email: cred.email, password: cred.password, email_confirm: true,
        user_metadata: { name: cred.name }, app_metadata: { role: cred.role } }),
    })
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.msg || e.message || `HTTP ${res.status}`) }
    return 'created'
  }

  // Update password + metadata
  const res = await fetch(`${url}/auth/v1/admin/users/${existing.id}`, {
    method: 'PUT', headers,
    body: JSON.stringify({ password: cred.password, email_confirm: true,
      user_metadata: { ...(existing.user_metadata || {}), name: cred.name },
      app_metadata: { ...(existing.app_metadata || {}), role: cred.role } }),
  })
  if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.msg || e.message || `HTTP ${res.status}`) }
  return 'updated'
}

async function main() {
  console.log('')
  for (const cred of CREDENTIALS) {
    try {
      const status = await update(cred)
      console.log(`✅ ${status.padEnd(8)} ${cred.email}  →  ${cred.password}`)
    } catch (err) {
      console.error(`❌ ${cred.email}: ${err.message}`)
    }
  }
  console.log('\nDone.\n')
}

main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
