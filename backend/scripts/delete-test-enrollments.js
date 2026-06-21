const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  // Find test students by mobile or email
  const targets = await p.student.findMany({
    where: {
      OR: [
        { mobile: { in: ['161662626', '514616226'] } },
        { email: { in: ['a@gmail.com', 'g@gmail.com'] } },
        { name: { in: ['swfawf', 'ravi'] } },
      ]
    },
    include: { enrollments: { include: { payments: true, Sale: true } } }
  })

  if (!targets.length) { console.log('No test records found.'); return }

  for (const s of targets) {
    for (const e of s.enrollments) {
      if (e.Sale.length) await p.sale.deleteMany({ where: { enrollmentId: e.id } })
      if (e.payments.length) await p.payment.deleteMany({ where: { enrollmentId: e.id } })
    }
    if (s.enrollments.length) await p.enrollment.deleteMany({ where: { studentId: s.id } })
    await p.student.delete({ where: { id: s.id } })
    console.log(`✅ Deleted: ${s.name} (${s.mobile})`)
  }
  console.log('Done.')
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 }).finally(() => p.$disconnect())
