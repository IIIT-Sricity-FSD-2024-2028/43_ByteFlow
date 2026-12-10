# FarmOps roles and permissions

## Approved target roles

Only the eight names below appear as product roles. The compatibility column records identifiers from the reference application. Public registration is limited to the first three. Super Admin provisions the five staff roles through controlled administration. All staff share a portal with role-specific dashboards, navigation and configurable permissions. [D3 and D5](decision-register.md)

Role | Compatibility identifier | Authority and scope
---|---|---
Farmer | Farmer | Own farm, supervisor choice, subscription, final crop choice, timeline acceptance, staffing, time, leave, work review and settlement
Supervisor | Supervisor | Multiple assigned farms, supervisor requests, plans, weather revisions, visits, reports and authorized conversations
Worker | Worker | Own offers, one active employment, assigned or manually claimed work, attendance, leave, issues and payment history
Verification Admin | SupervisorVerificationAdmin | Assigned verification evidence, claims, decisions and audit within authorized scope
Operations Admin | OperationsAdmin | Operational oversight, incidents and escalations. No automatic farm approvals, substitutions or payment authority
Technical Admin | TechnicalAdmin | Technical health, metrics, configuration and error investigation within granted scope
Customer Support Agent | CustomerCareAgent | Authorized queues, assigned cases, replies, internal notes, escalation and knowledge access
Super Admin | Superuser | Staff provisioning, configurable grants, governance, audit and initial support management including policies and knowledge administration

### Retirement and responsibility transfer

These historical defaults represent capabilities offered by the old matrix. Effective access depended on additional guards. The following transfer is a proposed allocation under D3, subject to least privilege and record scope. Map responsibilities individually. No legacy account receives a blanket replacement grant.

Retired role | Previous capabilities | Proposed disposition
---|---|---
Admin | Empty seeded defaults, shared dashboards, transaction reads and broad guard equivalence | Super Admin handles authorized transaction oversight and governance. Separate technical and operational monitoring by specialty. Drop implicit powers
Admin1 | Broad CRUD including deletes, accounts, settings, audit filters and exports, finance edits, verification and farm approvals | Super Admin handles users, governance and audit. Technical Admin handles authorized system settings. Verification Admin reviews evidence. Farmer retains finance, attendance, leave and task decisions. Supervisor retains supervision and visit decisions
Admin2 | User administration, task assignment, crop and resource creation, issue assignment, reporting, verification and operational approvals | Super Admin handles accounts. Operations Admin monitors and escalates issues and authorized reports. Verification Admin handles applications. Farmer and Supervisor retain domain actions according to ownership
Admin3 | Dedicated dashboard, user management, system configuration, reporting, issue handling and broad approval defaults | Transfer governance to Super Admin, technical configuration to Technical Admin, oversight to Operations Admin and verification to Verification Admin. Retire the separate dashboard and restore farm approvals to their participants

Across these defaults, route customer cases to Customer Support Agent and management to Super Admin. Keep direct messages, presence, wage details, suggestions, onboarding and exports scoped to authorized records. Catalogue and plan reads follow the relevant business task. Preserve original actor IDs and labels on historical audits. Review actual duties before mapping accounts, retire old grants and revoke obsolete sessions.

**Course check.** No explicit mandate for Admin, Admin1, Admin2 or Admin3 was found in the available SRS, course definition or schema materials. The original specification identifies Farmer, Supervisor and Worker. A separate grading rubric would need its own check. [Course definition](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/definition.yml) · [SRS](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/Software%20Requirements%20Specification%20%28SRS%29%20%281%29.pdf)

### Enforcement and acceptance

Require a current identity, an explicit configured action and an eligible relationship or record scope on the backend. Apply the same checks to HTTP, file access, exports, notifications and WebSockets. Audit staff changes and decisions. Test all eight roles, stale grants, cross-farm IDs, linked and former workers, a changed supervisor and a denied staff action. Repeat via direct requests and socket reconnect. Test retired identifiers as rejected migration inputs.

The rest of this document describes the old role model. Its grants, identifiers and routes are historical evidence only.

## Historical implementation at 7ee3998

The application defines 12 roles. A role home, a saved permission and access to a specific record answer different questions. The table follows the existing route and service paths. [Role enum](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/common/enums/role.enum.ts) · [Home selection](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/roles.js) · [HTTP declarations](../technical/existing-architecture.md#http-index)

## Historical role journeys

Role | Entry and work | Scope and handoff
---|---|---
Farmer | Complete profile or enter /farmer/dashboard, confirm location, select supervisor, obtain acceptance and pay. Plan crops, invite labour, review attendance, approve work, pay, review reports and costs. | Own farm, assigned workers, accepted supervisor. Selected operations check unlock. Rejected requests return to selection or correction.
Worker | /worker/dashboard → find farmer or respond to invitation → check in → accept assigned work or claim an announcement → report progress, issues and completion → check out → review wages and ratings. | Linked farms and assigned work. Farmer decides attendance, leave and work review. Worker can end a link and confirm a task issue fix.
Supervisor | /supervisor/dashboard → submit verification → address review feedback → make workplace discoverable → process requests and proofs → review crop plans, schedule visits, send findings, weather warnings and messages. | Approval, availability, location, relationship and payment matter at different steps. Monitor assigned farmer records. Farmer accepts a proposed crop timeline.
SupervisorVerificationAdmin | /verification/dashboard → filter queue → claim → inspect version, documents, workplace and identity → request information, reject or approve → review history. | Strict identity access shared with Superuser. Also admitted to care and support administration routes. Check assignment before deciding.
CustomerCareAgent | /care/dashboard → take an unassigned ticket → investigate, add internal notes, reply or transfer → resolve → follow history. | Support service checks live actor status and ticket scope. Uses articles and own profile. Customer confirms or reopens resolution.
OperationsAdmin | /ops/dashboard → inspect farm queues, requests, task and issue status, inspections and reports → triage alerts, incidents and system errors → assign, annotate and resolve. | Operations controller declares this role and Superuser. Broader guard equivalence applies. Cross-farm status writes require policy review.
TechnicalAdmin | /tech/dashboard → check health, API metrics and configuration → investigate technical errors, logs and security signals → record disposition where supported. | Technical console and endpoint-specific powers. Check equivalence before granting operational or commercial decisions.
Superuser | /admin/dashboard → manage privileged accounts, general users and permissions → inspect audit, escalations and payments → configure ratings and support → open specialist consoles. | Explicit service checks protect account changes and immutable Superuser permissions. Has strict verification access.
Admin | /admin/dashboard → user administration and console navigation → inspect permitted transaction records → route work to specialists. | Empty default permission map. Included in shared admin routing. Transaction service accepts Admin or Superuser. Test each privileged action separately.
Admin1 | /admin/dashboard → inspect assigned modules and user queues → use available shared consoles → hand restricted decisions to Superuser. | Distinct default action set below. Common admin group includes this role. Exact-role service checks still apply.
Admin2 | /admin/dashboard → inspect available reports and management records → exercise enabled module actions → escalate restricted decisions. | Compare seeded actions with effective checks and overrides. Shared dashboard and specialist route group.
Admin3 | /admin/dashboard or /admin3/dashboard → inspect management queues and reports → handle permitted records → escalate protected changes. | Dedicated login and dashboard coexist with shared admin routing. The dashboard guard also admits the general admin group.

Admin1–3 descriptions are navigation paths inferred from guards and defaults. A separate organizational remit for each needs owner confirmation. [Admin routes](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/admin.routes.jsx) · [Admin service](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/admin/admin.service.ts) · [Care routes](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/care.routes.jsx) · [Support admin routes](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/frontend/src/routes/support.admin.routes.jsx)

## Historical access evaluation

- Public registration accepts Farmer, Worker or Supervisor. Privileged accounts require staff provisioning. Login can match a specified role. Password recovery accepts an optional role filter. Anonymous visitors can use entry and recovery pages.
- Token validation checks signature, expiry and session version. SessionService checks deletion and version. RolesGuard checks the current database role when a role list exists. A method list overrides the class list. Without a list the role guard returns true. Inspect JWT and handler checks separately. [Identity](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/common/middleware/auth-identity.middleware.ts) · [Guard](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/common/guards/roles.guard.ts)
- For ordinary role lists containing ADMIN or SUPERUSER, the guard admits Superuser, Admin, Admin1, Admin2, Admin3, OperationsAdmin, TechnicalAdmin and SupervisorVerificationAdmin. StrictRoles suppresses that expansion. Identity review uses strict lists. AdminService checks the requester again for account management and audit. SupportAccess independently resolves active actors and includes verification staff among support administrators. [Verification](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/verification-admin/verification-admin.controller.ts) · [Support](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/support/support.access.ts)
- PermissionsService inserts missing default grants. Its check denies blocked, pending and PENDING_VERIFICATION users. An existing per-user override wins, an expired override returns false, otherwise a role grant determines access. A missing grant returns false. Only Superuser can change permissions and the Superuser role row is fixed. Calls to this checker are concentrated in the permissions endpoint. Verify enforcement independently for each business write. [Permission service](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/permissions/permissions.service.ts)
- FarmerOnboardingGuard applies selectively. Resource, inspection, worker, plan, message, ticket and document services have distinct ownership rules. Re-evaluate the relationship on read, update, export, attachment download and socket delivery. [Onboarding](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/onboarding/farmer-onboarding.guard.ts)

## Historical comparison cases

For baseline comparison, test each historical identity with a valid session, stale role, expired override, blocked account and revoked token. Use two unrelated farms and a legacy worker linked to both before migration. Try swapped resource IDs, forged actor fields, a former supervisor, two reviewers, an unrelated agent and a direct download. Verify denied requests return no record or side effects. Confirm visible actions agree with the approved policy. Compare observed differences with approved D3 in the [roadmap](../roadmap.md).

The following tables transcribe enabled actions from getDefaultPermissions. Admin has an empty object. A running database can override defaults.

## Historical enabled defaults by role

Role enum | Module | Actions
---|---|---
SUPERUSER | USER_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT, APPROVE, REJECT
SUPERUSER | TASK_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT, ASSIGN
SUPERUSER | REPORTS_ANALYTICS | VIEW, EDIT, CREATE, EXPORT
SUPERUSER | SYSTEM_SETTINGS | VIEW, EDIT, CONFIGURE, RESET
SUPERUSER | AUDIT_LOGS | VIEW, EXPORT, FILTER, DELETE
SUPERUSER | CROP_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT
SUPERUSER | RESOURCE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT
SUPERUSER | FINANCE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT
SUPERUSER | ATTENDANCE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, APPROVE
SUPERUSER | LEAVE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, APPROVE, REJECT
SUPERUSER | WAGE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT
SUPERUSER | ISSUE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, ASSIGN, APPROVE
SUPERUSER | INSPECTION_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, APPROVE, REJECT
SUPERUSER | SUPERVISION_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, APPROVE, REJECT
SUPERUSER | MESSAGE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE
SUPERUSER | PAYMENT_MANAGEMENT | VIEW, EDIT, CREATE, DELETE
SUPERUSER | AGRIBAZAAR | VIEW, EDIT, CREATE, DELETE
SUPERUSER | ONBOARDING | VIEW, EDIT, CREATE, DELETE, APPROVE
SUPERUSER | VERIFICATION | VIEW, EDIT, APPROVE, REJECT
SUPERUSER | PLANS | VIEW, EDIT, CREATE, DELETE
SUPERUSER | PRESENCE | VIEW
SUPERUSER | SUGGESTIONS | VIEW, EDIT, CREATE, DELETE
ADMIN1 | USER_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT, APPROVE, REJECT
ADMIN1 | TASK_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT, ASSIGN
ADMIN1 | REPORTS_ANALYTICS | VIEW, EXPORT
ADMIN1 | SYSTEM_SETTINGS | VIEW, EDIT
ADMIN1 | AUDIT_LOGS | VIEW, EXPORT, FILTER
ADMIN1 | CROP_MANAGEMENT | VIEW, EDIT, CREATE, DELETE
ADMIN1 | RESOURCE_MANAGEMENT | VIEW, EDIT, CREATE, DELETE
ADMIN1 | FINANCE_MANAGEMENT | VIEW, EDIT
ADMIN1 | ATTENDANCE_MANAGEMENT | VIEW, EDIT, APPROVE
ADMIN1 | LEAVE_MANAGEMENT | VIEW, EDIT, APPROVE, REJECT
ADMIN1 | WAGE_MANAGEMENT | VIEW, EXPORT
ADMIN1 | ISSUE_MANAGEMENT | VIEW, EDIT, ASSIGN
ADMIN1 | INSPECTION_MANAGEMENT | VIEW, EDIT, APPROVE
ADMIN1 | SUPERVISION_MANAGEMENT | VIEW, EDIT, APPROVE
ADMIN1 | MESSAGE_MANAGEMENT | VIEW, CREATE
ADMIN1 | PAYMENT_MANAGEMENT | VIEW
ADMIN1 | AGRIBAZAAR | VIEW
ADMIN1 | ONBOARDING | VIEW, APPROVE
ADMIN1 | VERIFICATION | VIEW, APPROVE
ADMIN1 | PLANS | VIEW
ADMIN1 | PRESENCE | VIEW
ADMIN1 | SUGGESTIONS | VIEW, EDIT
ADMIN2 | USER_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT, APPROVE, REJECT
ADMIN2 | TASK_MANAGEMENT | VIEW, EDIT, CREATE, ASSIGN
ADMIN2 | REPORTS_ANALYTICS | VIEW, EXPORT
ADMIN2 | SYSTEM_SETTINGS | VIEW
ADMIN2 | AUDIT_LOGS | VIEW, EXPORT
ADMIN2 | CROP_MANAGEMENT | VIEW, EDIT, CREATE
ADMIN2 | RESOURCE_MANAGEMENT | VIEW, EDIT, CREATE
ADMIN2 | FINANCE_MANAGEMENT | VIEW
ADMIN2 | ATTENDANCE_MANAGEMENT | VIEW, APPROVE
ADMIN2 | LEAVE_MANAGEMENT | VIEW, APPROVE, REJECT
ADMIN2 | WAGE_MANAGEMENT | VIEW
ADMIN2 | ISSUE_MANAGEMENT | VIEW, EDIT, ASSIGN
ADMIN2 | INSPECTION_MANAGEMENT | VIEW, APPROVE
ADMIN2 | SUPERVISION_MANAGEMENT | VIEW, APPROVE
ADMIN2 | MESSAGE_MANAGEMENT | VIEW, CREATE
ADMIN2 | PAYMENT_MANAGEMENT | VIEW
ADMIN2 | AGRIBAZAAR | VIEW
ADMIN2 | ONBOARDING | VIEW
ADMIN2 | VERIFICATION | VIEW, APPROVE
ADMIN2 | PLANS | VIEW
ADMIN2 | PRESENCE | VIEW
ADMIN2 | SUGGESTIONS | VIEW
ADMIN3 | USER_MANAGEMENT | VIEW, EDIT, CREATE, DELETE, EXPORT, APPROVE, REJECT, MANAGE
ADMIN3 | TASK_MANAGEMENT | VIEW, EDIT, CREATE, ASSIGN
ADMIN3 | REPORTS_ANALYTICS | VIEW, EXPORT
ADMIN3 | SYSTEM_SETTINGS | VIEW, CONFIGURE
ADMIN3 | AUDIT_LOGS | VIEW, EXPORT
ADMIN3 | CROP_MANAGEMENT | VIEW, EDIT
ADMIN3 | RESOURCE_MANAGEMENT | VIEW, EDIT
ADMIN3 | FINANCE_MANAGEMENT | VIEW
ADMIN3 | ATTENDANCE_MANAGEMENT | VIEW, APPROVE
ADMIN3 | LEAVE_MANAGEMENT | VIEW, APPROVE, REJECT
ADMIN3 | WAGE_MANAGEMENT | VIEW
ADMIN3 | ISSUE_MANAGEMENT | VIEW, EDIT, ASSIGN
ADMIN3 | INSPECTION_MANAGEMENT | VIEW, APPROVE
ADMIN3 | SUPERVISION_MANAGEMENT | VIEW, APPROVE
ADMIN3 | MESSAGE_MANAGEMENT | VIEW, CREATE
ADMIN3 | PAYMENT_MANAGEMENT | VIEW
ADMIN3 | AGRIBAZAAR | VIEW
ADMIN3 | ONBOARDING | VIEW
ADMIN3 | VERIFICATION | VIEW, APPROVE
ADMIN3 | PLANS | VIEW
ADMIN3 | PRESENCE | VIEW
ADMIN3 | SUGGESTIONS | VIEW
SUPERVISOR | USER_MANAGEMENT | VIEW
SUPERVISOR | TASK_MANAGEMENT | VIEW, EDIT, CREATE, ASSIGN
SUPERVISOR | REPORTS_ANALYTICS | VIEW
SUPERVISOR | CROP_MANAGEMENT | VIEW, EDIT
SUPERVISOR | RESOURCE_MANAGEMENT | VIEW
SUPERVISOR | FINANCE_MANAGEMENT | VIEW
SUPERVISOR | ATTENDANCE_MANAGEMENT | VIEW, EDIT, APPROVE
SUPERVISOR | LEAVE_MANAGEMENT | VIEW, APPROVE, REJECT
SUPERVISOR | WAGE_MANAGEMENT | VIEW
SUPERVISOR | ISSUE_MANAGEMENT | VIEW, CREATE, ASSIGN
SUPERVISOR | INSPECTION_MANAGEMENT | VIEW, CREATE, APPROVE
SUPERVISOR | SUPERVISION_MANAGEMENT | VIEW, CREATE
SUPERVISOR | MESSAGE_MANAGEMENT | VIEW, CREATE
SUPERVISOR | PAYMENT_MANAGEMENT | VIEW
SUPERVISOR | AGRIBAZAAR | VIEW
SUPERVISOR | ONBOARDING | VIEW
SUPERVISOR | VERIFICATION | VIEW
SUPERVISOR | PLANS | VIEW
SUPERVISOR | PRESENCE | VIEW
SUPERVISOR | SUGGESTIONS | VIEW, CREATE
FARMER | USER_MANAGEMENT | VIEW
FARMER | TASK_MANAGEMENT | VIEW
FARMER | CROP_MANAGEMENT | VIEW, EDIT, CREATE
FARMER | RESOURCE_MANAGEMENT | VIEW, CREATE
FARMER | FINANCE_MANAGEMENT | VIEW
FARMER | ATTENDANCE_MANAGEMENT | VIEW
FARMER | LEAVE_MANAGEMENT | VIEW, CREATE
FARMER | WAGE_MANAGEMENT | VIEW
FARMER | ISSUE_MANAGEMENT | VIEW, CREATE
FARMER | INSPECTION_MANAGEMENT | VIEW, CREATE
FARMER | SUPERVISION_MANAGEMENT | VIEW, CREATE
FARMER | MESSAGE_MANAGEMENT | VIEW, CREATE
FARMER | PAYMENT_MANAGEMENT | VIEW, CREATE
FARMER | AGRIBAZAAR | VIEW
FARMER | ONBOARDING | VIEW, CREATE
FARMER | VERIFICATION | VIEW
FARMER | PLANS | VIEW
FARMER | PRESENCE | VIEW
FARMER | SUGGESTIONS | VIEW, CREATE
WORKER | TASK_MANAGEMENT | VIEW
WORKER | ATTENDANCE_MANAGEMENT | VIEW, CREATE
WORKER | LEAVE_MANAGEMENT | VIEW, CREATE
WORKER | WAGE_MANAGEMENT | VIEW
WORKER | ISSUE_MANAGEMENT | VIEW, CREATE
WORKER | MESSAGE_MANAGEMENT | VIEW, CREATE
WORKER | PRESENCE | VIEW
WORKER | SUGGESTIONS | VIEW, CREATE
TECHNICAL_ADMIN | SYSTEM_SETTINGS | VIEW, CONFIGURE
TECHNICAL_ADMIN | AUDIT_LOGS | VIEW
TECHNICAL_ADMIN | ISSUE_MANAGEMENT | VIEW, EDIT
SUPERVISOR_VERIFICATION_ADMIN | VERIFICATION | VIEW, APPROVE, REJECT
SUPERVISOR_VERIFICATION_ADMIN | USER_MANAGEMENT | VIEW
SUPERVISOR_VERIFICATION_ADMIN | ISSUE_MANAGEMENT | VIEW
SUPERVISOR_VERIFICATION_ADMIN | REPORTS_ANALYTICS | VIEW
OPERATIONS_ADMIN | USER_MANAGEMENT | VIEW, EDIT
OPERATIONS_ADMIN | TASK_MANAGEMENT | VIEW, EDIT, CREATE
OPERATIONS_ADMIN | CROP_MANAGEMENT | VIEW, EDIT
OPERATIONS_ADMIN | ATTENDANCE_MANAGEMENT | VIEW, EDIT
OPERATIONS_ADMIN | LEAVE_MANAGEMENT | VIEW, EDIT
OPERATIONS_ADMIN | ISSUE_MANAGEMENT | VIEW, EDIT
OPERATIONS_ADMIN | INSPECTION_MANAGEMENT | VIEW, EDIT
OPERATIONS_ADMIN | SUPERVISION_MANAGEMENT | VIEW
OPERATIONS_ADMIN | FINANCE_MANAGEMENT | VIEW
OPERATIONS_ADMIN | REPORTS_ANALYTICS | VIEW, EXPORT
OPERATIONS_ADMIN | RESOURCE_MANAGEMENT | VIEW
CUSTOMER_CARE_AGENT | MESSAGE_MANAGEMENT | VIEW, CREATE
CUSTOMER_CARE_AGENT | REPORTS_ANALYTICS | VIEW
CUSTOMER_CARE_AGENT | USER_MANAGEMENT | VIEW
