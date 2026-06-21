/**
 * fix-jagadeesh-role.js
 *
 * Updates jagadeeshbabu@adyapan.com role to TECH in the DB
 * and syncs the Supabase Auth app_metadata so Tech Team login works.
 *
 * Usage:
 *   node scripts/fix-jagadeesh-role.js
 */

const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const TARGET_EMAIL = 'jagadeeshbabu@adyapan.com'
const NEW_DB_ROLE = 'TECH'
const NEW_AUTH_ROLE = 'tech' // value stored in Supabase app_metadata.role

async function updateSupabaseRole(supabaseUrl, serviceRoleKey, userId, name) {
  const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${userId}`, {
    method: 'PUT',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      app_metadata: { role: NEW_AUTH_ROLE },
      user_metadata: { name },
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.msg || err.message || `HTTP ${res.status}`)
  }

  return await res.json()
}

async function findSupabaseUser(supabaseUrl, serviceRoleKey, email) {
  // Use the admin list endpoint with email filter
  const res = await fetch(
    `${supabaseUrl}/auth/v1/admin/users?email=${encodeURIComponent(email)}`,
    {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    }
  )
  if (!res.ok) throw new Error(`Failed to query Supabase Auth: HTTP ${res.status}`)
  const data = await res.json()
  const users = Array.isArray(data) ? data : data.users || []
  return users.find(u => u.email?.toLowerCase() === email.toLowerCase()) || null
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('❌ Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env')
    process.exit(1)
  }

  // 1. Update DB role
  const existing = await prisma.user.findUnique({ where: { email: TARGET_EMAIL } })

  if (!existing) {
    console.error(`❌ User not found in DB: ${TARGET_EMAIL}`)
    process.exit(1)
  }

  console.log(`Found in DB: ${existing.name} | current role: ${existing.role}`)

  if (existing.role === NEW_DB_ROLE) {
    console.log(`✅ DB role is already ${NEW_DB_ROLE}`)
  } else {
    await prisma.user.update({
      where: { email: TARGET_EMAIL },
      data: { role: NEW_DB_ROLE },
    })
    console.log(`✅ DB role updated: ${existing.role} → ${NEW_DB_ROLE}`)
  }

  // 2. Update Supabase Auth app_metadata
  console.log('\nLooking up Supabase Auth user...')
  const authUser = await findSupabaseUser(supabaseUrl, serviceRoleKey, TARGET_EMAIL)

  if (!authUser) {
    console.warn(`⚠️  No Supabase Auth user found for ${TARGET_EMAIL}. DB updated but auth metadata not changed.`)
    console.warn('   They may need to be created in Supabase Auth separately.')
    return
  }

  console.log(`Found Supabase Auth user: ${authUser.id} | current app_metadata.role: ${authUser.app_metadata?.role || 'none'}`)

  await updateSupabaseRole(supabaseUrl, serviceRoleKey, authUser.id, existing.name)
  console.log(`✅ Supabase app_metadata.role updated → ${NEW_AUTH_ROLE}`)

  console.log(`\n🎉 Done. ${TARGET_EMAIL} can now log in via the Tech Team portal.`)
}

main()
  .catch(err => {
    console.error('❌', err.message || err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
