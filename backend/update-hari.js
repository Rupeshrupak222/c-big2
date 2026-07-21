const { prisma } = require('./db/prisma');
const bcrypt = require('bcryptjs');
(async () => {
  const email = 'sanjukuzhivila@gmail.com';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const hash = await bcrypt.hash('Hari@0007', 10);
    await prisma.user.update({ where: { email }, data: { passwordHash: hash, firebaseUid: 'CnpXvzqwpVVMYJGPOul69Fvxdyh2', isActive: true } });
    console.log('Updated password + firebaseUid for:', existing.name);
  } else {
    console.log('User not found with email:', email);
  }
  await prisma.$disconnect();
})();
