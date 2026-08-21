const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  await prisma.$executeRawUnsafe('ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "hra" DECIMAL(12,2) NOT NULL DEFAULT 0');
  await prisma.$executeRawUnsafe('ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "conveyance" DECIMAL(12,2) NOT NULL DEFAULT 0');
  await prisma.$executeRawUnsafe('ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "specialAllow" DECIMAL(12,2) NOT NULL DEFAULT 0');
  await prisma.$executeRawUnsafe('ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "performPay" DECIMAL(12,2) NOT NULL DEFAULT 0');
  await prisma.$executeRawUnsafe('ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "pfDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0');
  await prisma.$executeRawUnsafe('ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "profTax" DECIMAL(12,2) NOT NULL DEFAULT 0');
  await prisma.$executeRawUnsafe('ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "weekOff" TEXT NOT NULL DEFAULT \'TUESDAY\'');
  console.log('Done');
}
run().catch(console.error).finally(()=>prisma.$disconnect());
