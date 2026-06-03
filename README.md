# TZW LTD — Fire Extinguisher Management System

RESTful microservices backend for managing fire extinguishers, inspections, maintenance, compliance, and real-time reporting.

## Architecture

```
                    ┌─────────────────┐
                    │   API Gateway   │ :3000
                    └────────┬────────┘
         ┌──────────┼──────────┼──────────┬──────────────┐
         ▼          ▼          ▼          ▼              ▼
    Auth:3001  Users:3002  Ext:3003  Insp:3004    Reports:3005
                                                    Notif:3006
                              │
                              ▼
                        PostgreSQL
```

## Microservices

| Service | Responsibility |
|---------|----------------|
| **Auth** | Login, logout, JWT refresh, token validation |
| **Users** | Registration, profiles, password recovery, RBAC, audit logs |
| **Extinguishers** | CRUD, status & compliance per unit |
| **Inspections** | Schedule inspections, complete inspections, maintenance logs |
| **Reports** | Inventory, inspection, compliance, maintenance reports + PDF/CSV export |
| **Notifications** | Alert personnel on scheduled inspections and maintenance |
| **Gateway** | Single entry point, unified Swagger |

## Key Features

- **Input validation** (Zod) on all write endpoints
- **Audit logging** for login, logout, CRUD, exports
- **Confirmation required** (HTTP 428) before logout and delete operations
- **JWT + RBAC** (Admin, Inspector, User)
- **bcrypt** password hashing
- **OpenAPI/Swagger** at `/api-docs`

## Quick Start

```bash
cp .env.example .env
docker compose up --build -d
```

Swagger: http://localhost:3000/api-docs

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full instructions.

## Documentation

- [ERD](docs/ERD.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [User Manual](docs/USER_MANUAL.md)
- [UI Mockup Specs](docs/UI_MOCKUPS.md)
- [OpenAPI (Gateway)](services/gateway/openapi.yaml)

## Test Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@tzw-ltd.com | Admin@123 |
| Inspector | inspector@tzw-ltd.com | Inspector@123 |
| User | user@tzw-ltd.com | User@123 |

## License

Proprietary — TZW LTD
