const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
const { prisma } = require('../db/prisma')

async function test() {
  const today = new Date().toISOString().slice(0, 10)

  // INSERT
  const inserted = await prisma.$queryRawUnsafe(
    `INSERT INTO public.tech_work_updates
       (email, name, update_text, project, status, work_date, progress, replies)
     VALUES ($1,$2,$3,$4,$5,$6::date,$7,$8::jsonb)
     RETURNING id, email, name, update_text, progress, replies`,
    'test@adyapan.com', 'Test User',
    '[ASSIGNED BY LEADER:Rupesh] Test task',
    'Adyapan CRM', 'in-progress', today, 0, '[]'
  )
  console.log('INSERT OK:', JSON.stringify(inserted[0]))

  // SELECT
  const rows = await prisma.$queryRawUnsafe(
    `SELECT id, email, name, update_text, progress, replies
     FROM public.tech_work_updates WHERE email = $1 LIMIT 1`,
    'test@adyapan.com'
  )
  console.log('SELECT OK:', JSON.stringify(rows[0]))

  // CLEANUP
  await prisma.$executeRawUnsafe(
    `DELETE FROM public.tech_work_updates WHERE email = $1`,
    'test@adyapan.com'
  )
  console.log('Cleanup done.')
  console.log('\n✅ Table is working perfectly — inserts and reads are functional.')
}

test()
  .catch(e => console.error('FAIL:', e.message))
  .finally(() => prisma.$disconnect())
