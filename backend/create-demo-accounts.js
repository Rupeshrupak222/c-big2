/**
 * Create demo/test accounts for debugging and testing.
 * These accounts are filtered from employee/team-leader lists by email pattern.
 * Run: node create-demo-accounts.js
 */

const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
const crypto = require('crypto')

const prisma = new PrismaClient()

const DEMO_ACCOUNTS = [
  { email: 'demoemployee@gmail.com', password: 'ADYdemo@456', role: 'SALES_MEMBER', name: 'Demo Employee', mobile: '0000000001' },
  { email: 'demoteamleader@gmail.com', password: 'ADYdemo@654', role: 'TEAM_LEADER', name: 'Demo Team Leader', mobile: '0000000002' },
  { email: 'demohr@gmail.com', password: 'ADYdemo@890', role: 'HR', name: 'Demo HR', mobile: '0000000003' },
  { email: 'demomanager@gmail.com', password: 'ADYdemo@098', role: 'MANAGER', name: 'Demo Manager', mobile: '0000000004' },
  { email: 'demooperation@gmail.com', password: 'ADYdemo@102', role: 'OPERATIONAL_HEAD', name: 'Demo Operations', mobile: '0000000005' },
]

// These emails will be excluded from all list endpoints
// Pattern: starts with 'demo' and ends with '@gmail.com'

async function main() {
  for (const account of DEMO_ACCOUNTS) {
    const existing = await prisma.user.findUnique({ where: { email: account.email } })
    
    if (existing) {
      const passwordHash = await bcrypt.hash(account.password, 10)
      await prisma.user.update({
        where: { email: account.email },
        data: { passwordHash, isActive: true, role: account.role, name: account.name },
      })
      console.log(`✓ Updated: ${account.email} (${account.role})`)
    } else {
      // Check if mobile exists
      const mobileExists = await prisma.user.findUnique({ where: { mobile: account.mobile } })
      if (mobileExists) {
        // Use a different unique mobile
        account.mobile = `000000${Date.now().toString().slice(-4)}${Math.floor(Math.random() * 10)}`
      }

      const passwordHash = await bcrypt.hash(account.password, 10)
      await prisma.user.create({
        data: {
          name: account.name,
          email: account.email,
          mobile: account.mobile,
          role: account.role,
          designation: 'Test Account',
          passwordHash,
          isActive: true,
        },
      })
      console.log(`✓ Created: ${account.email} (${account.role})`)
    }
  }

  // Create a team for demo team leader
  const demoTL = await prisma.user.findUnique({ where: { email: 'demoteamleader@gmail.com' } })
  if (demoTL) {
    const existingTeam = await prisma.team.findFirst({ where: { teamLeaderId: demoTL.id } })
    if (!existingTeam) {
      await prisma.team.create({
        data: { id: crypto.randomUUID(), name: 'Demo Team', teamLeaderId: demoTL.id, updatedAt: new Date() },
      })
      console.log('✓ Created Demo Team for demo team leader')
    }

    // Assign demo employee to this team
    const demoEmp = await prisma.user.findUnique({ where: { email: 'demoemployee@gmail.com' } })
    const demoTeam = await prisma.team.findFirst({ where: { teamLeaderId: demoTL.id } })
    if (demoEmp && demoTeam) {
      await prisma.user.update({ where: { id: demoEmp.id }, data: { teamId: demoTeam.id } })
      console.log('✓ Assigned demo employee to Demo Team')
    }
  }

  // Assign demo manager to demo team
  const demoManager = await prisma.user.findUnique({ where: { email: 'demomanager@gmail.com' } })
  if (demoManager && demoTL) {
    const demoTeam = await prisma.team.findFirst({ where: { teamLeaderId: demoTL.id } })
    if (demoTeam) {
      await prisma.team.update({ where: { id: demoTeam.id }, data: { managerId: demoManager.id } })
      console.log('✓ Assigned demo manager to Demo Team')
    }
  }

  console.log('\n✅ All demo accounts ready!')
  console.log('\nAccounts:')
  DEMO_ACCOUNTS.forEach(a => console.log(`  ${a.role.padEnd(18)} ${a.email.padEnd(30)} ${a.password}`))
  console.log('\nThese accounts are hidden from employee lists, team views, etc.')
}

main()
  .catch(e => { console.error('Error:', e.message); process.exit(1) })
  .finally(() => prisma.$disconnect())
