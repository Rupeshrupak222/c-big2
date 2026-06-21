const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  // 1. Rename Punjab → Team Punjab
  const punjab = await p.team.findFirst({ where: { name: 'Punjab' } })
  if (punjab) {
    await p.team.update({ where: { id: punjab.id }, data: { name: 'Team Punjab', updatedAt: new Date() } })
    console.log('✅  "Punjab"  →  "Team Punjab"')
  } else { console.log('⚠️  Punjab not found') }

  // 2. Fix mounika display name
  const mounika = await p.user.findFirst({ where: { email: 'mounika@adyapan.com' } })
  if (mounika && mounika.name === 'mounika') {
    await p.user.update({ where: { id: mounika.id }, data: { name: 'Mounika Y' } })
    console.log('✅  mounika → Mounika Y')
  }

  // 3. Check Team Sakshi exists and its name
  const sakshi = await p.team.findFirst({ where: { name: { contains: 'Sakshi', mode: 'insensitive' } } })
  if (sakshi) console.log(`ℹ️  Team Sakshi found: "${sakshi.name}" (${sakshi.id})`)
  else console.log('⚠️  Team Sakshi not found')
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
