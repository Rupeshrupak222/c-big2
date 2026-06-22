const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const p = new PrismaClient()

async function main() {
  const emails = [
    'rupeshrupak@adyapan.com','vinaykumar@adyapan.com','gulshan@adyapan.com',
    'kapish@adyapan.com','daiwaik@adyapan.com','saimani@adyapan.com',
    'saileshsai@adyapan.com','jagadeeshbabu@adyapan.com',
    'poojitha@adyapan.com','meetpatle@adyapan.com','shweta7424@gmail.com',
  ]
  const users = await p.user.findMany({
    where: { email: { in: emails } },
    select: { name: true, email: true, mobile: true, joiningDate: true, createdAt: true, designation: true, specialization: true },
  })
  for (const u of users) {
    const d = u.joiningDate || u.createdAt
    console.log(`${u.name.padEnd(30)} ${u.email.padEnd(35)} joining: ${d ? d.toISOString().slice(0,10) : 'null'}  designation: ${u.designation || u.specialization || '—'}`)
  }
}
main().catch(console.error).finally(() => p.$disconnect())
