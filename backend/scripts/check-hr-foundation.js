const path = require('path')
const { PrismaClient } = require('@prisma/client')
const { dashboard, monthlyAttendanceReport } = require('../services/hr-foundation-service')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()

async function main() {
  const actor = await prisma.user.findFirst({
    where: { role: { in: ['SUPER_ADMIN', 'HR_MANAGER', 'ADMIN', 'HR'] }, isActive: true },
    orderBy: { createdAt: 'asc' },
  })
  if (!actor) throw new Error('No active Super Admin or HR Manager user exists for the smoke check')

  const employeeCount = await prisma.employee.count()
  const attendanceCount = await prisma.attendance.count()
  const leaveCount = await prisma.leaveRequest.count()
  const balanceCount = await prisma.leaveBalance.count()
  const dashboardData = await dashboard(prisma, actor)
  const report = await monthlyAttendanceReport(prisma, actor)

  console.log(JSON.stringify({
    success: true,
    employeeCount,
    attendanceCount,
    leaveCount,
    balanceCount,
    dashboardMetrics: dashboardData.metrics,
    reportRows: report.report.length,
    chartDays: report.chart.length,
  }, null, 2))
}

main()
  .catch(error => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
