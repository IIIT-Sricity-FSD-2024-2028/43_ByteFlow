# Super Admin: Redux

Code: `frontend/src/features/superAdmin/`. State: `state.superAdmin`.
Pages: `pages/admin/SuperAdmin*.jsx` (dashboard, accounts, users, permissions, audit,
escalations, payment records, transaction details).

## Data flow

```
page       -> dispatch(thunk)
thunk      -> api.js -> AdminController / UsersController / PermissionsController /
              PaymentsController (@Roles SUPERUSER) -> repository -> PostgreSQL
thunk      <- response
thunk      -> dispatch(CRUD reducer) -> store -> useSelector -> page
```

Example: "Create Account" -> `submitNewAdmin` -> `POST /admin/accounts` -> `createUser`
-> the page re-reads the list with `fetchAdminAccounts`.

## Slices: 5 repositories x 4 = 20 CRUD reducers

| Repository | Slice | Create | Read | Update | Delete |
|---|---|---|---|---|---|
| User | users | thunk (admin, user) | thunk (admins, all users, directory) | thunk (edit admin/user, admin status) | thunk (admin, user) |
| AdminAuditLog | auditLogs | reducer only | thunk (pages of 50) | reducer only | reducer only |
| Escalation | escalations | reducer only | thunk | thunk (resolve) | reducer only |
| Permission | permissions | reducer only | thunk (matrix) | thunk (save pending changes) | reducer only |
| Payment | transactions | reducer only | thunk (list, one) | reducer only | reducer only |

10 of the 20 are saved by the backend. Audit logs and escalations are written by the server,
payments by farmers, and permission rows are switched on or off rather than added or removed.

Admin accounts and platform users are both rows of the users table, so they share the
`users` slice; each page loads its own list and the slice clears when the page closes.

Not a repository: `overview` (counts the server calculates). Plus `ui`: filters, open
form and its drafts, toast, the payments card and the logout confirmation.
Passwords are never in the store: form fields use refs, and thunks get them as hidden arguments.

## When state clears

| Event | Cleared | Action |
|---|---|---|
| Leave a page | that page's slices, filters and form | `superAdmin/sectionCleared` |
| Close a form | form drafts and error | `superAdmin/modalClosed` |
| Logout | everything | `account/sessionEnded` |
| Browser refresh | everything (login again) | memory is empty |

## Fixed while converting

- The dashboard's Farmer Payments card never loaded anything (its loader was never called).
- Names containing `&`, `<` or quotes showed as `&amp;` etc. (escaped twice).
- Logout confirmation and every page's session check read localStorage and changed the DOM
  directly; they are React state now and the role check is `RoleRoute`.
- The Transaction Details error showed the same sentence twice.

The older pages a Super Admin can still open by address (`/admin/users`,
`/admin/roles-permissions`, `/admin/audit-logs`, `/admin3/dashboard`) are not in Redux yet;
they now read the session instead of localStorage so they keep working.
