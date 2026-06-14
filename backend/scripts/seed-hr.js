const path = require('path')
const { PrismaClient } = require('@prisma/client')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()

const email = (process.env.HR_EMAIL || 'hr@adyapan.com').trim().toLowerCase()
const password = process.env.HR_PASSWORD || '12345678'
const name = process.env.HR_NAME || 'HR Manager'
const mobile = process.env.HR_MOBILE || 'hr'

async function findAuthUser(supabaseUrl, serviceRoleKey) {
  const response = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=1000`, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  })

  if (!response.ok) {
    throw new Error(`Unable to list Supabase Auth users: HTTP ${response.status}`)
  }

  const payload = await response.json()
  return payload.users?.find(user => user.email?.toLowerCase() === email)
}

async function provisionAuthUser() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required')
  }

  const existingUser = await findAuthUser(supabaseUrl, serviceRoleKey)
  const url = existingUser
    ? `${supabaseUrl}/auth/v1/admin/users/${existingUser.id}`
    : `${supabaseUrl}/auth/v1/admin/users`

  const response = await fetch(url, {
    method: existingUser ? 'PUT' : 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
      app_metadata: { role: 'hr' },
    }),
  })

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}))
    throw new Error(payload.message || payload.msg || `Unable to provision Auth user: HTTP ${response.status}`)
  }

  return existingUser ? 'updated' : 'created'
}

async function main() {
  const authStatus = await provisionAuthUser()
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      mobile,
      designation: 'Human Resources',
      specialization: 'Human Resources',
      role: 'HR',
      isActive: true,
    },
    create: {
      name,
      email,
      mobile,
      designation: 'Human Resources',
      specialization: 'Human Resources',
      role: 'HR',
      isActive: true,
    },
  })

  console.log(`HR ready: ${user.email} (${authStatus} in Supabase Auth)`)
}

main()
  .catch(error => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
