const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

async function main() {
  const email = process.env.TEST_EMAIL || 'testemployee@adyapan.com'
  const password = process.env.TEST_PASSWORD
  const name = 'Test Employee'

  if (!password) {
    console.error('❌ Set TEST_PASSWORD env var: TEST_PASSWORD=yourpass node create-test-employee.js')
    process.exit(1)
  }

  // 1. Find a team to assign to
  const team = await prisma.team.findFirst({ include: { teamLeader: true } })
  if (!team) {
    console.error('No team found in database. Create a team leader first.')
    return
  }
  console.log(`Using team: ${team.name} (leader: ${team.teamLeader.name})`)

  // 2. Create user in database
  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      role: 'SALES_MEMBER',
      teamId: team.id,
      isActive: true,
      mobile: '9999999999',
      employeeId: 'ADP_TEST',
      designation: 'Sales',
      specialization: 'Sales',
    },
    create: {
      name,
      email,
      mobile: '9999999999',
      role: 'SALES_MEMBER',
      teamId: team.id,
      isActive: true,
      employeeId: 'ADP_TEST',
      designation: 'Sales',
      specialization: 'Sales',
    },
  })
  console.log(`DB user created/updated: ${user.id} (${user.email})`)

  // 3. Create Supabase Auth user
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.log('Skipping Supabase Auth - no SERVICE_ROLE_KEY')
    return
  }

  const response = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
      app_metadata: { role: 'sales_member' },
    }),
  })

  if (response.ok) {
    console.log('Supabase Auth user created successfully!')
  } else {
    const err = await response.json().catch(() => ({}))
    if (err.msg?.includes('already') || err.message?.includes('already')) {
      // Update existing user's password
      const listRes = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=1&per_page=1000`, {
        headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
      })
      const listData = await listRes.json()
      const users = Array.isArray(listData) ? listData : listData.users || []
      const existing = users.find(u => u.email === email)
      if (existing) {
        await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${existing.id}`, {
          method: 'PUT',
          headers: {
            apikey: SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            password,
            email_confirm: true,
            user_metadata: { name },
            app_metadata: { role: 'sales_member' },
          }),
        })
        console.log('Supabase Auth user already existed - updated password and role.')
      }
    } else {
      console.error('Supabase Auth error:', err)
    }
  }

  console.log('\n=== TEST EMPLOYEE CREDENTIALS ===')
  console.log(`Email:    ${email}`)
  console.log(`Password: ${password}`)
  console.log(`Role:     Employee (SALES_MEMBER)`)
  console.log(`Team:     ${team.name}`)
  console.log('=================================')
}

main()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect())
