const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
const { prisma } = require('../db/prisma')

async function main() {
  const admins = await prisma.user.findMany({
    where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] } },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  })

  if (admins.length === 0) {
    console.log('No admin users found in the database.')
    return
  }

  console.log('\nAdmin users in DB:')
  admins.forEach(u => {
    console.log(`  Name:   ${u.name}`)
    console.log(`  Email:  ${u.email}`)
    console.log(`  Role:   ${u.role}`)
    console.log(`  Active: ${u.isActive}`)
    console.log('  ---')
  })

  console.log('\nFor the password, check:')
  console.log('  backend/data/employee-login-credentials.credentials.local.csv')
}

main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect())
