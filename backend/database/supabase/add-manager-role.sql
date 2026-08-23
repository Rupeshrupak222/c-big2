-- Add MANAGER to UserRole enum
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'MANAGER';

-- Add managerId column to Team table
ALTER TABLE "Team" ADD COLUMN IF NOT EXISTS "managerId" TEXT;

-- Add index for managerId
CREATE INDEX IF NOT EXISTS "Team_managerId_idx" ON "Team"("managerId");

-- Add foreign key constraint
ALTER TABLE "Team" ADD CONSTRAINT "Team_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
