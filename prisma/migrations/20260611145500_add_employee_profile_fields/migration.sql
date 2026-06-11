ALTER TABLE "User"
  ADD COLUMN "employeeId" TEXT,
  ADD COLUMN "designation" TEXT,
  ADD COLUMN "specialization" TEXT,
  ADD COLUMN "joiningDate" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_employeeId_key" ON "User"("employeeId");
CREATE INDEX "User_employeeId_idx" ON "User"("employeeId");
