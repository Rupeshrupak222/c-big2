/**
 * Update Firebase UIDs for HR team members
 * Run on EC2: node scripts/update-hr-firebase-uids.js
 */
require('dotenv').config()
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const HR_FIREBASE_UIDS = [
  { name: 'nandini', firebaseUid: 'El0lD2NAKLZgRzcuEM1uBBodZ7t2' },
  { name: 'pavitra', firebaseUid: 'NseubU6zF9eSrnZegWthWOaktUR2' },
  { name: 'nitisha', firebaseUid: 'mwnpSypdpLRE30m4YVfXxpvnJaB3' },
  { name: 'veena', firebaseUid: 'FA5P5LjLk0hyRsL5OyGpsPbpVa52' },
  { name: 'aravind', firebaseUid: 'eFxPYX8DB2bSKIb2kFHFJhckii43' },
  { name: 'charitha', firebaseUid: 'Jd3ufHgQR0TpZeT7TaqCiXwazQA3' },
]

async function main() {
  console.log('Updating Firebase UIDs for HR members...\n')

  for (const { name, firebaseUid } of HR_FIREBASE_UIDS) {
    const user = await prisma.user.findFirst({
      where: { name: { contains: name, mode: 'insensitive' } },
    })

    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { firebaseUid },
      })
      console.log(`✅ ${user.name} (${user.id}) → ${firebaseUid}`)
    } else {
      console.log(`❌ "${name}" not found in database`)
    }
  }

  console.log('\nDone!')
}

main()
  .catch(e => { console.error('Error:', e.message); process.exit(1) })
  .finally(() => prisma.$disconnect())
