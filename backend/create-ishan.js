const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('Ishan@1234', 10);
  const user = await prisma.user.create({
    data: {
      name: 'Ishan Abhinav',
      email: 'ishanabhinav@adyapan.com',
      mobile: '8002986498',
      role: 'HR',
      employeeId: 'ADP0532',
      designation: 'HR Intern',
      joiningDate: new Date('2026-06-12'),
      isActive: true,
      passwordHash: hash,
    }
  });
  console.log('Created:', user.name, user.email, user.role);
}
main().finally(() => prisma.$disconnect());
