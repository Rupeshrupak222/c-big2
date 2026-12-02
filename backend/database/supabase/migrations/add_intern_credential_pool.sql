-- ── Migration: Reusable Sales Intern Credential Pool ────────────────────────
-- Purely additive, backward-compatible migration for Supabase PostgreSQL

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'InternAssignmentStatus') THEN
    CREATE TYPE "InternAssignmentStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'REVOKED', 'COMPLETED');
  END IF;
END $$;

-- 1. Additive fields on User table
ALTER TABLE "User" 
  ADD COLUMN IF NOT EXISTS "isTemporary" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "internCode" TEXT,
  ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS "User_internCode_key" ON "User"("internCode");
CREATE INDEX IF NOT EXISTS "User_isTemporary_idx" ON "User"("isTemporary");
CREATE INDEX IF NOT EXISTS "User_internCode_idx" ON "User"("internCode");

-- 2. Create InternAssignment table
CREATE TABLE IF NOT EXISTS "InternAssignment" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "internCode" TEXT NOT NULL,
  "internName" TEXT NOT NULL,
  "internEmail" TEXT NOT NULL,
  "internMobile" TEXT,
  "collegeName" TEXT,
  "department" TEXT,
  "teamLeaderId" TEXT NOT NULL,
  "teamId" TEXT REFERENCES "Team"("id") ON DELETE SET NULL,
  "status" "InternAssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "allocatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "revokedReason" TEXT,
  "reclaimedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "InternAssignment_userId_idx" ON "InternAssignment"("userId");
CREATE INDEX IF NOT EXISTS "InternAssignment_internCode_idx" ON "InternAssignment"("internCode");
CREATE INDEX IF NOT EXISTS "InternAssignment_status_idx" ON "InternAssignment"("status");
CREATE INDEX IF NOT EXISTS "InternAssignment_expiresAt_idx" ON "InternAssignment"("expiresAt");
CREATE INDEX IF NOT EXISTS "InternAssignment_teamLeaderId_idx" ON "InternAssignment"("teamLeaderId");

-- 3. Additive fields for Data Isolation on Lead, Enrollment, Sale, Payment
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "internAssignmentId" TEXT REFERENCES "InternAssignment"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "Lead_internAssignmentId_idx" ON "Lead"("internAssignmentId");

ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "internAssignmentId" TEXT REFERENCES "InternAssignment"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "Enrollment_internAssignmentId_idx" ON "Enrollment"("internAssignmentId");

ALTER TABLE "Sale" ADD COLUMN IF NOT EXISTS "internAssignmentId" TEXT REFERENCES "InternAssignment"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "Sale_internAssignmentId_idx" ON "Sale"("internAssignmentId");

ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "internAssignmentId" TEXT REFERENCES "InternAssignment"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "Payment_internAssignmentId_idx" ON "Payment"("internAssignmentId");
