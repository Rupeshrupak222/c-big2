const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  // Find Mounika, Harry, Prabhjot
  const users = await p.user.findMany({
    where: { name: { contains: 'mounika', mode: 'insensitive' } },
    select: { id: true, name: true, email: true, role: true, teamId: true, employeeId: true },
  })
  console.log('Mounika:', JSON.stringify(users, null, 2))

  const harry = await p.user.findMany({
    where: { name: { contains: 'harry', mode: 'insensitive' } },
    select: { id: true, name: true, email: true, role: true, teamId: true, employeeId: true },
  })
  console.log('Harry:', JSON.stringify(harry, null, 2))

  const prabhjot = await p.user.findMany({
    where: { name: { contains: 'prabhjot', mode: 'insensitive' } },
    select: { id: true, name: true, email: true, role: true, teamId: true, employeeId: true },
  })
  console.log('Prabhjot:', JSON.stringify(prabhjot, null, 2))

  // Check all TEAM_LEADER users and their teams
  const leaders = await p.user.findMany({
    where: { role: 'TEAM_LEADER' },
    include: { leadingTeam: true },
    orderBy: { name: 'asc' },
  })
  console.log('\nAll Team Leaders:')
  for (const l of leaders) {
    console.log(`  ${l.name} | ${l.email} | team: ${l.leadingTeam?.name || 'NO TEAM'}`)
  }
}
main().catch(console.error).finally(() => p.$disconnect())
