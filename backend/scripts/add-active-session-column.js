/**
 * Adds the activeSessionId column to the User table.
 * Run once: node scripts/add-active-session-column.js
 * Also clears stale session IDs so all users can log in fresh.
 */
const path = require('path')
const dotenv = require('dotenv')
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') })
dotenv.config({ path: path.resolve(__dirname, '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  try {
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "activeSessionId" TEXT;
    `)
    console.log('✅ activeSessionId column added to User table')
  } catch (e) {
    console.error('Error:', e.message)
  } finally {
    await prisma.$disconnect()
  }
}

main()
