/**
 * add-nandini-hr-lead.js
 * Adds Biradar Nandini as HR team leader (promotes to TEAM_LEADER, takes over HR team).
 * Login: nandini@adyapan.com / myadyapan@09
 */
const path = require('path')
const crypto = require('crypto')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

const EMAIL       = 'nandini@adyapan.com'
const PERSONAL_EMAIL = 'nandini@adyapan.com'
const MOBILE      = '7569060592'
const PASSWORD    = 'myadyapan@09'
const NAME        = 'Biradar Nandini'
const EMPLOYEE_ID = null  // not provided
const JOINING     = new Date('2026-05-14')
const DESIGNATION = 'HR Manager'

async function upsertSupabase(email, password, name, role) {
  const url  = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key  = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) { console.log('⚠️  Supabase not configured — skipping auth'); return }

  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const listRes = await fetch(`${url}/auth/v1/admin/users?email=${encodeURIComponent(email)}`, { headers })
  const listData = await listRes.json()
  const existing = (Array.isArray(listData) ? listData : listData.users || [])
    .find(u => u.email?.toLowerCase() === email.toLowerCase())

  const body = { email, password, email_confirm: true,
    user_metadata: { ...(existing?.user_metadata || {}), name },
    app_metadata: { ...(existing?.app_metadata || {}), role } }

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
  // 1. Find or create user
  const existing = await p.user.findFirst({
    where: { OR: [{ email: EMAIL }, { mobile: MOBILE }] },
  })

  let userId
  if (existing) {
    console.log(`Found existing user: ${existing.name} (${existing.email}) role=${existing.role}`)
    await p.user.update({
      where: { id: existing.id },
      data: { name: NAME, email: EMAIL, mobile: MOBILE, designation: DESIGNATION,
              specialization: 'HR', joiningDate: JOINING, role: 'TEAM_LEADER', isActive: true },
    })
    userId = existing.id
    console.log('✅ Updated to TEAM_LEADER')
  } else {
    const user = await p.user.create({
      data: { name: NAME, email: EMAIL, mobile: MOBILE, designation: DESIGNATION,
              specialization: 'HR', joiningDate: JOINING, role: 'TEAM_LEADER', isActive: true },
    })
    userId = user.id
    console.log(`✅ Created: ${NAME} → ${userId}`)
  }

  // 2. Find the HR team (led by K.Charitha Reddy)
  const hrTeam = await p.team.findFirst({ where: { name: 'HR' } })

  if (hrTeam) {
    // Transfer team leadership to Nandini
    await p.team.update({
      where: { id: hrTeam.id },
      data: { teamLeaderId: userId, updatedAt: new Date() },
    })
    // Make sure Nandini's teamId points to HR team
    await p.user.update({ where: { id: userId }, data: { teamId: hrTeam.id } })
    console.log(`✅ Nandini is now leader of HR team (${hrTeam.id})`)

    // Move K.Charitha Reddy to a member of the HR team
    const charitha = await p.user.findFirst({ where: { email: 'charitha@adyapan.com' } })
    if (charitha) {
      await p.user.update({ where: { id: charitha.id }, data: { role: 'HR', teamId: hrTeam.id } })
      console.log('✅ K.Charitha Reddy → HR member')
    }
  } else {
    // Create HR team with Nandini as leader
    const team = await p.team.create({
      data: { id: crypto.randomUUID(), name: 'HR', teamLeaderId: userId, updatedAt: new Date() },
    })
    await p.user.update({ where: { id: userId }, data: { teamId: team.id } })
    console.log(`✅ Created HR team with Nandini as leader`)
  }

  // 3. Upsert employee profile
  await p.employeeProfile.upsert({
    where: { userId },
    create: { id: crypto.randomUUID(), userId, department: 'HR', employmentType: 'FULL_TIME', baseSalary: 0, updatedAt: new Date() },
    update: { department: 'HR', employmentType: 'FULL_TIME', updatedAt: new Date() },
  })
  console.log('✅ Profile upserted')

  // 4. Create Supabase login
  try {
    const status = await upsertSupabase(EMAIL, PASSWORD, NAME, 'teamlead')
    console.log(`✅ Supabase Auth: ${status} — ${EMAIL} / ${PASSWORD}`)
  } catch (err) {
    console.error(`❌ Supabase Auth failed: ${err.message}`)
  }

  // 5. Summary
  const team = await p.team.findFirst({
    where: { teamLeaderId: userId },
    include: { users: { select: { name: true, role: true, email: true } } },
  })
  console.log(`\n📋 HR Team members (${team?.users.length || 0}):`)
  for (const u of team?.users || []) console.log(`   • ${u.name} | ${u.role} | ${u.email}`)
  console.log(`\n✅ Done.\n   Login: ${EMAIL}\n   Password: ${PASSWORD}\n`)
}

main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
