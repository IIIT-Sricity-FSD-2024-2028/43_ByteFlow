# Verification Admin: Redux

Code: `frontend/src/features/verificationAdmin/`. State: `state.verificationAdmin`.

## Data flow

```
component  -> dispatch(thunk)
thunk      -> api.js -> controller (@Roles) -> service -> repository -> PostgreSQL
thunk      <- response
thunk      -> dispatch(CRUD reducer) -> store -> useSelector -> component
```

Example, approving a request:
`processVerification` -> `PATCH /verification-admin/verification/:id/process` ->
`updateVerification` -> the table re-renders -> `refreshActiveSection` re-reads the tab.

## Slices: 6 repositories x 4 = 24 CRUD reducers

Every slice has create, read, update and delete reducers. The last four columns show
which of them the backend lets this role save through a thunk.

| Repository | Slice | Controller | Create | Read | Update | Delete |
|---|---|---|---|---|---|---|
| SupervisorVerification | verifications | VerificationAdmin | reducer only | thunk | thunk | reducer only |
| User (supervisors) | supervisors | VerificationAdmin | reducer only | thunk | thunk | reducer only |
| VerificationAuditLog | auditLogs | VerificationAdmin | reducer only | thunk | reducer only | reducer only |
| SupportTicket | tickets | SupportAgent | reducer only | thunk | thunk | reducer only |
| SupportMessage | ticketMessages | SupportAgent | thunk | thunk | reducer only | reducer only |
| SupportAttachment | ticketAttachments | SupportAgent | reducer only | thunk | reducer only | reducer only |

"reducer only" means the reducer changes the store, but this screen has no backend action
for it, so no thunk dispatches it. Supervisors create their own verifications, customers
create tickets, and the server writes audit logs, which must not be edited or deleted.

One more slice holds state that is not a table (the token, user and role are in `state.auth.account`, see LOGIN_REDUX.md; the login form is `state.auth.adminLogin`):
- `ui`: tab, filters, modals, drafts.

The header bell (Notification repository, 4 more reducers) moved to `features/notifications/`,
because every role whose session is in Redux uses it.

## Roles and controllers

- `RoleRoute` in `routes/admin.routes.jsx` decides who sees the screen.
- `@Roles(...)` with `RolesGuard` in each controller decides who may call the API.
- Redux stores the role. It is not the security check, because users can edit browser state.

## When state clears

| Event | Cleared | Action |
|---|---|---|
| Change tab | that tab's records and filters | `sectionCleared` |
| Close a ticket | ticket, messages, attachments, draft | `ticketClosed` |
| Leave the dashboard | all dashboard state | `dashboardCleared` |
| Logout | all of the above and the session | `sessionEnded` |
| Browser refresh | everything, so login is needed again | memory is empty |

The session is not cleared on a tab change, otherwise every click would log the admin out.
A response that arrives after clearing is ignored (`readId` check).

## No localStorage

For this role, and for Farmer, Worker and Supervisor, `services/storage.js` reads and writes
the Redux session. The other admins still use localStorage until they are converted. The password is never put in the store.
DOM refs, and the browser's prompt for "Request More Info", are the only non-Redux inputs.

## Converting the next admin

1. List the repositories behind that dashboard's controllers.
2. Make one slice per repository with the four reducers from `crudReducers.js`.
3. Put the HTTP calls in an `api.js` and wrap them in thunks.
4. Replace `useState` and `fetch` in the components with `useSelector` and `dispatch`.
5. Clear on unmount and logout, then move that role's session out of localStorage.
