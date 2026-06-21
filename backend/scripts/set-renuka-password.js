const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

  const email = 'renuka@adyapan.com'
  const password = 'Renu@2003'

  // List all users and find by email
  const listRes = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, { headers })
  const listData = await listRes.json()
  const user = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())

  if (!user) {
    // Create the account
    const createRes = await fetch(`${url}/auth/v1/admin/users`, {
      method: 'POST', headers,
      body: JSON.stringify({ email, password, email_confirm: true,
        user_metadata: { name: 'Koppula Renuka' },
        app_metadata: { role: 'teamlead' } }),
    })
    if (!createRes.ok) { const e = await createRes.json().catch(() => ({})); console.error('❌ Create failed:', e.msg || e.message); process.exitCode = 1; return }
    console.log(`✅ Created Supabase account: ${email}  →  ${password}`)
    return
  }

  const res = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'PUT', headers,
    body: JSON.stringify({ password, email_confirm: true,
      app_metadata: { ...(user.app_metadata || {}), role: 'teamlead' } }),
  })
  if (!res.ok) { const e = await res.json().catch(() => ({})); console.error('❌', e.msg || e.message); process.exitCode = 1; return }
  console.log(`✅ Password updated: ${email}  →  ${password}`)
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 })
