const path = require('path')

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

process.env.PRISMA_POOL_SIZE = process.env.PRISMA_POOL_SIZE || '1'

const { prisma } = require('../db/prisma')

async function main() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE public."AttendanceRecord"
      ADD COLUMN IF NOT EXISTS "checkInSelfie" TEXT,
      ADD COLUMN IF NOT EXISTS "checkOutSelfie" TEXT;
  `)

  console.log('AttendanceRecord selfie columns are ready.')
}

main()
  .catch(error => {
    console.error(error.stack || error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
