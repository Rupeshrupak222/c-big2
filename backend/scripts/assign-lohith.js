const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { prisma } = require('../db/prisma');

async function main() {
  // Find Renuka's team
  const renuka = await prisma.user.findUnique({ where: { email: 'renuka@adyapan.com' } });
  if (!renuka) { console.log('Renuka not found'); return; }
  
  const team = await prisma.team.findFirst({ where: { teamLeaderId: renuka.id } });
  if (!team) { console.log('Renuka has no team'); return; }
  console.log('Renuka team:', team.name, team.id);

  // Assign Lohith to Renuka's team
  const lohith = await prisma.user.findUnique({ where: { email: 'manikantalohith@adyapan.com' } });
  if (!lohith) { console.log('Lohith not found'); return; }
  
  await prisma.user.update({ where: { id: lohith.id }, data: { teamId: team.id } });
  console.log('Assigned manikantalohith@adyapan.com to Renuka team:', team.name);
}
main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect());
