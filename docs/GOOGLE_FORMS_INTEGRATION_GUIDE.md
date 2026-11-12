# 📋 Google Forms to Adyapan CRM Integration Guide

This guide describes how to connect any Google Form directly to Adyapan CRM so incoming leads are captured immediately in real time, eliminating manual uploads and delays.

---

## Architecture Overview

```
Google Form Submission
         │
         ▼
Google Apps Script (onFormSubmit Trigger)
         │  (HTTPS POST with API Key)
         ▼
Adyapan CRM Backend: POST /api/webhooks/google-forms
         │
         ├── 1. Constant-time API Secret verification
         ├── 2. Phone normalization (Indian 10-digit) & validation
         ├── 3. Level 1 Deduplication (Google submission ID idempotency)
         ├── 4. Level 2 Deduplication (Duplicate phone number in last 30 days)
         ├── 5. Course auto-matching (links to Course database model)
         ├── 6. Audit & Retry Logging (GoogleFormsLeadLog)
         │
         ▼
Database: Lead Record Created
  - source: 'google_form'
  - status: 'NEW'
  - assignedToId: null (Unassigned)
         │
         ▼
CRM Manager Leads Dashboard (/leads)
  - Incoming leads appear at the top labeled "Google Forms"
  - Managers immediately assign leads to Team Leaders or Sales Executives
```

---

## 1. Database Setup

Ensure the Google Forms fields are present in your PostgreSQL / Supabase database.

Run the provided SQL migration located at `backend/database/supabase/add-google-forms-lead-fields.sql`:

```sql
-- 1. Add Google Forms tracking columns to "Lead" table
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "googleFormId" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "googleSubmissionId" TEXT;
ALTER TABLE "Lead" ADD COLUMN IF NOT EXISTS "formSubmittedAt" TIMESTAMP(3);

-- 2. Add unique constraint for idempotency
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Lead_googleSubmissionId_key') THEN
    ALTER TABLE "Lead" ADD CONSTRAINT "Lead_googleSubmissionId_key" UNIQUE ("googleSubmissionId");
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Lead_googleFormId_idx" ON "Lead" ("googleFormId");

-- 3. Create GoogleFormsLeadLog audit table
CREATE TABLE IF NOT EXISTS "GoogleFormsLeadLog" (
  "id"                 TEXT NOT NULL,
  "googleFormId"       TEXT NOT NULL,
  "googleSubmissionId" TEXT NOT NULL,
  "leadId"             TEXT,
  "processingStatus"   TEXT NOT NULL,
  "httpStatus"         INTEGER,
  "errorMessage"       TEXT,
  "retryCount"         INTEGER NOT NULL DEFAULT 0,
  "createdAt"          TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastRetryAt"        TIMESTAMP(3),
  CONSTRAINT "GoogleFormsLeadLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GoogleFormsLeadLog_googleFormId_googleSubmissionId_key"
  ON "GoogleFormsLeadLog" ("googleFormId", "googleSubmissionId");
```

---

## 2. Server Environment Variables

In your `CRMadyapan/.env` and `CRMadyapan/backend/.env`:

```env
# Google Forms Webhook Secret Key
GOOGLE_FORMS_WEBHOOK_SECRET=your-secure-random-secret-here
```

---

## 3. Webhook Endpoint Specifications

### `POST /api/webhooks/google-forms`
- **Authentication**: `apiKey` or `secret` in JSON body matching `GOOGLE_FORMS_WEBHOOK_SECRET`.
- **Rate Limit**: 60 requests / minute per IP.
- **Request Body**:
  ```json
  {
    "apiKey": "your-secure-random-secret-here",
    "source": "google_form",
    "formId": "1FAIpQLSc...",
    "submissionId": "2_ABaOnud...",
    "submittedAt": "2026-11-10T10:00:00.000Z",
    "lead": {
      "name": "Aarav Patel",
      "phone": "+91 98765 43210",
      "email": "aarav@example.com",
      "course": "Full Stack Web Development"
    }
  }
  ```
- **Responses**:
  - `201 Created`: Lead created and ready for assignment.
  - `200 OK`: Duplicate submission (already exists, idempotency protected).
  - `400 Bad Request`: Validation failure (e.g., invalid phone number or missing required field).
  - `401 Unauthorized`: Invalid API key.
  - `429 Too Many Requests`: Rate limit exceeded.

---

## 4. Google Form / Sheet Setup (2-Minute Guide)

1. Open your **Google Form** (or the linked Google Sheet of responses).
2. Click the **3 dots (⋮)** in the top right → **Apps Script** (or `Extensions` → `Apps Script` in Google Sheets).
3. Copy the script from `scripts/google-apps-script-crm-sync.js` and paste it into the script editor.
4. Update `CONFIG`:
   - `CRM_WEBHOOK_URL`: `https://your-crm-api-domain.com/api/webhooks/google-forms`
   - `CRM_API_KEY`: Matching your `GOOGLE_FORMS_WEBHOOK_SECRET`
5. Click **Save (Ctrl + S)**.
6. Click the **Triggers (Clock icon)** on the left sidebar:
   - Click **+ Add Trigger**
   - Function to run: `onFormSubmit`
   - Event source: `From form` (or `From spreadsheet`)
   - Event type: `On form submit`
   - Failure notification: `Notify me daily`
   - Click **Save** and grant permissions.
7. Run `testCrmConnection` from the Apps Script toolbar to test connection!

---

## 5. How Managers Assign Leads in CRM

1. Open the CRM: [http://localhost:3000/leads](http://localhost:3000/leads) (or production URL).
2. Log in as an **Admin** or **Manager**.
3. All new leads from Google Forms appear at the very top of the table:
   - Source badge: **Google Forms**
   - Status: **NEW**
   - Assignee: **Unassigned**
4. Select the check-boxes next to unassigned leads and click **Assign to Team Leader** or **Assign to Member**.
5. The designated Team Leader and team members immediately receive the lead in their dashboard and mobile app for immediate follow-up.

---

## 6. Audit & Monitoring Endpoints (Admin Only)

- **View All Ingestion Logs**:
  `GET /api/webhooks/google-forms/logs?limit=50&status=CREATED`
- **View Failed Submissions**:
  `GET /api/webhooks/google-forms/failed`

