# Admin Architecture Audit Report

**Date:** 2026-08-30
**Project:** FarmOps / 43_ByteFlow
**Repository:** `/home/hemanth/fdfed/43_ByteFlow`

---

## 1. Authentication Systems

### 1.1 JWT Configuration
| Item | Detail |
|------|--------|
| **File** | `backend/src/auth/jwt.config.ts` |
| **Status** | ✅ IMPLEMENTED |
| **Notes** | Reads from `process.env.JWT_SECRET`, throws if missing (except test env) |

### 1.2 JWT Strategy
| Item | Detail |
|------|--------|
| **File** | `backend/src/auth/strategies/jwt.strategy.ts` |
| **Status** | ✅ IMPLEMENTED |
| **Notes** | Extracts JWT from Bearer token, validates via UsersService |

### 1.3 Local Strategy
| Item | Detail |
|------|--------|
| **File** | `backend/src/auth/strategies/local.strategy.ts` |
| **Status** | ✅ IMPLEMENTED |
| **Notes** | Email/password authentication |

### 1.4 Auth Service
| Item | Detail |
|------|--------|
| **File** | `backend/src/auth/auth.service.ts` |
| **Status** | ✅ IMPLEMENTED |
| **Security** | ⚠️ No rate limiting on login attempts |

### 1.5 Auth Controller
| Item | Detail |
|------|--------|
| **File** | `backend/src/auth/auth.controller.ts` |
| **Endpoints** | `POST /auth/login`, `POST /auth/register`, `GET /auth/me` |

---

## 2. Role Enums and Definitions

### 2.1 UserRole Enum (Primary)
**File:** `backend/src/common/enums/role.enum.ts`

```typescript
export enum UserRole {
  SUPERUSER = "Superuser",
  ADMIN1 = "Admin1",
  ADMIN2 = "Admin2",
  ADMIN3 = "Admin3",
  MASTER = "MasterAdmin",
  SUPERVISOR = "Supervisor",
  FARMER = "Farmer",
  WORKER = "Worker",
  TECHNICAL_ADMIN = "TechnicalAdmin",
  ADMIN = "Admin",
}
```

### 2.2 UserRole Enum (Duplicate)
**File:** `backend/src/permissions/entities/permission.entity.ts` (Lines 50-61)
- **Status:** ❌ DUPLICATE - Should import from common enum

---

## 3. Authorization Guards

### 3.1 Roles Guard
**File:** `backend/src/common/guards/roles.guard.ts`

| Item | Detail |
|------|--------|
| **Status** | ⚠️ **CRITICAL SECURITY BUG** |
| **Issue** | Reads role from HTTP headers (`x-role`, `x-user-id`) instead of JWT payload |
| **Impact** | Client can spoof role if they know a valid user ID |

**Problematic Code (Lines 31-42):**
```typescript
const userRole = request.headers["x-role"] as string;
const userId = request.headers["x-user-id"] as string;
```

### 3.2 JWT Auth Guard
| Item | Detail |
|------|--------|
| **File** | `backend/src/auth/guards/jwt-auth.guard.ts` |
| **Status** | ✅ IMPLEMENTED |

---

## 4. Permission System

### 4.1 Permission Entity
**File:** `backend/src/permissions/entities/permission.entity.ts`

| Item | Count |
|------|-------|
| **Modules** | 27 |
| **Actions** | 12 |
| **Entities** | RolePermission, UserPermission |

### 4.2 Permissions Service
**File:** `backend/src/permissions/permissions.service.ts`

| Role | Permissions Status |
|------|-------------------|
| SUPERUSER | All permissions ✅ |
| ADMIN1 | High permissions ✅ |
| ADMIN2 | Medium permissions ✅ |
| ADMIN3 | Lower permissions ✅ |
| MASTER | VIEW/EXPORT only ✅ |
| ADMIN | Empty ⚠️ |
| TECHNICAL_ADMIN | Empty ⚠️ |

### 4.3 Permissions Controller
| Item | Detail |
|------|--------|
| **File** | `backend/src/permissions/permissions.controller.ts` |
| **Endpoints** | 12 endpoints for role/user permission management |
| **Protection** | Requires SUPERUSER, ADMIN1, ADMIN2, or ADMIN3 |

---

## 5. Admin User Accounts

**File:** `backend/src/common/data-store.ts` (Lines 12-72)

| ID | Email | Role | Password |
|----|-------|------|----------|
| 1 | admin@farmops.com | Admin | admin123 ⚠️ |
| 2 | admin1@gmail.com | Admin1 | admin1 ⚠️ |
| 3 | admin2@gmail.com | Admin2 | admin2 ⚠️ |
| 4 | admin3@gmail.com | Admin3 | admin3 ⚠️ |
| 5 | master@farmops.com | MasterAdmin | masteradmin ⚠️ |
| 6 | techadmin@farmops.com | TechnicalAdmin | techadmin123 ⚠️ |

**Security Concern:** Weak default passwords in seed data

---

## 6. Supervisor Verification System

### 6.1 Supervisor Approval Logic
**File:** `backend/src/common/supervisors/supervisor-approval.ts`

| Item | Status |
|------|--------|
| Verification Record Lookup | ✅ IMPLEMENTED |
| Approval Status Check | ✅ IMPLEMENTED |
| Pending Supervisors List | ✅ IMPLEMENTED |

### 6.2 Verifications Service
**File:** `backend/src/verifications/verifications.service.ts`

| Item | Status |
|------|--------|
| Submit Verification | ✅ IMPLEMENTED |
| Approve/Reject | ✅ IMPLEMENTED |
| Get Pending | ✅ IMPLEMENTED |

### 6.3 Verifications Controller
**File:** `backend/src/verifications/verifications.controller.ts`

| Endpoint | Role Required |
|----------|---------------|
| `PATCH /verifications/supervisors/:userId/approve` | ADMIN |
| `PATCH /verifications/supervisors/:userId/reject` | ADMIN |

---

## 7. Technical Error System

### 7.1 Technical Errors Controller
**File:** `backend/src/technical-errors/technical-errors.controller.ts`

| Item | Status |
|------|--------|
| GET /technical-errors | ✅ TECHNICAL_ADMIN only |
| PATCH /technical-errors/:id/status | ✅ TECHNICAL_ADMIN only |
| POST /technical-errors/:id/notes | ✅ TECHNICAL_ADMIN only |

### 7.2 Technical Errors Service
**File:** `backend/src/technical-errors/technical-errors.service.ts`
**Status:** ✅ IMPLEMENTED

---

## 8. Audit Logging

### 8.1 Request Logger Middleware
**File:** `backend/src/common/middleware/request-logger.middleware.ts`
**Status:** ✅ IMPLEMENTED

### 8.2 File Logger Service
**File:** `backend/src/common/logging/file-logger.service.ts`
**Status:** ✅ IMPLEMENTED

### 8.3 Admin Audit Log
**Status:** ❌ MISSING - No dedicated admin action audit trail

---

## 9. Frontend Admin Pages

### 9.1 Login Pages

| Page | File | Status |
|------|------|--------|
| Admin Login | `frontend/admin-login/` | ✅ IMPLEMENTED |
| Admin3 Login | `frontend/admin3-login/` | ✅ IMPLEMENTED |
| Technical Admin Login | `frontend/technical-admin-login/` | ✅ IMPLEMENTED |
| Unified Login | `frontend/unified-login/` | ✅ IMPLEMENTED |

### 9.2 Admin Dashboards

| Dashboard | File | Status |
|-----------|------|--------|
| Admin Dashboard | `frontend/admin-dashboard/` | ✅ IMPLEMENTED |
| Admin3 Dashboard | `frontend/admin3-dashboard/` | ✅ IMPLEMENTED |
| Technical Admin Dashboard | `frontend/technical-admin-dashboard/` | ✅ IMPLEMENTED |
| Super Admin Dashboard | — | ❌ MISSING |
| Operations Admin Dashboard | — | ❌ MISSING |

### 9.3 Admin Sub-Pages

| Page | File | Status |
|------|------|--------|
| User Management | `frontend/user-management/` | ✅ IMPLEMENTED |
| Audit Logs | `frontend/audit-logs/` | ⚠️ PARTIAL - Static data only |
| Roles-Permissions | `frontend/roles-permissions/` | ⚠️ PARTIAL - No API save |

### 9.4 Role Selection
**Status:** ❌ MISSING - No role selection screen before admin login

---

## 10. API Endpoints

### 10.1 Authentication
| Endpoint | Method | Status |
|----------|--------|--------|
| `/auth/login` | POST | ✅ |
| `/auth/register` | POST | ✅ |
| `/auth/me` | GET | ✅ |

### 10.2 Users
| Endpoint | Method | Status |
|----------|--------|--------|
| `/users` | GET | ✅ |
| `/users/pending-approvals` | GET | ✅ |
| `/users/:id/approve` | PATCH | ✅ |
| `/users/:id/reject` | PATCH | ✅ |

### 10.3 Verifications
| Endpoint | Method | Status |
|----------|--------|--------|
| `/verifications/submit` | POST | ✅ |
| `/verifications/supervisors/pending` | GET | ✅ |
| `/verifications/supervisors/:id/approve` | PATCH | ✅ |
| `/verifications/supervisors/:id/reject` | PATCH | ✅ |

### 10.4 Technical Errors
| Endpoint | Method | Status |
|----------|--------|--------|
| `/technical-errors` | GET | ✅ |
| `/technical-errors/:id/status` | PATCH | ✅ |
| `/technical-errors/:id/notes` | POST | ✅ |

### 10.5 Admin Account Management
| Endpoint | Method | Status |
|----------|--------|--------|
| Admin creation | POST | ❌ MISSING |
| Admin role change | PATCH | ❌ MISSING |
| Admin disable/enable | PATCH | ❌ MISSING |
| Admin audit logs | GET | ❌ MISSING |

---

## 11. Data Model

### 11.1 User Entity
**File:** `backend/src/users/entities/user.entity.ts`

```typescript
{
  id: number;
  name: string;
  email: string;
  phone: string;
  password?: string;
  role: UserRole;
  status: "active" | "pending" | "blocked" | "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
  createdAt: Date;
  updatedAt: Date;
  createdBy?: number;
}
```

### 11.2 Data Storage
- **Type:** JSON file-based in-memory store
- **Location:** `backend/data/byteflow-data.json`
- **Persistence:** Auto-save on mutations

---

## 12. Security Audit Summary

| Issue | Severity | Location |
|-------|----------|----------|
| RolesGuard reads role from HTTP headers | 🔴 CRITICAL | `roles.guard.ts:31-42` |
| Weak default admin passwords | 🔴 CRITICAL | `data-store.ts` |
| Duplicate UserRole enum | 🟡 MEDIUM | `permission.entity.ts` |
| ADMIN/TECHNICAL_ADMIN have empty permissions | 🟡 MEDIUM | `permissions.service.ts:219-220` |
| No rate limiting on auth endpoints | 🟡 MEDIUM | `auth.controller.ts` |
| Audit logs use static mock data | 🟡 MEDIUM | `frontend/audit-logs/` |
| Roles-Permissions save not connected | 🟡 MEDIUM | `frontend/roles-permissions/` |

---

## 13. Target Admin Hierarchy

```
SUPERUSER (Superuser)
    │
    ├── TECHNICAL_ADMIN (TechnicalAdmin)
    ├── SUPERVISOR_VERIFICATION_ADMIN (New role)
    └── OPERATIONS_ADMIN (New role)
```

**Current Role Mapping:**

| Target Role | Existing Role | Notes |
|-------------|---------------|-------|
| SUPERUSER | Superuser | Exists, correct name |
| TECHNICAL_ADMIN | TechnicalAdmin | Exists, empty permissions |
| SUPERVISOR_VERIFICATION_ADMIN | — | Need to create |
| OPERATIONS_ADMIN | — | Need to create |

**Unused Existing Roles:**
- ADMIN1, ADMIN2, ADMIN3, MASTER, ADMIN (legacy, no clear purpose)

---

## 14. Files Inventory

### Backend Core Files
| Category | Files |
|----------|-------|
| Auth | `auth.service.ts`, `auth.controller.ts`, `jwt.strategy.ts`, `local.strategy.ts` |
| Roles | `role.enum.ts`, `roles.decorator.ts`, `roles.guard.ts` |
| Permissions | `permissions.service.ts`, `permissions.controller.ts`, `permission.entity.ts` |
| Users | `users.service.ts`, `users.controller.ts`, `user.entity.ts` |
| Verifications | `verifications.service.ts`, `verifications.controller.ts` |
| Technical Errors | `technical-errors.service.ts`, `technical-errors.controller.ts` |
| Supervisor | `supervisor-approval.ts` |
| Logging | `file-logger.service.ts`, `request-logger.middleware.ts` |
| Data | `data-store.ts`, `data-file.ts` |

### Frontend Core Files
| Category | Files |
|----------|-------|
| Login | `admin-login/`, `admin3-login/`, `technical-admin-login/`, `unified-login/` |
| Dashboards | `admin-dashboard/`, `admin3-dashboard/`, `technical-admin-dashboard/` |
| Management | `user-management/`, `roles-permissions/`, `audit-logs/` |
| API | `api-client.js` (auth guards, route protection) |
