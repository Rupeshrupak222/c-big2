const { prisma } = require('./db/prisma');
const bcrypt = require('bcryptjs');
(async () => {
  const employees = [
    { name: 'Karthik', email: 'karthik955351@gmail.com', password: 'ADYkar@879' },
    { name: 'Saket Kumar Sahu', email: 'saketkumarsahu0607@gmail.com', password: 'ADP@607sak' },
  ];
  const team = await prisma.team.findFirst({ where: { name: { contains: 'Team' } }, orderBy: { createdAt: 'asc' } });
  for (const emp of employees) {
    const existing = await prisma.user.findUnique({ where: { email: emp.email } });
    if (existing) {
      const hash = await bcrypt.hash(emp.password, 10);
      await prisma.user.update({ where: { email: emp.email }, data: { passwordHash: hash, isActive: true } });
      console.log('Updated:', emp.name, '-', emp.email);
      continue;
    }
    const hash = await bcrypt.hash(emp.password, 10);
    await prisma.user.create({
      data: { name: emp.name, email: emp.email, mobile: '99' + Date.now().toString().slice(-8), role: 'SALES_MEMBER', designation: 'Inside Sales Specialist', specialization: 'Sales', joiningDate: new Date(), isActive: true, passwordHash: hash, teamId: team ? team.id : null },
    });
    console.log('Created:', emp.name, '-', emp.email);
  }
  console.log('Done!');
  await prisma.$disconnect();
})();
