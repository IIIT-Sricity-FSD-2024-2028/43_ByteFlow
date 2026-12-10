# FarmOps business workflows

## Approved target workflows

These rules govern the replacement. The numbered source walkthrough below preserves the audited behaviour. Apply the [decision register](decision-register.md) wherever the two differ.

### Identity and access

Public sign-up accepts Farmer, Supervisor or Worker. Super Admin provisions all staff. Authenticate the eight roles under one session lifecycle. Use a shared password validator for all ways of setting credentials. On logout, revocation or account switch, invalidate affected access, disconnect unauthorized subscriptions, clear cached records and ignore outstanding responses from the prior identity. Evaluate current role, explicit permission and relationship on every protected channel. Route operational escalations to Operations Admin while preserving farm decision ownership.

### Subscription and payment

1. Complete onboarding prerequisites, confirm the farm and obtain an accepted supervision agreement. Retain the plan table in section 3 provisionally. Enable the internal mock only in an explicitly configured demonstration environment.
2. Initiate against that agreement. Persist a transaction reference, amount, plan, agreement and outcome. Simulate success, failure or cancellation. Failure and cancellation keep access locked and allow a new attempt with its own reference.
3. The backend verifies the outcome and agreement. Issue a receipt for success. A duplicate confirmation must return the same financial outcome. A browser action, old proof or another agreement’s paid state cannot grant access.
4. Check onboarding completion, current accepted relationship and matching confirmed payment together. An unavailable gateway cannot grant access. Renewal, refunds and legacy proof treatment remain open under D1.

### Employment and payment attribution

Accept applications and invitations only after rechecking the worker’s active employment. Multiple pending invitations are valid. Serialize concurrent acceptances so one employer wins. Link each worker assignment, shift, leave request, wage calculation, tip and adjustment to its employment. Keep prior records with the original employer on later hire. A farmer can employ multiple workers. Supervisor capacity continues to follow supervision terms.

### Employment ending

Record the end of the relationship, retain all incurred obligations and allow authorized settlement against the previous employment. Distinguish historical access from current work authority. The following policies remain open. Preserve the affected records while decisions are pending.

Record | Unresolved policy | Required safeguard
---|---|---
Unfinished tasks or submitted work | Reassign, cancel or allow completion and review after departure? Who receives partial credit? | Keep assignment history, progress and earned amounts
Open shift or pending check-in or checkout | Who closes or reviews it, by what deadline and using which evidence? | Retain timestamps and location evidence. Prevent duplicate hours
Pending leave or approved future leave | Withdraw, archive or allow a former employer decision? | Keep decision history and avoid carrying leave into another employment by default
Unpaid completed work | Who resolves disputed adjustments and when is settlement due? | Preserve payable work, tips and original employment even after a new hire

### Wage reconciliation

Collect approved attendance and eligible completed work by employment and period. Normalize rates with explicit units. Resolve shared work, tips, prior reservations and documented adjustments. One authoritative calculation supplies preview, confirmation, receipt or slip, reports and expense attribution. Preserve historical amounts and breakdowns. Replaying a settlement cannot pay the same inputs or post the same expense twice. Section 8 records both historical formulas. D2 specifies what still needs confirmation.

### Crop recommendations and manual work

Evaluate location, season, measured soil values and estimates, available area, budget, prior crops, rotation and reference data. Rank suitable crops with reasons, warnings and missing factors. Prefer rules and explainable scoring. Keep a farmer’s final selection independent of rank and subject to existing plan validation. Submit for supervisor review and farmer acceptance using section 4. Farmer manually assigns activities or announces work for an eligible claim. Generate agricultural reminders and overdue notices against current activity dates. Suppress repeats and obsolete notices when an activity completes, is cancelled or receives an accepted revision.

### Weather-aware timeline review

1. Retrieve a farm-specific forecast and record source, issue time, retrieval time and coverage. Compare the forecast’s validity and freshness with the upcoming activity window. A recent fetch alone cannot establish a fresh observation.
2. Assess conflicts against upcoming work on the accepted version. Identify hazard, affected period, supporting evidence, uncertainty and a suggested alternative. Mark stale, unavailable, contradictory or insufficient coverage explicitly. Avoid a false all-clear and retry when data returns.
3. Notify the assigned Supervisor. Suppress duplicate alerts for unchanged conditions. A proposed comparison key combines farm, accepted version, activity, hazard and forecast window. Reassess material changes. Timing, thresholds and escalation rules remain open.
4. The Supervisor can dismiss the suggestion or propose a revision with reasons. The Farmer can accept or request changes. A suggestion, pending revision or rejection leaves the accepted schedule effective. Revalidate the latest version and completed work before acceptance. If superseded, refresh the proposal.
5. On acceptance preserve prior versions, completed activities and actual dates and costs. Refresh future reminders. Existing supervisor-sent farmer warnings remain a separate communication path.

### Stock, support and reporting

Re-evaluate stock when quantities or thresholds change. Notify the authorized farmer on low stock and avoid repeated identical alerts. Keep basic catalogue and reference access. Retain historical yield analysis. Customers submit or reopen cases, Customer Support Agent manages the authorized thread, Super Admin manages support and Operations Admin handles authorized operational escalations. Preserve the support lifecycle below.

## Historical baseline

Sections 1–10 describe the previous application. The target changes above supersede the old credentials, access, employment and settlement paths.

These rules describe the reviewed source at 7ee3998. A state in a transition table can have additional service checks. The acceptance scenarios at the end are proposed verification work. [Permission rules](user-roles-and-permissions.md) · [Decisions](../roadmap.md)

## 1. Entry and recovery

Register with unique email, name, password and a permitted role. Worker is the service fallback. Only a farmer can include farm details, which trigger phone validation. Supervisor begins in PENDING_VERIFICATION. Login checks bcrypt credentials, deletion, pending and blocked states and any requested role. The 24-hour JWT includes subject, role and token version. Restore the current user, choose role home, and clear account-scoped state on sign-out or invalid credentials. Distinguish supervisor verification from lowercase pending account status. [Controller](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/auth/auth.controller.ts) · [Service](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/auth/auth.service.ts)

Forgot password accepts email or phone and optional role. Return a generic response, rate-limit resend to 60 seconds and deliver a six-digit code by email with a development fallback. Store its hash, allow 15 minutes and count up to five attempts atomically. Validate a new password, consume reset state and increment the session version. Password change requires current credentials. RegisterDto permits six characters while reset/change require 8–72 with letters and digits. See D5.

## 2. Supervisor qualification

1. Submit education, date of birth, declaration, CCA certification, confirmed workplace and supporting documents. Required evidence comprises government ID, degree, CCA certificate, passport photo and live selfie. The upload path caps attachments at ten. A submitted file is protected from deletion.
2. New, REJECTED or INFO_REQUESTED applications can submit. Respect the resubmission cooldown. Append a version with workplace snapshot, reset the claim and return to PENDING_VERIFICATION. Preserve earlier evidence.
3. A verification admin or Superuser claims the application into UNDER_REVIEW. Concurrent reviewers encounter claim ownership checks. Release returns it to pending. Compare identity, record document decisions and review notes against this version. Approval checks structured data, location, current CCA dates, identity match, adverse reviews and outstanding blockers.
4. Request information with specific instructions or reject with a reason. Applicant corrects and resubmits. Approval records VERIFIED, approved version, account flags, history and notification. VERIFIED may become SUSPENDED or EXPIRED. The declared graph permits review from either and reinstatement from suspension. Confirm the exposed recovery path before promising automatic reinstatement.

[Transition definitions](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/verifications/verification.constants.ts) · [Approval blockers](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/verifications/verifications.service.ts#L1451) · [Reviewer facade](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/verification-admin/verification-admin.service.ts)

## 3. Farmer access, agreement and payment

Complete the profile and confirm farm coordinates. Find eligible approved, available supervisors by workplace distance. The default discovery radius is 15 km, configurable via SUPERVISOR_DISCOVERY_RADIUS_KM. Check distance again at selection. The attendance radius has a separate purpose. [Distance](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/common/geo/distance.ts) · [Discovery](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/supervisions/nearby-supervisors.service.ts)

System offer | Duration | Price in INR | Monthly visits | Accepted farmers per supervisor per offer
---|---|---:|---:|---:
Standard | 3 months | 2,500 | 1 | 3
Premium | 6 months | 5,500 | 2 | 3
Advanced | 4 months | 4,000 | 2 | 3

1. Choose an offer and supervisor, validate duplicate and active agreements, snapshot the offer and create a pending request with seven-day expiry. Only the addressed supervisor responds through the normal path. A change request needs 10–1,000 characters. Its owner edits and resubmits to pending with renewed expiry. An expired request supports re-request. Rejection ends that decision.
2. Acceptance checks a conflicting active agreement and capacity, then records assignment and agreement dates. The three offers imply nine accepted seats per supervisor. Cancellation updates allocation state. Confirm treatment of prior paid periods and already scheduled work under D1.
3. Initiate a pending payment. The demo button calls farmer confirmation and sets paid. The parallel evidence path takes a PNG/JPEG and a 4–64 character transaction reference using letters, digits, dot, dash or underscore. A pending proof blocks a duplicate. The associated supervisor or authorized administrator confirms or rejects. Confirmation marks payment and farmer paid. Rejection leaves payment pending for correction.
4. Refresh onboarding. States are profile_incomplete, no_supervisor, request_pending, payment_pending and unlocked. Missing profile/location takes precedence before acceptance. Unlock combines an accepted allocation with the user-level paid flag. A recorded end date alone does not establish the renewal behaviour. Check individual route guards for locked access.

[Offers](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/plans/system-plans.ts) · [Agreements](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/supervisions/supervisions.service.ts) · [Payment writes](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/payments/payments.service.ts) · [Gate](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/onboarding/onboarding.service.ts#L108)

## 4. Plan a crop and preserve its history

Create a named plot with positive area and supported unit. Protect the main plot and any plot referenced by plans. Soil tests require a valid nonfuture date and at least one bounded measurement. Separate tested values from estimates. Choose crop, area, budget, sowing date and season where required. Evaluate the calendar, rotation, soil, cost and plot constraints. Preserve warnings and reasons of at least five characters for applicable exceptions. Submission needs a supervisor. [Plots](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/crop-planning/plots.service.ts) · [Assessment](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/crop-planning/assessment.service.ts)

Actor and action | From | To | Additional conditions
---|---|---|---
Farmer submits | draft, changes_requested | pending_supervisor | Only these inputs are editable. Only drafts can be deleted
Farmer withdraws | pending_supervisor | draft | Retain previous review events
Supervisor requests changes | pending_supervisor, revision_requested | changes_requested | Explain the correction. Active modifications use their specific decision path
Supervisor approves | pending_supervisor, revision_requested | pending_farmer | Validate revised activities, preserve completed work and create a version for edits
Farmer accepts | pending_farmer | active | Require a timeline, create or update the linked crop and accepted version
Farmer requests revision | pending_farmer, active | revision_requested | Explain requested edits. Keep prior accepted work
Supervisor declines modification | revision_requested | active | Applies to active crop modifications, with explanation
Farmer requests cancellation | active | cancellation_requested | Reason required
Supervisor approves cancellation | cancellation_requested | cancelled | Retain completed activities and costs, cancel remaining timeline
Supervisor declines cancellation | cancellation_requested | active | Explain decision
Farmer completes | active | completed | Save actual dates, yield and history
Farmer or supervisor cancels | draft, changes_requested, pending_farmer, revision_requested | cancelled | Active crop requires the approval path

Progress belongs to an activity in the accepted active version. Reject future actual dates, inverted ranges and negative costs. Completion requires actual sowing and harvest dates in order, neither in the future, and nonnegative yield. Keep older crop timeline request and confirmation available for legacy records. Plan-backed records use the plan workflow. [Graph](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/crop-planning/logic/transitions.ts) · [Service](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/crop-planning/plans.service.ts) · [Legacy crops](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/crops/crops.service.ts)

## 5. Staff a farm and record time

- A worker requests a farmer or a farmer invites a registered worker by phone or email with valid daily rate. Block duplicate pending or accepted links. The recipient accepts or rejects a pending record. An authorized participant can cancel while pending. Acceptance links the users. Leaving marks the relationship ended and may promote another accepted farm to primary. Check each downstream query against both primary and additional links. [Relationships](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/worker-farmer-requests/worker-farmer-requests.service.ts)
- Configure an attendance point and radius of 25–5,000 metres. Validate submitted coordinates and nonnegative accuracy. Check-in stores location evaluation and pending_checkin. Farmer approval makes it present. The worker checks out after approval, producing pending_checkout and calculated hours. Approval makes it approved. Rejection of either pending state makes it rejected with zero hours. Preserve duplicate active-session protection. [Attendance repository](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/attendance/attendance.repository.ts)
- Apply for leave using ISO dates from tomorrow through the next 60 days, duration up to 30 days. An eligible farmer approves or rejects only a pending request for their worker. Check conflicting dates and work assignments under D4. [Leave validation](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/leaves/leaves.service.ts) · [Decision](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/leaves/leaves.repository.ts)

## 6. Execute and inspect work

1. Farmer selects a crop and unfinished activity on their active plan. Validate schedule window, duplicate live work, worker IDs, relationship and current check-in. The server owns the separate inspection-request link.
2. Direct assignment has an acceptance state distinct from task status. Awaiting workers have ten minutes to accept. Decline or expiry requires reassignment. An open announcement requires pending unassigned work and a checked-in workforce. A linked, checked-in worker claims the open task. Handle a lost claim by refreshing ownership.
3. Pending → in-progress requires acceptance where applicable and start coordinates for the worker. Block held work and respect the deadline. Record progress, save 100% and submit with a note up to 1,000 characters → pending-review. The creating farmer approves → completed or sends back with a required reason up to 1,000 characters → in-progress.
4. Deadline processing can mark unfinished. Cancellation protects completed history. An announced task can carry tips of ₹0–5,000 with up to two decimal places. A tip attached to a wage payment is locked. The linked inspection task follows its request lifecycle.

[Task rules](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/tasks/tasks.service.ts) · [Board](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/tasks/task-board.service.ts) · [Task model](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/tasks/entities/task.entity.ts)

## 7. Resolve field issues

Report a crop, equipment, infrastructure, water, resources or other issue. A task report requires assignment and eligible unfinished work. Attach authorized PNG/JPEG evidence. Open and in-progress issues move toward resolution. For linked work the farmer resolves and reporting worker confirms closure. Check the work hold on refresh. A reporter can reopen resolved or closed issues with a 10–500 character reason. The default escalation threshold is two reopens, configurable, with staff exceptions. Escalation records progress from open to acknowledgment or resolution by supervisor/admin. Notify stakeholders and preserve history. [Issue service](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/issues/issues.service.ts)

## 8. Settle labour and reconcile finance

1. Select the linked worker, rate and period. Collect approved hours, excluding previously paid attendance and legacy ranges. Eligible completed unpaid tasks supply duration estimates divided among assigned workers. Exclude reserved tasks, include eligible unpaid tips, and reject creation without qualifying payable work.
2. Let R be daily rate divided by eight, E the sum of worker task estimates, H eligible hours and T tips. The standard calculation adds rounded components `0.9 × E × R` and `0.1 × max(H − E, 0) × R` plus T. A positive override has its own handling. Preserve the stored breakdown, IDs and date range.
3. Create pending, confirm paid or cancel unpaid. Reject repeat confirmation, cancellation of paid records and unauthorized slip access. Keep historical slips reproducible. Separately the wages repository multiplies hours by dailyRate. D2 governs future use.
4. Record revenue and categorized expenses. Net income equals revenue less the sum of expense categories. Worker and subscription amounts also appear in payment summaries and transaction exports. Reconcile category inclusion before combining totals. Analytics calculates margin only for positive revenue.

[Worker calculation](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/worker-payments/worker-payments.service.ts) · [Wage calculation](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/wages/wages.repository.ts) · [Finance](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/finance/finance.service.ts) · [Analytics](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/analytics/analytics.service.ts)

## 9. Visits, reports, messages and warnings

- Request a visit with an assigned supervisor. Duplicate pending farm/date requests are refused. Acceptance checks quota and creates a linked inspection task transactionally. Rejection frees availability. Accepted and completed requests consume quota in the Indian calendar month, resetting at midnight IST on the first. The assigned supervisor completes an accepted request. Protect completed history. Deleting an eligible request cancels its linked task. [Request](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/inspections/inspection-request.service.ts) · [Quota](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/inspections/visit-quota.service.ts) · [Completion](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/inspections/inspections.service.ts)
- Supervisors author suggestions or reports. Farmers respond to their own reports while the author controls content. Preserve pending, addressed and closed values. Direct farmer-supervisor chat checks active assignment and payment. Retrieve history, send, update read markers and unread totals. Notifications have individual and bulk read paths. Keep report requests separate from chat. [Suggestions](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/suggestions/suggestions.service.ts) · [Messages](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/messages/messages.service.ts)
- The weather monitor starts after 30 seconds and normally runs every 15 minutes. It checks accepted farms and deduplicates supervisor alerts by farm, hazard, level and Indian day. A supervisor sends a warning to the farmer, who can acknowledge it. Preserve this human decision. [Monitor](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/farm-weather/weather-monitor.service.ts)
- Farmer and supervisor can evaluate each other after a completed request-linked inspection. Farmer and assigned worker can evaluate each other after task completion. Validate evaluator, target, event, exact parameters and integer scores 1–10. Reject self-rating and repeated evaluations. Preserve profile, transaction and penalty histories. [Ratings](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/ratings/ratings.service.ts)

## 10. Customer care and administration

Customers search articles or open a categorized ticket. Suppress immediate duplicates. Attach files after creation. Agents claim or transfer to an active agent, prioritize, add internal notes, request information and reply. OPEN → IN_PROGRESS, either can enter WAITING_FOR_CUSTOMER. A customer reply resumes IN_PROGRESS. Resolve from IN_PROGRESS. Customer confirmation closes RESOLVED. Reopen RESOLVED to OPEN within the configured customer window. CLOSED → OPEN requires support admin authority. Collect one feedback record for a resolved or closed ticket. SLA monitoring and activity history support oversight. [Lifecycle](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/support/support-tickets.service.ts#L270) · [Agent workflow](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/support/support-agent.service.ts) · [SLA](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/support/support-sla.service.ts)

Superuser provisions staff, changes role or status, reviews permissions, audits and escalations. Operations triages farms and queues, assigns incidents and system errors, adds notes and records resolutions. Incident values include OPEN, INVESTIGATING, RESOLVED and IGNORED. Alert values include OPEN, ACKNOWLEDGED and RESOLVED. Technical staff inspect health, metrics, configuration and errors. Keep user complaints, support tickets, system errors and incidents separately addressable. [Administration](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/admin/admin.service.ts) · [Operations](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/blob/7ee39984ab908eaed2049475881590bca06c6387/backend/src/operations/operations.service.ts)

## Baseline and migration scenarios

Run paired actors against isolated fixtures. Race the last available seat, final visit, verification claim and task claim. Retry payment and completion after a lost response. Exercise a historical farm switch during an open shift as a migration case. In the target, reject a second active employment. Check a midnight IST visit, blocked task, expired code, rejected proof, resubmitted documents and cancelled crop with costs. For each compare persisted state, actor, history, authorized recipients, deep link and next available action.
