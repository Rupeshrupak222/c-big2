const { prisma } = require('./db/prisma');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
(async () => {
  const email = 'pendyala.sai15@gmail.com';
  const password = 'ADPpen@123';
  const name = 'Pendyala Sai';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const hash = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { email }, data: { passwordHash: hash, role: 'TEAM_LEADER', isActive: true } });
    let team = await prisma.team.findFirst({ where: { teamLeaderId: existing.id } });
    if (team === null) {
      team = await prisma.team.create({ data: { id: crypto.randomUUID(), name: 'Team Sai', teamLeaderId: existing.id, updatedAt: new Date() } });
      console.log('Created team:', team.name);
    }
    console.log('Updated to Team Leader:', name, '-', email);
  } else {
    const hash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, mobile: '99' + Date.now().toString().slice(-8), role: 'TEAM_LEADER', designation: 'Team Leader', specialization: 'Sales', joiningDate: new Date(), isActive: true, passwordHash: hash },
    });
    const team = await prisma.team.create({ data: { id: crypto.randomUUID(), name: 'Team Sai', teamLeaderId: user.id, updatedAt: new Date() } });
    console.log('Created Team Leader:', name, '-', email, '| Team:', team.name);
  }
  console.log('Done!');
  await prisma.$disconnect();
})();
