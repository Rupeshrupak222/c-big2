# Progress

**What works**
- Express backend running on port 4000
- Next.js frontend running on port 3000
- Production database connected (`crm_prod` on EC2 65.0.18.59:5432)
- Database schema updated: `googleFormId`, `googleSubmissionId`, `formSubmittedAt` on `Lead`, and `GoogleFormsLeadLog` created
- Google Forms & Sheets webhook ingestion endpoint (`POST /api/webhooks/google-forms`)
- Phone normalization (Indian 10-digit format) and email sanitization
- Two-level deduplication: Level 1 (submissionId idempotency) and Level 2 (30-day phone match)
- Automatic employee attribution: detects employee email from Google Sheets and automatically assigns lead to their user ID and team
- Frontend `/leads` & `/admin/leads-panel` renders `google_form` leads with human-readable "Google Forms" badge and sorts unassigned leads first for team assignment
- "Distribute Existing Leads" widget allows Admin to bulk assign unassigned leads to Team Leaders
- Google Sheets 1-Click Sync Apps Script with custom menu `[ 🚀 Adyapan CRM ]` (`scripts/google-sheets/GoogleSheetSync.js`)
- Google Forms auto-trigger Apps Script with exponential backoff (`scripts/google-forms/Code.gs`)
- 30 automated integration unit tests in `backend/tests/google-forms-webhook.test.js` (30/30 passing)
- Code committed to Git (`1af897a`)

**Next steps**
- Deploy changes to EC2 production when ready (`git pull`, `pm2 restart`)
- Share the employee Google Sheets setup guide with sales team members
