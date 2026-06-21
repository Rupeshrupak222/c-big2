const { prisma } = require('../db/prisma.js')

async function run() {
  try {
    await prisma.$executeRawUnsafe('ALTER TABLE "AttendanceRecord" ADD COLUMN IF NOT EXISTS "checkInSelfie" TEXT')
    console.log('checkInSelfie column added')
    await prisma.$executeRawUnsafe('ALTER TABLE "AttendanceRecord" ADD COLUMN IF NOT EXISTS "checkOutSelfie" TEXT')
    console.log('checkOutSelfie column added')
  } catch (e) {
    console.error('Error:', e.message)
  } finally {
    await prisma.$disconnect()
  }
}

run()
