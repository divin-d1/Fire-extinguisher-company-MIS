# UI Mockup Specifications

> Backend-only delivery. These specifications describe screens for Figma or frontend implementation.

## 1. User Registration Form

- Fields: First Name, Last Name, Email, Password (with strength indicator)
- Validation messages inline
- Submit → success toast + redirect to login

## 2. Login Form

- Email, Password, Remember me
- Link: Forgot password
- On success → Dashboard

## 3. Dashboard

- KPI cards: Total extinguishers, Pending inspections, Overdue, Compliance %
- Quick actions: Schedule inspection, View reports
- Recent notifications panel
- Role-based menu (Admin sees user management)

## 4. Fire Extinguisher Management

- Table: Serial, Location, Type, Size, Status, Expiry
- Filters: Status, Type, Location search
- Actions: Add, Edit, View status, Delete (with confirmation modal)
- Delete modal text: *"Are you sure? This will be logged."* → sends `confirm: true`

## 5. Inspection Scheduling

- Dropdown: Select extinguisher
- Date picker, Time picker
- Checkbox: Notify personnel
- Calendar view of scheduled inspections

## 6. Reports Pages

- Tabs: Inventory | Inspections | Compliance | Maintenance
- Export buttons: PDF, CSV
- Charts: inventory trend, compliance gauge

## 7. Logout Confirmation

- Modal: *"You are about to log out. Continue?"*
- On confirm → API call with `confirm: true`

## Color Palette (suggested)

- Primary: #C62828 (fire safety red)
- Secondary: #1565C0
- Background: #F5F5F5
- Success: #2E7D32
- Warning: #F57C00
