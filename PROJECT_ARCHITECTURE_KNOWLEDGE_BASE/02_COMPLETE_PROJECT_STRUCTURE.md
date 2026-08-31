# 02 — Complete Project Structure

## Repository root

```
43_ByteFlow/
├── README.md                          # Project description
├── definition.yml                     # Original task spec (YAML)
├── prompt.md                          # This whole prompt
├── start.sh                           # One-command launcher
├── start.bat                          # Windows launcher
├── backend/                           # NestJS server
├── frontend/                          # Static HTML/JS UI
├── audit-report/                      # Independent grading notes
│   ├── 18-post-implementation-readiness.md
│   └── 19-independent-audit.md
├── .run/                              # Runtime PID + log files
├── .omc/                              # OMC orchestration state (gitignored)
├── .obsidian/                         # Local Obsidian vault config
├── Database Schema.pdf                # Reference (not authoritative)
├── ER Diagram.pdf                     # Reference (not authoritative)
├── Software Requirements Specification (SRS).pdf
├── DomainExpertInteraction.md
└── Videos/                            # Demo videos
```

The PDF documents and `DomainExpertInteraction.md` describe the **intended** system. The source of truth is always `backend/src/`, `frontend/`, and `start.sh`.

---

## `backend/` — NestJS application

```
backend/
├── package.json                       # 27 prod deps, 22 dev deps
├── package-lock.json
├── tsconfig.json, tsconfig.build.json
├── nest-cli.json
├── .env.example                       # PORT=8000, JWT_SECRET, CORS_ORIGINS
├── .env                               # gitignored
├── .gitignore
├── .eslintrc.js
├── data/
│   └── byteflow-data.json             # Runtime "database" (JSON file)
├── logs/                              # Rotating file logs
├── uploads/                           # Multer upload destination (NOT served)
├── dist/                              # nest build output
├── node_modules/
├── test-full-capacity-and-chat.js     # Ad-hoc stress / capacity test
└── src/
    ├── main.ts                        # Bootstrap (helmet, CORS, pipes, swagger, static)
    ├── app.module.ts                  # Root module + middleware binding
    ├── agribazaar/                    # Marketplace catalogue
    ├── analytics/                     # /api/analytics/report
    ├── attendance/                    # Worker check-in/out
    ├── auth/                          # JWT auth + login + register
    ├── common/                        # Cross-cutting (guards, filters, etc.)
    ├── crops/                         # Crop planning
    ├── farmers/                       # Farmer-specific profile updates
    ├── finance/                       # Finance records
    ├── inspections/                   # Field inspections
    ├── issues/                        # Issue reporting
    ├── leaves/                        # Leave applications
    ├── messages/                      # Internal chat
    ├── onboarding/                    # Farmer onboarding guard/status
    ├── payments/                      # Payment intent (stub)
    ├── plans/                         # System + supervisor plans
    ├── presence/                      # Online user count
    ├── resources/                     # Inventory
    ├── suggestions/                   # Supervisor → farmer suggestions
    ├── supervisions/                  # Plan discovery + requests
    ├── tasks/                         # Task assignment
    ├── upload/                        # File upload (Multer)
    ├── users/                         # User CRUD + login lookup
    ├── verifications/                 # Supervisor KYC + user approvals
    └── wages/                         # Wage calculation
```

### Purpose of each `backend/src/` subdirectory

| Directory | Purpose | Important files |
| --- | --- | --- |
| `auth/` | Login, register, JWT issuance, `/auth/me` | `auth.controller.ts`, `auth.service.ts`, `auth.module.ts`, `guards/jwt-auth.guard.ts`, `strategies/jwt.strategy.ts`, `strategies/local.strategy.ts`, `jwt.config.ts`, `jwt.module.ts`, `jwt-auth.module.ts` |
| `users/` | CRUD over users, role filtering, approval | `users.controller.ts`, `users.service.ts`, `users.repository.ts`, `users.module.ts`, `entities/user.entity.ts`, `dto/`, `name.utils.ts`, `user-sanitize.utils.ts` |
| `tasks/` | Tasks assigned by farmer to workers | `tasks.controller.ts`, `tasks.service.ts`, `tasks.repository.ts` |
| `crops/` | Crop records and timelines | `crops.controller.ts`, `crops.service.ts`, `crops.repository.ts`, `dto/`, `entities/` |
| `resources/` | Seeds, fertilizers, pesticides, equipment | `resources.controller.ts`, `resources.service.ts`, `resources.repository.ts` |
| `issues/` | Issue tracking with assignment | `issues.controller.ts`, `issues.service.ts`, `issues.repository.ts` |
| `attendance/` | Worker check-in / check-out / approval | `attendance.controller.ts`, `attendance.service.ts`, `attendance.repository.ts` |
| `wages/` | Wage calculation + payment | `wages.controller.ts`, `wages.service.ts`, `wages.repository.ts` |
| `leaves/` | Leave apply / approve / reject | `leaves.controller.ts`, `leaves.service.ts`, `leaves.repository.ts` |
| `messages/` | Chat-style messages between users | `messages.controller.ts`, `messages.service.ts`, `messages.repository.ts` |
| `inspections/` | Field inspections + inspection requests | `inspections.controller.ts`, `inspections.service.ts`, `inspection-request.service.ts`, `inspections.repository.ts`, `inspection-request.repository.ts` |
| `suggestions/` | Supervisor-to-farmer advice | `suggestions.controller.ts`, `suggestions.service.ts`, `suggestions.repository.ts` |
| `finance/` | Income, expenses, summary | `finance.controller.ts`, `finance.service.ts`, `finance.repository.ts` |
| `verifications/` | Supervisor KYC + user approval | `verifications.controller.ts`, `verifications.service.ts` |
| `plans/` | System + supervisor-authored plans | `plans.controller.ts`, `plans.service.ts`, `system-plans.ts` |
| `supervisions/` | Plan discovery + supervision requests | `supervisions.controller.ts`, `supervisions.service.ts` |
| `agribazaar/` | Static catalogue of agri products | `agribazaar.controller.ts`, `agribazaar.service.ts`, `data/` (seed data) |
| `analytics/` | Aggregated reporting | `analytics.controller.ts`, `analytics.service.ts` |
| `onboarding/` | Farmer onboarding status + guard | `onboarding.controller.ts`, `onboarding.service.ts`, `farmer-onboarding.guard.ts` |
| `payments/` | Payment intent + confirmation (stub) | `payments.controller.ts`, `payments.service.ts` |
| `upload/` | Multer-based file upload | `upload.controller.ts`, `upload.service.ts` |
| `farmers/` | Farmer-only update endpoints | `farmers.controller.ts`, `farmers.service.ts`, `farmers.repository.ts` |
| `presence/` | Online-user count | `presence.controller.ts`, `presence.module.ts` |
| `common/` | Cross-cutting concerns | See below |

### `backend/src/common/`

```
common/
├── common.module.ts                   # (mostly empty)
├── data-file.ts                       # loadData / saveData (JSON file IO)
├── data-store.ts                      # inMemoryStore + initStore + seed
├── index.ts                           # barrel
├── decorators/
│   └── roles.decorator.ts             # @Roles() + ROLES_KEY
├── enums/
│   ├── crop-status.enum.ts
│   ├── index.ts
│   ├── issue-status.enum.ts
│   ├── resource-type.enum.ts
│   ├── role.enum.ts                   # UserRole
│   └── task-status.enum.ts
├── filters/
│   ├── validation-exception.filter.ts # Global APP_FILTER
│   └── validation-exception.filter.spec.ts
├── gateways/
│   └── broadcast.gateway.ts           # Socket.IO gateway
├── guards/
│   └── roles.guard.ts                 # x-role + x-user-id guard
├── interceptors/
│   └── response.interceptor.ts        # Wraps responses in { success, data, message }
├── logging/
│   ├── file-logger.service.ts         # Rotating file logger
│   ├── file-logger.service.spec.ts
│   └── logging.module.ts
├── middleware/
│   ├── request-logger.middleware.ts   # Per-request log
│   ├── request-logger.middleware.spec.ts (does not exist; only test in rate-limit)
│   ├── rate-limit.middleware.ts       # 100 req/min/IP
│   └── rate-limit.middleware.spec.ts
├── modules/
│   └── rate-limit.module.ts           # exists but not imported
├── supervisors/                       # (empty / minor)
└── utils/
    ├── date.utils.ts
    └── sanitize.utils.ts
```

---

## `frontend/` — Static HTML/JS application

The frontend is a **collection of independent HTML pages**, each in its own sub-folder, all using one shared `api-client.js`.

```
frontend/
├── api-client.js                      # The ONLY API SDK + WS client (852 LOC)
├── figma-api.js                       # Figma mock helpers (not used by backend)
├── figma-example.js                   # Example script
├── opencode.jsonc
├── package-lock.json
├── finiancial_managment_index.html    # Standalone finance page
├── global/                            # Landing / role-routing
├── unified-login/                     # Unified login
├── superuser-login/
├── supervisor-login/
├── farmer-login/
├── worker-login/
├── superuser-dashboard/
├── supervisor-dashboard/
├── farmer-dashboard/
├── worker-dashboard/
├── add-fertilizer/                    # Resource-type specific pages
├── add-pesticide/
├── add-new-resource/
├── add-new-worker/
├── apply-leave/
├── assign-task/
├── create-task/
├── create-new-task/
├── edit-task/         (and edit-task-1..4, edit-task-farmer)
├── task-details-farmer/
├── tasks-allotment/
├── crop-planning/
├── crop-timeline/
├── crop-timeline-view/
├── modify-crop-timeline/
├── complete-farmer-profile/
├── find-supervisors/
├── inspect-supervisor/
├── supervisor-verification/
├── select-subscription/
├── my-supervision-plans/
├── plan-new-crop/
├── profile-settings-farmer/
├── settings-supervisor/
├── register/
├── reminders/
├── report-analytics/
├── worker-management-farmer/
├── worker-details-farmer/
├── resource-management/
├── update-stock/
├── reported-issue-worker/
├── report-new-issue-farmer/
├── report-new-issue-worker/
├── farmer-issue-dashboard/
├── farmer-payment/
├── farmer-wages-management/
├── attendance-management/
├── worker-attendance/
├── worker-wages/
├── audit-logs/
├── user-management/
├── roles-permissions/
├── warnings-alerts/
├── chat-with-farmer/
├── chat-with-supervisor/
├── supervisor-analytics/
├── supervisor-crop-timelines/
├── monthly-farm-activity/
├── wheat-crop-activity/
├── disease-guide/         (and 3 disease sub-pages)
├── disease-bacterial-blight/
├── disease-corn-smut/
├── disease-leaf-rust/
├── symptoms-guide/
├── pesticides/           (and many pesticide sub-pages)
├── fertilizers/          (and many fertilizer sub-pages)
├── weeds-guide/          (and several weed sub-pages)
├── view-guide-weeds/
├── view-safety-pesticides/
├── view-application-fertilizer/
└── js/                                 # small helper scripts
```

Each `frontend/<page>/` folder contains an `index.html` and probably a `style.css` and/or `script.js`. (Not every folder was opened individually during this audit; the structure is consistent with the listing produced by `ls`.)

The **single source of truth for frontend ↔ backend communication is `frontend/api-client.js`**. It exposes a global `apiClient` instance with methods like `getTasks()`, `createCrop(data)`, `sendMessage(data)`, etc., each of which maps to one REST call.

---

## `audit-report/`

Two markdown files produced by an independent audit:

- `audit-report/18-post-implementation-readiness.md` — checklist.
- `audit-report/19-independent-audit.md` — final verification report with the R1–R15 score matrix, F-001 to F-003 findings, and the 78/100 readiness score.

The findings in these files are treated as **authoritative for "what is actually broken"** in this knowledge base.

---

## `.run/`, `.omc/`, `.obsidian/`

- `.run/` — runtime artefacts (`app.pid`, `app.log`, `startup.log`) created by `start.sh`. Gitignored.
- `.omc/` — orchestration state. Gitignored.
- `.obsidian/` — local vault configuration. Gitignored.

---

## What's notable about the structure

- **No `tests/` directory at the project root.** Tests live next to source files as `*.spec.ts`.
- **No CI/CD configuration checked in.** No `.github/workflows`, no `Jenkinsfile`, no `gitlab-ci.yml`.
- **No Docker files** in the project root.
- **TypeORM `entities/` directories exist** but are dead code (see `38_IMPLEMENTATION_GAPS.md`).
- **Top-level `package-lock.json`** and **`frontend/package-lock.json`** exist but `frontend/package.json` is **missing** — `frontend/` is plain static assets.
- **No `frontend/index.html`** at the root of `frontend/`. The launch URL is `/global/index.html`.
