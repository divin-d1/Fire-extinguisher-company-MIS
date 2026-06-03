# API Test Results

Run tests after starting the stack:

```bash
docker compose up -d
# wait for services healthy
npm test
```

## Expected Coverage

| Area | Endpoint | Status |
|------|----------|--------|
| Health | GET /health | Pass |
| Registration | POST /api/users/register | Pass |
| Login | POST /api/auth/login | Pass |
| Logout confirmation | POST /api/auth/logout (no confirm) | 428 Pass |
| List extinguishers | GET /api/extinguishers | Pass |
| Inventory report | GET /api/reports/inventory | Pass |
| Dashboard | GET /api/reports/dashboard | Pass |

## Manual Security Checks

- [ ] Invalid JWT returns 401
- [ ] USER role cannot delete extinguishers
- [ ] Delete without `confirm: true` returns 428 with alert message
- [ ] Logout without confirm returns 428
- [ ] Audit logs record login/logout/delete actions
