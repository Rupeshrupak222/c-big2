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

Additional hardening in this branch:

- **Auth fails closed.** The TECH/TECH_LEAD auth path no longer trusts JWT claims
  when the database lookup fails. The account must exist and be `isActive` in the
  DB; a DB outage returns 503 instead of granting token-only access.
- **Error responses are generic in production.** `sendError` and `sendJson` scrub
  raw error text from 5xx responses in production (logged server-side only), so
  internal/DB details are never leaked to clients. Intentional 4xx messages still
  pass through.
- **Secrets removed from version control.** All one-off maintenance/seed scripts
  that contained plaintext employee passwords and PII were untracked from git
  (`git rm --cached`) and remain gitignored. They stay on disk locally only.
- **Dependency upgrades.** `multer` upgraded 1.4.5-lts → 2.x (fixes multiple DoS
  CVEs in the 1.x line). The upload API we use (`memoryStorage` + `.single()`) is
  unchanged.
- **Spreadsheet parsing hardened.** The attendance/lead xlsx import caps rows and
  disables formula/HTML/external-link parsing to reduce DoS and cell-injection
  surface.

Existing protections that were reviewed and left in place: parameterized SQL
(no injection), request body size limits, input sanitization, login lockout
(5 attempts / 3 minutes) plus IP rate limiting (Redis-backed when `REDIS_URL`
is set), full security headers via `addSecurityHeaders` (HSTS, CSP, X-Frame,
nosniff, Referrer-Policy, Permissions-Policy), and single-active-session
enforcement.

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

## Operational requirements for full protection

- **Run behind nginx only.** The client IP for rate limiting is taken from the
  first `X-Forwarded-For` hop. Ensure the app is only reachable via the trusted
  nginx proxy (not exposed directly), so `X-Forwarded-For` cannot be spoofed.
- **Set `REDIS_URL` if you scale out.** The backend currently runs single-process
  (`ecosystem.config.js` `instances: 1`, fork mode), so in-memory login lockout
  and rate limiting are fully effective. If you switch PM2 to cluster mode, set
  `REDIS_URL` so lockout/rate-limit state is shared across workers.
- **Session enforcement requires `NODE_ENV=production`.** Single-active-session is
  only enforced in production; keep the env set.

## Known / accepted risks (low, monitored)

- JWT access tokens use a 24h expiry (no refresh-token rotation). Acceptable for
  this app's session model; rotate `JWT_SECRET` to invalidate all tokens if needed.
- `xlsx@0.18.5` (SheetJS) is the latest on the npm registry and has historical
  advisories fixed only on the vendor CDN. Exposure is limited to authenticated
  ADMIN/HR upload endpoints, and parsing is hardened (row cap, formulas disabled).
  Consider moving to the SheetJS CDN build in a future maintenance window.
