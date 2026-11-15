-- =============================================================================
-- Migration: Add FRD Section 5.2 College & Outreach fields to Lead table
-- Conforms to: Adyapan CRM - Lead Generation & LeadDialer Integration FRD v1.0
-- =============================================================================

ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "personalEmail" VARCHAR(255);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "whatsappNumber" VARCHAR(32);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "collegeName" VARCHAR(255);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "branchDepartment" VARCHAR(150);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "yearOfStudy" VARCHAR(50);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "interestedDomains" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "preferredLanguages" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "crName" VARCHAR(200);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "crNumber" VARCHAR(32);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "referralCode" VARCHAR(100);
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "doNotContact" BOOLEAN NOT NULL DEFAULT FALSE;

-- Indexes for fast filtering by Lead Gen, Manager, and Team Leader
CREATE INDEX IF NOT EXISTS "idx_lead_college_name" ON "Lead" ("collegeName");
CREATE INDEX IF NOT EXISTS "idx_lead_branch_department" ON "Lead" ("branchDepartment");
CREATE INDEX IF NOT EXISTS "idx_lead_year_of_study" ON "Lead" ("yearOfStudy");
CREATE INDEX IF NOT EXISTS "idx_lead_referral_code" ON "Lead" ("referralCode");
CREATE INDEX IF NOT EXISTS "idx_lead_do_not_contact" ON "Lead" ("doNotContact");

