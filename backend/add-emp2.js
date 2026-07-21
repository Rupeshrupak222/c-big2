const { prisma } = require('./db/prisma');
const bcrypt = require('bcryptjs');
(async () => {
  const email = 'satyaganesh149@gmail.com';
  const password = 'ADYsat@908';
  const name = 'Satya Ganesh';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const hash = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { email }, data: { passwordHash: hash, isActive: true } });
    console.log('Updated:', name);
  } else {
    const team = await prisma.team.findFirst({ where: { name: { contains: 'Team' } }, orderBy: { createdAt: 'asc' } });
    const hash = await bcrypt.hash(password, 10);
    await prisma.user.create({
      data: { name, email, mobile: '99' + Date.now().toString().slice(-8), role: 'SALES_MEMBER', designation: 'Inside Sales Specialist', specialization: 'Sales', joiningDate: new Date(), isActive: true, passwordHash: hash, teamId: team ? team.id : null },
    });
    console.log('Created:', name);
  }
  console.log('Done!');
  await prisma.$disconnect();
})();
