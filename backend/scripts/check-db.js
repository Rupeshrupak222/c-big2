const path = require('path')
const { PrismaClient } = require('@prisma/client')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()

async function main() {
  console.table({
    teams: await prisma.team.count(),
    users: await prisma.user.count(),
    courses: await prisma.course.count(),
    leads: await prisma.lead.count(),
    students: await prisma.student.count(),
    enrollments: await prisma.enrollment.count(),
    payments: await prisma.payment.count(),
    sales: await prisma.sale.count(),
    employeeProfiles: await prisma.employeeProfile.count(),
    attendance: await prisma.attendanceRecord.count(),
    leaves: await prisma.leaveRequest.count(),
    jobs: await prisma.jobOpening.count(),
    applications: await prisma.jobApplication.count(),
    payroll: await prisma.payrollRecord.count(),
    documents: await prisma.employeeDocument.count(),
    performanceReviews: await prisma.performanceReview.count(),
    announcements: await prisma.announcement.count(),
    hrSettings: await prisma.hRSetting.count(),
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
