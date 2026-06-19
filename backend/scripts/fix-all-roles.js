const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { prisma } = require('../db/prisma');

async function main() {
  // Team Leaders — should be TEAM_LEADER in DB
  const teamLeaders = [
    'harry@adyapan.com',
    'sakshimor@adyapan.com',
    'pranathi@adyapan.com',
    'naveen@adyapan.com',
    'francisemmanuel@adyapan.com',
    'prabhjot@adyapan.com',
    'manpreet@adyapan.com',
    'poojitha@adyapan.com',
    'renuka@adyapan.com',
  ];

  // Sales Members — should be SALES_MEMBER in DB
  const salesMembers = [
    'joshitamma16@gmail.com',
    'prabhjotl@adyapan.com',
    'v957306@gmail.com',
    'himabindhusimhadri074@gmail.com',
    'darekarchaitanya50@gmail.com',
    'nileshlagad@adyapan.com',
    'nitesh042005@gmail.com',
    'anujyogi893@gmail.com',
    'sai.deep22aug@gmail.com',
    'sainithin@adyapan.com',
    'vijayraj@adyapan.com',
    'spoorthi@adyapan.com',
    'anshikhapaulofficial@gmail.com',
    'rakshashinde2020@gmail.com',
    'raviteja@adyapan.com',
    'snehakasu@adyapan.com',
    'manikantalohith@adyapan.com',
    'pmohankumar2003@gmail.com',
    'mukkuharshavardhanreddy1359@gmail.com',
    'kotadinesh205@gmail.com',
    'dks241655@gmail.com',
    'komal@adyapan.com',
    'testemployee@adyapan.com',
  ];

  console.log('Updating Team Leaders...');
  for (const email of teamLeaders) {
    try {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user && user.role !== 'TEAM_LEADER') {
        await prisma.user.update({ where: { email }, data: { role: 'TEAM_LEADER' } });
        console.log(`  FIXED: ${email} ${user.role} -> TEAM_LEADER`);
      } else if (user) {
        console.log(`  OK: ${email} already TEAM_LEADER`);
      } else {
        console.log(`  SKIP: ${email} not in DB`);
      }
    } catch (e) { console.log(`  ERROR: ${email} - ${e.message}`); }
  }

  console.log('\nUpdating Sales Members...');
  for (const email of salesMembers) {
    try {
      const user = await prisma.user.findUnique({ where: { email } });
      if (user && user.role !== 'SALES_MEMBER') {
        await prisma.user.update({ where: { email }, data: { role: 'SALES_MEMBER' } });
        console.log(`  FIXED: ${email} ${user.role} -> SALES_MEMBER`);
      } else if (user) {
        console.log(`  OK: ${email} already SALES_MEMBER`);
      } else {
        console.log(`  SKIP: ${email} not in DB`);
      }
    } catch (e) { console.log(`  ERROR: ${email} - ${e.message}`); }
  }

  console.log('\nDone!');
}
main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect());
