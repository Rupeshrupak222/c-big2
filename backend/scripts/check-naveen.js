const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { prisma } = require('../db/prisma');

async function main() {
  // Check Naveen - might be navinmahala1256@gmail.com in DB
  const naveen1 = await prisma.user.findUnique({ where: { email: 'naveen@adyapan.com' } });
  const naveen2 = await prisma.user.findFirst({ where: { email: { contains: 'navin' } } });
  console.log('naveen@adyapan.com:', naveen1?.email, naveen1?.role);
  console.log('navin* match:', naveen2?.email, naveen2?.role);

  // Check prabhjot
  const p1 = await prisma.user.findUnique({ where: { email: 'prabhjot@adyapan.com' } });
  const p2 = await prisma.user.findFirst({ where: { email: { contains: 'prabhjot' } } });
  console.log('prabhjot@adyapan.com:', p1?.email, p1?.role);
  console.log('prabhjot* match:', p2?.email, p2?.role);
}
main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect());
