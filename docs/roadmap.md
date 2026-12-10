# FarmOps product review and roadmap

**Review snapshot** · 10 December 2026 · postgresql-migration · [7ee39984ab908eaed2049475881590bca06c6387](https://github.com/IIIT-Sricity-FSD-2024-2028/43_ByteFlow/tree/7ee39984ab908eaed2049475881590bca06c6387)

**Status** · The product owner approved D1–D6, the information architecture and the design system. The landing page, signed-in portals and API are implemented. The phases below record the delivery sequence and release checks.

## Review materials

Question | Document
---|---
Which rules are approved? | [Decision register and acceptance criteria](product/decision-register.md)
What should the application do? | [Functional requirements](product/functional-requirements.md)
Who can do it? | [Role journeys and seeded permissions](product/user-roles-and-permissions.md)
What happens after a decision? | [Workflows, validations and transitions](product/business-workflows.md)
What breaks or remains uncertain? | [Gap analysis and evidence](product/gap-analysis.md)
Which interfaces and links matter? | [Page inventory and 166 route declarations](product/page-inventory.md)
How is it connected? | [Architecture, 74 entity mappings and 443 handlers across 43 controllers](technical/existing-architecture.md)
What should carry forward? | [Reuse and rebuild recommendations](technical/reuse-vs-rebuild.md)

## Approved scope

Decision | Commitment | Details still requiring review
---|---|---
D1 | Mandatory onboarding, accepted supervision and agreement-specific confirmed subscription. Keep current terms provisionally. Internal demo-only mock with success, failure, cancellation, transaction history and receipts | Renewals, grace periods, refunds, legacy proofs and non-demo availability
D2 | Preserve intended wages with one authoritative calculation, normalized inputs, historical amounts and single expense recognition | Confirm numerical formula, units, adjustments and historical exceptions against actual slips
D3 | Eight roles, public registration for the three farm roles, Super Admin provisioning and initial support management, one staff portal, explicit least privilege and audited ownership | Per-account migration and fine-grained grants. Operations Admin handles oversight and escalation
D4 | One active employer per worker, multiple invitations, many workers per farmer and multiple farms per supervisor. Preserve history and outstanding wages | Pending work, time and leave on exit, overlapping historical links
D5 | Shared password validation, sessions, revocation and HTTP and socket isolation | Final credential limits, existing-password transition and session duration
D6 | Complete core agricultural and operational work, manual assignment, reminders, alerts, explainable crop recommendations and weather-aware revisions requiring supervisor proposal and farmer acceptance | Scoring, reference governance, weather thresholds, freshness and notification timing

Retain catalogue and reference data, soil assessment and historical yield reporting. The [deferred scope](product/decision-register.md#deferred-scope) covers advanced agricultural extensions, live commerce and external payments.

## Delivery sequence and verification

Phase | Dependencies and proposed work | Exit evidence
---|---|---
1. Information architecture | Approved. The information architecture covers the eight role journeys and authorized tasks | Owner-reviewed coverage for each role and decision
2. Baseline and access | Verify the implementation against an isolated baseline. Review historical identities and grants, shared sessions, staff provisioning, record ownership and event privacy | Denied cross-account access and reproducible migration checks
3. Supervision and subscription | Verification, profile, location, accepted relationship, provisional plans, demo configuration and transaction history | Failed or cancelled attempts stay locked. Only matching confirmed success unlocks a fully onboarded farmer
4. Planning and advice | Plot and soil data, season and rotation references, budget, crop history and current forecast coverage. Complete ranking, approval, inspections, reminders and weather revisions | Explained recommendations, farmer selection, preserved versions and actuals, duplicate-safe warnings
5. Workforce | Reconciled employment links and departure rules. Complete manual tasks, time, leave, issues and stock alerts | One active employment, correctly attributed work and retained liabilities
6. Settlement and analytics | Confirmed formula examples, approved time, completed work, tips, adjustments and prior payments | Matching slips and exports, historical totals and one expense per source
7. Support and operations | Apply D3 throughout. Verify messaging, customer support, escalations, ratings, technical monitoring and staff audits | Authorized delivery, private case records and no inherited farmer or supervisor actions
8. Release review | Recheck accessibility, reliability, migration, legacy links and environment isolation | Owner acceptance, recoverable history and verified demo boundary

## Evidence boundary

The review used a read-only source snapshot, route and controller declarations, service and repository logic, Redux state, migrations, PDF specifications, prior audits and tests as written. Runtime validation, deployed configuration, historical balances and user observation require a subsequent authorized stage. The review deliverables are the nine Markdown documents in this workspace.
