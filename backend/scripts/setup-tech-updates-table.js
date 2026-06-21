const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })

const { prisma } = require('../db/prisma')

async function main() {
  console.log('Setting up tech_work_updates table...')

  // 1. Create table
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
  console.log('✓ Table exists')

  // 2. Add progress column
  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.tech_work_updates
    ADD COLUMN IF NOT EXISTS progress INT NOT NULL DEFAULT 0
  `)
  console.log('✓ progress column OK')

  // 3. Add replies column
  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.tech_work_updates
    ADD COLUMN IF NOT EXISTS replies JSONB NOT NULL DEFAULT '[]'::jsonb
  `)
  console.log('✓ replies column OK')

  // 4. Indexes
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS idx_tech_updates_date ON public.tech_work_updates (work_date DESC)
  `)
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS idx_tech_updates_email ON public.tech_work_updates (email)
  `)
  console.log('✓ Indexes OK')

  // 5. Enable RLS
  await prisma.$executeRawUnsafe(`
    ALTER TABLE public.tech_work_updates ENABLE ROW LEVEL SECURITY
  `)
  console.log('✓ RLS enabled')

  // 6. Drop old granular policies and create one simple permissive policy
  const oldPolicies = [
    'Authenticated users can read tech updates',
    'Users can insert own updates',
    'Users can update own updates',
    'Users can delete own updates',
    'Allow all authenticated',
  ]
  for (const p of oldPolicies) {
    try {
      await prisma.$executeRawUnsafe(
        `DROP POLICY IF EXISTS "${p}" ON public.tech_work_updates`
      )
    } catch (e) { /* ignore */ }
  }

  await prisma.$executeRawUnsafe(`
    CREATE POLICY "Allow all authenticated"
    ON public.tech_work_updates
    FOR ALL TO authenticated
    USING (true)
    WITH CHECK (true)
  `)
  console.log('✓ RLS policy OK')

  // 7. Enable realtime
  try {
    await prisma.$executeRawUnsafe(`
      ALTER PUBLICATION supabase_realtime ADD TABLE public.tech_work_updates
    `)
    console.log('✓ Realtime enabled')
  } catch (e) {
    console.log('✓ Realtime already enabled (OK)')
  }

  // 8. Verify the final column list
  const cols = await prisma.$queryRawUnsafe(`
    SELECT column_name, data_type, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tech_work_updates'
    ORDER BY ordinal_position
  `)
  console.log('\nFinal table columns:')
  cols.forEach(c => console.log(`  ${c.column_name} (${c.data_type})`))

  console.log('\n✅ All done! tech_work_updates table is ready.')
}

main()
  .catch(err => { console.error('❌ Error:', err.message); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
