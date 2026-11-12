# Active context

**Current focus**:
Automating real-time lead capture from Google Forms directly to Adyapan CRM with instant manager triage and team assignment.

**In progress**:
- [x] Backend webhook endpoint `POST /api/webhooks/google-forms`
- [x] Dual-level deduplication (Google response ID idempotency + 30-day phone duplicate check)
- [x] Audit & retry tracking model `GoogleFormsLeadLog`
- [x] SQL migration schema in `backend/database/supabase/add-google-forms-lead-fields.sql`
- [x] Synchronization of root and backend `schema.prisma`
- [x] Production-ready Google Apps Script in `scripts/google-apps-script-crm-sync.js`
- [x] Comprehensive unit test suite in `backend/tests/google-forms-integration.test.js` (8/8 passing)
- [x] Integration documentation in `docs/GOOGLE_FORMS_INTEGRATION_GUIDE.md`

**Decisions (recent)**:
- Incoming Google Forms leads are saved with `source: 'google_form'`, `status: 'NEW'`, and `assignedToId: null` so managers immediately see unassigned leads for allocation.
- Authentication uses constant-time API key verification (`GOOGLE_FORMS_WEBHOOK_SECRET`) to protect against timing attacks.

**Open questions**:
- Production webhook URL domain to be configured in Google Forms script properties by the deployment team.
