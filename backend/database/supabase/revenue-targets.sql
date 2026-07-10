-- Revenue Targets table
-- Allows admin to set monthly revenue targets for team leaders and team members

CREATE TABLE IF NOT EXISTS "RevenueTarget" (
  "id"        TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId"    TEXT NOT NULL,
  "amount"    DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "month"     INTEGER NOT NULL CHECK ("month" >= 1 AND "month" <= 12),
  "year"      INTEGER NOT NULL CHECK ("year" >= 2024),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Unique constraint: one target per user per month/year
CREATE UNIQUE INDEX IF NOT EXISTS "RevenueTarget_userId_month_year_key" 
  ON "RevenueTarget" ("userId", "month", "year");

CREATE INDEX IF NOT EXISTS "RevenueTarget_userId_idx" 
  ON "RevenueTarget" ("userId");

CREATE INDEX IF NOT EXISTS "RevenueTarget_month_year_idx" 
  ON "RevenueTarget" ("month", "year");

-- RLS (optional, adjust based on your policies)
-- ALTER TABLE "RevenueTarget" ENABLE ROW LEVEL SECURITY;
