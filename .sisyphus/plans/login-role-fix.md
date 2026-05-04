# Login Role Spoofing Fix Plan

## TL;DR
> **Summary**: Fix security vulnerability where users can login as any role from any login page. Uses header-based RBAC per Review 4 requirements (no JWT).
> **Deliverables**: 
> - Backend: Validate x-role header matches actual user in database
> - Frontend: Use actual role from API response, create unified login
> **Effort**: Medium
> **Parallel**: YES - 2 waves

## Context
### Problem
Users can login as Worker/Supervisor/Superuser using Farmer's email because:
1. Frontend hardcodes role after login (ignores database role)
2. Backend doesn't validate x-role header against actual user

### Requirement Constraint (per REVIEW_4_REQUIREMENTS.md)
- **Header-based RBAC** (no JWT)
- Roles passed via `x-role` header
- No authentication required

## Work Objectives
### Core Objective
Prevent role spoofing while keeping header-based RBAC per requirements.

### Deliverables
1. Backend validates x-role matches actual user role in database
2. Frontend uses actual role from API response
3. Unified login page redirects based on database role

### Must NOT Have
- JWT authentication
- Hardcoded role in localStorage
- Trust x-role header without validation

## Execution Strategy
### Wave 1: Backend (Foundation)
- T1: Update RolesGuard to validate role against user ID
- T2: Add user validation in auth service

### Wave 2: Frontend
- T3: Create unified login page
- T4: Update api-client to use API role
- T5: Remove hardcoded roles from login scripts

## TODOs

- [ ] 1. Update RolesGuard to validate x-role against user

  **What to do**: Modify `backend/src/common/guards/roles.guard.ts` to:
  1. Read x-user-id header
  2. Fetch user from database using x-user-id
  3. Compare x-role header with user's actual role in database
  4. Reject if mismatch

  **Must NOT do**: Trust x-role without database validation

  **File**: `backend/src/common/guards/roles.guard.ts`

  **Acceptance Criteria**:
  - [ ] Guard fetches user by x-user-id
  - [ ] Guard compares x-role with user.role from database
  - [ ] Returns 403 if mismatch

- [ ] 2. Update auth service to validate role matches user

  **What to do**: In `backend/src/auth/auth.service.ts`, ensure login returns user's actual role from database.

  **File**: `backend/src/auth/auth.service.ts`

  **Acceptance Criteria**:
  - [ ] Login returns user.role from database (not from request)

- [ ] 3. Create unified login page

  **What to do**: Create `frontend/unified-login/` with:
  - Login form (email/password)
  - Calls api.login()
  - Redirects based on returned user.role:
    - Farmer → ../farmer-dashboard/index.html
    - Worker → ../worker-dashboard/index.html
    - Supervisor → ../supervisor-dashboard/index.html
    - Superuser → ../superuser-dashboard/index.html

  **Must NOT do**: Hardcode role in localStorage

  **Files**: 
  - `frontend/unified-login/index.html`
  - `frontend/unified-login/script.js`

  **Acceptance Criteria**:
  - [ ] Page exists with login form
  - [ ] Redirects based on API-returned role

- [ ] 4. Update api-client to use API role

  **What to do**: Modify `frontend/api-client.js`:
  1. Store user.role from API response (not hardcoded)
  2. getRole() returns stored role from login response

  **File**: `frontend/api-client.js`

  **Acceptance Criteria**:
  - [ ] getRole() returns role from login response
  - [ ] No hardcoded fallback role

- [ ] 5. Remove hardcoded role assignments

  **What to do**: Remove `localStorage.setItem('userRole', ...)` from:
  - `frontend/farmer-login/script.js` (line 47)
  - `frontend/worker-login/script.js` (line 47)
  - `frontend/supervisor-login/script.js` (line 47)
  - `frontend/superuser-login/script.js` (line 47)

  **Acceptance Criteria**:
  - [ ] No hardcoded userRole in any login script

## Verification
- Worker logs in via any page → redirected to worker-dashboard only
- Farmer logs in → redirected to farmer-dashboard only
- x-role header mismatch with database role → 403 Forbidden