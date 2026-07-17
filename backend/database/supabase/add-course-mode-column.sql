-- Add courseMode column to Enrollment table
-- Stores how the student attends classes: 'online' or 'offline'
ALTER TABLE "Enrollment" ADD COLUMN IF NOT EXISTS "courseMode" TEXT DEFAULT 'offline';

-- Backfill: set courseMode based on first payment's paymentMode
UPDATE "Enrollment" e
SET "courseMode" = CASE
  WHEN EXISTS (
    SELECT 1 FROM "Payment" p
    WHERE p."enrollmentId" = e.id AND p."paymentMode" = 'CASHFREE'
    ORDER BY p."paidAt" ASC
    LIMIT 1
  ) THEN 'online'
  ELSE 'offline'
END;
