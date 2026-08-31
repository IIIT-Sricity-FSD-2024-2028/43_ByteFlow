# Admin Implementation Plan

**Date:** 2026-08-30
**Project:** FarmOps / 43_ByteFlow

---

## Phase 1: Security Critical Fixes

### 1.1 Fix RolesGuard Header Spoofing Vulnerability

**File:** `backend/src/common/guards/roles.guard.ts`

**Problem:** Reads role from `x-role` HTTP header instead of JWT payload

**Fix:**
```typescript
// Lines 31-42: Change from:
const userRole = request.headers["x-role"] as string;
const userId = request.headers["x-user-id"] as string;

// To:
const userRole = request.user?.role;  // From JWT payload
const userId = request.user?.sub?.toString();  // From JWT payload
```

**Verification:**
- Test with manipulated `x-role` header - should be ignored
- Test that role comes from valid JWT only

---

## Phase 2: Backend Role Definitions

### 2.1 Update Role Enum

**File:** `backend/src/common/enums/role.enum.ts`

**Change:** Add new roles, mark legacy for deprecation

```typescript
export enum UserRole {
  SUPERUSER = "Superuser",
  TECHNICAL_ADMIN = "TechnicalAdmin",
  SUPERVISOR_VERIFICATION_ADMIN = "SupervisorVerificationAdmin",
  OPERATIONS_ADMIN = "OperationsAdmin",
  MASTER = "MasterAdmin",  // Deprecated, read-only
  ADMIN = "Admin",  // Legacy, map to appropriate new role
  ADMIN1 = "Admin1",  // Legacy
  ADMIN2 = "Admin2",  // Legacy
  ADMIN3 = "Admin3",  // Legacy
  SUPERVISOR = "Supervisor",
  FARMER = "Farmer",
  WORKER = "Worker",
}
```

### 2.2 Update Seed Data

**File:** `backend/src/common/data-store.ts`

**Change:** Update existing admin accounts to new roles

```javascript
// Update admin accounts:
{ id: 1, email: "admin@farmops.com", password: "admin123", role: "Superuser" }
{ id: 2, email: "admin1@gmail.com", password: "admin1", role: "OperationsAdmin" }
{ id: 3, email: "admin2@gmail.com", password: "admin2", role: "OperationsAdmin" }
{ id: 4, email: "admin3@gmail.com", password: "admin3", role: "OperationsAdmin" }
{ id: 5, email: "master@farmops.com", password: "masteradmin", role: "MasterAdmin" }
{ id: 6, email: "techadmin@farmops.com", password: "techadmin123", role: "TechnicalAdmin" }
```

---

## Phase 3: Permission System Updates

### 3.1 Update Permissions Service

**File:** `backend/src/permissions/permissions.service.ts`

**Changes:**
1. Add permissions for new roles
2. Fix empty permissions for TECHNICAL_ADMIN
3. Mark deprecated roles

```typescript
// Add around line 220:
SUPERVISOR_VERIFICATION_ADMIN: {
  VERIFICATION: { VIEW: true, APPROVE: true, REJECT: true },
  USER_MANAGEMENT: { VIEW: true, EDIT: true },
  SUPERVISOR: { VIEW: true },
  ISSUE_MANAGEMENT: { VIEW: true },
  REPORTS_ANALYTICS: { VIEW: true, EXPORT: true },
},

OPERATIONS_ADMIN: {
  USER_MANAGEMENT: { VIEW: true, EDIT: true },
  TASK_MANAGEMENT: { VIEW: true, EDIT: true, CREATE: true },
  CROP_MANAGEMENT: { VIEW: true, EDIT: true },
  ATTENDANCE_MANAGEMENT: { VIEW: true, EDIT: true },
  LEAVE_MANAGEMENT: { VIEW: true, EDIT: true },
  WAGE_MANAGEMENT: { VIEW: true },
  ISSUE_MANAGEMENT: { VIEW: true, EDIT: true },
  INSPECTION_MANAGEMENT: { VIEW: true, EDIT: true },
  SUPERVISION_MANAGEMENT: { VIEW: true },
  FINANCE_MANAGEMENT: { VIEW: true },
  REPORTS_ANALYTICS: { VIEW: true, EXPORT: true },
},

TECHNICAL_ADMIN: {
  SYSTEM_SETTINGS: { VIEW: true, CONFIGURE: true },
  AUDIT_LOGS: { VIEW: true },  // Limited to technical events
},
```

---

## Phase 4: Authentication Updates

### 4.1 Add Admin Login with Role Verification

**File:** `backend/src/auth/auth.service.ts`

**Add method:**
```typescript
async adminLogin(email: string, password: string, requestedRole: UserRole) {
  // 1. Validate credentials
  const user = await this.validateUser(email, password);
  
  // 2. Check requested role matches actual role
  if (user.role !== requestedRole) {
    throw new UnauthorizedException('Role mismatch');
  }
  
  // 3. Check account status
  if (user.status !== 'active') {
    throw new UnauthorizedException('Account not active');
  }
  
  // 4. Return token with actual role
  return this.generateToken(user);
}
```

### 4.2 Add Admin Login Endpoint

**File:** `backend/src/auth/auth.controller.ts`

**Add:**
```typescript
@Post('admin-login')
async adminLogin(
  @Body() body: { email: string; password: string; requestedRole: string }
) {
  return this.authService.adminLogin(
    body.email,
    body.password,
    body.requestedRole as UserRole
  );
}
```

---

## Phase 5: Admin Management Module

### 5.1 Create Admin Account Entity

**File:** `backend/src/admin/entities/admin-account.entity.ts`

```typescript
export interface AdminAccount {
  id: number;
  email: string;
  name: string;
  role: UserRole;
  status: 'ACTIVE' | 'DISABLED';
  createdAt: Date;
  updatedAt: Date;
  createdBy?: number;
  lastLoginAt?: Date;
}
```

### 5.2 Create Admin Service

**File:** `backend/src/admin/admin.service.ts`

**Methods:**
- `getAdminAccounts()` - List all admin accounts
- `createAdminAccount(data)` - Create new admin (Superuser only)
- `updateAdminRole(id, role)` - Change admin role (Superuser only)
- `updateAdminStatus(id, status)` - Enable/disable admin (Superuser only)
- `deleteAdminAccount(id)` - Delete admin (Superuser only)

### 5.3 Create Admin Controller

**File:** `backend/src/admin/admin.controller.ts`

**Endpoints (all require Superuser role):**
- `GET /admin/accounts` - List admin accounts
- `POST /admin/accounts` - Create admin
- `PATCH /admin/accounts/:id/role` - Change role
- `PATCH /admin/accounts/:id/status` - Enable/disable
- `DELETE /admin/accounts/:id` - Delete admin

### 5.4 Create Admin Module

**File:** `backend/src/admin/admin.module.ts`

---

## Phase 6: Audit Logging

### 6.1 Create Audit Service

**File:** `backend/src/admin/audit.service.ts`

**Methods:**
- `logAdminAction(entry)` - Record admin action
- `getAuditLogs(filters)` - Query audit logs

### 6.2 Add Audit Middleware

**File:** `backend/src/common/middleware/audit.middleware.ts`

**Events to log:**
- ADMIN_LOGIN, ADMIN_LOGIN_FAILED
- ADMIN_CREATED, ADMIN_DISABLED, ADMIN_ENABLED
- ADMIN_ROLE_CHANGED
- SUPERVISOR_APPROVED, SUPERVISOR_REJECTED
- TECHNICAL_ERROR_RESOLVED

### 6.3 Update Data Store

**File:** `backend/src/common/data-store.ts`

**Add:**
```typescript
admin_audit_logs: [],
```

---

## Phase 7: Frontend - Role Selection

### 7.1 Create Role Selection Page

**File:** `frontend/admin-role-select/index.html`
**File:** `frontend/admin-role-select/script.js`
**File:** `frontend/admin-role-select/styles.css`

**UI:**
- 4 role cards: Technical Admin, Verification Admin, Operations Admin, Super Admin
- Click stores selected role in sessionStorage
- Redirects to appropriate login

### 7.2 Update Global Navigation

**File:** `frontend/global/index.html`

**Change:** Admin button links to role selection instead of direct login

---

## Phase 8: Frontend - Dashboards

### 8.1 Create Super Admin Dashboard

**File:** `frontend/super-admin-dashboard/index.html`
**File:** `frontend/super-admin-dashboard/js/main.js`
**File:** `frontend/super-admin-dashboard/styles.css`

**Features:**
- Admin account management (list, create, edit, disable)
- Audit log viewer
- System overview

### 8.2 Create Verification Admin Dashboard

**File:** `frontend/verification-admin-dashboard/index.html`
**File:** `frontend/verification-admin-dashboard/js/main.js`
**File:** `frontend/verification-admin-dashboard/styles.css`

**Features:**
- Pending supervisor verifications
- Verification history
- Approve/reject actions

### 8.3 Create Operations Admin Dashboard

**File:** `frontend/operations-admin-dashboard/index.html`
**File:** `frontend/operations-admin-dashboard/js/main.js`
**File:** `frontend/operations-admin-dashboard/styles.css`

**Features:**
- Farmers, workers, supervisors views
- Operations overview
- Task management

---

## Phase 9: API Client Updates

### 9.1 Add Admin API Methods

**File:** `frontend/api-client.js`

**Add methods:**
```javascript
api.adminLogin(email, password, role)
api.getAdminAccounts()
api.createAdminAccount(data)
api.updateAdminRole(id, role)
api.updateAdminStatus(id, status)
api.deleteAdminAccount(id)
api.getAuditLogs(filters)
```

### 9.2 Update Route Protection

**File:** `frontend/api-client.js` (lines ~811-955)

**Add routes:**
- `super-admin-dashboard` → Superuser
- `verification-admin-dashboard` → SupervisorVerificationAdmin
- `operations-admin-dashboard` → OperationsAdmin

---

## Implementation Order

| Phase | Task | Files | Risk |
|-------|------|-------|------|
| 1 | Security fix | `roles.guard.ts` | 🔴 HIGH |
| 2 | Role enum | `role.enum.ts` | 🟡 MEDIUM |
| 3 | Permissions | `permissions.service.ts` | 🟡 MEDIUM |
| 4 | Admin auth | `auth.service.ts`, `auth.controller.ts` | 🟡 MEDIUM |
| 5 | Admin module | `admin/*` | 🟢 LOW |
| 6 | Audit | `audit.service.ts`, middleware | 🟢 LOW |
| 7 | Frontend role select | `admin-role-select/*` | 🟢 LOW |
| 8 | Frontend dashboards | `*-admin-dashboard/*` | 🟢 LOW |
| 9 | API client | `api-client.js` | 🟢 LOW |

---

## Backward Compatibility

### Existing Accounts

| Account | Migration |
|---------|-----------|
| admin@farmops.com | → Superuser |
| admin1@gmail.com | → OperationsAdmin |
| admin2@gmail.com | → OperationsAdmin |
| admin3@gmail.com | → OperationsAdmin |
| master@farmops.com | → MasterAdmin (read-only) |
| techadmin@farmops.com | → TechnicalAdmin |

### Existing JWTs

- All existing JWTs remain valid until expiry
- Role claim in JWT is from DB, not spoofable (after Phase 1 fix)

### Existing Endpoints

- All existing endpoints remain functional
- Role requirements unchanged (except for new restrictions)

---

## Testing Checklist

### Authorization Tests
- [ ] Technical Admin cannot access Superuser endpoints
- [ ] Verification Admin cannot access Technical Admin endpoints
- [ ] Operations Admin cannot access Verification Admin endpoints
- [ ] Only Superuser can create admin accounts
- [ ] Only Superuser can change admin roles
- [ ] Only Superuser can view audit logs

### Privilege Escalation Tests
- [ ] Manipulating x-role header is ignored
- [ ] Requesting different role than account fails
- [ ] Direct API calls without proper role are rejected

### Login Flow Tests
- [ ] Role selection page appears
- [ ] Login with wrong role for account fails
- [ ] Login with correct role succeeds
- [ ] Redirects to correct dashboard

### Regression Tests
- [ ] Existing Admin login still works
- [ ] Existing Technical Admin login still works
- [ ] Supervisor verification workflow unchanged
- [ ] All existing dashboards load correctly

---

## Files Summary

### Backend (Modify)
1. `backend/src/common/guards/roles.guard.ts`
2. `backend/src/common/enums/role.enum.ts`
3. `backend/src/permissions/permissions.service.ts`
4. `backend/src/auth/auth.service.ts`
5. `backend/src/auth/auth.controller.ts`
6. `backend/src/common/data-store.ts`

### Backend (Create)
1. `backend/src/admin/admin.module.ts`
2. `backend/src/admin/admin.service.ts`
3. `backend/src/admin/admin.controller.ts`
4. `backend/src/admin/entities/admin-account.entity.ts`
5. `backend/src/admin/audit.service.ts`
6. `backend/src/common/middleware/audit.middleware.ts`

### Frontend (Create)
1. `frontend/admin-role-select/index.html`
2. `frontend/admin-role-select/script.js`
3. `frontend/admin-role-select/styles.css`
4. `frontend/super-admin-dashboard/index.html`
5. `frontend/super-admin-dashboard/js/main.js`
6. `frontend/super-admin-dashboard/styles.css`
7. `frontend/verification-admin-dashboard/index.html`
8. `frontend/verification-admin-dashboard/js/main.js`
9. `frontend/verification-admin-dashboard/styles.css`
10. `frontend/operations-admin-dashboard/index.html`
11. `frontend/operations-admin-dashboard/js/main.js`
12. `frontend/operations-admin-dashboard/styles.css`

### Frontend (Modify)
1. `frontend/api-client.js`
2. `frontend/global/index.html`
3. `frontend/admin-login/script.js`
4. `frontend/unified-login/script.js`

---

## Risks

| Risk | Mitigation |
|------|------------|
| Breaking existing admin login | Test thoroughly, rollback plan |
| JWT invalidation | Existing tokens valid until natural expiry |
| Data loss | JSON store backup before changes |
| Permission bugs | Comprehensive testing before deploy |

---

## Approval Required

This implementation plan requires approval before Phase 5+ implementation begins.

**Key Decision Points:**
1. Approve role mapping from existing to new roles
2. Confirm no existing functionality is broken
3. Verify admin account migration plan
