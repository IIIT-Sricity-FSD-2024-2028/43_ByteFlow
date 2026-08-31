# 06 — Frontend Architecture

## Stack

- Plain HTML + vanilla JavaScript.
- One shared `api-client.js` (852 lines) is the **only** piece of frontend code that talks to the backend.
- Socket.IO is loaded from `/socket.io/socket.io.js` (served by the NestJS server) with a CDN fallback.
- State: `localStorage` (session token, user info, role, userId) and in-memory DOM.
- No framework, no bundler, no transpilation. `frontend/package.json` does **not exist**; `frontend/package-lock.json` is empty.

## Pages

There are ~110 folders under `frontend/`, each containing at minimum `index.html`. The naming convention is:

- **Auth**: `unified-login/`, `superuser-login/`, `supervisor-login/`, `farmer-login/`, `worker-login/`
- **Dashboards**: `superuser-dashboard/`, `supervisor-dashboard/`, `farmer-dashboard/`, `worker-dashboard/`
- **Global / routing**: `global/`
- **Functional pages**: dozens, one per user-facing feature (see `02_COMPLETE_PROJECT_STRUCTURE.md`).

## `api-client.js` — the SDK

File: `frontend/api-client.js`.

Sections (by line number):

| Lines | Section | What it does |
| --- | --- | --- |
| 1–45 | SDK bootstrap | Loads socket.io script, derives `API_BASE_URL` from `window.location.origin + '/api'` so it tracks whatever port the backend is on. Defines `SessionExpiredError`. |
| 48–197 | `ApiClient` class — connection | Constructor, `getRole`, `getUserId`, `getSocket`, `on`, `off`, `emit`, `registerSocket`, `enableAutoRefresh` (binds socket events to refresh callbacks), `disableAutoRefresh`. |
| 201–290 | `request(endpoint, options)` | Generic fetcher. Adds `Authorization: Bearer <jwt>`, `x-role`, `x-user-id`. 3 retries with backoff. Handles 401 by triggering session expiry. |
| 293–364 | `login`, `register` | Specific auth methods. |
| 366–469 | `setSessionUser`, `ensureFarmerUser` | Storage helpers. |
| 471–610 | Domain methods: farmers, users, agribazaar, issues, inspections, attendance | One method per REST endpoint. |
| 611–635 | Wages / leaves / suggestions | More domain methods. |
| 638–665 | Finance / analytics / messages / plans | More domain methods. |
| 667–705 | Supervisions / onboarding / payments | More domain methods. |
| 720–800 | Routing guard helper | Computes which page the user should be on based on `userRole` + `farmerProfileCompleted` + `userStatus`. Redirects to the right place. |

The relevant globals set on `window` are `apiClient`, `getRole()`, `getUserId()`.

## Auth state on the client

Stored in `localStorage` under keys (paraphrased from the source):

- a token (JWT)
- the user object (id, name, email, role, status, farmerProfileCompleted, etc.)
- a `BY_USER` key (role + userId)

Every API call from `ApiClient.request()` re-reads the role and userId and sets:

- `Authorization: Bearer <token>`
- `x-role: <role>`
- `x-user-id: <userId>`

This is what makes the custom-header authorization scheme on the backend work.

## Real-time updates on the client

- `api-client.js` exposes `enableAutoRefresh({ users, tasks, crops, resources, issues })`.
- Internally it calls `socket.on('users:change', ...)`, `socket.on('tasks:change', ...)`, etc.
- The handler simply re-fetches the list and calls the user-supplied callback.
- This is the only "state management" in the frontend; the page is expected to re-render with the fresh data.

## Routing

- Plain file-system routing. Folders under `frontend/` map to URLs.
- The "global" entry page (`/global/index.html`) appears to be where role-based redirecting happens (matching the start.sh output: "Open the app : http://localhost:8000/global/index.html").
- After login, `api-client.js` calls a redirect helper that computes the next URL based on the role, profile completion flag, and verification status.

## Why vanilla JS?

INFERENCE: the original developer was likely a backend specialist and chose the path of least resistance. The `figma-api.js` and `figma-example.js` files suggest the UI was assembled page-by-page from Figma exports rather than a single SPA. This is consistent with the structure of dozens of `frontend/<page>/index.html` folders.

## Sample page → controller call chain

A worker visits `frontend/worker-attendance/`. The page's `script.js`:

1. Reads `localStorage` for token + role.
2. Calls `apiClient.getAttendance(userId)`.
3. `getAttendance` → `request('/attendance/user/' + userId, { method: 'GET' })`.
4. `request()` adds `Authorization`, `x-role`, `x-user-id` and `fetch()`.
5. `ResponseInterceptor` on the server wraps the JSON in `{ success, data, message }`.
6. `request()` returns `data`.
7. Page script renders rows.
