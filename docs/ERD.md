# Entity Relationship Diagram (ERD)

## TZW LTD Fire Extinguisher Management System

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : has
    USERS ||--o{ PASSWORD_RESET_TOKENS : has
    USERS ||--o{ INSPECTIONS : schedules
    USERS ||--o{ INSPECTIONS : conducts
    USERS ||--o{ MAINTENANCE_LOGS : performs
    USERS ||--o{ AUDIT_LOGS : generates
    USERS ||--o{ NOTIFICATIONS : receives

    FIRE_EXTINGUISHERS ||--o{ INSPECTIONS : has
    FIRE_EXTINGUISHERS ||--o{ MAINTENANCE_LOGS : has

    USERS {
        uuid id PK
        string first_name
        string last_name
        string email UK
        string password_hash
        enum role
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    FIRE_EXTINGUISHERS {
        uuid id PK
        string serial_number UK
        string location
        enum type
        enum size
        date installation_date
        date expiry_date
        enum status
        datetime created_at
        datetime updated_at
    }

    INSPECTIONS {
        uuid id PK
        uuid extinguisher_id FK
        uuid scheduled_by_id FK
        uuid conducted_by_id FK
        date scheduled_date
        string scheduled_time
        enum status
        text result_notes
        datetime completed_at
    }

    MAINTENANCE_LOGS {
        uuid id PK
        uuid extinguisher_id FK
        uuid inspector_id FK
        string action_taken
        date maintenance_date
        text issues_identified
        text notes
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        enum type
        string title
        string message
        boolean read
        json metadata
    }

    AUDIT_LOGS {
        uuid id PK
        uuid user_id FK
        string action
        string resource
        string resource_id
        json details
        string ip_address
        datetime created_at
    }
```

## Table Relationships

| Parent | Child | Relationship | On Delete |
|--------|-------|--------------|-----------|
| users | refresh_tokens | 1:N | CASCADE |
| users | password_reset_tokens | 1:N | CASCADE |
| users | inspections (scheduled_by) | 1:N | RESTRICT |
| users | maintenance_logs | 1:N | RESTRICT |
| fire_extinguishers | inspections | 1:N | CASCADE |
| fire_extinguishers | maintenance_logs | 1:N | CASCADE |
| users | audit_logs | 1:N | SET NULL |
| users | notifications | 1:N | SET NULL |

## Indexes

- `users.email` (unique + index)
- `users.role`
- `fire_extinguishers.serial_number` (unique)
- `fire_extinguishers.status`, `expiry_date`, `location`
- `inspections.status`, `scheduled_date`
- `audit_logs.created_at`, `action`

## Constraints

- Email must be unique per user
- Serial number must be unique per extinguisher
- Password stored as bcrypt hash (never plain text)
- Role enum: ADMIN, INSPECTOR, USER
