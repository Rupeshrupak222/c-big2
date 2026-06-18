CREATE TABLE "Template" (
  "id" TEXT NOT NULL,
  "templateName" TEXT NOT NULL,
  "certificateType" TEXT NOT NULL,
  "filePath" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Template_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudentCertificate" (
  "id" TEXT NOT NULL,
  "certificateId" TEXT NOT NULL,
  "studentName" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "courseName" TEXT NOT NULL,
  "duration" TEXT NOT NULL,
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "issueDate" TIMESTAMP(3) NOT NULL,
  "certificateType" TEXT NOT NULL,
  "pdfPath" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentCertificate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CertificateAuditLog" (
  "id" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "certificateId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CertificateAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Template_certificateType_idx" ON "Template"("certificateType");
CREATE INDEX "Template_active_idx" ON "Template"("active");
CREATE INDEX "Template_createdAt_idx" ON "Template"("createdAt");

CREATE UNIQUE INDEX "StudentCertificate_certificateId_key" ON "StudentCertificate"("certificateId");
CREATE INDEX "StudentCertificate_email_idx" ON "StudentCertificate"("email");
CREATE INDEX "StudentCertificate_courseName_idx" ON "StudentCertificate"("courseName");
CREATE INDEX "StudentCertificate_certificateType_idx" ON "StudentCertificate"("certificateType");
CREATE INDEX "StudentCertificate_status_idx" ON "StudentCertificate"("status");
CREATE INDEX "StudentCertificate_issueDate_idx" ON "StudentCertificate"("issueDate");
CREATE INDEX "StudentCertificate_createdAt_idx" ON "StudentCertificate"("createdAt");

CREATE INDEX "CertificateAuditLog_action_idx" ON "CertificateAuditLog"("action");
CREATE INDEX "CertificateAuditLog_userId_idx" ON "CertificateAuditLog"("userId");
CREATE INDEX "CertificateAuditLog_certificateId_idx" ON "CertificateAuditLog"("certificateId");
CREATE INDEX "CertificateAuditLog_createdAt_idx" ON "CertificateAuditLog"("createdAt");

ALTER TABLE "CertificateAuditLog" ADD CONSTRAINT "CertificateAuditLog_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CertificateAuditLog" ADD CONSTRAINT "CertificateAuditLog_certificateId_fkey"
  FOREIGN KEY ("certificateId") REFERENCES "StudentCertificate"("certificateId") ON DELETE RESTRICT ON UPDATE CASCADE;
