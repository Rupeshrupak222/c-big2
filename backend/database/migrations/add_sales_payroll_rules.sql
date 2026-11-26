-- Dynamic Sales-Based Payroll Rules & Commission Slabs (zero hardcoded rules)
CREATE TABLE IF NOT EXISTS "SalesPayrollRule" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "appliesToRole" TEXT NOT NULL DEFAULT 'SALES_MEMBER',
  "revenueBasis" TEXT NOT NULL DEFAULT 'PAID_COLLECTION',
  "slabBasis" TEXT NOT NULL DEFAULT 'TARGET_PERCENT',
  "slabEvaluationMode" TEXT NOT NULL DEFAULT 'HIGHEST_TIER',
  "baseSalaryMode" TEXT NOT NULL DEFAULT 'FIXED_WITH_ATTENDANCE',
  "minTargetPctForFullBase" DECIMAL(6, 2) NOT NULL DEFAULT 0,
  "belowTargetBaseFactorPct" DECIMAL(6, 2) NOT NULL DEFAULT 100,
  "excludeRefunded" BOOLEAN NOT NULL DEFAULT true,
  "excludeMiddleDrop" BOOLEAN NOT NULL DEFAULT true,
  "internTdsAmount" DECIMAL(12, 2),
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SalesPayrollRule_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SalesPayrollRule_appliesToRole_isActive_idx"
  ON "SalesPayrollRule"("appliesToRole", "isActive");

CREATE TABLE IF NOT EXISTS "SalesCommissionSlab" (
  "id" TEXT NOT NULL,
  "ruleId" TEXT NOT NULL,
  "tierLabel" TEXT NOT NULL,
  "minValue" DECIMAL(12, 2) NOT NULL,
  "maxValue" DECIMAL(12, 2),
  "commissionPct" DECIMAL(6, 2) NOT NULL DEFAULT 0,
  "flatBonus" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "SalesCommissionSlab_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SalesCommissionSlab_ruleId_fkey"
    FOREIGN KEY ("ruleId") REFERENCES "SalesPayrollRule"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "SalesCommissionSlab_ruleId_minValue_idx"
  ON "SalesCommissionSlab"("ruleId", "minValue");

ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "salesCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "verifiedSalesRevenue" DECIMAL(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "targetAmount" DECIMAL(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "salesCommission" DECIMAL(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRecord" ADD COLUMN IF NOT EXISTS "salesMilestoneBonus" DECIMAL(12, 2) NOT NULL DEFAULT 0;
