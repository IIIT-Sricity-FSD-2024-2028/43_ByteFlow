# Plans module

## Purpose

System plan catalogue and supervisor plan capacity.

## Files

- `backend/src/plans/plans.controller.ts`
- `backend/src/plans/plans.service.ts`
- `backend/src/plans/system-plans.ts` — the canonical plan catalog (hard-coded).
- `backend/src/plans/plans.module.ts`

## Endpoints

- `GET /api/plans/system` — returns the system plans.
- `GET /api/plans/supervisor/:id` — plans offered by a supervisor.
- `GET /api/plans/supervisor/:id/capacity` — remaining capacity per plan.
- `GET /api/plans/resolve` — resolve a plan code.
- `GET /api/plans/:id` — get a plan by id.

## Behaviour

- `system-plans.ts` defines the canonical plans (e.g. Basic, Standard, Premium) with capacities and prices.
- Supervisors don't author plans; they have a capacity under each system plan.
- Supervisions consume capacity.
