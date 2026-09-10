# Security

This document summarizes the security hardening applied to the CRM and the
checklist your deployer should run before/at deploy time.

## Hardening applied (backend/server.js)

- **Path traversal protection** on the `/uploads` static file handler. Request
  paths are URL-decoded, resolved to an absolute path, and rejected unless they
  stay inside the `uploads/` root. Served files include `X-Content-Type-Options: nosniff`.
- **Avatar upload extension whitelist.** The stored filename uses a sanitized
  actor id and an extension restricted to `jpg, jpeg, png, webp, gif`
  (user-supplied extension is ignored).
- **Invoice PDF IDOR fix.** `GET /api/operations/invoice-pdf` now requires
  authentication and an allowed role, closing an unauthenticated PII disclosure
  via enrollment id.
- **Onboarding mass-assignment fix.** `PATCH /api/hr/onboarding/:id` now
  whitelists updatable fields instead of spreading the request body, so
  protected columns (id, created_at, ...) cannot be overwritten.
- **CORS configuration.** Origins are read from `CORS_ALLOWED_ORIGINS`
  (falling back to `CORS_ORIGIN`). No wildcard is used in production.
- **Security response headers** added to JSON responses: `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy` (plus HSTS / XSS / Permissions-Policy in
  `addSecurityHeaders`). The certificate PDF preview endpoint intentionally
  relaxes framing via a scoped `Content-Security-Policy: frame-ancestors`.

Existing protections that were reviewed and left in place: parameterized SQL
(no injection), request body size limits, input sanitization, and login
lockout (5 attempts / 3 minutes).

## Pre-deploy checklist

1. Confirm no real `.env` is committed: `git log --all --full-history -- **/.env`
   should return nothing.
2. Set `CORS_ALLOWED_ORIGINS` to the exact frontend domain(s), no trailing slash,
   no `*`.
3. Set a random `JWT_SECRET` (32+ chars): `openssl rand -base64 48`.
4. Ensure HTTPS terminates at nginx; verify HSTS header is present on responses.
5. Keep Redis bound to `127.0.0.1` (or a private subnet), never public.

## Rotate these secrets before go-live

Any secret that was ever shared (chat, ticket, screenshot, working tree) must be
rotated:

- `DATABASE_URL` password — `ALTER USER crm_user WITH PASSWORD '...';`
- `JWT_SECRET`
- `SUPABASE_SERVICE_ROLE_KEY` (if Supabase is still referenced anywhere)
- `FIREBASE_PRIVATE_KEY` — regenerate the service account key in Firebase
- `SMTP_PASS` — use/rotate an app password
- `CASHFREE_SECRET_KEY`, `CASHFREE_WEBHOOK_SECRET`
- `HRMS_SYNC_API_KEY`, `HRMS_WEBHOOK_SECRET`

## Known limitations (not changed — would alter behavior)

These were intentionally left as-is to honor the "no logic change" constraint.
Track them as follow-ups:

- JWT access tokens use a 24h expiry (no refresh-token rotation).
- Login lockout state is in-memory (per worker/process), not shared via Redis.
- The rate limiter is not distributed across processes unless `REDIS_URL` is set.
- A TECH-role DB-bypass fallback exists in the auth path.
