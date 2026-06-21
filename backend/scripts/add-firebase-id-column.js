const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { prisma } = require('../db/prisma')

async function main() {
  console.log('Checking if firebaseId column exists on Lead table...')

  // Check if column already exists
  const result = await prisma.$queryRaw`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = 'Lead' 
    AND column_name = 'firebaseId'
  `

  if (result.length > 0) {
    console.log('✅ firebaseId column already exists — no action needed')
    return
  }

  console.log('Adding firebaseId column to Lead table...')

  await prisma.$executeRaw`
    ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "firebaseId" TEXT UNIQUE
  `

  await prisma.$executeRaw`
    CREATE INDEX IF NOT EXISTS "Lead_firebaseId_idx" ON "Lead" ("firebaseId")
  `

  console.log('✅ firebaseId column added successfully')

  // Verify
  const verify = await prisma.$queryRaw`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'Lead' 
    AND column_name = 'firebaseId'
  `
  console.log('Column confirmed:', verify)
}

main()
  .catch(e => console.error('Error:', e.message))
  .finally(() => prisma.$disconnect())
