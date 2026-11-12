-- ══════════════════════════════════════════════════════════════════════════════
-- Google Forms Lead Integration — Schema Migration
-- ══════════════════════════════════════════════════════════════════════════════
--
-- Run this against your Supabase (or local PostgreSQL) database to add the
-- columns and table required by the Google Forms webhook integration.
--
-- Safe to run multiple times — uses IF NOT EXISTS guards.
-- ══════════════════════════════════════════════════════════════════════════════

-- ── 1. Add columns to the existing "Lead" table ──────────────────────────────

-- Google Form ID that generated this lead (nullable — only set for Google Forms leads)
ALTER TABLE "Lead"
  ADD COLUMN IF NOT EXISTS "googleFormId" TEXT;

-- Google Forms response ID — unique, used for idempotency (prevent duplicate submissions)
ALTER TABLE "Lead"
  ADD COLUMN IF NOT EXISTS "googleSubmissionId" TEXT;

-- When the Google Form was submitted (timestamp from Google, not CRM createdAt)
ALTER TABLE "Lead"
  ADD COLUMN IF NOT EXISTS "formSubmittedAt" TIMESTAMP(3);

-- Unique constraint on googleSubmissionId (idempotency key)
-- Use DO block so it doesn't fail if the constraint already exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Lead_googleSubmissionId_key'
  ) THEN
    ALTER TABLE "Lead" ADD CONSTRAINT "Lead_googleSubmissionId_key" UNIQUE ("googleSubmissionId");
  END IF;
END $$;

-- Index for filtering leads by Google Form ID
CREATE INDEX IF NOT EXISTS "Lead_googleFormId_idx" ON "Lead" ("googleFormId");

-- ── 2. Create GoogleFormsLeadLog table ───────────────────────────────────────
-- Audit/retry log — one row per webhook call (successful or failed)

CREATE TABLE IF NOT EXISTS "GoogleFormsLeadLog" (
  "id"                  TEXT NOT NULL,
  "googleFormId"        TEXT NOT NULL,
  "googleSubmissionId"  TEXT NOT NULL,
  "leadId"              TEXT,
  "processingStatus"    TEXT NOT NULL,
  "httpStatus"          INTEGER,
  "errorMessage"        TEXT,
  "retryCount"          INTEGER NOT NULL DEFAULT 0,
  "createdAt"           TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastRetryAt"         TIMESTAMP(3),

  CONSTRAINT "GoogleFormsLeadLog_pkey" PRIMARY KEY ("id")
);

-- Unique constraint: one log row per (formId, submissionId) combination
CREATE UNIQUE INDEX IF NOT EXISTS "GoogleFormsLeadLog_googleFormId_googleSubmissionId_key"
  ON "GoogleFormsLeadLog" ("googleFormId", "googleSubmissionId");

CREATE INDEX IF NOT EXISTS "GoogleFormsLeadLog_googleFormId_idx"
  ON "GoogleFormsLeadLog" ("googleFormId");

CREATE INDEX IF NOT EXISTS "GoogleFormsLeadLog_processingStatus_idx"
  ON "GoogleFormsLeadLog" ("processingStatus");

CREATE INDEX IF NOT EXISTS "GoogleFormsLeadLog_createdAt_idx"
  ON "GoogleFormsLeadLog" ("createdAt");

CREATE INDEX IF NOT EXISTS "GoogleFormsLeadLog_leadId_idx"
  ON "GoogleFormsLeadLog" ("leadId");

-- Foreign key to Lead table (SET NULL if lead is deleted)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'GoogleFormsLeadLog_leadId_fkey'
  ) THEN
    ALTER TABLE "GoogleFormsLeadLog"
      ADD CONSTRAINT "GoogleFormsLeadLog_leadId_fkey"
      FOREIGN KEY ("leadId") REFERENCES "Lead"("id")
      ON DELETE SET NULL;
  END IF;
END $$;
