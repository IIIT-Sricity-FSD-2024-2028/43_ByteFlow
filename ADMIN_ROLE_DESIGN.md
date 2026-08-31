# Admin Role Design

**Date:** 2026-08-30
**Project:** FarmOps / 43_ByteFlow

---

## 1. Admin Hierarchy

```
                    ┌──────────────────────────────────────────────┐
                    │              SUPERUSER (Superuser)            │
                    │  Highest authority - global admin visibility │
                    └──────────────────────────────────────────────┘
                                        │
            ┌───────────────────────────┼───────────────────────────┐
            │                           │                           │
            ▼                           ▼                           ▼
    ┌───────────────┐         ┌─────────────────┐        ┌──────────────────┐
    │ TECHNICAL_    │         │ SUPERVISOR_     │        │ OPERATIONS_      │
    │ ADMIN         │         │ VERIFICATION_    │        │ ADMIN            │
    │               │         │ ADMIN           │        │                  │
    │ Technical     │         │ Supervisor      │        │ Operations       │
    │ issues        │         │ verification     │        │ management       │
    └───────────────┘         └─────────────────┘        └──────────────────┘
```

---

## 2. Role Definitions

### 2.1 Role Mapping (Backward Compatibility)

| New Role | Existing Role(s) | Notes |
|----------|------------------|-------|
| SUPERUSER | Superuser | Keep existing name |
| TECHNICAL_ADMIN | TechnicalAdmin | Keep existing name |
| SUPERVISOR_VERIFICATION_ADMIN | — | **NEW** - Formerly generic ADMIN |
| OPERATIONS_ADMIN | Admin1, Admin2, Admin3 | Merge into one role |
| MASTER (Legacy) | MasterAdmin | Deprecate, migrate users |

**Existing Roles Being Replaced:**
- `ADMIN` → Map to `SUPERVISOR_VERIFICATION_ADMIN` or `OPERATIONS_ADMIN` based on usage
- `ADMIN1`, `ADMIN2`, `ADMIN3` → Map to `OPERATIONS_ADMIN`
- `MASTER` → Keep as read-only for existing users, no new assignments

### 2.2 Role Enum Changes

```typescript
// backend/src/common/enums/role.enum.ts
export enum UserRole {
  SUPERUSER = "Superuser",
  TECHNICAL_ADMIN = "TechnicalAdmin",
  SUPERVISOR_VERIFICATION_ADMIN = "SupervisorVerificationAdmin",
  OPERATIONS_ADMIN = "OperationsAdmin",
  MASTER = "MasterAdmin",  // Deprecated, read-only
  SUPERVISOR = "Supervisor",
  FARMER = "Farmer",
  WORKER = "Worker",
}
```

**Changes:**
- Remove: `ADMIN`, `ADMIN1`, `ADMIN2`, `ADMIN3` (legacy)
- Add: `SUPERVISOR_VERIFICATION_ADMIN`, `OPERATIONS_ADMIN`

---

## 3. Permission Matrix

### 3.1 Module Definitions (Existing)

```
USER_MANAGEMENT, TASK_MANAGEMENT, REPORTS_ANALYTICS, SYSTEM_SETTINGS,
AUDIT_LOGS, CROP_MANAGEMENT, RESOURCE_MANAGEMENT, FINANCE_MANAGEMENT,
ATTENDANCE_MANAGEMENT, LEAVE_MANAGEMENT, WAGE_MANAGEMENT, ISSUE_MANAGEMENT,
INSPECTION_MANAGEMENT, SUPERVISION_MANAGEMENT, MESSAGE_MANAGEMENT,
PAYMENT_MANAGEMENT, AGRIBAZAAR, ONBOARDING, VERIFICATION, PLANS, PRESENCE, SUGGESTIONS
```

### 3.2 Target Permissions by Role

| Permission | Superuser | Technical Admin | Verification Admin | Operations Admin |
|------------|-----------|----------------|-------------------|-----------------|
| **USER_MANAGEMENT** | | | | |
| VIEW | ✅ | ❌ | ❌ | ✅ |
| EDIT | ✅ | ❌ | ❌ | ✅ |
| CREATE | ✅ | ❌ | ❌ | ❌ |
| DELETE | ✅ | ❌ | ❌ | ❌ |
| **SUPERVISOR_VERIFICATION** | | | | |
| VIEW | ✅ | ❌ | ✅ | ❌ |
| APPROVE | ✅ | ❌ | ✅ | ❌ |
| REJECT | ✅ | ❌ | ✅ | ❌ |
| **TECHNICAL_ISSUES** | | | | |
| VIEW | ✅ | ✅ | ❌ | ❌ |
| MANAGE | ✅ | ✅ | ❌ | ❌ |
| **AUDIT_LOGS** | | | | |
| VIEW | ✅ | ❌ | ❌ | ❌ |
| **ADMIN_MANAGEMENT** | | | | |
| VIEW | ✅ | ❌ | ❌ | ❌ |
| CREATE | ✅ | ❌ | ❌ | ❌ |
| UPDATE | ✅ | ❌ | ❌ | ❌ |
| DISABLE | ✅ | ❌ | ❌ | ❌ |
| **OPERATIONS** | | | | |
| VIEW | ✅ | ❌ | ❌ | ✅ |
| MANAGE | ✅ | ❌ | ❌ | ✅ |
| **TASK_MANAGEMENT** | | | | |
| VIEW | ✅ | ❌ | ❌ | ✅ |
| EDIT | ✅ | ❌ | ❌ | ✅ |
| CREATE | ✅ | ❌ | ❌ | ✅ |
| **FINANCE_MANAGEMENT** | | | | |
| VIEW | ✅ | ❌ | ❌ | ✅ |
| EDIT | ✅ | ❌ | ❌ | ❌ |

---

## 4. Authentication Flow

### 4.1 Current Flow (Problematic)

```
Admin Login Button
        ↓
Credentials
        ↓
Admin Dashboard (any admin)
```

### 4.2 Target Flow

```
Admin Login Button
        ↓
┌─────────────────────────┐
│   Role Selection UI     │
├─────────────────────────┤
│ • Technical Admin       │
│ • Verification Admin    │
│ • Operations Admin     │
│ • Super Admin          │
└─────────────────────────┘
        ↓
Credentials (email/password)
        ↓
Backend validates credentials
        ↓
Backend verifies requested role matches actual account role
        ↓
If mismatch → DENY ACCESS
        ↓
If match → Return JWT + redirect to appropriate dashboard
```

### 4.3 Backend Role Verification Logic

```typescript
// POST /auth/admin-login
{
  email: string;
  password: string;
  requestedRole: UserRole;  // Selected on frontend
}

// Response
{
  access_token: string;
  user: {
    id: number;
    email: string;
    role: UserRole;        // Actual stored role
    name: string;
  }
}

// Backend must verify:
// 1. Credentials are valid
// 2. User's actual role === requestedRole
// 3. User status is active
// 4. User has permission for requested role
```

---

## 5. Dashboard Structure

### 5.1 Super Admin Dashboard

```
┌─────────────────────────────────────────────────────────┐
│ Super Admin Portal                                       │
├─────────────┬───────────────────────────────────────────┤
│ Navigation  │ Content Area                              │
│             │                                           │
│ • Dashboard │ [Dynamic content based on selection]       │
│ • Users     │                                           │
│ • Admins    │                                           │
│ • Audit Log │                                           │
│ • Settings  │                                           │
└─────────────┴───────────────────────────────────────────┘
```

**Features:**
- View all admin accounts
- Create/disable admin accounts
- Change admin roles
- View audit logs
- View system overview

### 5.2 Technical Admin Dashboard

```
┌─────────────────────────────────────────────────────────┐
│ Technical Admin Portal                                   │
├─────────────┬───────────────────────────────────────────┤
│ Navigation  │ Content Area                              │
│             │                                           │
│ • Dashboard │ [Technical issues, error logs]            │
│ • Errors    │                                           │
│ • System    │                                           │
└─────────────┴───────────────────────────────────────────┘
```

**Features:**
- View technical errors
- Resolve technical issues
- Add admin notes to errors
- View error statistics

### 5.3 Verification Admin Dashboard

```
┌─────────────────────────────────────────────────────────┐
│ Supervisor Verification Admin Portal                     │
├─────────────┬───────────────────────────────────────────┤
│ Navigation  │ Content Area                              │
│             │                                           │
│ • Dashboard │ [Pending verifications, history]          │
│ • Pending   │                                           │
│ • Approved  │                                           │
│ • Rejected  │                                           │
└─────────────┴───────────────────────────────────────────┘
```

**Features:**
- View pending supervisor verifications
- Approve/reject supervisors
- View verification history
- Request additional information

### 5.4 Operations Admin Dashboard

```
┌─────────────────────────────────────────────────────────┐
│ Operations Admin Portal                                  │
├─────────────┬───────────────────────────────────────────┤
│ Navigation  │ Content Area                              │
│             │                                           │
│ • Dashboard │ [Operations overview, stats]              │
│ • Farmers   │                                           │
│ • Workers   │                                           │
│ • Tasks     │                                           │
│ • Reports   │                                           │
└─────────────┴───────────────────────────────────────────┘
```

**Features:**
- View farmers, workers, supervisors
- Monitor operations
- View operational reports
- Manage tasks (limited)

---

## 6. Admin Account Lifecycle

### 6.1 Account Creation

```
SUPERUSER
    │
    └── Create Admin Account
            │
            ├── Select role: Technical / Verification / Operations
            │
            ├── Set email, temporary password
            │
            └── Account created with status: ACTIVE
```

### 6.2 Account Status

| Status | Meaning |
|--------|---------|
| ACTIVE | Can login and use admin functions |
| DISABLED | Cannot login, access revoked |
| PENDING | Newly created, not yet activated |

### 6.3 Role Change

```
SUPERUSER
    │
    └── Change Admin Role
            │
            ├── Select admin account
            │
            ├── Select new role
            │
            └── Role updated immediately
```

---

## 7. Audit Event Types

### 7.1 Admin Action Events

| Event | Actor | Target | Data |
|-------|-------|--------|------|
| ADMIN_LOGIN | Admin | — | email, role, timestamp |
| ADMIN_LOGIN_FAILED | — | — | email, reason, timestamp |
| ADMIN_CREATED | Superuser | New admin | adminId, role, timestamp |
| ADMIN_DISABLED | Superuser | Admin | adminId, timestamp |
| ADMIN_ENABLED | Superuser | Admin | adminId, timestamp |
| ADMIN_ROLE_CHANGED | Superuser | Admin | adminId, oldRole, newRole, timestamp |
| SUPERVISOR_APPROVED | Verification Admin | Supervisor | supervisorId, timestamp |
| SUPERVISOR_REJECTED | Verification Admin | Supervisor | supervisorId, reason, timestamp |
| TECHNICAL_ERROR_RESOLVED | Technical Admin | Error | errorId, timestamp |
| IMPORTANT_CONFIG_CHANGE | Superuser | Config | configKey, oldValue, newValue, timestamp |

### 7.2 Audit Log Entry Structure

```typescript
interface AdminAuditLog {
  id: string;
  actorId?: number;
  actorRole: UserRole;
  actorEmail?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  timestamp: string;
  result: 'SUCCESS' | 'FAILURE' | 'DENIED';
  metadata?: Record<string, any>;
  ipAddress?: string;
}
```

---

## 8. API Structure

### 8.1 Authentication

```
POST /auth/admin-login
  Body: { email, password, requestedRole }
  Response: { access_token, user }
  Errors: 401 (invalid credentials), 403 (role mismatch)

POST /auth/admin-logout
  Headers: Authorization: Bearer <token>
  Response: { success: true }
```

### 8.2 Admin Account Management (Superuser only)

```
GET /admin/accounts
  Headers: Authorization: Bearer <token>
  Response: { accounts: AdminAccount[] }

POST /admin/accounts
  Headers: Authorization: Bearer <token>
  Body: { email, password, role, name }
  Response: { account: AdminAccount }
  Errors: 403 (not superuser), 400 (invalid data)

PATCH /admin/accounts/:id/role
  Headers: Authorization: Bearer <token>
  Body: { role: UserRole }
  Response: { account: AdminAccount }

PATCH /admin/accounts/:id/status
  Headers: Authorization: Bearer <token>
  Body: { status: 'ACTIVE' | 'DISABLED' }
  Response: { account: AdminAccount }

DELETE /admin/accounts/:id
  Headers: Authorization: Bearer <token>
  Response: { success: true }
```

### 8.3 Audit Logs (Superuser only)

```
GET /admin/audit-logs
  Headers: Authorization: Bearer <token>
  Query: ?actorId=&action=&from=&to=&limit=&offset=
  Response: { logs: AdminAuditLog[], total: number }
```

### 8.4 Verification Management (Verification Admin only)

```
GET /admin/verifications/pending
GET /admin/verifications/history
PATCH /admin/verifications/:id/approve
PATCH /admin/verifications/:id/reject
  Body: { reason?: string }
```

### 8.5 Technical Issues (Technical Admin only)

```
GET /admin/technical-errors
GET /admin/technical-errors/stats
PATCH /admin/technical-errors/:id/status
  Body: { status: 'RESOLVED' | 'IN_PROGRESS' }
POST /admin/technical-errors/:id/notes
  Body: { note: string }
```

---

## 9. Security Model

### 9.1 Critical Principles

1. **Role selection is NOT authorization** - Backend must verify actual stored role matches requested role
2. **JWT contains actual role** - Role is set during login from database, not from request
3. **Frontend role selection is cosmetic** - Only affects dashboard redirect, not permissions
4. **Superuser is gatekeeper** - Only Superuser can create/manage admin accounts

### 9.2 RolesGuard Fix

**Current (INSECURE):**
```typescript
const userRole = request.headers["x-role"] as string;  // ❌ Spoofable
```

**Fixed (SECURE):**
```typescript
// Get role from JWT payload, not from headers
const userRole = request.user?.role;  // ✅ From authenticated user
```

### 9.3 Privilege Escalation Prevention

| Scenario | Prevention |
|----------|------------|
| User selects "Super Admin" but is actually Operations Admin | Backend compares `requestedRole` vs `actualRole` from DB |
| Client sends `x-role: SUPERUSER` header | RolesGuard uses JWT role, not header |
| Token manipulation to change role | Role is server-generated, client cannot modify |
| Direct API call to restricted endpoint | JWT validation + RolesGuard |

---

## 10. Data Model

### 10.1 Admin Account (Extended User)

```typescript
interface AdminAccount {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  status: 'ACTIVE' | 'DISABLED';
  createdAt: Date;
  updatedAt: Date;
  createdBy?: number;  // Superuser who created
  lastLoginAt?: Date;
}
```

### 10.2 Audit Log Storage

```typescript
// Stored in data-store as 'admin_audit_logs'
interface AuditLogEntry {
  id: string;
  actorId?: number;
  actorRole: string;
  actorEmail?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  timestamp: string;
  result: string;
  metadata?: any;
}
```

---

## 11. Frontend Changes

### 11.1 New Role Selection Page

**File:** `frontend/admin-role-select/index.html`

```
┌─────────────────────────────────────────────────────────┐
│                    Select Admin Role                      │
├─────────────────────────────────────────────────────────┤
│                                                          │
│   ┌─────────────────┐    ┌─────────────────┐           │
│   │  Technical Admin │    │  Verification   │           │
│   │      🛠️         │    │     Admin       │           │
│   │                 │    │      ✅          │           │
│   └─────────────────┘    └─────────────────┘           │
│                                                          │
│   ┌─────────────────┐    ┌─────────────────┐           │
│   │  Operations     │    │  Super Admin    │           │
│   │    Admin       │    │      👑          │           │
│   │      📊         │    │                 │           │
│   └─────────────────┘    └─────────────────┘           │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

### 11.2 Unified Admin Login

**Flow:**
1. User clicks "Admin Login"
2. Redirect to role selection
3. User selects role → stored in session
4. Redirect to admin login with role context
5. Login validates role matches actual account role

---

## 12. Migration Plan

### 12.1 Existing Admin Account Mapping

| Existing Account | New Role | Notes |
|------------------|----------|-------|
| admin@farmops.com (Admin) | Map based on usage | Review usage patterns |
| admin1@gmail.com (Admin1) | OPERATIONS_ADMIN | High perms → Operations |
| admin2@gmail.com (Admin2) | OPERATIONS_ADMIN | Medium perms → Operations |
| admin3@gmail.com (Admin3) | OPERATIONS_ADMIN | Lower perms → Operations |
| master@farmops.com (Master) | MASTER (read-only) | Keep existing |
| techadmin@farmops.com (TechnicalAdmin) | TECHNICAL_ADMIN | Keep existing |

### 12.2 Data Migration Steps

1. Add new roles to enum
2. Update seed data with new roles
3. Migrate existing admin accounts to new roles
4. Add admin_audit_logs to data store
5. Deploy new backend
6. Deploy new frontend
7. Verify all admin logins work

---

## 13. File Changes Summary

### 13.1 Backend Files to Modify

| File | Change |
|-------|--------|
| `common/enums/role.enum.ts` | Add new roles, remove legacy |
| `common/guards/roles.guard.ts` | Fix header spoofing bug |
| `permissions/permissions.service.ts` | Add new role permissions |
| `auth/auth.service.ts` | Add admin login with role verification |
| `auth/auth.controller.ts` | Add admin-login endpoint |
| `common/data-store.ts` | Add audit log storage, update seed data |
| `technical-errors/technical-errors.controller.ts` | Restrict to TECHNICAL_ADMIN |

### 13.2 Backend Files to Create

| File | Purpose |
|------|---------|
| `admin/entities/admin-account.entity.ts` | Admin account model |
| `admin/admin.controller.ts` | Admin management endpoints |
| `admin/admin.service.ts` | Admin business logic |
| `admin/audit.service.ts` | Audit logging |
| `common/middleware/audit.middleware.ts` | Audit middleware |

### 13.3 Frontend Files to Create

| File | Purpose |
|------|---------|
| `admin-role-select/index.html` | Role selection UI |
| `admin-role-select/script.js` | Role selection logic |
| `admin-role-select/styles.css` | Role selection styles |
| `super-admin-dashboard/` | Super admin dashboard |
| `verification-admin-dashboard/` | Verification admin dashboard |
| `operations-admin-dashboard/` | Operations admin dashboard |

### 13.4 Frontend Files to Modify

| File | Change |
|------|--------|
| `api-client.js` | Add admin endpoints, fix role checks |
| `global/index.html` | Add admin-role-select link |
| `admin-login/script.js` | Add role context |
| `unified-login/script.js` | Add admin role handling |
