const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const email = 'saiadyapan@gmail.com'
const password = '12345678123'
const name = 'Admin'
const mobile = '0000000000'

async function main() {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY')
  }

  // 1. List existing auth users
  const listRes = await fetch(supabaseUrl + '/auth/v1/admin/users?page=1&per_page=1000', {
    headers: {
      apikey: serviceRoleKey,
      Authorization: 'Bearer ' + serviceRoleKey,
    },
  })
  const listData = await listRes.json()
  const existing = listData.users && listData.users.find(function(u) {
    return u.email && u.email.toLowerCase() === email
  })

  var authRes
  if (existing) {
    console.log('User exists in Supabase Auth, updating password...')
    authRes = await fetch(supabaseUrl + '/auth/v1/admin/users/' + existing.id, {
      method: 'PUT',
      headers: {
        apikey: serviceRoleKey,
        Authorization: 'Bearer ' + serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: password, email_confirm: true }),
    })
  } else {
    console.log('Creating new user in Supabase Auth...')
    authRes = await fetch(supabaseUrl + '/auth/v1/admin/users', {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: 'Bearer ' + serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: email, password: password, email_confirm: true, user_metadata: { name: name } }),
    })
  }

  const authData = await authRes.json()
  if (!authRes.ok) {
    console.error('Supabase Auth error:', JSON.stringify(authData))
    process.exit(1)
  }
  console.log('Supabase Auth OK — user:', authData.email)

  // 2. Upsert user in DB with ADMIN role
  const user = await prisma.user.upsert({
    where: { email: email },
    update: { name: name, role: 'ADMIN', isActive: true },
    create: { name: name, email: email, mobile: mobile, role: 'ADMIN', isActive: true },
  })
  console.log('DB user ready:', user.email, '| role:', user.role)
  console.log('\nDone! Login with:')
  console.log('  Email   :', email)
  console.log('  Password:', password)
}

main()
  .catch(function(e) { console.error(e); process.exit(1) })
  .finally(function() { prisma.$disconnect() })
