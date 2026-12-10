# FarmOps reuse and rebuild decisions

## Approved boundaries and proposed reuse

The [six decisions](../product/decision-register.md) govern product behaviour. Each implementation choice below is a proposal for a later stage. The source inventory describes the previous application.

- **Subscriptions.** Reuse offer terms and history. Replace self-confirmation as an access signal with a backend decision for the accepted agreement. Isolate demonstration-only success, failure and cancellation. Require references and receipts and keep provider integration deferred.
- **Wages.** Preserve both historical ledgers. Compare the database test, farmer client, legacy rates and real slips. Select the authoritative formula only after reconciliation. Use a single service for previews and settlements, with adjustments and downstream expense deduplication.
- **Staff and identity.** Reuse explicit protections and audit records. Replace broad role equivalence, fragmented login handling and inconsistent session cleanup. Use the eight approved names, one staff portal and centralized action and ownership checks across HTTP and sockets. Super Admin provisions staff and manages support.
- **Employment.** Retain invitation and history logic. Replace simultaneous active links with one active employment, backed by transactional checks and a database constraint. Link each worker’s work, leave, time and obligations to its original employment. Resolve departure cases before conversion.
- **Agricultural intelligence.** Reuse assessment, rotation, reference, soil and crop history logic for a proposed rule-based ranking. Test explanations and farmer choice with missing inputs. Reuse weather sources, notifications and version history for conflict suggestions. Check stale forecasts, duplicate signals and competing revisions. Supervisor proposes and Farmer accepts before any schedule change.
- **Operational alerts.** Reuse activity dates and stock thresholds. Complete agricultural reminders, overdue and low-stock notices with recipient checks, retry protection and cancellation of superseded reminders. Preserve manual work assignment, historical yield analytics and basic catalogue data.

Retain domain rules with observable outcomes. Refactor a service when ownership, data integrity or integration needs a boundary change. Rebuild presentation where the current interaction obscures the workflow. These are recommendations for review. [Implementation index](existing-architecture.md) · [Evidence](../product/gap-analysis.md)

## Module decisions

Module | Reuse candidate | Refactor or rebuild | Evidence required before replacement
---|---|---|---
Entry and identity | AuthService, bcrypt, versioned JWT, SessionService, reset code handling | Unify storage and request recovery. Rebuild role entry behind existing landing links. Separate startup provisioning | Login, recovery, revocation and role change across tabs and sockets, D5
Profiles and onboarding | OnboardingService and server-derived steps | Protect FarmersService and map farmer profiles to user IDs. Centralize gate refresh | Anonymous and cross-owner denial, paid and locked deep links
Verification | VerificationsService, verification rules, private files, audit and reference data | Share one decision path with VerificationAdminService. Rebuild dossier and correction flow around submission versions | Concurrent claim, version-specific approval, expiry and private file checks
Discovery | NearbySupervisorsService, geospatial logic, system templates and SupervisionsService | Surface effective radius, eligibility, seat state, expiry and agreement history | Distance boundary, last seat, expired request and prior agreement
Subscriptions | PaymentsService proof validation, review and transaction reads | Use the D1 internal mock only in demo and validate agreement-specific payment | Retry, cancellation, failure, receipt and replaced agreement
Land and planning | PlotsService, soil estimate, reference data, AssessmentService, crop-planning PlansService and transition functions | Separate subscription PlansService from crop plan naming. Rebuild version comparison and acceptance interactions | Golden assessment inputs, exception reasons, amendments and preservation of actuals
Crop monitoring | CropsService, progress, crop history and existing timelines | Keep a compatibility path for legacy crops. Derive accepted-plan edits from one authority | Plan, crop and history agree after accept, revise, cancel and complete
Staff relationships | WorkerFarmerRequestsService invitation, response and departure transactions | Reconcile assignedFarmerId, createdBy and accepted links under D4 | Race two offers, reject double employment, test departure and retained obligations
Attendance and leave | AttendanceRepository, location evaluation, LeavesService and date validators | Consolidate farm context, clock usage and conflict feedback | Two-stage approval, overnight work, overlapping requests and rejection
Tasks and board | TasksService, TaskBoardService, assignment checks, review and tips | Preserve separate acceptance and work states. Rebuild work detail and review actions around eligibility | Race claims, timeout, location denial, hold, send-back and single payment
Visits and reports | InspectionRequestService, VisitQuotaService, InspectionsService, SuggestionsService author checks | Scope report reads. Connect request, linked task and report through shared IDs | Month boundary, repeated acceptance, unauthorized read and protected completion
Issues | IssuesService history, task ownership, evidence and escalation rules | Unify update and status checks and retain actor context in delegated actions | Worker confirmation, reopen count, staff exception and attachment denial
Stock and products | ResourcesService and quantity threshold logic | Rebuild stock feedback and distinguish catalogue fixtures. Retain basic reference data under D6 | Threshold equality, zero stock and data provenance
Weather | FarmLocationService, FarmWeatherService, source adapters, WeatherMonitorService | Preserve human warning step. Expose feed freshness and deduplicate concurrent jobs | Partial feed failure, repeated hazard, authorized warning and read receipt
Wages | WorkerPaymentsService breakdown, tips and slips. Preserve WagesRepository history | Reconcile units, overlapping periods, null farmer rows and reserved work before consolidation | D2 reference calculations, duplicate confirmation and unchanged historical amounts
Finance and analytics | FinanceService validation, transaction projections, CSV/PDF and AnalyticsService KPI definitions | Make farm and period scope explicit. Separate aggregate reads from expensive details | Match rows, totals and exports for single and multiple farms
Communication | MessagesService eligibility, NotificationsService read state and signed socket identity | Consolidate chat and message state after mapping consumers. Restrict event recipients | Cross-farm isolation, reconnection, duplicate event and former assignment
Ratings | RatingsService, engine, profiles and configuration | Review ordinary admin guard and preserve evaluation provenance | Duplicate target, ineligible event, penalties and configuration access
Support customers | SupportTicketsService, attachment checks and published knowledge | Rebuild customer thread around allowed actions and retained input | Internal-note isolation, retry, reopen window and feedback uniqueness
Care and support administration | SupportAccess, SupportAgentService, SupportAdminService, SLA and KB services | Assign support management to Super Admin. Separate public and internal content | Transfer, assignment race, deactivated agent, SLA and article visibility
Governance | AdminService explicit protections, audit, role defaults and individual overrides | Define precedence under D3. Batch matrix reads and centralize effective authorization | Test eight target roles on writes, reads and exports. Check four retired roles for denied access
Operations | OperationsService reports, incident and alert repositories | Keep Operations Admin focused on oversight and escalation. Preserve original actor in history | No inherited farm decisions, incident and alert history
Technical | TechnicalAdminService, ApiMetricsService, SystemMonitorService, technical errors and security events | Clarify error sources, redact sensitive data and bound queries | Unavailable dependency, restricted logs and recorded resolution

## Preservation and migration criteria

1. Capture anonymized fixtures for each state and historical record type. Inventory existing clients, redirects, DTOs, exports, jobs and event consumers against the source-linked indexes. Exercise the existing test suites in an isolated environment after authorization.
2. Rehearse migration from both a clean schema and an upgraded copy. Compare migration names, constraints, archive and quarantine counts. Preserve user IDs, accepted versions, timestamps, document references, audit actors, currency, task joins and payment breakdowns.
3. Reconcile ambiguous records separately. Examples include a paid user with a different active agreement, an unassigned historical shift, a legacy crop without a plan or an account with conflicting role and grant state. Obtain explicit business disposition before backfill.
4. Compare old and candidate results for permitted and denied requests. Include HTTP status, normalized payload, persisted effects, notification recipients and exported totals. Resolve intentional differences against the decision register.
5. Trial one workflow at a time with a recoverable database snapshot. Require a rollback rehearsal, equivalent historical reads and a known owner for outstanding discrepancies before retiring an adapter.

## Frontend boundary

The landing page owns marketing and its two existing navigation targets. The application owns identity, authenticated records and role-specific tasks. Reuse selectors, validation helpers and reducers only after comparing their account reset and invalidation behaviour. Rebuild application views around the decision a user needs to make and the evidence supporting it. Preserve authorized bookmarks through tested redirects. Retired links cannot grant staff privileges. [Page inventory](../product/page-inventory.md)
