-- Add Training & Probation fields to EmployeeProfile table
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "onboardingDate" TIMESTAMP(3);
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "ojtStartDate" TIMESTAMP(3);
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "ojtEndDate" TIMESTAMP(3);
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "trainingStartDate" TIMESTAMP(3);
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "trainingEndDate" TIMESTAMP(3);
ALTER TABLE "EmployeeProfile" ADD COLUMN IF NOT EXISTS "probationPeriod" TEXT;
