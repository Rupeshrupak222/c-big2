const path = require('path')

require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

process.env.PRISMA_POOL_SIZE = process.env.PRISMA_POOL_SIZE || '1'

const { prisma } = require('../db/prisma')

async function main() {
  const [
    total,
    withCheckIn,
    withCheckOut,
    withLoginImage,
    withLogoutImage,
    samples,
  ] = await Promise.all([
    prisma.attendanceRecord.count(),
    prisma.attendanceRecord.count({ where: { checkIn: { not: null } } }),
    prisma.attendanceRecord.count({ where: { checkOut: { not: null } } }),
    prisma.attendanceRecord.count({ where: { checkInSelfie: { not: null } } }),
    prisma.attendanceRecord.count({ where: { checkOutSelfie: { not: null } } }),
    prisma.attendanceRecord.findMany({
      where: { OR: [{ checkIn: { not: null } }, { checkOut: { not: null } }] },
      select: {
        date: true,
        checkIn: true,
        checkOut: true,
        workMinutes: true,
        checkInSelfie: true,
        checkOutSelfie: true,
        User: { select: { name: true } },
      },
      orderBy: [{ date: 'desc' }],
      take: 5,
    }),
  ])

  console.log(JSON.stringify({
    total,
    withCheckIn,
    withCheckOut,
    withLoginImage,
    withLogoutImage,
    samples: samples.map(row => ({
      employee: row.User.name,
      date: row.date,
      checkIn: row.checkIn,
      checkOut: row.checkOut,
      workMinutes: row.workMinutes,
      hasLoginImage: Boolean(row.checkInSelfie),
      hasLogoutImage: Boolean(row.checkOutSelfie),
    })),
  }, null, 2))
}

main()
  .catch(error => {
    console.error(error.stack || error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
