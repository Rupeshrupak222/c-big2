const { prisma } = require('./db/prisma');
(async () => {
  const meghTeam = await prisma.team.findFirst({ where: { name: { contains: 'Megh' } } });
  if (!meghTeam) { console.log('Meghashyam team not found'); await prisma.$disconnect(); return; }
  console.log('Target team:', meghTeam.name, meghTeam.id);

  const names = ['Abhitosh Kumar', 'Ankit Kumar Pandey', 'Himanshu Shekhar Singh', 'Manojkumar k', 'Shubhanshu Kanthariya', 'seereddi lohith'];
  
  for (const name of names) {
    const user = await prisma.user.findFirst({ where: { name: { contains: name.split(' ')[0] } } });
    if (user) {
      await prisma.user.update({ where: { id: user.id }, data: { teamId: meghTeam.id } });
      console.log('Moved:', user.name, '->', meghTeam.name);
    } else {
      console.log('Not found:', name);
    }
  }
  console.log('Done!');
  await prisma.$disconnect();
})();
