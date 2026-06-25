-- Visitor Tracking Table
-- Run this migration in your Supabase SQL editor or via psql

CREATE TABLE IF NOT EXISTS "VisitorLog" (
  "id"            TEXT NOT NULL,
  "sessionId"     TEXT NOT NULL,
  "name"          TEXT,
  "email"         TEXT,
  "phone"         TEXT,
  "page"          TEXT NOT NULL,
  "referrer"      TEXT,
  "sourceWebsite" TEXT,
  "userAgent"     TEXT,
  "ipAddress"     TEXT,
  "country"       TEXT,
  "city"          TEXT,
  "deviceType"    TEXT,
  "browser"       TEXT,
  "os"            TEXT,
  "duration"      INTEGER DEFAULT 0,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "VisitorLog_pkey" PRIMARY KEY ("id")
);

-- Add sourceWebsite column if upgrading from an older version of this table
ALTER TABLE "VisitorLog" ADD COLUMN IF NOT EXISTS "sourceWebsite" TEXT;
ALTER TABLE "VisitorLog" ADD COLUMN IF NOT EXISTS "os" TEXT;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS "VisitorLog_createdAt_idx"      ON "VisitorLog"("createdAt");
CREATE INDEX IF NOT EXISTS "VisitorLog_sessionId_idx"      ON "VisitorLog"("sessionId");
CREATE INDEX IF NOT EXISTS "VisitorLog_page_idx"           ON "VisitorLog"("page");
CREATE INDEX IF NOT EXISTS "VisitorLog_email_idx"          ON "VisitorLog"("email");
CREATE INDEX IF NOT EXISTS "VisitorLog_phone_idx"          ON "VisitorLog"("phone");
CREATE INDEX IF NOT EXISTS "VisitorLog_sourceWebsite_idx"  ON "VisitorLog"("sourceWebsite");

-- Optional: Row Level Security (allow backend service role full access)
ALTER TABLE "VisitorLog" ENABLE ROW LEVEL SECURITY;

-- Allow service_role (used by backend) full access
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'VisitorLog' AND policyname = 'service_role_all'
  ) THEN
    CREATE POLICY "service_role_all" ON "VisitorLog"
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END
$$;

