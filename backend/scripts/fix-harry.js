const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { prisma } = require('../db/prisma');

async function main() {
  const harry = await prisma.user.findUnique({ where: { email: 'harry@adyapan.com' } });
  console.log('Harry current role:', harry?.role);
  
  if (harry && harry.role !== 'TEAM_LEADER') {
    await prisma.user.update({ where: { email: 'harry@adyapan.com' }, data: { role: 'TEAM_LEADER' } });
    console.log('Updated harry@adyapan.com to TEAM_LEADER');
  } else {
    console.log('Already TEAM_LEADER or not found');
  }
}
main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect());
