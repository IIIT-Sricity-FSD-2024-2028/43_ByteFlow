# Common Components Between User Roles

## Shared by ALL Roles (Universal)

- Sidebar Navigation — role-filtered menu items, collapsible, active state
- Top Header — logo, global search, notification bell, user avatar dropdown
- User Menu / Avatar Dropdown — profile, settings, theme, language, logout
- Login / Logout — auth flow, session management, redirect
- Modal / Dialog System — confirm, form, alert, sizes, stackable
- Toast / Snackbar Notifications — success, error, warning, info, actionable
- Loading Spinners / Skeletons — inline, overlay, page-level
- Form Validation — required, pattern, min/max, server errors, inline messages
- Date Range Picker — presets (7d, 30d, custom), apply/clear
- Export Button — CSV, PDF, Excel, field selection
- Search / Filter Bar — keyword, multi-select filters, saved views
- Pagination — page numbers, page size, total count
- Breadcrumb Navigation — dynamic route trail
- Help / Support Link — docs, contact, version, changelog
- Profile / Settings Page — name, phone, email, password, 2FA, preferences
- Notification Center — list, mark read, filter by type, empty state

---

## Farmer ↔ Supervisor

- Task Board / Assignment List — farmer creates, supervisor updates progress
- Field / Plot Details — both view/edit: crop, area, irrigation, soil, boundary
- Worker Roster — farmer hires/manages, supervisor marks daily attendance
- Material Inventory — farmer stocks/purchases, supervisor requests/consumes
- Harvest Records — farmer records yield, supervisor verifies quality
- Task Comments / Thread — farmer instructs, supervisor reports issues
- Photo Evidence Upload — both attach images (tasks, inspections, harvest)
- Offline Queue / Sync Indicator — both work in field with spotty connectivity
- Shift Template Manager — farmer defines, supervisor assigns to workers

---

## Farmer ↔ Worker

- My Tasks List — farmer assigns, worker views "my tasks" with status
- Task Detail View — title, field, instructions, due date, attachments
- Task Status Update — worker taps: Start / Pause / Complete
- Notifications — both receive: new task, schedule change, reminders
- Profile / Settings — name, phone, language, theme, password, avatar
- Help / FAQ / Contact Support
- Logout Button
- Language Selector — multi-language UI (farmer configures default, worker overrides)

---

## Supervisor ↔ Verification Admin (Accountant / Finance)

- Worker Attendance Records — supervisor logs daily in/out, verification admin computes payroll
- Worker Hours Summary — regular, overtime, doubletime by period
- Expense Workflow — supervisor submits with receipt, verification admin approves/rejects
- Payroll Run Preview — verification admin generates, supervisor reviews for accuracy
- Expense Approval Queue — pending, approved, rejected with comments
- Reports & Exports — attendance, hours, expenses, costs (both generate/download)
- Date Range Filters — payroll period, attendance month, custom
- Audit Trail — who logged/approved/rejected, timestamp, IP
- Notifications — approval requests, discrepancies, missing receipts
- Bank / Payment Details — supervisor collects, verification admin uses for payout

---

## Technical Admin ↔ Operations Admin

- User Management — technical admin: roles/permissions/SSO; operations admin: farm access/invites
- Role / Permission Matrix — technical admin defines, operations admin assigns per farm
- System Settings — timezone, currency, date format, number format (both configure)
- Integration Panel — technical admin connects APIs (payroll, HRIS, weather); operations admin monitors status
- Notification Templates — email/SMS/in-app: both edit content, variables, triggers
- Feature Flags — technical admin rolls out; operations admin toggles per farm/region
- Audit Logs — technical admin: full system; operations admin: farm-scoped
- API Keys / Webhooks — technical admin creates; operations admin views usage
- Theme / Branding — technical admin: global; operations admin: farm-level override
- License / Usage Dashboard — technical admin: org-wide; operations admin: farm seats

---

## Farmer ↔ Verification Admin (Accountant)

- Expense Records — farmer incurs, verification admin reconciles
- Harvest Sales / Invoices — farmer records buyer/sale, verification admin books revenue
- Financial Reports — both view P&L, cash flow, cost per acre
- Export / Download — CSV, PDF for tax, audit, loans

---

## Supervisor ↔ Operations Admin

- Farm-Level Settings — operations admin configures, supervisor operates within
- Worker Assignments — operations admin defines roles/shifts, supervisor schedules daily
- Field Boundaries / Zones — operations admin sets up, supervisor uses for tasks
- Compliance Checklists — operations admin creates, supervisor completes

---

## Worker ↔ Verification Admin (rare direct overlap)

- Payslip View — worker sees own; verification admin generates all
- Tax / Deduction Details — worker views own; verification admin manages rules
- Payment History — worker downloads own; verification admin exports all

---

## Technical Admin ↔ All Other Roles (indirect)

- Authentication / SSO Config — technical admin sets up, all roles use
- Permission Definitions — technical admin creates, all roles inherit
- System Health / Status Page — technical admin monitors, all roles see banner
- Maintenance Mode Banner — technical admin enables, all roles see

---
