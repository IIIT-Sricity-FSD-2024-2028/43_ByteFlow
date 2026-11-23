# Technical Admin: Redux

Code: `frontend/src/features/technicalAdmin/`. State: `state.technicalAdmin`.

## Data flow

```
component  -> dispatch(thunk)
thunk      -> api.js -> controller (@Roles TechnicalAdmin, Superuser) -> service -> repository -> PostgreSQL
thunk      <- response
thunk      -> dispatch(CRUD reducer) -> store -> useSelector -> component
```

Example: "Mark Resolved" -> `setErrorStatus` -> `PATCH /technical-errors/:id/status` ->
`updateError` -> the table and the open panel re-render.

## Slices: 2 repositories x 4 = 8 CRUD reducers

| Repository | Slice | Controller | Create | Read | Update | Delete |
|---|---|---|---|---|---|---|
| TechnicalError | errors | TechnicalErrors | reducer only | thunk (list, one) | thunk (resolve/reopen, add note) | reducer only |
| SecurityEvent | securityEvents | SecurityEvents | reducer only | thunk | reducer only | reducer only |

"reducer only": the reducer exists, but the backend gives this role no such action. The
server writes errors and security events itself, and they are not deleted (audit trail).

Not repositories, so read-only slices with one object each (`slices/monitorSlices.js`):
`health`, `apiMetrics` (kept in server memory), `configuration`.
Plus `ui`: section, open error, note draft.

## Roles and controllers

- `RoleRoute` (TECH in `routes/admin.routes.jsx`) decides who sees the page.
- `@Roles(TECHNICAL_ADMIN, SUPERUSER)` on each controller decides who may call the API.

## When state clears

| Event | Cleared | Action |
|---|---|---|
| Change section | that section's slices | `technicalAdmin/sectionCleared` |
| Close error panel | open error, note draft | `technicalAdmin/errorClosed` |
| Leave dashboard | all technical admin state | `technicalAdmin/dashboardCleared` |
| Logout | everything | `account/sessionEnded` |
| Browser refresh | everything (login again) | memory is empty |

## Shared with the other converted screens

- `features/shared/`: `crudReducers.js`, `thunkHelpers.js`, `lifecycle.js` (one set per dashboard).
- `features/auth/slices/adminLoginSlice.js`: admin login pages, password never stored.
- `features/notifications/`: the header bell for every role whose session is in Redux.
