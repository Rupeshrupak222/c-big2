# Employee Mobile App Integration

## Deployment status

As of June 15, 2026, this repository does not have a verified public CRM backend
deployment. `https://crm.adyapan.com` is not currently resolving, and the
connected Vercel account does not contain a live CRM backend project.

Use these values only for development:

```dart
// Android emulator
const String baseUrl = 'http://10.0.2.2:4000/api';

// Physical device on the same Wi-Fi network
const String baseUrl = 'http://<development-machine-lan-ip>:4000/api';
```

Do not publish a mobile build with either development URL. Set the production
URL through `--dart-define=API_BASE_URL=https://.../api` after the backend is
deployed with HTTPS.

## Authentication

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "employee@example.com",
  "password": "employee-password"
}
```

The response contains `token`, `refreshToken`, `expiresIn`, and:

```json
{
  "user": {
    "id": "crm-user-id",
    "employeeId": "hr-employee-id",
    "employeeCode": "ADP1001",
    "name": "Employee Name",
    "email": "employee@example.com",
    "phone": "919999999999",
    "role": "EMPLOYEE"
  }
}
```

Store access and refresh tokens with `flutter_secure_storage`. Send the access
token on every protected request:

```http
Authorization: Bearer <access-token>
```

Supabase access tokens are short-lived. The mobile data layer must either
refresh the session using the returned refresh token or clear secure storage
and return to login after an HTTP `401`.

## Employee endpoints

```text
GET  /api/hr/employees/me
PUT  /api/hr/employees/me
GET  /api/hr/attendance/me
GET  /api/hr/leaves/me
GET  /api/hr/leaves/balance/me
```

Self-profile updates accept only:

```json
{
  "name": "Employee Name",
  "phone": "919999999999",
  "photoUrl": "https://...",
  "emergencyContactName": "Contact Name",
  "emergencyContactPhone": "919888888888"
}
```

Role, email, department, designation, team lead, joining date, employee code,
and status remain HR-managed fields.

## Attendance

```http
POST /api/hr/attendance/check-in
POST /api/hr/attendance/check-out

{
  "source": "MOBILE",
  "locationLat": 22.5726,
  "locationLng": 88.3639,
  "deviceInfo": "Android 15; Pixel 8"
}
```

The backend derives the employee from the authenticated token. The app must not
send a different employee ID.

## Leave

```http
POST /api/hr/leaves/apply

{
  "leaveType": "SICK",
  "startDate": "2026-06-20",
  "endDate": "2026-06-21",
  "reason": "Medical rest"
}
```

Allowed leave types are `SICK`, `CASUAL`, `PAID`, and `UNPAID`.

## Deferred modules

Payroll, salary slips, and notifications were explicitly excluded from the HR
foundation build. These endpoints are not available yet:

```text
GET /api/hr/payroll/me
GET /api/hr/payroll/:id/salary-slip
GET /api/hr/notifications/me
```

The mobile app should keep those existing screens disabled or show
"Coming soon" until the corresponding backend models and authorization rules
are implemented.

## Firebase

The CRM repository currently uses Supabase Auth and has no Firebase Admin
credentials or token-verification service. Therefore
`POST /api/auth/firebase-login` has not been added. If the employee app uses
Firebase Auth, its Firebase project configuration and the employee app source
are required before implementing a secure token exchange.
