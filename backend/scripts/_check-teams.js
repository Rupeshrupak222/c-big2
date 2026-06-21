const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  const teams = await p.team.findMany({
    include: {
      teamLeader: { select: { id: true, name: true, email: true } },
      users: { select: { id: true, name: true, email: true, role: true, teamId: true } },
    },
    orderBy: { name: 'asc' },
  })

  console.log('\n=== TEAMS ===')
  for (const t of teams) {
    console.log(`\n[${t.name}] leader: ${t.teamLeader.name} (${t.teamLeader.email})`)
    const members = t.users.filter(u => u.id !== t.teamLeader.id)
    if (members.length === 0) console.log('  (no members)')
    for (const m of members) console.log(`  - ${m.name} | ${m.email} | ${m.role}`)
  }

  const unassigned = await p.user.findMany({
    where: { teamId: null, role: { in: ['SALES_MEMBER', 'TECH', 'HR'] }, isActive: true },
    select: { id: true, name: true, email: true, role: true, employeeId: true },
    orderBy: { name: 'asc' },
  })
  console.log(`\n=== UNASSIGNED MEMBERS (${unassigned.length}) ===`)
  for (const u of unassigned) console.log(`  ${u.employeeId || '—'} | ${u.name} | ${u.email} | ${u.role}`)
}
main().catch(console.error).finally(() => p.$disconnect())
