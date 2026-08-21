const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();
async function main() {
  const hash = await bcrypt.hash('Ishan@1234', 10);
  const r = await prisma.user.updateMany({
    where: { employeeId: 'ADP0532' },
    data: { email: 'ishanabhinav@adyapan.com', role: 'HR', passwordHash: hash }
  });
  console.log('Ishan updated:', r.count);
}
main().finally(() => prisma.$disconnect());
