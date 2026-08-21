const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function main() {
  const users = await prisma.user.findMany({
    select: { name: true, employeeId: true },
    where: { role: { not: 'STUDENT' } }
  });
  console.log(users.filter(u => u.employeeId));
}
main().catch(console.error).finally(() => prisma.$disconnect());
