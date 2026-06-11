const path = require('path')
const { PrismaClient } = require('@prisma/client')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()

async function main() {
  const [
    teams,
    users,
    courses,
    leads,
    students,
    enrollments,
    payments,
    sales,
  ] = await Promise.all([
    prisma.team.count(),
    prisma.user.count(),
    prisma.course.count(),
    prisma.lead.count(),
    prisma.student.count(),
    prisma.enrollment.count(),
    prisma.payment.count(),
    prisma.sale.count(),
  ])

  console.table({
    teams,
    users,
    courses,
    leads,
    students,
    enrollments,
    payments,
    sales,
  })
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
