/**
 * remove-stale-members.js
 * Removes junk/stale members from Renuka's team.
 * Usage:
 *   node scripts/remove-stale-members.js            (dry run)
 *   node scripts/remove-stale-members.js --confirm
 */
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()
const CONFIRM = process.argv.includes('--confirm')

const TARGET_EMAILS = [
  'jeevangajjela004@gmail.com',
  'mukkuharshavardhanreddy1359@gmail.com',
  'saidaiwik@adyapan.com',
  'testemployee@adyapan.com',
  'manikantalohith@adyapan.com',       // ADP0191 M.Manikanta Lohith — confirmed for removal
]

async function main() {
  const users = await p.user.findMany({
    where: { email: { in: TARGET_EMAILS } },
    select: { id: true, name: true, email: true, employeeId: true, role: true },
  })

  if (users.length === 0) { console.log('No matching users found.'); return }

  console.log(`\nFound ${users.length} user(s) to remove:\n`)
  for (const u of users) console.log(`  • ${u.name} | ${u.email} | ${u.role} | ID: ${u.employeeId || '—'}`)

  if (!CONFIRM) { console.log('\n⚠️  DRY RUN — run with --confirm to delete.\n'); return }

  console.log('\nDeleting...\n')
  for (const u of users) {
    try {
      // Remove FK-linked records first
      await p.employeeDocument.deleteMany({ where: { userId: u.id } })
      await p.employeeProfile.deleteMany({ where: { userId: u.id } })
      await p.lead.updateMany({ where: { assignedToId: u.id }, data: { assignedToId: null } })
      await p.user.delete({ where: { id: u.id } })
      console.log(`  ✅ Deleted: ${u.name} (${u.email})`)
    } catch (err) {
      console.error(`  ❌ ${u.email}: ${err.message}`)
    }
  }
  console.log('\n✅ Done.\n')
}

main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
