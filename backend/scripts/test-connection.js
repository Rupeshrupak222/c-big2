const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const url = process.env.DATABASE_URL || ''
const port = (url.match(/:(\d+)\//) || [])[1]
console.log('DATABASE_URL port :', port)
console.log('Mode              :', port === '6543' ? '✅ Transaction mode (pgbouncer) — correct' : '❌ Session mode (port 5432) — causes EMAXCONNSESSION')

const { prisma } = require('../db/prisma')

async function main() {
  const [leads, users, attendance] = await Promise.all([
    prisma.lead.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.attendanceRecord.count(),
  ])
  console.log('\n✅ DATABASE CONNECTED SUCCESSFULLY')
  console.log('Total Leads        :', leads)
  console.log('Active Users       :', users)
  console.log('Attendance Records :', attendance)
}

main()
  .catch(e => console.error('\n❌ DB Error:', e.message))
  .finally(() => prisma.$disconnect())
