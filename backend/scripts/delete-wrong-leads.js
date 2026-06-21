/**
 * delete-wrong-leads.js
 * Deletes CRM leads created on 21/06/2026 from excel source that are actually
 * employee records accidentally uploaded as leads (source='excel', firebaseId=null).
 * Usage:
 *   node scripts/delete-wrong-leads.js            (dry run)
 *   node scripts/delete-wrong-leads.js --confirm
 */
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()
const CONFIRM = process.argv.includes('--confirm')

async function main() {
  // Target: CRM leads (firebaseId = null) with source='excel' created on 2026-06-21
  const from = new Date('2026-06-21T00:00:00.000Z')
  const to   = new Date('2026-06-22T00:00:00.000Z')

  const leads = await p.lead.findMany({
    where: {
      firebaseId: null,
      source: { in: ['excel', 'Excel', 'EXCEL'] },
      createdAt: { gte: from, lt: to },
    },
    select: { id: true, name: true, email: true, mobile: true, createdAt: true },
    orderBy: { name: 'asc' },
  })

  console.log(`\nFound ${leads.length} leads to delete:\n`)
  for (const l of leads) console.log(`  • ${l.name.padEnd(30)} ${(l.email || '').padEnd(38)} ${l.mobile}`)

  if (!CONFIRM) {
    console.log('\n⚠️  DRY RUN — run with --confirm to delete.\n')
    return
  }

  const ids = leads.map(l => l.id)
  const result = await p.lead.deleteMany({ where: { id: { in: ids } } })
  console.log(`\n✅ Deleted ${result.count} leads.\n`)
}

main().catch(e => { console.error('❌', e.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
