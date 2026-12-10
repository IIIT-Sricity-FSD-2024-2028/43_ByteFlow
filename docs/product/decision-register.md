# FarmOps decision register

The product owner approved D1–D6 for the target application. Acceptance criteria describe future checks. Proposed approaches require review before implementation. Open details have no assumed default. The historical baseline is [7ee3998](../technical/existing-architecture.md). The [roadmap](../roadmap.md) records dependencies and the review boundary.

## D1 · Mandatory subscription

**Approved.** Full farmer access requires completed onboarding, an accepted supervisor agreement and backend-confirmed successful payment for that agreement. Provisionally keep Standard at ₹2,500 for three months with one visit per month, Premium at ₹5,500 for six months with two and Advanced at ₹4,000 for four months with two. A simple internal mock gateway runs only in an explicitly configured demonstration environment, including demo testing. Persist successful, failed and cancelled attempts, generate transaction references and issue receipts for successful payments. External payment integration is deferred.

**Rationale and impact.** Onboarding, supervision, inspections, access control and finance need the same agreement and payment evidence. A previous farmer-level paid flag can outlive an agreement.

**Proposed approach.** Isolate the mock behind a replaceable gateway interface. Give each attempt a stable reference and make retries of the same confirmation idempotent. Derive access on the server. Retain historical proofs and receipts for reconciliation.

**Acceptance.** Test each missing prerequisite, a forged success, a previous agreement, a repeated callback and disabled demo mode. Only a valid server-confirmed success for the relevant agreement unlocks access. Failure and cancellation remain traceable. A retry after failure can succeed without duplicate receipts or financial entries.

**Subscription lifecycle, approved and built 10 December 2026.** This replaces the earlier open items on renewal, expiry, cancellation and refunds.

- Reminders go out 30 and 7 days before a term ends.
- On the end date the farm becomes read-only and the supervisor's place is released. A 7-day renewal grace period is shown but does not restore operations. History, account, support and outstanding wage work (attendance decisions, task review, wage payment) remain available afterwards too.
- Renewal opens 30 days before the end: request, supervisor accepts, farmer pays. The new term starts when the old one ends. One running and at most one waiting agreement per farm.
- A farmer may cancel a paid agreement. The price divided by the term's months is refunded for each month not yet started, through the mock gateway; access under it ends at once and the refund record and receipt are kept.
- An accepted, unpaid request holds a place for 48 hours. A request for changes lapses after 7 days without a reply.
- If the supervisor is suspended or their verification expires, routine farm work and history continue, supervisor-dependent actions stop, and the farmer may choose another verified supervisor at once. Paying the new agreement ends the old one with the same refund rule.

**Open.** Legacy proof conversion, and access outside demonstration mode pending a real payment method. Confirm provisional commercial terms before launch.

**Farmer onboarding, built 10 December 2026.** Name, phone, preferred language, total farm area and unit, and a confirmed farm location (village or town, district, state, PIN code and coordinates inside India) are required. Farm name, ownership, soil type, water supply and land notes are optional. A complete profile leads to supervisor discovery. Farm access stays locked until the supervisor and payment steps exist.

**Onboarding decisions confirmed, 10 December 2026.**

- Steps save one at a time and onboarding is resumable.
- Coordinates are limited to India for the current scope.
- The farmer picks the farm on a map (search, device location, pin or typed coordinates) and confirms it before it is saved. A mismatch between pin and address is a warning only.
- Years of farming experience (farmer profile) and farming method (farm profile) are optional.

**Deferred fields, kept as requirements of their modules.**

| Original field | Module |
|---|---|
| Preferred growing season | Crop planning |
| Workers required | Workforce management |
| Support needs | Supervisor discovery or profile management |
| Soil colour and detailed soil information | Plot and soil management |

Soil type stays on the farm profile as an optional summary.

**Staff editing of farmer profiles** needs an explicit permission and an audit log entry. It is deferred to the relevant staff module.

**Required before production (maps).** The public OpenStreetMap tile and Nominatim services are for light use. Choose a provider or self-host, set `VITE_TILE_URL` and `GEOCODER_URL`, and cover the sharing of farm positions and search terms with the provider in the privacy notice.

**Worker and supervisor onboarding, built 10 December 2026.**

- Workers need name, phone, language, at least one skill, years of farm work (0 allowed), availability and a confirmed location. The original held only name, phone and skills.
- Supervisor qualification rules, document types, claim hold (two hours), correction, rejection, suspension and 12-month validity follow the original. Parts save as drafts before submission, and an expired supervisor may resubmit.
- Documents are uploaded beside the details they support, and a section cannot be saved without them. Each certification has its own certificate; only the CCA certificate is mandatory. "Other" allows several files. Files that were ever submitted are kept.
- Aadhaar numbers are 12 digits, not starting with 0 or 1, with a Verhoeff check digit. This catches typing mistakes and is not identity verification.
- Government ID numbers are stored only as a keyed hash and masked tail.
- Verification needs the `verification:view` or `verification:review` permission and the Verification Admin or Super Admin role. Document views and decisions are audited.
- Verified supervisors with a workplace are the pool for later farmer discovery.

**Open for verification.** Applicant notifications, the 30-day response window for corrections, renewal reminders, whether a camera selfie is mandatory, and whether moving a workplace after approval needs review.

**Required before production (documents).** Encrypted, backed-up private storage in place of the local folder (`UPLOAD_DIR`), malware scanning, retention and deletion after account closure, and a separate secret for the ID hash.

**Supervisor discovery, agreements and demonstration payment, built 10 December 2026.**

- Discovery shows verified, active supervisors whose workplace is within 15 km (`SUPERVISOR_DISCOVERY_RADIUS_KM`) of the confirmed farm. Contact details are shared only after acceptance.
- Plans are flat per term: Standard ₹2,500 (3 months), Advanced ₹4,000 (4), Premium ₹5,500 (6), three farmers per plan per supervisor. The original also multiplied price by farm size and billing cycle; that is not carried over.
- Requests lapse after seven days. Change requests, resubmission and re-request follow the original. A farmer holds one accepted agreement.
- The demonstration gateway (`PAYMENT_DEMO=true`) records success, failure and cancellation. The original's payment-proof upload and UPI QR code are not carried over. The 10% platform share is recorded.
- Farm access is derived from an accepted agreement with its own successful payment. A paid agreement can't be cancelled yet.

**Open, awaiting a decision.**

1. Does price depend on farm size or billing cycle?
2. What happens at the end date? Today access, the agreement and the supervisor's place all continue.
3. Renewal and grace period.
4. Cancelling a paid agreement, and refunds.
5. Switching supervisor.
6. How long an accepted, unpaid request may hold a place (no limit today).
7. Does a farmer keep access if their supervisor is suspended or their verification expires? Today yes, with a notice; new payments are blocked.
8. Should a request awaiting the farmer's changes expire?

**Staff portal, built 10 December 2026.**

- One portal at `/staff`. Pages and navigation follow effective permissions, and the server checks them again.
- Account creation, suspension, role changes and permission edits belong to the Super Admin alone; those three permissions can't be granted to anyone else. Staff permissions can't be given to public accounts.
- Nobody changes their own status or role, and the last active Super Admin can't be removed. Accounts are suspended, never deleted.
- Only the Super Admin sees staff accounts. Contact details are masked without `users:contact` (Support and Super Admin by default), and a support agent opening a record is audited.
- Support is read only. Operations Admin can read, and can act on escalated farm issues only. The original's Admin to Admin3 dashboards are retired.
- Support, knowledge base, error log, API metrics and CSV export were built later (see "Remaining modules"). Staff editing of profiles stays deferred.

**Open.** Whether suspending a supervisor should affect their farmers' agreements, who else may read audit records, and how a staff member's temporary password should be forced to change.

## D2 · One authoritative wage calculation

**Approved 10 December 2026, replacing the original weighted formula.** One service calculates previews, payments, slips, earnings and finance. Calculation version `attendance-90-task-10-v2`.

- Hourly rate = agreed daily wage ÷ 8.
- Attendance pay = 0.9 × hourly rate × approved attendance hours. It is paid whether or not any task was assigned.
- Task incentive = 0.1 × hourly rate × min(approved estimated task hours, approved attendance hours). A shared task's hours are divided among the workers who accepted it.
- Approved tips are added. Each day uses the daily wage in force when it was worked.
- Only approved attendance and farmer-approved tasks count. Each day, task and tip is settled once, and across payments no attended hour earns the incentive twice.
- Adjustments need a reason and cannot take away attendance pay or tips; neither can the amount recorded as paid.
- Earlier records keep their stored breakdown, version and amounts.

**Minimum wage and overtime, built 10 December 2026.** Calculation version `attendance-90-task-10-v3`.

- A Super Admin records rules per state with an effective date and an official source: minimum daily wage, normal daily and weekly hours, and overtime multiplier. FarmOps ships none.
- Guaranteed pay is attendance pay, any top-up to the recorded minimum, and overtime pay. The task incentive and tips are on top and never count towards the minimum.
- Hours beyond the recorded daily or weekly limit (8 a day when none is recorded) are tracked as overtime. Without a recorded rate they earn the ordinary attendance rate and the slip says so.
- A daily wage below the recorded minimum is refused, and a payment cannot go below guaranteed pay plus tips.
- Earlier records keep their stored version and amounts.

**Open.** Which statutory figures apply to which work and place is the operator's responsibility to enter and keep current. Rules are per state only, not per zone or skill category.

## D3 · Eight roles and explicit authority

**Approved.** Farmer, Supervisor and Worker may register publicly. Super Admin provisions staff. Verification Admin, Operations Admin, Technical Admin, Customer Support Agent and Super Admin use one staff portal with role-specific dashboards, navigation and permissions. Super Admin initially manages support. Operations Admin oversees operations and escalations. Farm decisions stay with their authorized participants. Centralized configurable role-based access control must enforce least privilege, record ownership and administrative audit history. Remove implicit administrator equivalence and retire Admin, Admin1, Admin2 and Admin3.

**Rationale and impact.** Shared route groups and permissive guards can grant authority beyond a staff member’s job. Apply the same policy to navigation, API calls, downloads, exports, notifications and socket recipients. Temporary identifiers are compatibility details. [Responsibility transfer](user-roles-and-permissions.md)

**Proposed approach.** Review legacy accounts individually, preserve historical actor labels and explicitly assign necessary permissions. Deny unmapped access until reviewed.

**Acceptance.** Exactly eight roles are assignable. Reject public staff creation, retired roles, unrelated record IDs and attempts to inherit another staff role’s powers. Verify a permission change affects direct requests and active subscriptions. Audit actor, action, scope and outcome.

**Open.** Confirm individual staff migrations, fine-grained grants and exceptions, initial Super Admin bootstrap and any separately supplied course rubric.

## D4 · One active employer per worker

**Approved.** A farmer may employ many workers. A worker may receive multiple invitations and have at most one active employment. Supervisors may still supervise multiple farmers. Bind attendance, task assignments, leave, rates and wages to the relevant employment. Ending it preserves history and outstanding obligations.

**Rationale and impact.** Workforce, scheduling, timekeeping and finance need consistent attribution across changes of employer.

**Proposed approach.** Preserve dated employment records. Check both invitation and application acceptance transactionally and enforce uniqueness for active employment per worker in PostgreSQL. Keep invitations separate from active records. The model can support future changes without rewriting historical references.

**Acceptance.** Race two farmers’ acceptances and verify one active relationship. Allow multiple pending offers. Reject a second active employer through every write path. After departure, retain prior records and allow the former employer to settle outstanding wages without exposing new employment.

**Open.** Decide how to handle unfinished work, submitted work awaiting review, open shifts, pending attendance decisions, pending and approved future leave, outstanding offers and overlapping legacy employment. [Exit cases](business-workflows.md#employment-ending)

## D5 · Shared credentials and sessions

**Approved.** Registration, reset and password change share one password policy. All eight roles share session handling, revocation and account isolation. Apply consistent authentication, authorization and ownership checks to HTTP and WebSockets.

**Rationale and impact.** Divergent validators, storage paths and event audiences expose identity, session and privacy risks across all modules.

**Proposed approach.** Centralize validation and session lifecycle. Revalidate permission changes and revoke stale connections. Clear caches, queued requests and subscriptions on account switch.

**Acceptance.** Run identical password boundary cases on all three forms and endpoints. Test expiry, revocation, role changes, reconnect and sign-out for every role. A late response or socket event for account A must never appear in account B.

**Confirmed 10 December 2026.**

- Passwords are 8–72 characters (72 bytes, the bcrypt limit) with at least one letter and one number, and no leading or trailing space.
- Sessions last 24 hours. One account may be signed in on several devices at once.
- A unique phone number is mandatory at public registration. Sign-in accepts email or phone.
- Sessions are held in the database and carried in an HttpOnly cookie.

**Implemented behaviour.** Password reset keeps the original six-digit emailed code: stored only as a keyed hash, valid for 15 minutes, single-use, five attempts, one request per minute. A reset ends every session. A password change keeps the current device signed in and ends the others. Security-sensitive and privileged actions are written to an append-only `audit_logs` table without secrets. No email provider is configured yet: codes appear in the server log only when `NODE_ENV=development`.

**Open.** Legacy credential transition and who may view audit records.

**Required before production.**

- An email delivery provider for reset codes.
- A restricted database account for the API, so audit protection cannot be removed by the application.
- An audit retention period.
- Rate limiting that is shared between server instances and reads the real client address behind a proxy.
- HTTPS, with the web app and API on the same site so the session cookie is sent.

## D6 · Complete operations and explain agricultural advice

**Approved.** Complete planning and assessment, timelines and activity tracking, agricultural reminders and overdue notices, workforce and manual assignment, attendance and leave, inspections and reports, weather and warnings, inventory and low-stock alerts, wages, finance, analytics, messaging, notifications, support and escalation. Preserve basic reference data, catalogue, soil assessment and historical yield analytics.

**Crop recommendations.** Rank suitable crops using farm location, season, measured and estimated soil data, area, available budget, crop history, rotation constraints and agricultural reference data. Explain factors, warnings and gaps. Prefer rules and suitability scoring initially. An LLM or machine learning dependency requires separate justification and approval. Farmer selects the crop and the existing supervisor approval process applies.

**Weather-aware timelines.** Compare fresh farm forecasts with upcoming activities. Notify the assigned supervisor of potential conflicts, explain uncertainty and suggest adjustments. Supervisor reviews and may propose a revision. Farmer acceptance is required before a revised timeline becomes effective. Preserve prior versions, completed activities and actuals.

**Rationale and impact.** Planning, weather, scheduling and communications can help farmers act earlier while preserving decision authority.

**Proposed approach.** Record reference versions, input provenance and explanatory factors. Evaluate forecast issue time, coverage and validity, suppress repeat alerts for the same conflict and recheck the accepted version before applying a decision. [Workflow safeguards](business-workflows.md)

**Acceptance.** Exercise sparse inputs, repeated forecasts, stale or missing sources, conflicting forecasts, declined and superseded revisions, completed activities, reminder retries and stock recovery. Show uncertainty, never fabricate measurements and leave the accepted timeline intact until approval.

**Open.** Agronomic rules, weights, reference ownership, freshness limits, forecast horizon, hazard thresholds, significant changes, reminder timing, channels and repeat policy.

**Workforce and farm operations, approved 10 December 2026.**

- Ending employment: unfinished tasks return to the farmer, an open shift closes for approval, pending and future leave is cancelled, history is kept and earned wages stay payable.
- Accepting a supervisor visit creates one linked "Farm Inspection" task, as in the original. It belongs to the supervisor, not to workers, and is completed by submitting the visit report.
- Operations Admin oversees farm operations and acts on escalated issues. Farm decisions stay with their participants.

## Remaining modules, built 10 December 2026

- **Messaging** is limited to a farmer with their supervisor and with their current workers, rechecked on every send. Past conversations stay readable to the two participants. Pages refresh through a server-sent signal; no new infrastructure.
- **Ratings** follow the original FarmOps rules: ten questions scored 1–10, a 0–2000 score starting at 1000, warning below 800, penalty record below 750, amounts and weight set by the Super Admin, who upholds or waives penalties. No penalty money is collected.
- **Support** follows the original ticket lifecycle and response targets, with a 7-day reopening window. Targets are measured in clock hours; the original business-hours calendar is deferred.
- **Incidents** are operational (Operations Admin) or security (Technical Admin). The Super Admin sees both.

## Deferred scope

AI crop disease detection, weed identification, a dedicated intelligent fertilizer recommendation engine, intelligent worker assignment, a RAG-based agricultural assistant, predictive yield estimation, a live agricultural marketplace, IoT and satellite integrations, and real payment gateway integration are deferred. Existing basic agricultural reference and catalogue features, soil assessment and historical yield reporting remain in scope.
