# Authorization (RBAC) flow

```mermaid
flowchart TD
    A[Request arrives] --> B{x-role header?}
    B -- no --> Z1[401 'Role header (x-role) is required']
    B -- yes --> C{x-user-id header?}
    C -- no --> Z2[401 'User ID header (x-user-id) is required for authorization']
    C -- yes --> D[UsersService.getUserId +id]
    D --> E{User exists?}
    E -- no --> Z3[403 'User not found in database']
    E -- yes --> F{user.role == x-role?}
    F -- no --> Z4[403 'Role mismatch. ...']
    F -- yes --> G{Any @Roles on handler/class?}
    G -- no --> OK[allow]
    G -- yes --> H{x-role in @Roles list?}
    H -- no --> Z5[403 'Access denied. Required roles: ...']
    H -- yes --> OK
```

Key points:
- `RolesGuard` is in `backend/src/common/guards/roles.guard.ts`.
- `@Roles(...)` is in `backend/src/common/decorators/roles.decorator.ts`.
- The "no @Roles → allow" branch is the source of finding F-001.
