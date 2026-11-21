# Google Forms → CRM Integration — Deployment Guide

This document covers production deployment of the Google Forms lead capture integration.

---

## Overview

| Component | Location | Purpose |
|-----------|----------|---------|
| Webhook endpoint | `backend/server.js` | Receives form submissions |
| Service logic | `backend/services/google-forms-service.js` | Validates, deduplicates, creates leads |
| Prisma schema | `backend/database/prisma/schema.prisma` | Lead model fields + GoogleFormsLeadLog model |
| SQL migration | `backend/database/supabase/add-google-forms-lead-fields.sql` | Database schema changes |
| Google Apps Script | `scripts/google-forms/Code.gs` | Form-side script with retry |
| Setup guide | `scripts/google-forms/SETUP_GUIDE.md` | Google Form configuration steps |
| Tests | `backend/tests/google-forms-webhook.test.js` | 30 automated tests |
| Frontend | `frontend/app/leads/page.tsx` | Source label display |

---

## 1. Environment Variable Configuration

### Backend (`backend/.env`)

Add this line:

```env
GOOGLE_FORMS_WEBHOOK_SECRET=gf_whsec_your_generated_secret_here
```

Generate a strong secret:

```bash
node -e "console.log('gf_whsec_' + require('crypto').randomBytes(24).toString('hex'))"
```

### Production (AWS EC2 / Parameter Store)

If using AWS Systems Manager Parameter Store:

```bash
aws ssm put-parameter \
  --name "/crm/production/GOOGLE_FORMS_WEBHOOK_SECRET" \
  --value "gf_whsec_your_secret_here" \
  --type SecureString
```

Then update your deployment script or `ecosystem.config.js` to inject this env var:

```javascript
// ecosystem.config.js (PM2)
env_production: {
  GOOGLE_FORMS_WEBHOOK_SECRET: process.env.GOOGLE_FORMS_WEBHOOK_SECRET,
  // ... existing env vars
}
```

---

## 2. Database Migration

### Supabase

1. Open the Supabase SQL Editor.
2. Copy and paste the contents of `backend/database/supabase/add-google-forms-lead-fields.sql`.
3. Click **Run**.
4. Verify the columns were added:

```sql
SELECT column_name FROM information_schema.columns
WHERE table_name = 'Lead' AND column_name LIKE 'google%';
-- Should return: googleFormId, googleSubmissionId

SELECT column_name FROM information_schema.columns
WHERE table_name = 'Lead' AND column_name = 'formSubmittedAt';
-- Should return: formSubmittedAt

SELECT table_name FROM information_schema.tables
WHERE table_name = 'GoogleFormsLeadLog';
-- Should return: GoogleFormsLeadLog
```

### Local PostgreSQL

```bash
psql -U your_user -d your_database -f backend/database/supabase/add-google-forms-lead-fields.sql
```

### Regenerate Prisma Client

```bash
cd backend
node node_modules/prisma/build/index.js generate --schema=database/prisma/schema.prisma
```

---

## 3. Backend Deployment

The webhook endpoint is built into `server.js` — no separate service to deploy.

1. Pull the latest code:

```bash
git pull origin main
cd backend && npm install --legacy-peer-deps
```

2. Regenerate Prisma client (picks up new schema fields):

```bash
node node_modules/prisma/build/index.js generate --schema=database/prisma/schema.prisma
```

3. Restart the server:

```bash
# PM2
pm2 restart adyapan-crm-backend

# Or direct
pm2 reload ecosystem.config.js --only adyapan-crm-backend
```

4. Verify the endpoint is live:

```bash
curl -X POST https://api.yourdomain.com/api/webhooks/google-forms \
  -H "Content-Type: application/json" \
  -d '{"apiKey": "test", "source": "google_form", "formId": "test", "submissionId": "test", "lead": {"name": "Test", "phone": "9876543210"}}'
# Should return 401 (invalid secret) — confirms endpoint is running
```

---

## 4. Google Apps Script Configuration

Follow `scripts/google-forms/SETUP_GUIDE.md` in detail. Summary:

1. Open the Google Form → Extensions → Apps Script.
2. Paste `scripts/google-forms/Code.gs`.
3. Run `setup()` with the correct webhook URL and API key.
4. Install two triggers:
   - `onFormSubmit` — Form Submit trigger
   - `retryFailed` — Time-driven trigger (every 5 minutes)
5. Submit a test form response.

---

## 5. Trigger Installation Checklist

| Trigger | Function | Event | Frequency |
|---------|----------|-------|-----------|
| onFormSubmit | `onFormSubmit` | Form Submit | On each submission |
| retryFailed | `retryFailed` | Time-driven | Every 5 minutes |

Verify triggers are installed:
1. In Apps Script editor, click **Triggers** (left sidebar).
2. Confirm both triggers appear with correct settings.

---

## 6. API Security Verification

| Check | Method |
|-------|-------|
| Secret not hardcoded | Confirm `GOOGLE_FORMS_WEBHOOK_SECRET` is in env, not in source code |
| Secret is strong | `echo $GOOGLE_FORMS_WEBHOOK_SECRET \| wc -c` should be > 40 |
| HTTPS enforced | Webhook URL must use `https://` in production |
| Rate limiting active | Send 70 rapid requests → should get 429 after 60 |
| Invalid secret rejected | `curl -X POST ... -d '{"apiKey":"wrong"}'` → 401 |
| No PII in logs | Check `GoogleFormsLeadLog` table — only has leadId, errorMessage, no phone/email |

---

## 7. Production Testing

### End-to-end test

1. Fill and submit the Google Form.
2. Within 5 seconds, check the CRM Leads panel → the lead should appear.
3. Verify: source = "Google Forms", status = "NEW", assigned to = "Unassigned".
4. Assign the lead to an employee → verify it saves.

### Duplicate prevention test

1. Submit the same form response twice (use Apps Script "Run" on the same event).
2. Verify only one lead is created (second call returns 200 with `duplicate: true`).

### Failure recovery test

1. Stop the CRM backend.
2. Submit a form response.
3. Start the backend.
4. Wait 5 minutes (retry trigger runs).
5. Verify the lead appears in the CRM.

### View integration logs (admin)

```bash
# Get a JWT token first (login as admin), then:
curl -H "Authorization: Bearer YOUR_JWT" \
  https://api.yourdomain.com/api/webhooks/google-forms/logs

# View only failed submissions:
curl -H "Authorization: Bearer YOUR_JWT" \
  https://api.yourdomain.com/api/webhooks/google-forms/failed
```

---

## 8. Rollback Instructions

If the integration causes issues, roll back safely:

### Step 1: Disable the Apps Script triggers

1. Open the Google Form → Extensions → Apps Script.
2. Go to **Triggers**.
3. Delete both triggers (`onFormSubmit` and `retryFailed`).

This stops new submissions from reaching the CRM. Existing leads remain.

### Step 2: Revert backend code

```bash
git revert <merge-commit-hash>
# Or if not yet committed:
git checkout -- backend/server.js backend/services/google-forms-service.js backend/database/prisma/schema.prisma
```

### Step 3: Remove the env variable

```bash
# Remove from backend/.env
# Delete the GOOGLE_FORMS_WEBHOOK_SECRET line
```

### Step 4: Restart backend

```bash
pm2 restart adyapan-crm-backend
```

### Step 5 (optional): Remove database columns

```sql
ALTER TABLE "Lead" DROP COLUMN IF EXISTS "googleFormId";
ALTER TABLE "Lead" DROP COLUMN IF EXISTS "googleSubmissionId";
ALTER TABLE "Lead" DROP COLUMN IF EXISTS "formSubmittedAt";
DROP TABLE IF EXISTS "GoogleFormsLeadLog";
```

**Note:** Leads created by the integration before rollback will remain in the database with `source = 'google_form'`. They are normal leads and will continue to work in the existing CRM. No data loss occurs.

---

## 9. Monitoring

### Log endpoints

| Endpoint | Auth | Purpose |
|----------|------|---------|
| `GET /api/webhooks/google-forms/logs` | ADMIN JWT | View all integration logs with filters |
| `GET /api/webhooks/google-forms/failed` | ADMIN JWT | View only failed submissions |

### Google Apps Script logs

- Open Apps Script editor → **Executions** to see trigger run logs.
- Run `listFailedSubmissions()` manually to see the retry queue.
- Run `retryAllFailed()` to reset permanently failed submissions.

### Database query for integration stats

```sql
-- Count leads by source in the last 30 days
SELECT source, COUNT(*) as count
FROM "Lead"
WHERE "createdAt" > NOW() - INTERVAL '30 days'
GROUP BY source
ORDER BY count DESC;

-- Integration log summary
SELECT "processingStatus", COUNT(*) as count
FROM "GoogleFormsLeadLog"
GROUP BY "processingStatus"
ORDER BY count DESC;
```

---

## 10. Lead Gen Team Pre-filled Links & Referral Attribution

Each of the 11 Lead Gen employees under Team Leader Hemant Raj (`ADP1499`) has an assigned Employee ID (`ADPxxxx`).

### Employee Code Mapping

| Employee Name | Employee Code | Email | Team Leader |
|---|---|---|---|
| Aditya Narendra Patil | `ADP1212` | aditya030904@gmail.com | Hemant Raj (`ADP1499`) |
| Nikhil Udapure | `ADP0988` | udapurenikhil150@gmail.com | Hemant Raj (`ADP1499`) |
| Mohd Asad Khan | `ADP1639` | asad56230@gmail.com | Hemant Raj (`ADP1499`) |
| Harshal Raju Warade | `ADP1297` | waradeharshal2004@gmail.com | Hemant Raj (`ADP1499`) |
| Abhishek Katre | `ADP0929` | abhishekkatre50@gmail.com | Hemant Raj (`ADP1499`) |
| Charulata Bhojram Logade | `ADP1423` | charulogade01@gmail.com | Hemant Raj (`ADP1499`) |
| Krutik Kongare | `ADP1537` | krutikkongare@gmail.com | Hemant Raj (`ADP1499`) |
| Chetan Yadav | `ADP1245` | Yadavchetan051@gmail.com | Hemant Raj (`ADP1499`) |
| Debabrata Bhunia | `ADP1555` | dreamboydebu07@gmail.com | Hemant Raj (`ADP1499`) |
| Mantasha Khan | `ADP1329` | mantashakhan7279@gmail.com | Hemant Raj (`ADP1499`) |
| Himani Motghare | `ADP0921` | himanimotghare123@gmail.com | Hemant Raj (`ADP1499`) |
| Hemant Raj (TL) | `ADP1499` | Hemantsingh7004@gmail.com | Hemant Raj (`ADP1499`) |

### How to configure Google Form Pre-filled Links
1. Open Master Google Form in edit mode.
2. Add a new Short-answer question: **Referral Code**.
3. Click 3-dot menu (`⋮`) → **Get pre-filled link**.
4. In the Referral Code box, type `ADP1212` and click **Get Link**.
5. Copy link and replace the code at the end for each employee (`...&entry.XXXX=ADPxxxx`).

