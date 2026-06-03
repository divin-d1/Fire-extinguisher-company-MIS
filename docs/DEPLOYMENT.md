# Deployment Guide

## Prerequisites

- Docker & Docker Compose
- Node.js 20+ (local development)
- PostgreSQL client tools (`pg_dump`) for backups

## Quick Start (Docker)

1. Copy environment file:
   ```bash
   cp .env.example .env
   ```

2. Set a strong `JWT_SECRET` in `.env`.

3. Start all services:
   ```bash
   docker compose up --build -d
   ```

4. Run migrations and seed (first time):
   ```bash
   docker compose exec auth-service sh -c "cd /app/database && npx prisma migrate deploy"
   docker compose exec auth-service sh -c "cd /app/database && npx tsx seed.ts"
   ```

5. Access:
   - API Gateway: http://localhost:3000
   - Swagger UI: http://localhost:3000/api-docs
   - Health: http://localhost:3000/health

## Service Ports

| Service | Port |
|---------|------|
| API Gateway | 3000 |
| Auth | 3001 |
| Users | 3002 |
| Extinguishers | 3003 |
| Inspections | 3004 |
| Reports | 3005 |
| Notifications | 3006 |
| PostgreSQL | 5432 |

## Local Development (without Docker)

```bash
npm install
cp .env.example .env
npm run db:generate
npm run db:migrate
npm run db:seed

# Run each service in separate terminals:
npm run dev -w auth-service
npm run dev -w user-service
npm run dev -w extinguisher-service
npm run dev -w inspection-service
npm run dev -w report-service
npm run dev -w notification-service
npm run dev -w api-gateway
```

## Database Backup

```bash
npm run db:export
# or
sh scripts/backup.sh
```

## Production Checklist

- [ ] Change `JWT_SECRET` and database credentials
- [ ] Enable HTTPS/TLS at reverse proxy (nginx)
- [ ] Restrict PostgreSQL port to internal network
- [ ] Configure SMTP for notification emails
- [ ] Set up scheduled backups (`cron` + `scripts/backup.sh`)
- [ ] Monitor audit logs via `/api/users/audit-logs` (Admin)

## Health Checks

```bash
curl http://localhost:3000/health
curl http://localhost:3001/health
```
