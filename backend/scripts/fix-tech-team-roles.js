const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

// Tech team members incorrectly set as SALES_MEMBER
const FIX = [
  { email: 'saileshsai@adyapan.com',   name: 'Chello Sailesh Sai',     designation: 'Software Developer',   specialization: 'Adyapan.com, CRM' },
  { email: 'gulshan@adyapan.com',      name: 'Gulshan Kumar',           designation: 'App Developer',        specialization: 'Employee App, School App' },
  { email: 'kapish@adyapan.com',       name: 'Kapish Bagde',            designation: 'Java Developer',       specialization: 'Employee App, School App' },
  { email: 'meetpatle@adyapan.com',    name: 'Meet Patle',              designation: 'UI Designer',          specialization: 'Adyapan.com, CRM' },
  { email: 'sathyamani@adyapan.com',   name: 'MSri Satya Sai Manikanta', designation: 'Cyber Security',      specialization: 'Adyapan.com, AdyapanSchool' },
]

async function updateSupabase(email, name) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return 'skipped'
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const listRes = await fetch(`${url}/auth/v1/admin/users?email=${encodeURIComponent(email)}`, { headers })
  const listData = await listRes.json()
  const existing = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())
  if (!existing) return 'not found in supabase'
  const res = await fetch(`${url}/auth/v1/admin/users/${existing.id}`, {
    method: 'PUT', headers,
    body: JSON.stringify({
      user_metadata: { ...(existing.user_metadata || {}), name },
      app_metadata: { ...(existing.app_metadata || {}), role: 'tech' },
    }),
  })
  if (!res.ok) { const e = await res.json().catch(() => ({})); return `supabase error: ${e.msg || res.status}` }
  return 'supabase updated'
}

async function main() {
  console.log('\nFixing Tech Team roles...\n')
  for (const m of FIX) {
    try {
      const user = await p.user.findFirst({ where: { email: m.email } })
      if (!user) { console.log(`⚠️  Not found: ${m.email}`); continue }

      await p.user.update({
        where: { id: user.id },
        data: { role: 'TECH', designation: m.designation, specialization: m.specialization },
      })

      const authStatus = await updateSupabase(m.email, m.name)
      console.log(`✅ ${m.name.padEnd(28)} role→TECH | ${authStatus}`)
    } catch (err) {
      console.error(`❌ ${m.email}: ${err.message}`)
    }
  }
  console.log('\n✅ Done. Restart the backend to reflect changes.\n')
}

main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
