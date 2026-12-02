require('dotenv').config({ path: require('path').resolve(__dirname, '.env') })
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') })
if (process.env.DATABASE_URL && process.env.DATABASE_URL.includes(':5432/')) {
  process.env.DATABASE_URL = process.env.DATABASE_URL.replace(':5432/', ':6543/')
}
const { prisma } = require('./db/prisma')
const { getSystemEmailForCode } = require('./services/intern-pool-service')

async function main() {
  const users = await prisma.user.findMany({
    where: { isTemporary: true },
    select: { id: true, internCode: true, email: true }
  })
  console.log(`Checking ${users.length} temporary users...`)
  let updatedCount = 0
  for (const u of users) {
    if (u.internCode && /^INT-\d{3}$/i.test(u.internCode)) {
      const properEmail = getSystemEmailForCode(u.internCode)
      if (u.email !== properEmail) {
        await prisma.user.update({
          where: { id: u.id },
          data: { email: properEmail }
        })
        console.log(`Updated ${u.internCode}: ${u.email} -> ${properEmail}`)
        updatedCount++
      }
    }
  }
  console.log(`Migration complete. Updated ${updatedCount} users.`)

  const sample = await prisma.user.findMany({
    where: { isTemporary: true },
    select: { internCode: true, email: true },
    take: 10,
    orderBy: { internCode: 'asc' }
  })
  console.log('Sample in DB after migration:', sample)
}

main().catch(console.error).finally(() => prisma.$disconnect())
