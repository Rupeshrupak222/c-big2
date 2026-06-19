const { prisma } = require('../db/prisma')
const { listEmployees } = require('../services/user-management-service')

async function main() {
  const employees = await listEmployees(prisma)
  const leads = await prisma.lead.findMany({
    include: {
      assignedTo: { select: { id: true, firebaseUid: true, name: true, role: true } },
      courseInterested: true,
      team: { include: { teamLeader: { select: { id: true, name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 5,
  })

  console.log(JSON.stringify({
    employees: employees.employees.length,
    firstEmployee: employees.employees[0] || null,
    sampleLeads: leads.map(lead => ({
      id: lead.id,
      name: lead.name,
      mobile: lead.mobile,
      status: lead.status,
      assignedTo: lead.assignedTo?.name || null,
      firebaseUid: lead.assignedTo?.firebaseUid || null,
    })),
  }, null, 2))
}

main()
  .catch(error => {
    console.error(error.stack || error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
