# Activity 1 — Requirements Analysis and Design

## Microservices

| Service | Port | Responsibility |
|---------|------|----------------|
| API Gateway | 3000 | Routing, unified Swagger |
| Authentication | 3001 | JWT login/logout/refresh/validate |
| User Management | 3002 | Registration, profiles, RBAC, password recovery |
| Fire Extinguisher | 3003 | CRUD, status |
| Inspection & Maintenance | 3004 | Scheduling, completion, maintenance logs |
| Reporting | 3005 | Real-time reports, PDF/CSV export |
| Notification | 3006 | Personnel alerts |

## API Documentation

- Unified OpenAPI: `services/gateway/openapi.yaml`
- Per-service specs in each `services/*/openapi.yaml`
- Live Swagger: http://localhost:3000/api-docs

## Database Design

See [ERD.md](./ERD.md) and `database/prisma/schema.prisma`.

## UI Mockups

See [UI_MOCKUPS.md](./UI_MOCKUPS.md) for screen specifications (Figma-ready).

## Cross-Cutting Concerns

1. **Validation** — Zod schemas on all write endpoints
2. **Audit logging** — `audit_logs` table + Admin API
3. **Confirmation alerts** — HTTP 428 before logout/delete
4. **Security** — bcrypt passwords, JWT, RBAC
