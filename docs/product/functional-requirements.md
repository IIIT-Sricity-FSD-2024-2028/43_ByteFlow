# FarmOps functional blueprint

## Approved product scope

The [decision register](decision-register.md) governs the target. The tables below compare the old application with required outcomes. Proposed verification checks do not establish new business rules.

- **D1.** Require completed onboarding, accepted supervision and backend-confirmed payment tied to that agreement. Retain current terms provisionally. Use an explicitly enabled demo-only internal gateway with persisted success, failure and cancellation, transaction references and success receipts. Support a future provider through a replaceable boundary.
- **D2.** One authoritative wage calculation must preserve the intended formula. Use employment-specific rate units, approved hours, completed work, tips and adjustments. Reconcile competing formulas before selection. Preserve history and prevent duplicate settlement or expense recognition.
- **D3.** The eight roles are Farmer, Supervisor, Worker, Verification Admin, Operations Admin, Technical Admin, Customer Support Agent and Super Admin. Only the first three register publicly. Super Admin provisions staff and initially manages support. One staff portal provides role-specific dashboards, permissions and navigation. Centralized configurable authorization enforces least privilege and ownership without admin equivalence. Preserve staff audits.
- **D4.** One active farmer employment per worker, many workers per farmer, multiple pending invitations and multiple supervised farms per supervisor. Enforce acceptance in the backend and database. Preserve ended relationships and outstanding liabilities.
- **D5.** Share credentials policy, session management, revocation, identity and record authorization across HTTP and WebSockets. Clear account data on session change.

## D6 · Agricultural requirements

**Explainable recommendations.** Rank suitable crops from location, season, soil tests and estimates, area, budget, previous crops, rotation and agricultural reference data. Explain factors, warnings and missing inputs. Prefer rule-based scoring. Any LLM or machine learning dependency requires justification and approval. Farmer chooses the crop. Preserve supervisor review and farmer acceptance.

**Weather-aware timelines.** Compare fresh farm forecasts to upcoming work, notify the assigned Supervisor of potential conflicts and explain alternative timing. Supervisor proposes and Farmer accepts a revision before the schedule changes. Keep previous versions, completed work and actual records. Signal stale or missing coverage and uncertainty. Suppress duplicate conflicts. [Review workflow](business-workflows.md#weather-aware-timeline-review)

**Operational alerts.** Cover upcoming agricultural work, overdue activities and low-stock events. Keep recipients within authorized scope, suppress repeats and reconcile reminders to live status. Preserve manual assignment and the existing claim path.

**Retained foundations.** Keep crop assessment, basic reference material, catalogue, soil estimates and tests, and historical yield analytics. The [deferred list](decision-register.md#deferred-scope) excludes advanced extensions from immediate delivery.

FarmOps coordinates work between a farmer, the supervisor advising that farm and the workers carrying out its activities. An accepted crop timeline connects the advice to field work. Work review connects field records to payment. Staff handle verification, support and oversight.

The middle column records the postgresql-migration snapshot. The final column applies approved outcomes and suggests acceptance checks. See the [roadmap](../roadmap.md). Each row connects to the [workflow rules](business-workflows.md), [permission matrix](user-roles-and-permissions.md), [page inventory](page-inventory.md) and [technical disposition](../technical/reuse-vs-rebuild.md).

## Establish identity and working relationships

Module and purpose | Historical path | Target outcome and proposed checks
---|---|---
Identity and profiles | Visitors register as farmer, worker or supervisor. All roles sign in, restore account, recover credentials, edit allowed details and sign out. Privileged identities use separate provisioning. | Apply D5 across all roles. Prove reset invalidates existing sessions and stale client state disappears on account switch. Keep identity checks consistent across HTTP and sockets.
Role home and onboarding | Route each role to its home. Farmer completes profile and location, chooses supervisor, tracks response and payment. Show actionable status and assigned records. | Show the server’s first unmet prerequisite on deep links. After acceptance or payment, refresh access without a second login. Show a retry when status is unavailable.
Supervisor verification | Supervisor supplies reference-backed education, credentials, identity and workplace. Reviewer claims and checks a submission, records an outcome and retains its history. | Surface blockers and correction instructions per version. Confirm stale claims fail, private documents stay scoped and earlier submissions remain readable to authorized staff.
Discovery and agreements | Farmer compares nearby approved supervisors and available plans. Supervisor reviews, returns, accepts or rejects. Preserve cancellation, expiry and history. | Use the effective radius and seat count throughout. At the last seat, only one acceptance should commit. Reconcile assignment and agreement dates under D1.
Subscription payment | Farmer initiates payment, uses simulated confirmation or submits proof. Supervisor/admin reviews evidence. Access depends on accepted supervision and paid state. | Apply D1. Show the specific agreement, transaction outcome, receipt and retry path. Demonstrate the effect of switching supervisor and replaying confirmation.
Worker relationships | Worker applies or farmer invites with a rate. Recipient responds. Either side follows authorized cancellation or separation paths. | Bind attendance, work, leave and pay to a single active employment under D4. On exit, preserve historical work and unpaid obligations. Open-item handling awaits review.

## Plan and execute farm activity

Module and purpose | Historical path | Target outcome and proposed checks
---|---|---
Land, reference and soil | Farmer manages plots, test history and location. Assessment uses reference crop, seasonal, rotation, soil and cost inputs. Supervisor reviews farmer history. | Identify source, units, date and missing measurements. Distinguish estimates from tests. Verify area conversion, unsupported crop and missing calendar feedback.
Smart crop planning | Farmer assesses inputs, explains exceptions and submits. Supervisor requests changes or proposes a timeline. Farmer accepts, revises, requests cancellation or records harvest. | Expose changed activities, reasons and accepted version together. Confirm resubmission preserves prior evidence, and cancellation retains completed work and expenses.
Crops and monitoring | Farmer and assigned supervisor inspect crop status, field, season, timeline and progress. Legacy crops retain their own timeline actions. | Identify record origin. Direct plan-backed edits to the plan workflow. Compare crop, history and plan after completion, correction and cancellation.
Tasks, schedule and board | Farmer turns an eligible activity into assigned or advertised work. Worker responds, starts with location, updates progress and submits. Farmer approves or sends back. | Explain assignment time, eligibility, blocking issue, due time and review separately. Test expired response, lost claim, GPS denial, stale completion and a second submit.
Attendance and leave | Worker requests check-in and checkout. Farmer reviews each step and location evidence. Worker requests future leave. Farmer decides and supervisor sees authorized records. | Keep rejected hours out of pay. Test duplicate active checks, spanning midnight, overlapping leave and assigned work during leave. D4 governs conflict handling.
Inspections and advisory reports | Farmer requests an inspection or overview. Supervisor responds, completes the visit, records findings and supplies advice. Farmer responds to reports. | Show remaining monthly entitlement and shared history. A repeated acceptance should yield a single linked task. Distinguish visit request status from draft, submitted and completed inspection records.
Issues and escalation | Worker or other eligible reporter submits a field problem with evidence. Assigned participants investigate. Farmer resolves task complaints, worker confirms or reopens. Staff handle escalation. | Show the task hold, responsible actor and reason. Verify only authorized participants can download evidence. Prove repeated reopens trigger the configured eligibility rule.
Inventory and reference products | Farmer manages seeds, fertilizer, pesticide, equipment, water, fuel and other quantities. Low stock means quantity at or below threshold. Catalogue offers search, category and detail. | Recompute on edits and identify fixture content. Check zero quantity, threshold equality, units and unauthorized mutation. Preserve the basic catalogue and trigger low-stock alerts.
Weather and warnings | Supervisor sees farm forecast, official hazards and cyclone signals. Monitor alerts the supervisor. Farmer receives a sent warning, opens details and acknowledges. | Show missing feeds as unknown where applicable. Retain source timestamps. Test duplicate forecast updates and retry after an unavailable source.

## Record outcomes and communicate

Module and purpose | Historical path | Target outcome and proposed checks
---|---|---
Labour pay | Farmer previews eligible hours, completed work, tips and overrides, creates and confirms or cancels a payment. Worker sees history and slip. Preserve separate wage records. | Reconcile both calculations under D2. Each slip should trace to its frozen input set and rate. Verify paid items stay excluded after retries.
Finance and reporting | Farmer records nonnegative revenue and category expenses. Eligible roles review transaction lists, payment summaries, analytics, reports and file exports. | Reconcile the same farm and period across list, totals and export. Show how labour and subscriptions affect net income. Test no revenue and multiple supervised farms.
Chat, notifications and presence | Paid, assigned farmer and supervisor use conversations and read markers. Participants receive scoped notices, report requests, status updates and unread counts. | Recheck access on reconnect, link to the exact record and refresh after a missed event. Prove a second farm cannot receive the first farm’s event payload.
Ratings and penalties | Eligible task and inspection participants assess each other. Profiles and transactions reflect evaluations and penalties. Authorized staff manage configuration and review penalties. | Explain eligibility and prior submissions. Reproduce historical scores from applicable configuration and preserve penalty review decisions. Require explicit grants under D3.

## Support and oversight

Module and purpose | Historical path | Target outcome and proposed checks
---|---|---
Customer support | Farmer, worker and supervisor browse published articles, submit categorized tickets, attach evidence, reply, confirm, reopen and rate service. | Keep staff notes private, preserve history and show resolution deadlines. Verify an interrupted attachment upload can resume against the created ticket.
Agent workstation | Agent takes, transfers, prioritizes, investigates and resolves tickets. Staff use internal notes, knowledge and SLA indicators. | Show current owner, waiting party and due state. Reject inactive transfers and race two agents claiming the same ticket.
Support management | Authorized staff oversee tickets, manage agents, categories, policy, knowledge publication and analytics. | Confirm policy changes, visibility and historical reporting. Super Admin initially manages support.
Administration and permissions | Superuser manages accounts, role and user overrides, user search/export, audit, escalations, ratings and transaction oversight. Other admins use role-specific grants. | Display effective authorization and expiry. Verify a stale token and direct endpoint call after a role change. Align guards with approved permissions.
Operations | Operations staff review farm work, requests, visits, complaints and reports. They manage incidents, alerts and errors through assignment, notes and resolution. | Limit Operations Admin to authorized oversight and escalations without automatic domain decision rights. Record actual actor and affected farm and retain domain validation. Show a denied decision with a valid next step.
Technical monitoring | Technical staff inspect system health, metrics, configuration, technical errors, logs and security events. Record error status and notes. | Restrict sensitive data, distinguish unavailable probes from healthy results and verify filters, timestamps and audit coverage.

## Cross-module acceptance

1. Follow a farmer from registration through accepted supervision, payment, planned activity, checked-in worker, approved work, slip and finance summary. Every handoff must expose the next responsible actor and persisted outcome.
2. Replay rejection, correction, cancellation, expiry and duplicate submission using the same actor and a different actor. Compare changed records and notifications. Protect completed and financial history.
3. Test keyboard access, readable validation, small screens, network loss, slow responses and returning via a notification. Preserve entered values through recoverable failures. Attach field errors to the relevant input.
4. Establish baseline response time and query counts for lists, reporting and permissions on representative data before setting performance targets. Confirm agreement across browser dates, server time, IST quota periods and exports.

Review outstanding details in the [decision register](decision-register.md) and historical findings in the [gap analysis](gap-analysis.md).
