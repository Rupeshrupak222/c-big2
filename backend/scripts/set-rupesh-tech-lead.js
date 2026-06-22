const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

const EMAIL = 'rupeshrupak@adyapan.com'
const PASSWORD = 'ADYruk@360'

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }

  // List all users and find by email
  const listRes = await fetch(`${url}/auth/v1/admin/users?per_page=1000`, { headers })
  const listData = await listRes.json()
  const user = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === EMAIL.toLowerCase())

  if (!user) { console.error('❌ User not found in Supabase'); process.exitCode = 1; return }

  // Update to tech_lead role in Supabase app_metadata + set password
  const res = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'PUT', headers,
    body: JSON.stringify({
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { ...(user.user_metadata || {}), name: 'Rupesh Kumar Rupak' },
      app_metadata: { ...(user.app_metadata || {}), role: 'tech_lead' },
    }),
  })
  if (!res.ok) { const e = await res.json().catch(() => ({})); console.error('❌', e.msg || e.message); process.exitCode = 1; return }

  console.log(`✅ Supabase role updated to tech_lead`)
  console.log(`✅ Password set: ${PASSWORD}`)
  console.log(`\nLogin: ${EMAIL} / ${PASSWORD}  →  Tech Team portal`)
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
