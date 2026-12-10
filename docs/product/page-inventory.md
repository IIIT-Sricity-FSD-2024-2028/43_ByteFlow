# FarmOps page and interface inventory

## Approved coverage changes

This inventory specifies functional coverage only. Historical routes and component names below document the reference application. Future destinations, navigation structure and visual design await a separate stage. [Approved decisions](decision-register.md)

Area | Required coverage in the target
---|---
Access | Existing landing entry points, public registration for Farmer, Supervisor and Worker, shared credentials, recovery and revoked-session handling
Staff | One portal with role-specific dashboards, navigation and permissions for Verification Admin, Operations Admin, Technical Admin, Customer Support Agent and Super Admin. Super Admin provisions staff and manages support. Retire generic and numbered admin entry points and privileges
Subscription | Mandatory onboarding and accepted agreement, provisional terms, demo-only mock, success receipt, failed and cancelled attempts, transaction references and safe retry
Employment | Multiple invitations, active-employer conflict, end history, employment-specific attendance, leave, tasks and outstanding wages. Preserve former employer settlement access within scope
Planning | Ranked crops, reasons, missing data and warnings, farmer selection and supervisor review. Retain plot, assessment and reference information
Weather | Forecast age and coverage, uncertainty, conflict explanation, supervisor proposal, farmer review, accepted version and prior actuals
Work and alerts | Manual assignments, upcoming and overdue reminders, stock alerts, deduplication and links to authorized records
Finance | One authoritative breakdown, historical slips, adjustments, source-linked expenses and historical yield reports
Support | Customer thread, Customer Support Agent cases, Operations Admin escalations and Super Admin management. Keep private staff notes restricted

Retired role routes in the index are migration evidence. Redirects must respect current authorization. [Responsibility transfer](user-roles-and-permissions.md#retirement-and-responsibility-transfer)

## Historical coverage and review notes

The existing landing page supplies entry to /login and /register. The following groups describe responsibilities for the application behind it. Each group may span routes, tabs or dialogs. The final index preserves current direct links and redirects for compatibility testing. [Role journeys](user-roles-and-permissions.md) · [Workflow checks](business-workflows.md)

## Reference interfaces and proposed checks

Area | Existing entry points and tasks | State or handoff to retain or complete
---|---|---
Access | Unified login, privileged logins, role selection, registration, recovery/reset, change password and profile | Return to role home, preserve intended authorized destination, recover from expiry and role mismatch
Farmer start | Dashboard, complete profile, settings and farm location | Explain current prerequisite, denied location, unsaved changes and retry. Settings mounts PlotsSoilCard for plots and soil history
Supervision | Find supervisors, subscription selection, my plans, payment, proof inbox | Distance, availability, capacity, plan terms, request history, corrections, expiry, pending review, rejected proof and retry
Supervisor start | Dashboard, home, settings, verification, plans, farmer details, schedule | Private uploads, version, outstanding information, location confirmation, availability, assignments and decisions
Verification | Verification console queue, dossier, checks, notes and history | Claim conflict, release, blockers, expiring document, rejection, resubmission and audit
Crops | Crops overview, timeline, crop-plan list, wizard, edit and farmer/supervisor detail | Show assessment inputs, source quality, exceptions, proposed versus accepted timeline, change reasons, progress and harvest history
Workforce | Workers hub, add and detail, find farmer, requests, dashboard | Distinguish invitation sender, active farms, primary link, offered rate, decline, cancellation and exit
Execution | Worker schedule and task detail, farmer workers task tab, announcements, review and tips | Expiring response, lost claim, location denied, blocked work, send-back, review and deadline
Time | Worker attendance and leave, farmer worker tabs, supervisor attendance | Check-in and check-out decisions, location evidence, leave dates and rejection recovery
Pay | Farmer wages, worker wages, supervisor worker wages, pay calculation and payslip | Eligible periods, formula, rate override, tips, pending versus paid, cancellation and duplicate protection
Visits | Farmer inspections, supervisor inspections, schedule and farmer detail | Remaining monthly allowance, request, response, linked task, completion, report and rating
Communication | Both chat areas, notification menu, reports and warnings | Unread indicators, deep links, read status, loss of eligibility and reconnect
Issues | Farmer complaints, worker list/new, supervisor issues/report and escalation handling | Task context, attachment, responsible party, fix, confirmation, reopen and escalation history
Resources | Inventory, add/edit, fertilizers, pesticides and catalogue search | Units, low stock, source of product data, failed lookup and scoped editing
Weather | Farm settings, warning list, details, take action and supervisor weather alerts | Location, observation time, unavailable feed, supervisor warning and farmer acknowledgment
Finance and analytics | Finance, transaction detail and exports, farmer and supervisor analytics | Explicit farm and reporting period, source records, missing data, zero denominator and reconciled totals
Ratings | Three participant rating pages and admin configuration | Eligible event, evaluated party, prior submission, profile, penalties and configuration history
Help | Three role-specific help areas with create, list, ticket detail, knowledge search and article | Thread, attachments, requested information, reopen window, confirmation and feedback
Care | Agent dashboard, queues, ticket detail, knowledge and profile | Assignment, transfer, private note, reply, SLA status and resolution
Support management | Ticket oversight, agents, categories, SLA, analytics and knowledge management | Published visibility, active agents, policy validation and history
Governance | Shared admin dashboards, accounts, users, permissions, audit, escalations, payment records and transaction detail | Effective versus configured rights, expired override, disabled account and protected decision
Operations | Operations console with farms, requests, work, visits, issues, reports, incidents, errors and alerts | Ownership, status history, notes and resolution
Technical | Technical console with health, API metrics, configuration, logs and error investigation | Freshness, restricted details, failed probes and disposition

## Navigation findings

The old root redirects to /getting-started. A wildcard renders Placeholder. Public routes precede protected children. /admin-role-select appears in both route lists. The legacy login aliases /select-role, /global, /login/all, /login/farmer, /login/worker, /login/supervisor, /farmer-login, /worker-login and /supervisor-login redirect to /login. Test redirects with direct navigation and refresh. The farmer tasks and attendance links resolve to worker hub query tabs. The supervisor discovery alias redirects to its dashboard. [Public routes](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx) · [Profile integration](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/pages/ProfileSettingFarmer/ProfileSettingFarmer.jsx)

For each protected view specify loading, empty, invalid input, permission loss, recoverable network failure, stale record and success. Preserve in-progress input after validation errors. Restore focus after dialogs and expose timers and approval results to assistive technology. These are proposed acceptance requirements.

The index expands customer support paths across three roles. It counts route declarations, including duplicates and redirects. The JSX identifies the current guard or target. A declared path alone gives no guarantee of a successful service call.

## Historical React route declarations

### admin

URL | Route element or redirect
---|---
[/admin/super](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L35) | `guard(SUPER_ADMIN, <SuperAdminDashboard />)`
[/admin/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L36) | `guard(SUPER_ADMIN, <SuperAdminDashboard />)`
[/admin/super/accounts](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L37) | `guard(SUPER_ADMIN, <SuperAdminAccounts />)`
[/admin/super/users](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L38) | `guard(SUPER_ADMIN, <SuperAdminUsers />)`
[/admin/super/permissions](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L39) | `guard(SUPER_ADMIN, <SuperAdminPermissions />)`
[/admin/super/audit](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L40) | `guard(SUPER_ADMIN, <SuperAdminAudit />)`
[/admin/super/escalations](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L41) | `guard(SUPER_ADMIN, <SuperAdminEscalations />)`
[/admin/super/payment-records](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L42) | `guard(SUPER_ADMIN, <SuperAdminPaymentRecords />)`
[/admin/super/transaction-details](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L43) | `guard(SUPER_ADMIN, <SuperAdminTransactionDetails />)`
[/admin/super/ratings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L44) | `guard(SUPER_ADMIN, <RatingConfiguration />)`
[/admin/users](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L45) | `guard(SUPER_ADMIN, <UserManagement />)`
[/admin/management](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L46) | `guard(SUPER_ADMIN, <UserManagement />)`
[/admin/roles-permissions](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L47) | `guard(SUPER_ADMIN, <RolesPermissions />)`
[/admin/audit-logs](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L48) | `guard(SUPER_ADMIN, <AuditLogs />)`
[/admin-role-select](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L49) | `guard(SUPER_ADMIN, <AdminRoleSelectPage />)`
[/landing](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L50) | `<LandingPage />`
[/operations/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L52) | `guard(OPS, <OperationsAdminDashboard />)`
[/technical/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L53) | `guard(TECH, <TechnicalAdminDashboard />)`
[/verification/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L54) | `guard(VERIFY, <VerificationAdminDashboard />)`
[/admin3/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L55) | `guard([ROLES.ADMIN_3, ...ADMIN_ROLES, ROLES.SUPERUSER], <Admin3Dashboard />)`
[/ops/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L60) | `guard(OPS, <OperationsAdminDashboard />)`
[/tech/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L61) | `guard(TECH, <TechnicalAdminDashboard />)`
[/admin/operations](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L62) | `guard(OPS, <OperationsAdminDashboard />)`
[/admin/technical](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L63) | `guard(TECH, <TechnicalAdminDashboard />)`
[/admin/verification](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L64) | `guard(VERIFY, <VerificationAdminDashboard />)`
[/admin/admin3](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx#L65) | `guard([ROLES.ADMIN_3, ...ADMIN_ROLES, ROLES.SUPERUSER], <Admin3Dashboard />)`

### care

URL | Route element or redirect
---|---
[/care/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/care.routes.jsx#L17) | `guard(<AgentDashboard />)`
[/care/tickets](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/care.routes.jsx#L18) | `guard(<AgentTicketQueue scope="mine" />)`
[/care/tickets/unassigned](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/care.routes.jsx#L19) | `guard(<AgentTicketQueue scope="unassigned" />)`
[/care/tickets/:ticketId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/care.routes.jsx#L20) | `guard(<AgentTicketDetails />)`
[/care/kb](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/care.routes.jsx#L21) | `guard(<AgentKnowledgeBase />)`
[/care/profile](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/care.routes.jsx#L22) | `guard(<AgentProfile />)`

### farmer

URL | Route element or redirect
---|---
[/farmer/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L180) | `guard(<FarmDashboard />)`
[/farmer/attendance](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L181) | `guard(<Navigate to="/farmer/workers?section=attendance" replace />)`
[/farmer/crops](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L182) | `guard(<FarmCrops />)`
[/farmer/crop-planning](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L183) | `guard(<FarmCrops />)`
[/crop-planning](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L184) | `guard(<FarmCrops />)`
[/farmer/crop-timeline](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L185) | `guard(<FarmCropTimeline />)`
[/farmer/crop-plans](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L186) | `unlockedGuard(<FarmerCropPlans />)`
[/farmer/crop-plans/new](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L187) | `unlockedGuard(<CropPlanWizard />)`
[/farmer/crop-plans/:planId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L188) | `unlockedGuard(<FarmerPlanDetail />)`
[/farmer/crop-plans/:planId/edit](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L189) | `unlockedGuard(<CropPlanWizard />)`
[/farmer/finance](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L190) | `guard(<FarmFinance />)`
[/farmer/supervisors](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L194) | `guard(<FarmNearbySupervisors />)`
[/farmer/find-supervisors](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L195) | `guard(<FarmNearbySupervisors />)`
[/farmer/find-supervisor](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L196) | `<Navigate to="/farmer/supervisors" replace />`
[/farmer/choose-supervisor](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L197) | `<Navigate to="/farmer/supervisors" replace />`
[/farmer/find-supervisors/index.html](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L198) | `<Navigate to="/farmer/supervisors" replace />`
[/find-supervisors](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L199) | `<Navigate to="/farmer/supervisors" replace />`
[/find-supervisors/index.html](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L200) | `<Navigate to="/farmer/supervisors" replace />`
[/farmer/issues](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L201) | `guard(<FarmIssues />)`
[/farmer/tasks](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L202) | `guard(<Navigate to="/farmer/workers?section=tasks" replace />)`
[/farmer/resources](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L203) | `guard(<FarmResources />)`
[/farmer/resources/new](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L204) | `guard(<FarmAddResource />)`
[/farmer/resources/:resourceId/edit](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L205) | `guard(<FarmEditResource />)`
[/farmer/fertilizers](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L206) | `guard(<FarmFertilizers />)`
[/farmer/pesticides](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L207) | `guard(<FarmPesticides />)`
[/farmer/analytics](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L208) | `guard(<FarmAnalytics />)`
[/farmer/report-analytics](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L209) | `guard(<FarmAnalytics />)`
[/farmer/warnings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L210) | `guard(<FarmWarnings />)`
[/farmer/warnings/view-details/:warningId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L211) | `guard(<FarmWarningsViewDetails />)`
[/farmer/warnings/take-action/:warningId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L212) | `guard(<FarmWarningsTakeAction />)`
[/farmer/workers](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L214) | `guard(<FarmWorkers />)`
[/farmer/wages](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L215) | `guard(<FarmWorkers />)`
[/farmer/worker-management-farmer](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L216) | `guard(<FarmWorkers />)`
[/farmer/wages-management](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L217) | `guard(<FarmWorkers />)`
[/farmer-wages-management](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L218) | `guard(<FarmWorkers />)`
[/farmer-wages-management/index.html](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L219) | `guard(<FarmWorkers />)`
[/farmer/workers/add](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L220) | `guard(<FarmAddWorker />)`
[/farmer/workers/:workerId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L221) | `guard(<FarmWorkerDetails />)`
[/farmer/chat](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L222) | `guard(<FarmChat />)`
[/farmer/settings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L223) | `guard(<FarmSettings />)`
[/farmer/my-plans](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L226) | `guard(<FarmMyPlans />)`
[/farmer/subscribe](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L227) | `subscribeGuard(<FarmSubscribe />)`
[/farmer/select-subscription](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L228) | `subscribeGuard(<FarmSubscribe />)`
[/farmer/select-subscription/index.html](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L229) | `subscribeGuard(<FarmSubscribe />)`
[/select-subscription](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L230) | `subscribeGuard(<FarmSubscribe />)`
[/select-subscription/index.html](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L231) | `subscribeGuard(<FarmSubscribe />)`
[/farmer/payment](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L232) | `guard(<FarmPayment />)`
[/farmer-payment](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L233) | `guard(<FarmPayment />)`
[/farmer-payment/index.html](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L234) | `guard(<FarmPayment />)`
[/farmer/complete-profile](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L235) | `guard(<FarmCompleteProfile />)`
[/complete-farmer-profile](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L236) | `guard(<FarmCompleteProfile />)`
[/complete-farmer-profile/index.html](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L237) | `guard(<FarmCompleteProfile />)`
[/farmer/inspections](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L238) | `guard(<FarmInspections />)`
[/farmer/ratings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/farmer.routes.jsx#L239) | `guard(<RatingPage />)`

### public

URL | Route element or redirect
---|---
[/login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L67) | `<UnifiedLogin />`
[/login/super-admin](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L69) | `<SuperAdminLoginRoute />`
[/login/admin](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L70) | `<AdminLoginRoute />`
[/login/admin3](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L71) | `<Admin3LoginRoute />`
[/login/ops](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L72) | `<OpsLoginRoute />`
[/login/tech](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L73) | `<TechLoginRoute />`
[/login/verification](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L74) | `<VerifyLoginRoute />`
[/admin-role-select](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L75) | `<AdminRoleSelectRoute />`
[/register](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L76) | `<RegisterRoute />`
[/forgot-password](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L77) | `<ForgotPasswordRoute />`
[/login/forgot](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L78) | `<ForgotPasswordRoute />`
[/getting-started](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L79) | `<GettingStartedRoute />`
[/technical-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L82) | `<TechLoginRoute />`
[/verification-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L83) | `<VerifyLoginRoute />`
[/operations-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L84) | `<OpsLoginRoute />`
[/super-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L85) | `<SuperAdminLoginRoute />`
[/admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L86) | `<AdminLoginRoute />`
[/auth/super-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L88) | `<SuperAdminLoginRoute />`
[/auth/operations-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L89) | `<OpsLoginRoute />`
[/auth/technical-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L90) | `<TechLoginRoute />`
[/auth/verification-admin-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L91) | `<VerifyLoginRoute />`
[/auth/admin3-login](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/public.routes.jsx#L92) | `<Admin3LoginRoute />`

### supervisor

URL | Route element or redirect
---|---
[/supervisor/find-supervisors](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L109) | `<Navigate to="/supervisor/dashboard" replace />`
[/supervisor/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L110) | `guard(<RouteDashboard />)`
[/supervisor/home](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L111) | `guard(<RouteHome />)`
[/supervisor/analytics](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L112) | `guard(<RouteAnalytics />)`
[/supervisor/plans](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L113) | `guard(<RoutePlans />)`
[/supervisor/payment-proofs](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L114) | `guard(<RoutePaymentProofs />)`
[/supervisor/settings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L115) | `guard(<RouteSettings />)`
[/supervisor/verification](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L116) | `guard(<RouteVerification />)`
[/supervisor/inspections](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L117) | `guard(<RouteInspections />)`
[/supervisor/farmer-details](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L118) | `guard(<RouteFarmerDetails />)`
[/supervisor/weather-alerts](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L119) | `guard(<RouteWeatherAlerts />)`
[/supervisor/crop-timelines](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L120) | `guard(<RouteCropTimelines />)`
[/supervisor/crop-plans](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L121) | `guard(<SupervisorCropPlans />)`
[/supervisor/crop-plans/:planId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L122) | `guard(<SupervisorPlanDetail />)`
[/supervisor/my-schedule](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L123) | `guard(<RouteMySchedule />)`
[/supervisor/worker-attendance](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L124) | `guard(<RouteWorkerAttendance />)`
[/supervisor/worker-wages](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L125) | `guard(<RouteWorkerWages />)`
[/supervisor/issues](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L126) | `guard(<RouteIssues />)`
[/supervisor/report-issue](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L127) | `guard(<RouteReportIssue />)`
[/supervisor/chat](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L128) | `guard(<RouteChat />)`
[/supervisor/ratings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/supervisor.routes.jsx#L129) | `guard(<RatingPage />)`

### support.admin

URL | Route element or redirect
---|---
[/admin/support](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx#L17) | `guard(<SupportDashboard />)`
[/admin/support/tickets](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx#L18) | `guard(<SupportTicketQueue />)`
[/admin/support/agents](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx#L19) | `guard(<SupportAgentManagement />)`
[/admin/support/categories](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx#L20) | `guard(<SupportCategoryManagement />)`
[/admin/support/sla](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx#L21) | `guard(<SupportSlaSettings />)`
[/admin/support/analytics](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx#L22) | `guard(<SupportAnalytics />)`
[/admin/support/kb](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx#L23) | `guard(<SupportKnowledgeManagement />)`

### support.customer

URL | Route element or redirect
---|---
[/farmer/support](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L20) | `guard(<SupportHome roleBase={base} />)`
[/supervisor/support](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L20) | `guard(<SupportHome roleBase={base} />)`
[/worker/support](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L20) | `guard(<SupportHome roleBase={base} />)`
[/farmer/support/new](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L21) | `guard(<CreateTicket roleBase={base} />)`
[/supervisor/support/new](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L21) | `guard(<CreateTicket roleBase={base} />)`
[/worker/support/new](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L21) | `guard(<CreateTicket roleBase={base} />)`
[/farmer/support/tickets](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L22) | `guard(<MyTickets roleBase={base} />)`
[/supervisor/support/tickets](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L22) | `guard(<MyTickets roleBase={base} />)`
[/worker/support/tickets](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L22) | `guard(<MyTickets roleBase={base} />)`
[/farmer/support/tickets/:ticketId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L23) | `guard(<TicketDetails roleBase={base} />)`
[/supervisor/support/tickets/:ticketId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L23) | `guard(<TicketDetails roleBase={base} />)`
[/worker/support/tickets/:ticketId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L23) | `guard(<TicketDetails roleBase={base} />)`
[/farmer/support/kb](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L24) | `guard(<KnowledgeBase roleBase={base} />)`
[/supervisor/support/kb](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L24) | `guard(<KnowledgeBase roleBase={base} />)`
[/worker/support/kb](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L24) | `guard(<KnowledgeBase roleBase={base} />)`
[/farmer/support/kb/:slug](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L25) | `guard(<KnowledgeArticle roleBase={base} />)`
[/supervisor/support/kb/:slug](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L25) | `guard(<KnowledgeArticle roleBase={base} />)`
[/worker/support/kb/:slug](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.customer.routes.jsx#L25) | `guard(<KnowledgeArticle roleBase={base} />)`

### worker

URL | Route element or redirect
---|---
[/worker/dashboard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L34) | `guard(<WorkerDashboard />)`
[/worker/schedule](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L35) | `guard(<MySchedule />)`
[/worker/tasks/:taskId](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L36) | `guard(<TaskDetails />)`
[/worker/attendance](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L37) | `guard(<Attendance />)`
[/worker/leave](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L38) | `guard(<RedirectToLeaveTab />)`
[/worker/wages](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L39) | `guard(<Wages />)`
[/worker/issues](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L40) | `guard(<Issues />)`
[/worker/issues/new](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L41) | `guard(<RedirectToNewIssueTab />)`
[/worker/requests](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L42) | `guard(<Requests />)`
[/worker/find-farmer](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L43) | `guard(<FindFarmer />)`
[/worker/settings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L44) | `guard(<WorkerSettings />)`
[/worker/ratings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/worker.routes.jsx#L45) | `guard(<RatingPage />)`
