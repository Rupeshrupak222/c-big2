const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const all = await prisma.user.findMany({ where: { email: { contains: 'sailesh' } }, select: { id: true, name: true, email: true, role: true } });
  all.forEach(u => console.log(u));
}
main().finally(() => prisma.$disconnect());
