-- Migration: Add CallbackReminder table and CallbackStatus enum
-- Run this in your PostgreSQL database (psql or any GUI tool)
-- after the backend is updated.

-- 1. Create the enum type
DO $$ BEGIN
  CREATE TYPE "CallbackStatus" AS ENUM ('PENDING', 'DONE', 'MISSED', 'RESCHEDULED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 2. Create the CallbackReminder table
CREATE TABLE IF NOT EXISTS "CallbackReminder" (
  "id"           TEXT NOT NULL,
  "leadId"       TEXT NOT NULL,
  "assignedToId" TEXT NOT NULL,
  "scheduledAt"  TIMESTAMP(3) NOT NULL,
  "note"         TEXT,
  "status"       "CallbackStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"    TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CallbackReminder_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CallbackReminder_leadId_fkey"
    FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "CallbackReminder_assignedToId_fkey"
    FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- 3. Create indexes
CREATE INDEX IF NOT EXISTS "CallbackReminder_assignedToId_idx" ON "CallbackReminder"("assignedToId");
CREATE INDEX IF NOT EXISTS "CallbackReminder_leadId_idx" ON "CallbackReminder"("leadId");
CREATE INDEX IF NOT EXISTS "CallbackReminder_scheduledAt_idx" ON "CallbackReminder"("scheduledAt");
CREATE INDEX IF NOT EXISTS "CallbackReminder_status_idx" ON "CallbackReminder"("status");
CREATE INDEX IF NOT EXISTS "CallbackReminder_createdAt_idx" ON "CallbackReminder"("createdAt");

-- Done! Verify with:
-- SELECT COUNT(*) FROM "CallbackReminder";
