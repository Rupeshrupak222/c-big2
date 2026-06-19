const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { prisma } = require('../db/prisma')

async function main() {
  console.log('Creating tech_work_updates table...')

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.tech_work_updates (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email       TEXT NOT NULL,
      name        TEXT NOT NULL,
      update_text TEXT NOT NULL,
      project     TEXT NOT NULL DEFAULT 'General',
      status      TEXT NOT NULL DEFAULT 'in-progress',
      work_date   DATE NOT NULL DEFAULT CURRENT_DATE,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
  console.log('Table created.')

  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_tech_updates_date ON public.tech_work_updates (work_date DESC)`
  )
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_tech_updates_email ON public.tech_work_updates (email)`
  )
  await prisma.$executeRawUnsafe(
    `ALTER TABLE public.tech_work_updates ENABLE ROW LEVEL SECURITY`
  )
  console.log('Indexes and RLS enabled.')

  try {
    await prisma.$executeRawUnsafe(
      `CREATE POLICY "Allow all authenticated" ON public.tech_work_updates FOR ALL TO authenticated USING (true) WITH CHECK (true)`
    )
    console.log('RLS policy created.')
  } catch (e) {
    console.log('Policy already exists (ok):', e.message)
  }

  // Enable realtime
  try {
    await prisma.$executeRawUnsafe(
      `ALTER PUBLICATION supabase_realtime ADD TABLE public.tech_work_updates`
    )
    console.log('Realtime enabled.')
  } catch (e) {
    console.log('Realtime already enabled (ok):', e.message)
  }

  console.log('All done!')
}

main()
  .catch(err => { console.error('Error:', err.message); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
