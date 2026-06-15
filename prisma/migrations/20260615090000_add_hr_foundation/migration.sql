ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'HR_MANAGER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'EMPLOYEE';

CREATE TYPE "AttendanceSource" AS ENUM ('WEB', 'MOBILE');
CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'TERMINATED');
CREATE TYPE "LeaveType" AS ENUM ('SICK', 'CASUAL', 'PAID', 'UNPAID');

ALTER TABLE "User" ADD COLUMN "phone" TEXT;
ALTER TABLE "User" ADD COLUMN "passwordHash" TEXT;
UPDATE "User" SET "phone" = "mobile" WHERE "phone" IS NULL;
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

CREATE TABLE "Employee" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "employeeCode" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "designation" TEXT NOT NULL,
  "teamLeadId" TEXT,
  "joiningDate" TIMESTAMP(3) NOT NULL,
  "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
  "photoUrl" TEXT,
  "emergencyContactName" TEXT,
  "emergencyContactPhone" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

INSERT INTO "Employee" (
  "id", "userId", "employeeCode", "name", "email", "phone", "department",
  "designation", "joiningDate", "status", "emergencyContactName",
  "emergencyContactPhone", "createdAt", "updatedAt"
)
SELECT
  'emp_' || u."id",
  u."id",
  COALESCE(u."employeeId", 'EMP-' || UPPER(SUBSTRING(MD5(u."id"), 1, 8))),
  u."name",
  u."email",
  u."mobile",
  COALESCE(ep."department", u."specialization", u."designation", 'General'),
  COALESCE(u."designation", u."specialization", CASE WHEN u."role" = 'TEAM_LEADER' THEN 'Team Lead' ELSE 'Employee' END),
  COALESCE(u."joiningDate", u."createdAt"),
  CASE WHEN u."isActive" THEN 'ACTIVE'::"EmployeeStatus" ELSE 'INACTIVE'::"EmployeeStatus" END,
  ep."emergencyContactName",
  ep."emergencyContactPhone",
  u."createdAt",
  u."updatedAt"
FROM "User" u
LEFT JOIN "EmployeeProfile" ep ON ep."userId" = u."id"
WHERE u."role" IN ('TEAM_LEADER', 'SALES_MEMBER');

INSERT INTO "Employee" (
  "id", "userId", "employeeCode", "name", "email", "phone", "department",
  "designation", "joiningDate", "status", "createdAt", "updatedAt"
)
SELECT
  'emp_' || u."id",
  u."id",
  COALESCE(u."employeeId", 'EMP-' || UPPER(SUBSTRING(MD5(u."id"), 1, 8))),
  u."name",
  u."email",
  u."mobile",
  COALESCE(u."specialization", u."designation", 'General'),
  COALESCE(u."designation", 'Employee'),
  COALESCE(u."joiningDate", u."createdAt"),
  CASE WHEN u."isActive" THEN 'ACTIVE'::"EmployeeStatus" ELSE 'INACTIVE'::"EmployeeStatus" END,
  u."createdAt",
  u."updatedAt"
FROM "User" u
WHERE u."id" IN (
  SELECT "userId" FROM "AttendanceRecord"
  UNION
  SELECT "userId" FROM "LeaveRequest"
)
AND NOT EXISTS (SELECT 1 FROM "Employee" e WHERE e."userId" = u."id");

UPDATE "Employee" employee
SET "teamLeadId" = leader_employee."id"
FROM "User" member_user
JOIN "Team" team ON team."id" = member_user."teamId"
JOIN "Employee" leader_employee ON leader_employee."userId" = team."teamLeaderId"
WHERE employee."userId" = member_user."id"
  AND employee."userId" <> team."teamLeaderId";

CREATE UNIQUE INDEX "Employee_userId_key" ON "Employee"("userId");
CREATE UNIQUE INDEX "Employee_employeeCode_key" ON "Employee"("employeeCode");
CREATE UNIQUE INDEX "Employee_email_key" ON "Employee"("email");
CREATE INDEX "Employee_department_idx" ON "Employee"("department");
CREATE INDEX "Employee_teamLeadId_idx" ON "Employee"("teamLeadId");
CREATE INDEX "Employee_status_idx" ON "Employee"("status");
CREATE INDEX "Employee_joiningDate_idx" ON "Employee"("joiningDate");

ALTER TABLE "Employee" ADD CONSTRAINT "Employee_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_teamLeadId_fkey"
  FOREIGN KEY ("teamLeadId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "Attendance" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "date" TIMESTAMP(3) NOT NULL,
  "checkInTime" TIMESTAMP(3),
  "checkOutTime" TIMESTAMP(3),
  "workingHours" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
  "checkInSource" "AttendanceSource",
  "checkOutSource" "AttendanceSource",
  "locationLat" DECIMAL(10,7),
  "locationLng" DECIMAL(10,7),
  "deviceInfo" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

INSERT INTO "Attendance" (
  "id", "employeeId", "date", "checkInTime", "checkOutTime", "workingHours",
  "status", "checkInSource", "checkOutSource", "deviceInfo", "createdAt", "updatedAt"
)
SELECT
  'att_' || ar."id",
  employee."id",
  ar."date",
  ar."checkIn",
  ar."checkOut",
  ROUND((ar."workMinutes"::numeric / 60), 2),
  ar."status",
  CASE WHEN ar."checkIn" IS NULL THEN NULL ELSE 'WEB'::"AttendanceSource" END,
  CASE WHEN ar."checkOut" IS NULL THEN NULL ELSE 'WEB'::"AttendanceSource" END,
  ar."notes",
  ar."createdAt",
  ar."updatedAt"
FROM "AttendanceRecord" ar
JOIN "Employee" employee ON employee."userId" = ar."userId";

CREATE UNIQUE INDEX "Attendance_employeeId_date_key" ON "Attendance"("employeeId", "date");
CREATE INDEX "Attendance_date_idx" ON "Attendance"("date");
CREATE INDEX "Attendance_status_idx" ON "Attendance"("status");
CREATE INDEX "Attendance_employeeId_date_idx" ON "Attendance"("employeeId", "date");
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LeaveRequest" ADD COLUMN "employeeId" TEXT;
ALTER TABLE "LeaveRequest" ADD COLUMN "approvedById" TEXT;
ALTER TABLE "LeaveRequest" ADD COLUMN "approvedAt" TIMESTAMP(3);
ALTER TABLE "LeaveRequest" ADD COLUMN "rejectedReason" TEXT;

UPDATE "LeaveRequest" leave
SET "employeeId" = employee."id",
    "approvedById" = CASE WHEN leave."status" = 'APPROVED' THEN leave."reviewerId" ELSE NULL END,
    "approvedAt" = CASE WHEN leave."status" = 'APPROVED' THEN leave."reviewedAt" ELSE NULL END,
    "rejectedReason" = CASE WHEN leave."status" = 'REJECTED' THEN leave."reviewNote" ELSE NULL END
FROM "Employee" employee
WHERE employee."userId" = leave."userId";

ALTER TABLE "LeaveRequest" ALTER COLUMN "employeeId" SET NOT NULL;
ALTER TABLE "LeaveRequest"
  ALTER COLUMN "leaveType" TYPE "LeaveType"
  USING (
    CASE
      WHEN UPPER("leaveType") LIKE '%SICK%' THEN 'SICK'
      WHEN UPPER("leaveType") LIKE '%CASUAL%' THEN 'CASUAL'
      WHEN UPPER("leaveType") LIKE '%UNPAID%' THEN 'UNPAID'
      ELSE 'PAID'
    END
  )::"LeaveType";

CREATE INDEX "LeaveRequest_employeeId_idx" ON "LeaveRequest"("employeeId");
CREATE INDEX "LeaveRequest_employeeId_startDate_idx" ON "LeaveRequest"("employeeId", "startDate");
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_approvedById_fkey"
  FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "LeaveBalance" (
  "id" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "sickLeave" DECIMAL(5,1) NOT NULL DEFAULT 12,
  "casualLeave" DECIMAL(5,1) NOT NULL DEFAULT 12,
  "paidLeave" DECIMAL(5,1) NOT NULL DEFAULT 18,
  "unpaidLeave" DECIMAL(5,1) NOT NULL DEFAULT 0,
  "year" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeaveBalance_pkey" PRIMARY KEY ("id")
);

INSERT INTO "LeaveBalance" ("id", "employeeId", "year")
SELECT 'lb_' || employee."id" || '_' || EXTRACT(YEAR FROM CURRENT_DATE)::text,
       employee."id",
       EXTRACT(YEAR FROM CURRENT_DATE)::integer
FROM "Employee" employee;

CREATE UNIQUE INDEX "LeaveBalance_employeeId_year_key" ON "LeaveBalance"("employeeId", "year");
CREATE INDEX "LeaveBalance_year_idx" ON "LeaveBalance"("year");
ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Employee" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Attendance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaveRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LeaveBalance" ENABLE ROW LEVEL SECURITY;
