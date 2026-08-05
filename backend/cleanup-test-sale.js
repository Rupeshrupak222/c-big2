const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  // Find the test student
  const student = await prisma.student.findFirst({
    where: { name: 'Test Display Student' },
  })

  if (!student) {
    console.log('No test student found — already cleaned up or not created.')
    return
  }

  console.log(`Found test student: ${student.id}`)

  // Delete sale
  const sales = await prisma.sale.deleteMany({ where: { studentId: student.id } })
  console.log(`Deleted ${sales.count} sale(s)`)

  // Delete payments
  const payments = await prisma.payment.deleteMany({ where: { studentId: student.id } })
  console.log(`Deleted ${payments.count} payment(s)`)

  // Delete enrollments
  const enrollments = await prisma.enrollment.deleteMany({ where: { studentId: student.id } })
  console.log(`Deleted ${enrollments.count} enrollment(s)`)

  // Delete student
  await prisma.student.delete({ where: { id: student.id } })
  console.log(`Deleted student: ${student.name}`)

  console.log('\n✅ Test data cleaned up!')
}

main().catch(console.error).finally(() => prisma.$disconnect())
