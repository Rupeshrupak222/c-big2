# HRMS Sync API Documentation

CRM (AdyapanCRM) exposes API endpoints for `hrms.adyapan.com` to pull employee data, and pushes webhook notifications when employee data changes.

## Authentication

All endpoints require the `X-HRMS-API-KEY` header with the shared secret.

```
X-HRMS-API-KEY: your-shared-api-key
```

## Environment Variables (CRM Backend)

```env
# API Key for HRMS to authenticate when pulling data
HRMS_SYNC_API_KEY=your-strong-random-key

# Webhook URL — CRM pushes employee changes to HRMS
HRMS_WEBHOOK_URL=https://hrms.adyapan.com/api/sync/employee

# Shared secret for HMAC-SHA256 webhook signature
HRMS_WEBHOOK_SECRET=your-webhook-secret
```

---

## Pull API Endpoints (HRMS calls CRM)

### 1. GET /api/hrms-sync/employees

Returns all employees with full details, profiles, and documents.

**Query Parameters:**
- `updatedSince` (optional): ISO date string — only return employees updated after this date (for incremental sync)
- `includeInactive` (optional): `true` to include deactivated employees

**Response:**
```json
{
  "success": true,
  "syncedAt": "2026-08-20T10:00:00.000Z",
  "count": 25,
  "employees": [
    {
      "id": "...",
      "name": "John Doe",
      "email": "john@adyapan.com",
      "mobile": "9876543210",
      "employeeId": "EMP001",
      "designation": "Sales Executive",
      "role": "SALES_MEMBER",
      "isActive": true,
      "teamName": "Alpha Team",
      "reportingManager": "Team Leader Name",
      "department": "Sales",
      "dateOfBirth": "1995-05-15",
      "gender": "Male",
      "address": "...",
      "employmentType": "FULL_TIME",
      "baseSalary": 25000,
      "bankName": "HDFC",
      "bankAccountNumber": "...",
      "panNumber": "...",
      "documents": [
        {
          "id": "...",
          "name": "Aadhaar Card",
          "documentType": "ID_PROOF",
          "fileUrl": "/uploads/docs/...",
          "status": "ACTIVE"
        }
      ],
      "recentAttendance": [
        {
          "date": "2026-08-19",
          "status": "PRESENT",
          "checkIn": "09:15",
          "checkOut": "18:30",
          "workMinutes": 555
        }
      ]
    }
  ]
}
```

### 2. GET /api/hrms-sync/employees/:id

Returns full details for a single employee.

### 3. GET /api/hrms-sync/documents

Returns all employee documents.

**Query Parameters:**
- `employeeId` (optional): Filter documents for a specific employee

### 4. GET /api/hrms-sync/attendance

Returns attendance records.

**Query Parameters:**
- `from` (optional): Start date (YYYY-MM-DD)
- `to` (optional): End date (YYYY-MM-DD)
- `employeeId` (optional): Filter for specific employee

---

## Webhook Notifications (CRM pushes to HRMS)

When employees are created, updated, or deactivated in CRM, a webhook is automatically sent to `HRMS_WEBHOOK_URL`.

### Webhook Payload

```json
{
  "event": "employee.created",
  "timestamp": "2026-08-20T10:00:00.000Z",
  "data": {
    "id": "...",
    "name": "...",
    "email": "...",
    // ... full employee object (same as API response)
  }
}
```

### Events:
- `employee.created` — New employee added
- `employee.updated` — Employee details modified
- `employee.deactivated` — Employee deactivated

### Webhook Security (HMAC Signature)

Each webhook request includes:
- `X-Webhook-Signature`: HMAC-SHA256 of the request body using `HRMS_WEBHOOK_SECRET`
- `X-Webhook-Timestamp`: ISO timestamp of when webhook was sent
- `X-Webhook-Event`: Event type

**Verification on HRMS side:**
```javascript
const crypto = require('crypto')

function verifyWebhookSignature(body, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex')
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  )
}
```

---

## HRMS Side Implementation Guide

On `hrms.adyapan.com`, you need:

1. **Receive Webhook** — `POST /api/sync/employee` endpoint that verifies signature and upserts employee data
2. **Initial Sync** — Call `GET /api/hrms-sync/employees` on first setup to pull all existing data
3. **Incremental Sync** — Periodically call with `?updatedSince=<last_sync_time>` as a safety net
4. **Document Access** — Documents are served at the CRM backend URL (prepend your CRM backend domain to `fileUrl`)

---

## Quick Start

1. Generate API keys:
   ```bash
   # Generate HRMS_SYNC_API_KEY
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   
   # Generate HRMS_WEBHOOK_SECRET  
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

2. Add to CRM backend `.env`:
   ```env
   HRMS_SYNC_API_KEY=<generated-key>
   HRMS_WEBHOOK_URL=https://hrms.adyapan.com/api/sync/employee
   HRMS_WEBHOOK_SECRET=<generated-secret>
   ```

3. Add same keys to HRMS `.env`:
   ```env
   CRM_SYNC_API_KEY=<same-generated-key>
   CRM_WEBHOOK_SECRET=<same-generated-secret>
   CRM_BACKEND_URL=https://your-crm-backend.com
   ```

4. Restart CRM backend. Done!
