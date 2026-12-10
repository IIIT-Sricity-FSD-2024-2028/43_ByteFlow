# FarmOps information architecture

Proposed destinations for the eight approved roles. Route names are proposals. Access follows the [decision register](../product/decision-register.md) and [role permissions](../product/user-roles-and-permissions.md).

## Entry and shared navigation

| Access | Routes and behaviour |
|---|---|
| Public | Keep the landing page at `/` and its `/login` and `/register` destinations. One login for all roles. Registration offers Farmer, Supervisor and Worker. Use `/forgot-password` and `/reset-password` for recovery. |
| Signed in | `/app` resumes an authorized destination or opens the role home. Header links to `/notifications` and `/account` for profile, security and sign-out. |
| Three agricultural roles | Sidebar footer links to `/help` for articles and personal tickets, with threads at `/help/tickets/:id`. Ratings live in `/account?tab=ratings` and open from eligible completed work or visits. |
| Farmer and Supervisor | Header opens `/messages/:threadId` from the shared `/messages` inbox. Check the active relationship and payment before showing conversations. |
| Role protected | Agricultural roles use their own prefix. Five staff roles share `/staff`. Check permissions and record scope on every direct link. Return expired sessions to login and denied requests to a safe access message with a home link. |

Every sidebar starts with **Dashboard** at the role prefix. Below, bold labels group links and parentheses identify tabs. Append the listed paths to the prefix. Use `/:id` for durable record details and `?tab=` for related views. Preserve filters and scroll position on return.

## Agricultural workspaces

| Role and home | Sidebar groups and pages | Dashboard priorities in order |
|---|---|---|
| Farmer · `/farmer` | **Farm** · Crops `/crops` (plans, timelines, plots and soil, history), Weather `/weather`, Inventory `/inventory` (stock, catalogue). **Work** · Tasks `/tasks` (schedule, review, issues), Team `/team` (workers, invitations, attendance, leave). **Advisory** · Supervision `/supervision` (agreement, subscription, receipts), Visits `/visits` (requests, reports). **Business** · Finance `/finance` (wages, expenses, transactions), Analytics `/analytics`. | First missing setup step, then time-sensitive approvals, overdue work, upcoming activities, weather and low stock. Link each item to the affected record. |
| Supervisor · `/supervisor` | **Portfolio** · Farms `/farms` (requests, assignments, capacity), Verification `/verification` (workplace, evidence, status). **Advisory** · Plans `/plans`, Weather `/weather`, Visits `/visits` (schedule, reports), Issues `/issues`, Analytics `/analytics`. | Verification blockers, then weather conflicts, pending reviews, today’s visits and farmer requests. Farm detail links to scoped records and permitted workforce summaries. |
| Worker · `/worker` | **Work** · Tasks `/tasks` (assigned, open board, schedule, issues), Time `/time` (attendance, leave). **Employment** · Employment `/employment` (find farmer, invitations, current and past jobs), Wages `/wages` (outstanding, slips). | With no job, show invitations and search. Otherwise show shift status, timed offers, next task, returned work and pending pay. Keep previous slips reachable. |

## Unified staff portal

One dashboard at `/staff` and one sidebar built from explicit permissions. Hide empty groups. Staff provisioning belongs to Super Admin. Shared record views expose only permitted actions.

| Role | Sidebar group and destinations under `/staff` | Dashboard priorities |
|---|---|---|
| Verification Admin | **Verification** · Applications `/applications` (queue, claimed, history). Detail combines documents, identity checks, blockers and decision. | Unclaimed applications, my reviews, resubmissions and expiring credentials |
| Operations Admin | **Operations** · Oversight `/operations` (farms, work, visits, reports), Escalations `/escalations`, Incidents `/incidents` (alerts, errors, history). | Urgent escalations, unresolved incidents and overdue operations. Route farm decisions to their owners. |
| Technical Admin | **Systems** · Health `/health` (services, API metrics, configuration), Diagnostics `/diagnostics` (errors, logs, security events). | Failing checks, stale probes, error trends and assigned investigations |
| Customer Support Agent | **Support** · Tickets `/tickets` (mine, unassigned, authorized queues), Knowledge `/knowledge`. | Replies due, unassigned cases and approaching service deadlines |
| Super Admin | **Governance** · People `/people` (users, staff, permissions), Audit `/audit`, Transactions `/transactions`, Ratings `/ratings`. **Support** · Tickets and Knowledge above, Support management `/support` (agents, categories, service levels, analytics). | Account exceptions, recent privileged changes, payment exceptions and support backlog |

## Shared layouts and journeys

Use a focused form for entry and setup, a dashboard linking to filtered lists, and a list → detail pattern for operational records. Keep short decisions in context. Give multi-step plans and evidence reviews a full page. Notifications open the authorized record directly.

- **First farm** · `/farmer/setup` → profile and location → Supervision → accepted agreement → payment → receipt → dashboard. Keep setup, account and help accessible while locked. Failed or cancelled attempts return to the same agreement.
- **Qualification** · Supervisor submits verification → reviewer claims application → requests corrections or decides → Supervisor sees status and next step. Gate assignment actions on eligibility.
- **Growing season** · Crops → recommendations → farmer selects and submits → Supervisor reviews → Farmer accepts. Weather conflicts open the affected activity for supervisor revision and farmer comparison. Keep the accepted timeline visible until acceptance.
- **Field work** · Employment accepted → check-in approved → manual assignment or claim → progress and issues → farmer review → approved checkout → Finance → worker slip. A second active job is blocked.
- **Support** · Help → ticket → agent response or authorized escalation → customer confirmation or reopen. Keep internal notes private.
