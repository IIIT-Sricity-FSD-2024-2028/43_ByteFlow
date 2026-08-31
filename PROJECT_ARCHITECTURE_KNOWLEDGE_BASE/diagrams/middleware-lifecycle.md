# Middleware / Guard / Interceptor / Pipe / Filter lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant Req as Request
    participant Helmet as helmet
    participant Cors as cors
    participant JSON as json/urlencoded
    participant MW as RequestLoggingMiddleware
    participant G as RolesGuard (or JwtAuthGuard)
    participant P as ValidationPipe
    participant I as ResponseInterceptor
    participant C as Controller
    participant F as ValidationExceptionFilter

    Req->>Helmet: 1
    Helmet->>Cors: 2
    Cors->>JSON: 3
    JSON->>MW: 4 (only for 4 controllers)
    MW->>G: 5 (next)
    G->>P: 6 (next)
    P->>C: 7 (handler)
    C-->>I: 8 (return value)
    I-->>Req: 9 (envelope)
    Note over F: If anything throws above,<br/>F catches and returns safe JSON
```

Notes:
- `RequestLoggingMiddleware` is bound only to `UsersController`, `TasksController`, `CropsController`, `PresenceController` (with `GET /presence/online` excluded).
- `RateLimitMiddleware` exists but is not wired.
- The `ResponseInterceptor` wraps successful responses; `ValidationExceptionFilter` catches errors.
