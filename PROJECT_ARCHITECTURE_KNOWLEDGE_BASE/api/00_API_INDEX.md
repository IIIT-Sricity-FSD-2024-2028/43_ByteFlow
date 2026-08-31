# API Index

Master table of every HTTP route, generated from `backend/src/`. Every row references the controller file. Roles are derived from `@UseGuards(RolesGuard)` (class-level) and `@Roles(...)` (method-level). `RolesGuard` short-circuits to `true` when no `@Roles()` is set.

| # | Method | Path | Controller file | Class guards | Method @Roles | Authz risk |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | POST | /api/auth/login | auth/auth.controller.ts | none | none | none (public) |
| 2 | POST | /api/auth/register | auth/auth.controller.ts | none | none | none (public) |
| 3 | GET | /api/auth/me | auth/auth.controller.ts | JwtAuthGuard | none | enforced (JWT) |
| 4 | GET | /api/users | users/users.controller.ts | RolesGuard | none | **HIGH (F-001)** |
| 5 | GET | /api/users/:id | users/users.controller.ts | RolesGuard | none | medium |
| 6 | GET | /api/users/role/:role | users/users.controller.ts | RolesGuard | none | medium |
| 7 | GET | /api/users/search/query | users/users.controller.ts | RolesGuard | none | medium |
| 8 | GET | /api/users/farmers/overview | users/users.controller.ts | RolesGuard | SUPERVISOR | enforced |
| 9 | GET | /api/users/supervisor/:id/farmers | users/users.controller.ts | RolesGuard | none | medium |
| 10 | POST | /api/users | users/users.controller.ts | RolesGuard | none | medium |
| 11 | PUT | /api/users/:id | users/users.controller.ts | RolesGuard | none | medium |
| 12 | DELETE | /api/users/:id | users/users.controller.ts | RolesGuard | none | medium |
| 13 | GET | /api/users/pending-approvals | users/users.controller.ts | RolesGuard | none | medium |
| 14 | PATCH | /api/users/:id/approve | users/users.controller.ts | RolesGuard | none | medium |
| 15 | PATCH | /api/users/:id/reject | users/users.controller.ts | RolesGuard | none | medium |
| 16 | POST | /api/users/link-worker | users/users.controller.ts | RolesGuard | none | medium |
| 17 | PUT | /api/users/:id/farmer-profile | users/users.controller.ts | RolesGuard | none | medium |
| 18 | POST | /api/farmers | farmers/farmers.controller.ts | RolesGuard | none | low |
| 19 | GET | /api/farmers/:id | farmers/farmers.controller.ts | RolesGuard | none | low |
| 20 | PATCH | /api/farmers/:id | farmers/farmers.controller.ts | RolesGuard | none | low |
| 21 | GET | /api/tasks | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 22 | GET | /api/tasks/:id | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 23 | GET | /api/tasks/status/:status | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 24 | GET | /api/tasks/priority/:priority | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 25 | GET | /api/tasks/worker/:workerId | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 26 | POST | /api/tasks | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 27 | PUT | /api/tasks/:id | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 28 | PATCH | /api/tasks/:id/status | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 29 | DELETE | /api/tasks/:id | tasks/tasks.controller.ts | RolesGuard | none | medium |
| 30 | GET | /api/crops | crops/crops.controller.ts | RolesGuard | none | medium |
| 31 | GET | /api/crops/:id | crops/crops.controller.ts | RolesGuard | none | medium |
| 32 | GET | /api/crops/field/:field | crops/crops.controller.ts | RolesGuard | none | medium |
| 33 | GET | /api/crops/season/:season | crops/crops.controller.ts | RolesGuard | none | medium |
| 34 | GET | /api/crops/status/:status | crops/crops.controller.ts | RolesGuard | none | medium |
| 35 | POST | /api/crops | crops/crops.controller.ts | RolesGuard | none | medium |
| 36 | PUT | /api/crops/:id | crops/crops.controller.ts | RolesGuard | none | medium |
| 37 | DELETE | /api/crops/:id | crops/crops.controller.ts | RolesGuard | none | medium |
| 38 | GET | /api/crops/:id/timeline | crops/crops.controller.ts | RolesGuard | none | medium |
| 39 | PUT | /api/crops/:id/timeline | crops/crops.controller.ts | RolesGuard | none | medium |
| 40 | POST | /api/crops/:id/timeline/confirm | crops/crops.controller.ts | RolesGuard | none | medium |
| 41 | POST | /api/crops/:id/timeline/request | crops/crops.controller.ts | RolesGuard | none | medium |
| 42 | GET | /api/resources | resources/resources.controller.ts | RolesGuard | none | medium |
| 43 | GET | /api/resources/pesticides | resources/resources.controller.ts | RolesGuard | none | medium |
| 44 | GET | /api/resources/fertilizers | resources/resources.controller.ts | RolesGuard | none | medium |
| 45 | GET | /api/resources/low-stock/all | resources/resources.controller.ts | RolesGuard | none | medium |
| 46 | GET | /api/resources/type/:type | resources/resources.controller.ts | RolesGuard | none | medium |
| 47 | GET | /api/resources/:id | resources/resources.controller.ts | RolesGuard | none | medium |
| 48 | POST | /api/resources | resources/resources.controller.ts | RolesGuard | none | medium |
| 49 | PUT | /api/resources/:id | resources/resources.controller.ts | RolesGuard | none | medium |
| 50 | DELETE | /api/resources/:id | resources/resources.controller.ts | RolesGuard | none | medium |
| 51 | GET | /api/issues | issues/issues.controller.ts | RolesGuard | none | medium |
| 52 | GET | /api/issues/stats/overview | issues/issues.controller.ts | RolesGuard | none | medium |
| 53 | GET | /api/issues/:id | issues/issues.controller.ts | RolesGuard | none | medium |
| 54 | GET | /api/issues/status/:status | issues/issues.controller.ts | RolesGuard | none | medium |
| 55 | GET | /api/issues/category/:category | issues/issues.controller.ts | RolesGuard | none | medium |
| 56 | POST | /api/issues | issues/issues.controller.ts | RolesGuard | none | medium |
| 57 | PUT | /api/issues/:id | issues/issues.controller.ts | RolesGuard | none | medium |
| 58 | PATCH | /api/issues/:id/status | issues/issues.controller.ts | RolesGuard | none | medium |
| 59 | PATCH | /api/issues/:id/assign | issues/issues.controller.ts | RolesGuard | none | medium |
| 60 | DELETE | /api/issues/:id | issues/issues.controller.ts | RolesGuard | none | medium |
| 61 | POST | /api/attendance/check-in | attendance/attendance.controller.ts | RolesGuard | none | medium |
| 62 | PATCH | /api/attendance/check-out | attendance/attendance.controller.ts | RolesGuard | none | medium |
| 63 | PATCH | /api/attendance/approve | attendance/attendance.controller.ts | RolesGuard | none | medium |
| 64 | GET | /api/attendance/by-date/:date | attendance/attendance.controller.ts | RolesGuard | none | medium |
| 65 | GET | /api/attendance/user/:userId | attendance/attendance.controller.ts | RolesGuard | none | medium |
| 66 | PUT | /api/attendance/:id | attendance/attendance.controller.ts | RolesGuard | none | medium |
| 67 | GET | /api/wages/:userId | wages/wages.controller.ts | RolesGuard | none | medium |
| 68 | POST | /api/wages/calculate | wages/wages.controller.ts | RolesGuard | none | medium |
| 69 | PATCH | /api/wages/:id/paid | wages/wages.controller.ts | RolesGuard | none | medium |
| 70 | GET | /api/leaves/:userId | leaves/leaves.controller.ts | RolesGuard | none | medium |
| 71 | GET | /api/leaves/pending/all | leaves/leaves.controller.ts | RolesGuard | none | medium |
| 72 | POST | /api/leaves | leaves/leaves.controller.ts | RolesGuard | none | medium |
| 73 | PATCH | /api/leaves/:id/approve | leaves/leaves.controller.ts | RolesGuard | none | medium |
| 74 | PATCH | /api/leaves/:id/reject | leaves/leaves.controller.ts | RolesGuard | none | medium |
| 75 | GET | /api/messages | messages/messages.controller.ts | RolesGuard | none | medium |
| 76 | GET | /api/messages/:id | messages/messages.controller.ts | RolesGuard | none | medium |
| 77 | GET | /api/messages/user/:userId | messages/messages.controller.ts | RolesGuard | none | medium |
| 78 | GET | /api/messages/conversation | messages/messages.controller.ts | RolesGuard | none | medium |
| 79 | GET | /api/messages/supervisor/:id/conversations | messages/messages.controller.ts | RolesGuard | none | medium |
| 80 | GET | /api/messages/farmer/:id/supervisor-chat | messages/messages.controller.ts | RolesGuard | none | medium |
| 81 | POST | /api/messages | messages/messages.controller.ts | RolesGuard | none | medium |
| 82 | PUT | /api/messages/:id | messages/messages.controller.ts | RolesGuard | none | medium |
| 83 | PUT | /api/messages/:id/read | messages/messages.controller.ts | RolesGuard | none | medium |
| 84 | PUT | /api/messages/conversation/read | messages/messages.controller.ts | RolesGuard | none | medium |
| 85 | DELETE | /api/messages/:id | messages/messages.controller.ts | RolesGuard | none | medium |
| 86 | GET | /api/inspections | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 87 | GET | /api/inspections/:id | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 88 | POST | /api/inspections | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 89 | PUT | /api/inspections/:id | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 90 | DELETE | /api/inspections/:id | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 91 | GET | /api/inspections/requests/all | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 92 | GET | /api/inspections/requests/pending | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 93 | GET | /api/inspections/requests/:id | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 94 | POST | /api/inspections/requests | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 95 | PUT | /api/inspections/requests/:id/respond | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 96 | DELETE | /api/inspections/requests/:id | inspections/inspections.controller.ts | RolesGuard | none | medium |
| 97 | GET | /api/suggestions | suggestions/suggestions.controller.ts | RolesGuard | none | medium |
| 98 | GET | /api/suggestions/:id | suggestions/suggestions.controller.ts | RolesGuard | none | medium |
| 99 | GET | /api/suggestions/farmer/:id | suggestions/suggestions.controller.ts | RolesGuard | none | medium |
| 100 | GET | /api/suggestions/supervisor/:id | suggestions/suggestions.controller.ts | RolesGuard | none | medium |
| 101 | POST | /api/suggestions | suggestions/suggestions.controller.ts | RolesGuard | none | medium |
| 102 | PUT | /api/suggestions/:id | suggestions/suggestions.controller.ts | RolesGuard | none | medium |
| 103 | DELETE | /api/suggestions/:id | suggestions/suggestions.controller.ts | RolesGuard | none | medium |
| 104 | GET | /api/finance | finance/finance.controller.ts | RolesGuard | none | medium |
| 105 | GET | /api/finance/summary | finance/finance.controller.ts | RolesGuard | none | medium |
| 106 | GET | /api/finance/expenses | finance/finance.controller.ts | RolesGuard | none | medium |
| 107 | POST | /api/finance | finance/finance.controller.ts | RolesGuard | none | medium |
| 108 | PUT | /api/finance | finance/finance.controller.ts | RolesGuard | none | medium |
| 109 | PUT | /api/finance/expenses | finance/finance.controller.ts | RolesGuard | none | medium |
| 110 | POST | /api/verifications/submit | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 111 | GET | /api/verifications/my-status | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 112 | GET | /api/verifications/pending | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 113 | GET | /api/verifications/supervisors/pending | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 114 | GET | /api/verifications/supervisors | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 115 | PATCH | /api/verifications/supervisors/:userId/approve | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 116 | PATCH | /api/verifications/supervisors/:userId/reject | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 117 | GET | /api/verifications/all | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 118 | PATCH | /api/verifications/:id/approve | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 119 | PATCH | /api/verifications/:id/reject | verifications/verifications.controller.ts | RolesGuard | none | medium |
| 120 | GET | /api/plans/system | plans/plans.controller.ts | RolesGuard | none | low |
| 121 | GET | /api/plans/supervisor/:id | plans/plans.controller.ts | RolesGuard | none | low |
| 122 | GET | /api/plans/supervisor/:id/capacity | plans/plans.controller.ts | RolesGuard | none | low |
| 123 | GET | /api/plans/resolve | plans/plans.controller.ts | RolesGuard | none | low |
| 124 | GET | /api/plans/:id | plans/plans.controller.ts | RolesGuard | none | low |
| 125 | GET | /api/supervisions/discover | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 126 | GET | /api/supervisions/supervisor/:id/profile | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 127 | POST | /api/supervisions/request | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 128 | GET | /api/supervisions/my-requests | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 129 | GET | /api/supervisions/my-status | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 130 | GET | /api/supervisions/farmer/:id | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 131 | GET | /api/supervisions/incoming | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 132 | GET | /api/supervisions/supervisor/:id | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 133 | PATCH | /api/supervisions/:id/respond | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 134 | PATCH | /api/supervisions/:id/cancel | supervisions/supervisions.controller.ts | RolesGuard | none | low |
| 135 | GET | /api/agribazaar/config | agribazaar/agribazaar.controller.ts | RolesGuard | none | low |
| 136 | GET | /api/agribazaar/products | agribazaar/agribazaar.controller.ts | RolesGuard | none | low |
| 137 | GET | /api/agribazaar/products/search | agribazaar/agribazaar.controller.ts | RolesGuard | none | low |
| 138 | GET | /api/agribazaar/products/category/:category | agribazaar/agribazaar.controller.ts | RolesGuard | none | low |
| 139 | GET | /api/agribazaar/products/:id | agribazaar/agribazaar.controller.ts | RolesGuard | none | low |
| 140 | GET | /api/analytics/report | analytics/analytics.controller.ts | RolesGuard | none | medium |
| 141 | GET | /api/onboarding/status | onboarding/onboarding.controller.ts | (none / FarmerOnboardingGuard) | none | low |
| 142 | GET | /api/payments/status | payments/payments.controller.ts | RolesGuard | none | low |
| 143 | POST | /api/payments/initiate | payments/payments.controller.ts | RolesGuard | none | low |
| 144 | POST | /api/payments/:id/confirm | payments/payments.controller.ts | RolesGuard | none | low |
| 145 | POST | /api/upload | upload/upload.controller.ts | RolesGuard | none | medium |
| 146 | GET | /api/presence/online | presence/presence.controller.ts | RolesGuard | none | low |

## How to read this table

- **Authz risk**: "high" means there is a known security gap; "medium" means a role check would normally be expected but is bypassed; "low" means read-only public-ish data.
- "**enforced**" means `@Roles(...)` is set and `RolesGuard` does the real check.
- "**none (public)**" means the route is intentionally reachable without auth (login, register).
- "**enforced (JWT)**" means `JwtAuthGuard` runs.

## How to verify against the actual source

```bash
cd backend
grep -rE '@(Get|Post|Put|Patch|Delete)\(' src --include='*.controller.ts' | sort
grep -rE '@Roles\(' src --include='*.controller.ts'
```
