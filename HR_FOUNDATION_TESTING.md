# HR Foundation Testing

## Automated checks

Run from the repository root:

```powershell
npm.cmd exec prisma validate
npm.cmd run test:hr
npm.cmd run test:security
npm.cmd run hr:foundation:check
npm.cmd run build
```

The database smoke check uses the configured Supabase PostgreSQL connection and
verifies employee, attendance, leave, balance, dashboard, and monthly-report
queries.

## Dashboard checks

Start the application:

```powershell
npm.cmd run dev
```

Sign in with an existing Admin or HR account and verify:

1. `/admin/hr/dashboard` shows employee, attendance, and leave metrics.
2. `/admin/hr/employees` supports view, create, edit, and deactivate.
3. `/admin/hr/attendance` supports check-in/check-out and daily filtering.
4. `/admin/hr/leaves` supports apply, approve, and reject.
5. `/admin/hr/reports` shows the monthly attendance report and chart.

Also sign in as a team lead and employee to confirm team-only and self-only
visibility.

## API smoke checks

Use a valid Supabase access token:

```powershell
$headers = @{ Authorization = "Bearer $env:SUPABASE_ACCESS_TOKEN" }
Invoke-RestMethod http://localhost:4000/api/hr/dashboard -Headers $headers
Invoke-RestMethod http://localhost:4000/api/hr/employees -Headers $headers
Invoke-RestMethod http://localhost:4000/api/hr/attendance/today -Headers $headers
Invoke-RestMethod http://localhost:4000/api/hr/leaves -Headers $headers
```

An unauthenticated request to an HR endpoint must return HTTP `401`.
