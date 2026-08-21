const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const user = await prisma.user.findFirst({ where: { email: { contains: 'daiwaik' } }, select: { id: true, name: true, email: true } });
  console.log('Found:', user);
  if (user) {
    await prisma.employeeDocument.deleteMany({ where: { userId: user.id } });
    await prisma.attendanceRecord.deleteMany({ where: { userId: user.id } });
    await prisma.employeeProfile.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
    console.log('Deleted:', user.name);
  } else {
    console.log('Not in Prisma DB');
  }
}
main().finally(() => prisma.$disconnect());
