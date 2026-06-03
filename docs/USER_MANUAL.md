# User Manual — TZW LTD Fire Extinguisher Management System

## Default Accounts (after seed)

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@tzw-ltd.com | Admin@123 |
| Inspector | inspector@tzw-ltd.com | Inspector@123 |
| User | user@tzw-ltd.com | User@123 |

Change these passwords immediately in production.

## Authentication

### Register
`POST /api/users/register` with firstName, lastName, email, password.

### Login
`POST /api/auth/login` → receive `accessToken` and `refreshToken`.

Use header: `Authorization: Bearer <accessToken>` for protected routes.

### Logout (confirmation required)
Before logging out, the API returns **428 Confirmation Required** unless you confirm:

```json
POST /api/auth/logout
{ "confirm": true }
```

Or header: `X-Confirm-Action: true`

Logout is **logged** in the audit trail.

## Roles

- **Admin**: Manage users, settings, reports, delete records
- **Inspector**: Inspections, maintenance logs, register extinguishers
- **User**: View status, schedule inspections, view history

## Fire Extinguishers

- **Register**: `POST /api/extinguishers` (Admin/Inspector)
- **List**: `GET /api/extinguishers`
- **Status**: `GET /api/extinguishers/{id}/status`
- **Delete**: `DELETE /api/extinguishers/{id}` with `{ "confirm": true }` (Admin only)

## Inspections

Schedule: `POST /api/inspections/schedule`

```json
{
  "extinguisherId": "uuid",
  "scheduledDate": "2026-06-15",
  "scheduledTime": "09:00",
  "notifyPersonnel": true
}
```

Complete (Inspector): `PATCH /api/inspections/{id}/complete`

## Maintenance

`POST /api/maintenance` with extinguisherId, actionTaken, maintenanceDate, issuesIdentified, notes.

## Reports

- Inventory: `GET /api/reports/inventory`
- Inspections: `GET /api/reports/inspections`
- Compliance: `GET /api/reports/compliance`
- Maintenance: `GET /api/reports/maintenance`
- Dashboard: `GET /api/reports/dashboard`
- Export: `GET /api/reports/export/inventory?format=pdf` (or csv)

## Notifications

`GET /api/notifications` — view alerts for scheduled inspections and maintenance.

## Password Recovery

1. `POST /api/users/forgot-password` with email
2. Use token from email (dev: returned in response when not production)
3. `POST /api/users/reset-password` with token and newPassword
