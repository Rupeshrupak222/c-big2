# Progress

**What works**
- Express backend running on port 4000
- Next.js frontend running on port 3000
- Google Forms webhook ingestion endpoint (`POST /api/webhooks/google-forms`)
- Phone normalization (Indian 10-digit format) and email sanitization
- Two-level deduplication: Level 1 (submissionId idempotency) and Level 2 (30-day phone match)
- Google Apps Script with exponential backoff and dual-mode trigger support (Google Form & Google Sheet)
- Frontend `/leads` dashboard renders `google_form` leads with human-readable "Google Forms" badge and sorts unassigned leads first for team assignment
- Unit tests for Google Forms ingestion (`backend/tests/google-forms-integration.test.js`) 8/8 passing

**Not started / backlog**
- Deployment of Google Apps Script to live Google Forms / Sheets
- Application of SQL migration `add-google-forms-lead-fields.sql` on live Supabase production DB

**Known issues**
- None in the Google Forms pipeline.
