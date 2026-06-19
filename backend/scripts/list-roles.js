const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { prisma } = require('../db/prisma');

async function main() {
  const users = await prisma.user.findMany({ select: { email: true, role: true, name: true }, orderBy: { role: 'asc' } });
  console.log('=== ALL USERS IN DB ===');
  console.log('TEAM_LEADER:');
  users.filter(u => u.role === 'TEAM_LEADER').forEach(u => console.log(`  ${u.email} (${u.name})`));
  console.log('\nSALES_MEMBER:');
  users.filter(u => u.role === 'SALES_MEMBER').forEach(u => console.log(`  ${u.email} (${u.name})`));
  console.log('\nADMIN:');
  users.filter(u => u.role === 'ADMIN').forEach(u => console.log(`  ${u.email} (${u.name})`));
  console.log('\nHR:');
  users.filter(u => u.role === 'HR').forEach(u => console.log(`  ${u.email} (${u.name})`));
  console.log('\nOTHER:');
  users.filter(u => !['TEAM_LEADER','SALES_MEMBER','ADMIN','HR'].includes(u.role)).forEach(u => console.log(`  ${u.email} (${u.name}) - ${u.role}`));
}
main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect());
