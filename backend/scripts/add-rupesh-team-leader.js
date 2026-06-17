const path = require('path')
const { PrismaClient } = require('@prisma/client')
const { createTeamLeader } = require('../services/user-management-service')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', 'frontend', '.env.local') })

const prisma = new PrismaClient()

async function main() {
  const input = {
    name: 'Rupesh Kumar Rupak',
    email: 'rupesh@adyapan.com',
    phone: '8292244709',
    employeeId: 'ADP0600',
    designation: 'Software Developer',
    specialization: 'Software Developer',
    joiningDate: new Date('2024-01-01').toISOString(),
    teamName: 'Team Rupesh',
    isActive: true,
  }

  // Check if already exists
  const existing = await prisma.user.findUnique({ where: { email: input.email } })
  if (existing) {
    console.log(`Team leader already exists: ${existing.name} (${existing.email})`)
    return
  }

  const result = await createTeamLeader(prisma, input)

  console.log('✅ Team leader created successfully!')
  console.log(`   Name:       ${result.teamLeader.name}`)
  console.log(`   Email:      ${result.teamLeader.email}`)
  console.log(`   Employee ID: ${result.teamLeader.employeeId}`)
  console.log(`   Team:       ${result.teamLeader.teamName}`)
  console.log(`   ID:         ${result.teamLeader.id}`)
  if (result.login?.authError) {
    console.warn(`⚠️  Supabase Auth warning: ${result.login.authError}`)
  } else {
    console.log(`   Auth user:  ${result.login?.authUserCreated ? 'created' : result.login?.authUserUpdated ? 'updated' : 'skipped'}`)
  }
  console.log('\nLogin credentials saved to:')
  console.log('  backend/data/employee-login-credentials.credentials.local.csv')
}

main()
  .catch(err => {
    console.error('❌ Error:', err.message || err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
