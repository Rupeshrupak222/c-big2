/**
 * Adds avatarUrl column to User table directly via raw SQL
 * Safe to run multiple times (IF NOT EXISTS)
 */
const { prisma } = require('../db/prisma')

async function main() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatarUrl" TEXT;
  `)
  console.log('✅ avatarUrl column added to User table')
  await prisma.$disconnect()
}
main().catch(e => { console.error('❌', e.message); process.exit(1) })
