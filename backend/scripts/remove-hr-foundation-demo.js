const path = require('path')
const { PrismaClient } = require('@prisma/client')

require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const prisma = new PrismaClient()

const demoEmails = [
  'hrdemo.lead@adyapan.com',
  'hrdemo.meera@adyapan.com',
  'hrdemo.kabir@adyapan.com',
  'hrdemo.nisha@adyapan.com',
]

async function main() {
  const users = await prisma.user.findMany({
    where: { email: { in: demoEmails } },
    select: { id: true, email: true },
  })

  if (users.length === 0) {
    console.log('No HR foundation demo records found.')
    return
  }

  const userIds = users.map(user => user.id)
  const employees = await prisma.employee.findMany({
    where: { userId: { in: userIds } },
    select: { id: true },
  })
  const employeeIds = employees.map(employee => employee.id)

  const counts = {
    users: users.length,
    employees: employeeIds.length,
    attendance: employeeIds.length
      ? await prisma.attendance.count({ where: { employeeId: { in: employeeIds } } })
      : 0,
    leaves: employeeIds.length
      ? await prisma.leaveRequest.count({ where: { employeeId: { in: employeeIds } } })
      : 0,
    balances: employeeIds.length
      ? await prisma.leaveBalance.count({ where: { employeeId: { in: employeeIds } } })
      : 0,
  }

  await prisma.user.deleteMany({ where: { id: { in: userIds } } })
  console.log(JSON.stringify({ success: true, removed: counts }, null, 2))
}

main()
  .catch(error => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
