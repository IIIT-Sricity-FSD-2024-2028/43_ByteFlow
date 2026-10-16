# Dashboard & Attendance — Core Components for React Conversion

## Sidebars & Headers (All Dashboards)
- Sidebar Navigation — collapsible, role-based menu items, active state, nested routes
- Top Header — logo, global search, notification bell, user avatar dropdown
- Breadcrumb Navigation — dynamic route-based trail

## Auth & Navigation Buttons
- Clock In Button — worker only, geolocation capture, photo capture, offline queue
- Clock Out Button — worker only, geolocation capture, photo capture
- Logout Button — all roles, confirmation dialog, session cleanup
- Navigation Menu Buttons — sidebar links, header links, mobile drawer triggers

## Input Forms — Farm Admin
- Farm Details Form — name, address, timezone, currency, contact info, logo upload
- Field/Plot Form — name, area (acres), crop type, soil type, irrigation type, boundary map
- Worker Management Form — name, phone, email, role, wage rate, shift template, documents (ID, bank)
- Task Assignment Form — title, field, assignee(s), start/end date, priority, instructions, attachments
- Inventory Form — item name, category, unit, current stock, reorder level, supplier, unit cost
- Expense Form — category, amount, date, field, payment mode, receipt upload, description
- Harvest Record Form — crop, field, harvest date, quantity, grade, buyer, price per unit, total

## Input Forms — Supervisor
- Daily Attendance Form — worker, date, status (present/absent/late), check-in/out time, location, notes
- Task Progress Form — task, status (todo/in-progress/done), completion %, issues/blockers, photo evidence
- Field Inspection Form — field, crop health rating, pests/diseases observed, irrigation status, recommendations
- Worker Feedback Form — worker, rating (1-5), comments, date, shift context
- Material Request Form — item, quantity, purpose, urgency (low/medium/high), approval status

## Input Forms — Accountant / Finance Admin
- Payroll Run Form — period, worker list (auto-populated), regular hours, overtime hours, deductions, net pay
- Expense Approval Form — expense ID, current status, reviewer comments, approved amount, approval action
- Invoice Form — buyer, line items (description, qty, rate), tax %, due date, payment terms, notes
- Payment Received Form — invoice reference, amount received, date, mode (cash/bank/upi), reference #, notes
- Financial Report Filter Form — date range, report type (P&L/cash flow/expenses), group by (field/crop/worker), export format