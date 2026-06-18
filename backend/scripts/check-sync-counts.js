const { prisma } = require('../db/prisma')

async function main() {
  const roles = await prisma.user.groupBy({ by: ['role'], _count: true })
  const attendance = await prisma.attendanceRecord.count()
  const leaves = await prisma.leaveRequest.count()
  const teams = await prisma.team.count()
  const firebaseLinked = await prisma.user.count({ where: { firebaseUid: { not: null } } })

  console.log(JSON.stringify({ roles, firebaseLinked, teams, attendance, leaves }, null, 2))
}

main()
  .catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
