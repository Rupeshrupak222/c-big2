const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

const RENAMES = [
  { old: 'Renuka',        new: 'Team Renuka' },
  { old: "Naveen's Team", new: 'Team Naveen'  },
]

async function main() {
  for (const r of RENAMES) {
    const team = await p.team.findFirst({ where: { name: r.old } })
    if (!team) { console.log(`⚠️  Not found: "${r.old}"`); continue }
    await p.team.update({ where: { id: team.id }, data: { name: r.new, updatedAt: new Date() } })
    console.log(`✅  "${r.old}"  →  "${r.new}"`)
  }
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
