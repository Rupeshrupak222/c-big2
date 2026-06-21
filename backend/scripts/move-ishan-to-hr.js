const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  const ishan = await p.user.findFirst({ where: { email: 'i.abhinav05@gmail.com' } })
  if (!ishan) { console.log('❌ Ishan not found'); return }

  const hrTeam = await p.team.findFirst({ where: { name: 'HR' } })
  if (!hrTeam) { console.log('❌ HR team not found'); return }

  await p.user.update({
    where: { id: ishan.id },
    data: { teamId: hrTeam.id, role: 'HR' },
  })

  console.log(`✅ ${ishan.name} → HR team (role: HR)`)
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
