const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
const { prisma } = require('../db/prisma')

async function main() {
  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.tech_work_updates 
    ADD COLUMN IF NOT EXISTS progress INT DEFAULT 0,
    ADD COLUMN IF NOT EXISTS replies JSONB DEFAULT '[]'::jsonb
  `)
  console.log('Done: Added progress and replies columns to tech_work_updates')
}
main().catch(e => { console.error(e.message); process.exitCode = 1 }).finally(() => prisma.$disconnect())
