# Request flow

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (api-client.js)
    participant E as Express (main.ts)
    participant RL as RequestLoggingMiddleware
    participant RG as RolesGuard
    participant VP as ValidationPipe (global)
    participant C as Controller
    participant S as Service
    participant R as Repository
    participant Store as inMemoryStore
    participant FS as data/byteflow-data.json
    participant BG as BroadcastGateway
    participant RI as ResponseInterceptor
    participant F as ValidationExceptionFilter

    B->>E: fetch POST /api/tasks<br/>Authorization + x-role + x-user-id
    E->>RL: (bound to TasksController)
    RL->>RG: next()
    RG->>RG: read @Roles() metadata<br/>+ headers, lookup user
    RG-->>F: throw if missing/role mismatch
    RG->>VP: next()
    VP->>C: validate DTO
    VP-->>F: throw ValidationError[] on failure
    C->>S: tasksService.create(body)
    S->>R: repository.create(body)
    R->>Store: ++id, push record
    R->>FS: saveData (fs.writeFileSync)
    S->>BG: broadcastTaskChange('created', task)
    BG-->>B: emit 'tasks:change' (to rooms)
    S-->>C: return task
    C-->>RI: return value
    RI-->>E: { success: true, data, message }
    E-->>B: HTTP 201
    Note over B,F: On any throw, F catches and returns<br/>{ success: false, message, errors? }
```
