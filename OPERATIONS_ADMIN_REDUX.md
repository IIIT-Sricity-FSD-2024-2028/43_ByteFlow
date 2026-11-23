# Operations Admin: Redux

Code: `frontend/src/features/operationsAdmin/`. State: `state.operationsAdmin`.

## Data flow

```
component  -> dispatch(thunk)
thunk      -> api.js -> OperationsController (@Roles OperationsAdmin, Superuser) -> repository -> PostgreSQL
thunk      <- response
thunk      -> dispatch(CRUD reducer) -> store -> useSelector -> component
```

Example: "Create Incident" -> `submitNewIncident` -> `POST /operations/incidents` ->
`createIncident` -> the incidents table re-renders -> `refreshActiveSection` re-reads the page.

## Slices: 3 repositories x 4 = 12 CRUD reducers

| Repository | Slice | Create | Read | Update | Delete |
|---|---|---|---|---|---|
| SystemError | systemErrors | reducer only | thunk (list, one) | thunk (status, assign, resolve, note) | reducer only |
| OperationalIncident | incidents | thunk (new incident) | thunk (list, one) | thunk (status, assign, resolve, note) | reducer only |
| OperationalAlert | alerts | reducer only | thunk (list, one) | thunk (status) | reducer only |

7 of the 12 are saved by the backend. Errors and alerts are recorded by the server, and
nothing is deleted (operations history).

The three slices are built by one factory, `slices/repositorySlice.js`, so they all have
the same list, open record and four reducers.

Not repositories (calculated by the server): `overview` (the counts) and `health`.
Plus `ui`: section, filters, page, open form and its drafts, toast.

## When state clears

| Event | Cleared | Action |
|---|---|---|
| Change tab | that tab's slices and filters | `operationsAdmin/sectionCleared` |
| Close a form | open record, form drafts, form error | `operationsAdmin/modalClosed` |
| Leave dashboard | all operations admin state | `operationsAdmin/dashboardCleared` |
| Logout | everything | `account/sessionEnded` |
| Browser refresh | everything (login again) | memory is empty |

## Fixed while converting

- Assigning an incident always failed: the page sent `assignTo`, the server expects `owner`.
- Every action reloaded the whole page; now the store is updated and the tab is re-read.
- "Not found" came back as HTTP 200 with `success: false` and was shown as data.
- The login page printed the full response, including the login token, to the console.
- Forms were built from HTML strings with `innerHTML` and `window.__ops`; they are React now.
