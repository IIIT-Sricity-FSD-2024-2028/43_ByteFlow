# React conversion — how to add your page

Read this before your first commit. The shared layer is frozen; you own only your feature folder,
your pages and your one route file.

## Where files go

| What | Path | Owner |
|---|---|---|
| Your route table | `src/routes/<role>.routes.jsx` | you (one file per role) |
| Your API calls | `src/features/<domain>/api.js` | you |
| Your data hooks | `src/features/<domain>/hooks.js` | you |
| Your screens | `src/pages/<Role>/...` | you |
| Shared router / providers | `src/app/*` | Hemanth — request changes |
| Shared API client, socket, storage | `src/services/*` | Hemanth — request changes |
| Shared guards, role map | `src/routes/roles.js`, `ProtectedRoute.jsx`, `RoleRoute.jsx` | Hemanth |
| Shared UI primitives | `src/styles/global.css`, `src/components/layout/AppLayout.*` | Hemanth |
| `frontend/package.json`, `vite.config.js` | — | Hemanth (ask before adding a dependency) |

Never edit `src/app/router.jsx`: it already imports `workerRoutes`, `farmerRoutes`,
`supervisorRoutes` and `adminRoutes`. Add your screens to **your** file and you are wired.

## Adding a route

```jsx
// src/routes/supervisor.routes.jsx
import RoleRoute from './RoleRoute';
import { ROLES } from './roles';
import SupervisorDashboard from '../pages/Supervisor/SupervisorDashboard';

export default [
  { path: '/supervisor/dashboard', element: <RoleRoute roles={[ROLES.SUPERVISOR]}><SupervisorDashboard /></RoleRoute> },
];
```

## Calling the API

```js
import { request } from '../../services/apiClient';

export const fetchMyThings = () => request('/things');
export const saveThing = (payload) => request('/things', { method: 'POST', body: payload });
```

`request()` attaches `Authorization`, `x-role` and `x-user-id` for you, unwraps the
`{ success, data }` envelope, and redirects to `/login` on `401`. Do not call `fetch` directly.

## Data + sockets in a component

```jsx
import useAsyncData from '../../hooks/useAsyncData';
import useSocketEvent from '../../hooks/useSocketEvent';

const { data, loading, error, reload } = useAsyncData(fetchMyThings, []);
useSocketEvent('things:change', useCallback(() => reload(), [reload]));
```

## Shared pieces you should reuse

- `useAuth()` — `user` (`id`, `name`, `role`), `signIn`, `signOut`.
- `useToast()` — `showToast(message, 'success' | 'error' | 'info')`.
- CSS classes from `src/styles/global.css`: `page`, `page-narrow`, `page-header`, `card`,
  `section`, `section-header`, `stats-section`, `stat-card`, `form-group`, `form-row`,
  `btn-primary`, `btn-secondary`, `btn-small`, `badge badge-success|warning|danger|info`,
  `data-table`, `list-row`, `filter-tabs`/`tab`, `empty-state`, `loading-state`, `error-banner`,
  `modal-overlay`/`modal`, `calendar-grid`/`day-cell`.
- Existing components: `TaskCard`, `WeeklyAttendance`, `Notifications`, `WeatherWidget`, `BackButton`.

## Rules

1. One owner per file — do not edit someone else's page, route file or feature folder.
2. Register routes only in your own `src/routes/<role>.routes.jsx`.
3. Keep the localStorage keys unchanged (`accessToken`, `userId`, `userRole`, `userEmail`, `userName`) —
   `src/services/storage.js` owns them.
4. No `fetch` outside `src/services/apiClient.js`, no new dependencies without asking.
5. Build before you push: `cd frontend && npm ci && npm run build`.

## Running locally

```bash
cd backend && npm run start:dev     # API on http://localhost:8000
cd frontend && npm run dev          # app on http://localhost:5173 (proxies /api + /socket.io)
```

Demo worker logins: `9876543215 / worker123`, `9876543216 / worker123`.
