# Authentication flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant Page as login page (frontend)
    participant AC as apiClient.login
    participant B as Backend (AuthController)
    participant AS as AuthService
    participant US as UsersService
    participant UR as UsersRepository
    participant Store as inMemoryStore.users
    participant LS as localStorage

    U->>Page: email/phone + password
    Page->>AC: apiClient.login(id, pw)
    AC->>B: POST /api/auth/login {email|phone, password}
    B->>AS: login(id, pw)
    AS->>US: getAllUsers()
    US->>UR: findAll
    UR->>Store: return array
    AS->>AS: find by email/phone
    AS->>AS: bcrypt.compare
    AS->>AS: status check (pending/blocked)
    AS->>AS: jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' })
    AS-->>B: { accessToken, user }
    B-->>AC: 200 { success: true, data: {...} }
    AC->>LS: setSessionUser(user, { token })
    AC-->>Page: resolves
    Page->>Page: redirect to role dashboard
```

Notes:
- The JWT is stored in `localStorage`. It is XSS-vulnerable.
- The `x-role` and `x-user-id` headers are derived from the stored user object.
