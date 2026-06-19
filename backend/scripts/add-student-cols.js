const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const { prisma } = require('../db/prisma');

async function main() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE public."Student"
    ADD COLUMN IF NOT EXISTS place TEXT,
    ADD COLUMN IF NOT EXISTS "collegeName" TEXT,
    ADD COLUMN IF NOT EXISTS program TEXT
  `);
  console.log('Added place, collegeName, program columns to Student table');
}
main().catch(e => console.error(e.message)).finally(() => prisma.$disconnect());
