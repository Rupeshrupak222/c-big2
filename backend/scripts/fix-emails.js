const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { prisma } = require('../db/prisma');

async function main() {
  // Fix prabhjotl -> prabhjot and set role to TEAM_LEADER
  const p = await prisma.user.findUnique({ where: { email: 'prabhjotl@adyapan.com' } });
  if (p) {
    await prisma.user.update({ where: { email: 'prabhjotl@adyapan.com' }, data: { email: 'prabhjot@adyapan.com', role: 'TEAM_LEADER' } });
    console.log('FIXED: prabhjotl@adyapan.com -> prabhjot@adyapan.com + TEAM_LEADER');
  }

  // For naveen - the DB has navinmahala1256@gmail.com as TEAM_LEADER
  // Supabase has naveen@adyapan.com as teamlead
  // Update DB email to match Supabase
  const n = await prisma.user.findUnique({ where: { email: 'navinmahala1256@gmail.com' } });
  if (n) {
    await prisma.user.update({ where: { email: 'navinmahala1256@gmail.com' }, data: { email: 'naveen@adyapan.com' } });
    console.log('FIXED: navinmahala1256@gmail.com -> naveen@adyapan.com (already TEAM_LEADER)');
  }

  console.log('Done!');
}
main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect());
