# FarmOps Frontend - React Conversion

This is the React conversion of the FarmOps admin frontend pages.

## Project Structure

```
src/
├── components/
│   ├── ui/                 # Reusable UI components
│   │   ├── Button.tsx
│   │   ├── Button.css
│   │   ├── Input.tsx
│   │   ├── Input.css
│   │   ├── Toast.tsx
│   │   └── Toast.css
│   └── auth/
│       ├── LoginForm.tsx
│       └── LoginForm.css
├── pages/
│   ├── GettingStartedPage.tsx
│   ├── GettingStartedPage.css
│   ├── AdminRoleSelectPage.tsx
│   ├── AdminRoleSelectPage.css
│   └── auth/
│       ├── TechnicalAdminLogin.tsx
│       ├── VerificationAdminLogin.tsx
│       ├── OperationsAdminLogin.tsx
│       ├── SuperAdminLogin.tsx
│       └── Admin3Login.tsx
├── context/
│   └── AuthContext.tsx
├── hooks/
├── services/
│   └── auth.ts
├── types/
│   └── auth.ts
├── styles/
│   └── global.css
├── App.tsx
└── main.tsx
```

## Features Implemented

### Pages
- **Getting Started** (`/`) - Landing page with hero, features, roles, crop/resources, finance/attendance, CTA
- **Admin Role Select** (`/auth/admin-role-select`) - Choose between 4 admin roles
- **Login Pages** (5 total):
  - Technical Admin Login (`/auth/technical-admin-login`) - Red theme
  - Verification Admin Login (`/auth/verification-admin-login`) - Green theme
  - Operations Admin Login (`/auth/operations-admin-login`) - Indigo theme
  - Super Admin Login (`/auth/super-admin-login`) - Pink theme
  - Admin3 Login (`/auth/admin3-login`) - Purple theme

### Shared Components
- **Button** - Multiple variants (primary, secondary, danger, success, outline, ghost) and sizes
- **Input** - With label, error state, helper text, left/right icons, password toggle
- **Toast** - Success, error, info, warning with auto-dismiss and actions
- **LoginForm** - Reusable form with validation, theme support, accessibility

### Auth System
- **AuthContext** - Token management, role detection, login/logout, refresh
- **Auth Service** - API calls for login, refresh, logout, get current user
- **TypeScript Types** - Strong typing for all auth-related data

### Styling
- CSS Custom Properties for theming
- Responsive design (mobile-first)
- Accessibility (focus-visible, ARIA, reduced motion)
- Theme-specific colors per admin role

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation
```bash
cd frontend
npm install
```

### Development
```bash
npm run dev
```
Server starts at http://localhost:3000

### Build
```bash
npm run build
```

### Type Check
```bash
npm run typecheck
```

### Lint
```bash
npm run lint
```

## Routing

| Path | Component | Access |
|------|-----------|--------|
| `/` | GettingStartedPage | Public |
| `/auth/admin-role-select` | AdminRoleSelectPage | Public |
| `/auth/technical-admin-login` | TechnicalAdminLogin | Public |
| `/auth/verification-admin-login` | VerificationAdminLogin | Public |
| `/auth/operations-admin-login` | OperationsAdminLogin | Public |
| `/auth/super-admin-login` | SuperAdminLogin | Public |
| `/auth/admin3-login` | Admin3Login | Public |
| `/dashboard/technical-admin/*` | TechnicalAdminDashboard | Protected (TechnicalAdmin) |
| `/dashboard/verification-admin/*` | VerificationAdminDashboard | Protected (SupervisorVerificationAdmin) |
| `/dashboard/operations-admin/*` | OperationsAdminDashboard | Protected (OperationsAdmin) |
| `/dashboard/super-admin/*` | SuperAdminDashboard | Protected (Superuser) |
| `/dashboard/admin3/*` | Admin3Dashboard | Protected (Admin3) |

## Theming

Each admin role has its own theme defined in `src/types/auth.ts`:

| Role | Primary Color | Light | Dark |
|------|---------------|-------|------|
| TechnicalAdmin | `#DC2626` | `#FEE2E2` | `#B91C1C` |
| SupervisorVerificationAdmin | `#059669` | `#DCFCE7` | `#047857` |
| OperationsAdmin | `#4F46E5` | `#EEF2FF` | `#4338CA` |
| Superuser | `#DB2777` | `#FCE7F3` | `#BE185D` |
| Admin3 | `#7C3AED` | `#F3E8FF` | `#6D28D9` |

## API Integration

The auth service expects these endpoints:

- `POST /api/auth/login` - Login with emailOrPhone, password, role header
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user

## Accessibility

- Semantic HTML
- ARIA labels and roles
- Focus management
- Keyboard navigation
- Reduced motion support
- Color contrast compliance
- Screen reader support

## Next Steps

1. Implement dashboard pages for each admin role
2. Add React Query for server state management
3. Implement protected routes with role-based access
4. Add form validation library (Zod + React Hook Form)
5. Add unit tests with Vitest + React Testing Library
6. Add Storybook for component documentation
7. Implement internationalization (i18n)
8. Add PWA support