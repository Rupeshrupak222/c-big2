const { prisma } = require('./db/prisma');
(async () => {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS onboarding_candidates (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, email TEXT DEFAULT '', phone TEXT DEFAULT '', role TEXT DEFAULT '', department TEXT DEFAULT '', location TEXT DEFAULT '', employment_type TEXT DEFAULT 'FULL_TIME', salary TEXT DEFAULT '', joining_date DATE, offer_sent_date DATE, status TEXT DEFAULT 'PENDING', checklist JSONB DEFAULT '{}', notes TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW())`);
  console.log('Table created');
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_onboarding_created ON onboarding_candidates(created_at DESC)`);
  console.log('Index 1 created');
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_onboarding_status ON onboarding_candidates(status)`);
  console.log('Index 2 created');
  console.log('Done!');
  await prisma.$disconnect();
})();
