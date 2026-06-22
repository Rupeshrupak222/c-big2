const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()
const CONFIRM = process.argv.includes('--confirm')

async function main() {
  // Find fake/test students by mobile or email
  const targets = await p.student.findMany({
    where: {
      OR: [
        { mobile: { in: ['8558877045','7410852963','7894561238','6541320486','7485296352'] } },
        { email: { in: ['vinay@gmail.com','dfgvbhj@gmail.com','yhn@gmail.com','vvvgjhbkn@gmail.com','6891632320'] } },
        { name: { in: ['Vinay','Tcfyvubinoml','Yhn','Gfchjk','rfv'] } },
      ]
    },
    include: { enrollments: { include: { payments: true, Sale: true } } }
  })

  if (!targets.length) { console.log('No fake students found.'); return }
  console.log(`Found ${targets.length} fake student(s):\n`)
  for (const s of targets) console.log(`  • ${s.name} | ${s.email} | ${s.mobile}`)

  if (!CONFIRM) { console.log('\n⚠️  DRY RUN — run with --confirm to delete.\n'); return }

  for (const s of targets) {
    for (const e of s.enrollments) {
      if (e.Sale?.length) await p.sale.deleteMany({ where: { enrollmentId: e.id } })
      if (e.payments?.length) await p.payment.deleteMany({ where: { enrollmentId: e.id } })
    }
    if (s.enrollments.length) await p.enrollment.deleteMany({ where: { studentId: s.id } })
    await p.student.delete({ where: { id: s.id } })
    console.log(`✅ Deleted: ${s.name}`)
  }
  console.log('\nDone.')
}
main().catch(e => { console.error('❌', e.message); process.exitCode = 1 }).finally(() => p.$disconnect())
