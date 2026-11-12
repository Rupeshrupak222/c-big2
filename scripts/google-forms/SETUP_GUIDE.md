# Google Forms → CRM Setup Guide

This guide walks you through connecting a Google Form to your CRM so that every form submission automatically creates a lead.

## Prerequisites

- Your CRM backend must be running and accessible (locally or publicly).
- The `GOOGLE_FORMS_WEBHOOK_SECRET` environment variable must be set on the backend.
- A Google account with access to Google Forms.

---

## Step 1: Configure the CRM Backend

### 1a. Set the webhook secret

Add this to your `backend/.env` file:

```env
GOOGLE_FORMS_WEBHOOK_SECRET=your-secret-here
```

Generate a strong secret with:

```bash
node -e "console.log('gf_whsec_' + require('crypto').randomBytes(24).toString('hex'))"
```

### 1b. Run the database migration

Apply the SQL migration to add the new columns and table:

```bash
# If using Supabase, run this in the SQL Editor:
# backend/database/supabase/add-google-forms-lead-fields.sql
```

### 1c. Restart the backend

```bash
cd backend
npm run dev
```

The webhook endpoint is now live at `http://localhost:4000/api/webhooks/google-forms` (or your production URL).

---

## Step 2: Open Your Google Form

1. Go to [Google Forms](https://forms.google.com).
2. Open the form you want to connect (or create a new one).
3. Make sure your form has at least these fields:
   - A **name** field (question title contains "name")
   - A **phone** field (question title contains "phone", "mobile", "contact", or "whatsapp")
   - An **email** field (optional but recommended)
   - A **course** field (optional — question title contains "course", "domain", or "program")

---

## Step 3: Link the Form to a Google Sheet

The retry mechanism uses a hidden Google Sheet to store failed submissions. Your form must be linked to a spreadsheet:

1. In your Google Form, click the **Responses** tab.
2. Click the green **Sheets icon** (Link to Sheets).
3. Choose **Create a new spreadsheet** (or select an existing one).
4. Click **Create**.

---

## Step 4: Open Apps Script Editor

1. In your Google Form, click **Extensions** → **Apps Script** from the top menu.
2. A new browser tab opens with the Apps Script editor.
3. Delete any existing code in `Code.gs`.
4. Copy the entire contents of `Code.gs` from this folder and paste it into the editor.
5. Click the **Save** icon (floppy disk).

---

## Step 5: Configure Script Properties

Set the webhook URL and API secret:

**Option A: Run the setup function**

1. In the editor, find the `setup()` function at the bottom of the script.
2. Edit the `CRM_WEBHOOK_URL` and `CRM_API_KEY` values:

```javascript
function setup() {
  setScriptProperty('CRM_WEBHOOK_URL', 'https://your-backend.com/api/webhooks/google-forms');
  setScriptProperty('CRM_API_KEY', 'gf_whsec_your_actual_secret_here');
  // ...
}
```

3. Select `setup` from the function dropdown.
4. Click **Run**.
5. Authorize the script when prompted (click **Review permissions** → your Google account → **Allow**).

**Option B: Set via Project Settings**

1. Click the **Project Settings** (gear icon) in the left sidebar.
2. Scroll to **Script Properties**.
3. Click **Edit script properties**.
4. Add two properties:
   - `CRM_WEBHOOK_URL` = your webhook URL (e.g. `https://api.adyapancrm.in/api/webhooks/google-forms`)
   - `CRM_API_KEY` = your `GOOGLE_FORMS_WEBHOOK_SECRET` value
5. Click **Save**.

### Optional: Custom field names

If your form uses unusual question titles, you can override the auto-detection:

| Property | Example |
|----------|---------|
| `FIELD_NAME` | `Student Full Name` |
| `FIELD_PHONE` | `WhatsApp Number` |
| `FIELD_EMAIL` | `Email Address` |
| `FIELD_COURSE` | `Which course are you interested in?` |

---

## Step 6: Create the Form Submit Trigger

1. In the left sidebar, click **Triggers** (alarm clock icon).
2. Click **Add Trigger** (bottom right).
3. Configure:
   - **Choose which function to run:** `onFormSubmit`
   - **Choose which deployment should run:** `Head`
   - **Select event source:** `From form`
   - **Select event type:** `On form submit`
4. Click **Save**.
5. Authorize if prompted.

---

## Step 7: Create the Retry Trigger

This trigger periodically retries failed submissions (server was down, network error, etc.):

1. Still in **Triggers**, click **Add Trigger** again.
2. Configure:
   - **Choose which function to run:** `retryFailed`
   - **Choose which deployment should run:** `Head`
   - **Select event source:** `Time-driven**
   - **Select type of time-based trigger:** `Minutes timer`
   - **Select minute interval:** `Every 5 minutes`
3. Click **Save**.

---

## Step 8: Test the Integration

### Quick test with curl

Before testing with a real form, verify the backend is working:

```bash
curl -X POST http://localhost:4000/api/webhooks/google-forms \
  -H "Content-Type: application/json" \
  -d '{
    "apiKey": "your-google-forms-webhook-secret",
    "source": "google_form",
    "formId": "test-form-001",
    "submissionId": "test-submission-001",
    "submittedAt": "2026-11-10T10:30:00Z",
    "lead": {
      "name": "Test Student",
      "email": "test@example.com",
      "phone": "9876543210",
      "course": "Full Stack Development"
    }
  }'
```

Expected response (201):

```json
{
  "success": true,
  "message": "Lead created successfully",
  "leadId": "...",
  "lead": { ... }
}
```

### Live test with the form

1. Open your Google Form's preview (eye icon).
2. Fill in the form with test data.
3. Submit the form.
4. Within a few seconds, check the CRM Leads panel — the lead should appear with source "Google Forms".

### Check the logs

If the lead doesn't appear:

1. Open the Apps Script editor.
2. Click **Executions** (clock icon in left sidebar).
3. Look for the latest `onFormSubmit` execution and check its logs.
4. If it failed, check the error message.

### View failed submissions

Run the `listFailedSubmissions()` function from the Apps Script editor to see any submissions that failed and are queued for retry.

### Retry all failed submissions

If you've fixed a backend issue, run `retryAllFailed()` from the editor to reset all permanently failed submissions.

---

## Troubleshooting

### "CRM_WEBHOOK_URL or CRM_API_KEY not set"

The Script Properties aren't configured. Go back to Step 5.

### "Invalid API secret"

The `CRM_API_KEY` in Script Properties doesn't match the `GOOGLE_FORMS_WEBHOOK_SECRET` in `backend/.env`. Copy the exact value.

### "Phone number is too short"

The form's phone field didn't capture enough digits. Check the field mapping — make sure the question title contains "phone" or "mobile".

### Lead appears but source shows "google_form" instead of "Google Forms"

The frontend maps `google_form` → "Google Forms" automatically. If it shows the raw value, clear your browser cache or check that the frontend was rebuilt.

### Form submissions aren't being received

1. Verify the trigger is installed (Step 6).
2. Check the Apps Script **Executions** log for errors.
3. Make sure the form is linked to a Google Sheet (Step 3) — the retry queue needs it.

---

## Local Development (tunneling)

Google Apps Script can't reach `http://localhost:4000`. For local testing:

1. Use [ngrok](https://ngrok.com) to expose your local backend:
   ```bash
   ngrok http 4000
   ```
2. Use the ngrok URL as the `CRM_WEBHOOK_URL`:
   ```
   https://abc123.ngrok.io/api/webhooks/google-forms
   ```
3. Test with a form submission.
