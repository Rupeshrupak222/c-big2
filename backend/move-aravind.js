const { prisma } = require('./db/prisma');
(async () => {
  // Find Aravind
  const user = await prisma.user.findFirst({ where: { name: { contains: 'Aravind' } } });
  if (!user) { console.log('Aravind not found'); await prisma.$disconnect(); return; }
  console.log('Found:', user.name, '-', user.email, '| Current team:', user.teamId);

  // Find HR team
  const hrTeam = await prisma.team.findFirst({ where: { name: { contains: 'HR' } } });
  if (!hrTeam) {
    console.log('HR team not found. Available teams:');
    const teams = await prisma.team.findMany({ select: { id: true, name: true } });
    teams.forEach(t => console.log('  -', t.name, t.id));
    await prisma.$disconnect();
    return;
  }

  // Move to HR team and change role to HR
  await prisma.user.update({ where: { id: user.id }, data: { teamId: hrTeam.id, role: 'HR' } });
  console.log('Moved', user.name, 'to', hrTeam.name, '| Role changed to HR');
  console.log('Done! Login access preserved.');
  await prisma.$disconnect();
})();
