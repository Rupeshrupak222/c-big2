/**
 * fix-team-assignments.js
 * Fixes all team assignment issues found in the DB audit.
 *
 * Usage:
 *   node scripts/fix-team-assignments.js            (dry run)
 *   node scripts/fix-team-assignments.js --confirm  (apply)
 */
const path = require('path')
const crypto = require('crypto')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()
const CONFIRM = process.argv.includes('--confirm')

async function main() {
  // ── Load all needed records ────────────────────────────────────────────────
  const hrTeam       = await p.team.findFirst({ where: { name: 'HR' } })
  const techTeam     = await p.team.findFirst({ where: { name: 'Tech Team' } })
  const punjabTeam   = await p.team.findFirst({ where: { name: 'Punjab' } })

  const veena        = await p.user.findFirst({ where: { email: 'veenaveena43153@gmail.com' } })
  const pavithra     = await p.user.findFirst({ where: { email: 'pavitra@adyapan.com' } })
  const nithisha     = await p.user.findFirst({ where: { email: 'nitisha@adyapan.com' } })
  const vidhya       = await p.user.findFirst({ where: { email: 'vidhyashree@adyapan.com' } })
  const joshnavi     = await p.user.findFirst({ where: { email: 'joshnavireddy@adyapan.com' } })
  const harry        = await p.user.findFirst({ where: { email: 'harry@adyapan.com' } })
  const prabhjot     = await p.user.findFirst({ where: { email: 'prabhjot@adyapan.com' } })
  const mounika      = await p.user.findFirst({ where: { email: 'mounika@adyapan.com' } })
  const jeevan       = await p.user.findFirst({ where: { email: 'jeevangajjela004@gmail.com' } })
  const daiwik       = await p.user.findFirst({ where: { email: 'saidaiwik@adyapan.com' } })
  const lohithDup    = await p.user.findFirst({ where: { email: 'manikantalohithmamidi@adyapan.com' } })
  const testAcc      = await p.user.findFirst({ where: { email: 'test@adyapan.com' } })
  const test1Acc     = await p.user.findFirst({ where: { email: 'test1@adyapan.com' } })
  const hrManager    = await p.user.findFirst({ where: { email: 'hr@adyapan.com' } })

  const renukaTeam   = await p.team.findFirst({ where: { name: { contains: 'Renuka', mode: 'insensitive' } } })

  console.log('\n══════════════════════════════════════════════════════════════')
  console.log(`  Team Assignment Fix — ${CONFIRM ? 'LIVE RUN' : 'DRY RUN'}`)
  console.log('══════════════════════════════════════════════════════════════\n')

  const actions = []

  // 1. Move Veena, Pavithra, Nithisha → HR team + HR role
  for (const [label, user] of [['Abbu Veena', veena], ['Pavithra Golusu', pavithra], ['Gunna Nithisha', nithisha]]) {
    if (!user) { console.log(`⚠️  ${label} not found`); continue }
    if (!hrTeam) { console.log('⚠️  HR team not found'); continue }
    actions.push({
      label: `${label} → HR team, role HR`,
      fn: () => p.user.update({ where: { id: user.id }, data: { teamId: hrTeam.id, role: 'HR' } }),
    })
  }

  // 2. Create Team Mounika (mounika becomes TEAM_LEADER), assign Vidhya & Joshnavi
  if (mounika) {
    const mounikaTeam = await p.team.findFirst({ where: { teamLeaderId: mounika.id } })
    if (!mounikaTeam) {
      const newTeamId = crypto.randomUUID()
      actions.push({
        label: 'Create Team Mounika + promote mounika to TEAM_LEADER',
        fn: async () => {
          const team = await p.team.create({
            data: { id: newTeamId, name: 'Team Mounika', teamLeaderId: mounika.id, updatedAt: new Date() },
          })
          await p.user.update({ where: { id: mounika.id }, data: { role: 'TEAM_LEADER', teamId: team.id } })
          return team
        },
      })
      // Assign Vidhya & Joshnavi after team creation
      for (const [label, user] of [['Vidhya Shree S', vidhya], ['Tamma Joshnavi', joshnavi]]) {
        if (!user) { console.log(`⚠️  ${label} not found`); continue }
        actions.push({
          label: `${label} → Team Mounika`,
          fn: async () => {
            const t = await p.team.findFirst({ where: { teamLeaderId: mounika.id } })
            return p.user.update({ where: { id: user.id }, data: { teamId: t.id } })
          },
        })
      }
    } else {
      // Team already exists, just assign members
      for (const [label, user] of [['Vidhya Shree S', vidhya], ['Tamma Joshnavi', joshnavi]]) {
        if (!user) { console.log(`⚠️  ${label} not found`); continue }
        actions.push({
          label: `${label} → Team Mounika (existing)`,
          fn: () => p.user.update({ where: { id: user.id }, data: { teamId: mounikaTeam.id } }),
        })
      }
    }
  } else {
    console.log('⚠️  mounika@adyapan.com not found — Vidhya & Joshnavi cannot be assigned')
  }

  // 3. Fix Harry Trikha — create his own team, remove from Punjab
  if (harry) {
    const harryTeam = await p.team.findFirst({ where: { teamLeaderId: harry.id } })
    if (!harryTeam) {
      actions.push({
        label: 'Create Team Harry + remove from Punjab team',
        fn: async () => {
          const team = await p.team.create({
            data: { id: crypto.randomUUID(), name: 'Team Harry', teamLeaderId: harry.id, updatedAt: new Date() },
          })
          await p.user.update({ where: { id: harry.id }, data: { teamId: team.id } })
          return team
        },
      })
    } else {
      actions.push({
        label: `Harry already has ${harryTeam.name} — ensure not in Punjab`,
        fn: () => p.user.update({ where: { id: harry.id }, data: { teamId: harryTeam.id } }),
      })
    }
  }

  // 4. Fix Prabhjot Kaur — create her own team, remove from Punjab
  if (prabhjot) {
    const prabhjotTeam = await p.team.findFirst({ where: { teamLeaderId: prabhjot.id } })
    if (!prabhjotTeam) {
      actions.push({
        label: 'Create Team Prabhjot + remove from Punjab team',
        fn: async () => {
          const team = await p.team.create({
            data: { id: crypto.randomUUID(), name: 'Team Prabhjot', teamLeaderId: prabhjot.id, updatedAt: new Date() },
          })
          await p.user.update({ where: { id: prabhjot.id }, data: { teamId: team.id } })
          return team
        },
      })
    } else {
      actions.push({
        label: `Prabhjot already has ${prabhjotTeam.name} — ensure correct teamId`,
        fn: () => p.user.update({ where: { id: prabhjot.id }, data: { teamId: prabhjotTeam.id } }),
      })
    }
  }

  // 5. Jeevan & Daiwik → Renuka's team (closest match for unassigned sales)
  for (const [label, user] of [['jeevangajjela', jeevan], ['saidaiwik', daiwik]]) {
    if (!user || !renukaTeam) { console.log(`⚠️  ${label} or Renuka team not found`); continue }
    actions.push({
      label: `${label} → Renuka team`,
      fn: () => p.user.update({ where: { id: user.id }, data: { teamId: renukaTeam.id } }),
    })
  }

  // 6. Delete stale/test/duplicate accounts
  const toDelete = [
    ['test@adyapan.com', testAcc],
    ['test1@adyapan.com', test1Acc],
    ['hr@adyapan.com (HR Manager placeholder)', hrManager],
    ['manikantalohithmamidi@adyapan.com (duplicate)', lohithDup],
  ]
  for (const [label, user] of toDelete) {
    if (!user) { console.log(`⚠️  ${label} not found — skipping`); continue }
    // Skip hr@adyapan.com if it has real data
    if (user.email === 'hr@adyapan.com') {
      const profile = await p.employeeProfile.findUnique({ where: { userId: user.id } })
      if (profile) { console.log(`⚠️  Skipping ${label} — has profile data`); continue }
    }
    actions.push({
      label: `DELETE ${label}`,
      fn: async () => {
        await p.employeeProfile.deleteMany({ where: { userId: user.id } })
        await p.employeeDocument.deleteMany({ where: { userId: user.id } })
        await p.user.delete({ where: { id: user.id } })
      },
    })
  }

  // ── Print plan ─────────────────────────────────────────────────────────────
  console.log(`${actions.length} actions planned:\n`)
  for (const a of actions) console.log(`  • ${a.label}`)

  if (!CONFIRM) {
    console.log('\n⚠️  DRY RUN — nothing written. Run with --confirm to apply.\n')
    return
  }

  // ── Execute ────────────────────────────────────────────────────────────────
  console.log('\nApplying...\n')
  for (const a of actions) {
    try {
      await a.fn()
      console.log(`  ✅ ${a.label}`)
    } catch (err) {
      console.error(`  ❌ ${a.label}: ${err.message}`)
    }
  }
  console.log('\n✅ Done.\n')
}

main().catch(err => { console.error('❌', err.message); process.exitCode = 1 })
  .finally(() => p.$disconnect())
