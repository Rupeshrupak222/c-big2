/**
 * Add discount column to enrollment table
 * Run: node scripts/add-discount-column.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') })
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  console.log('Adding discount column to enrollment table...')
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "discount" DECIMAL(12,2) DEFAULT 0;
  `)
  console.log('✅ discount column added successfully!')
}

main()
  .catch(e => { console.error('❌ Error:', e.message); process.exit(1) })
  .finally(() => prisma.$disconnect())
