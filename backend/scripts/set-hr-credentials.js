const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const CREDENTIALS = [
  { email: 'nitisha@adyapan.com',  password: 'nithisha123', name: 'Gunna Nithisha',   role: 'hr' },
  { email: 'pavitra@adyapan.com',  password: 'Pavi@131',    name: 'Pavithra Golusu',  role: 'hr' },
]

async function upsertSupabase(email, password, name, role) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase not configured')

  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

  const listRes = await fetch(`${url}/auth/v1/admin/users?email=${encodeURIComponent(email)}`, { headers })
  const listData = await listRes.json()
  const existing = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())

  const body = {
    email, password, email_confirm: true,
    user_metadata: { ...(existing?.user_metadata || {}), name },
    app_metadata: { ...(existing?.app_metadata || {}), role },
  }

  const res = await fetch(
    existing ? `${url}/auth/v1/admin/users/${existing.id}` : `${url}/auth/v1/admin/users`,
    { method: existing ? 'PUT' : 'POST', headers, body: JSON.stringify(body) }
  )
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.msg || err.message || `HTTP ${res.status}`)
  }
  return existing ? 'updated' : 'created'
}

async function main() {
  for (const cred of CREDENTIALS) {
    try {
      const status = await upsertSupabase(cred.email, cred.password, cred.name, cred.role)
      console.log(`✅ ${status.padEnd(8)} ${cred.email}  /  ${cred.password}`)
    } catch (err) {
      console.error(`❌ ${cred.email}: ${err.message}`)
    }
  }
  console.log('\nDone.')
}

main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
