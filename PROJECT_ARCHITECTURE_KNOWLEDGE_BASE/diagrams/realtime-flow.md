# Realtime (Socket.IO) flow

```mermaid
sequenceDiagram
    autonumber
    participant C as Client (api-client.js)
    participant GW as BroadcastGateway (backend)
    participant SVC as Service
    participant Store as inMemoryStore
    participant Other as Other connected clients

    C->>GW: connect /socket.io/?role=...&userId=...
    GW->>GW: connectedClients.set(id, { role, userId })
    GW-->>Other: emit 'presence:online' { role, userId }
    C->>GW: emit 'register' { role, userId }
    GW->>GW: join 'role:<role>' and 'user:<userId>' rooms

    Note over SVC: A mutation happens<br/>(e.g. POST /api/tasks)
    SVC->>Store: tasksRepository.create(...)
    SVC->>GW: broadcastTaskChange('created', task)
    GW->>GW: notifyUser(task.createdBy, 'tasks:change', ...)
    GW->>GW: socket.to('user:<workerId>').emit(...) for each assigned worker
    GW->>Other: socket.to('role:Farmer').emit('tasks:change', ...)
    GW->>Other: socket.to('role:Supervisor').emit('tasks:change', ...)
    Other-->>Other: re-fetch via apiClient.getTasks()
```

Notes:
- The frontend registers listeners via `apiClient.enableAutoRefresh({ users, tasks, crops, resources, issues })`.
- Each listener simply re-fetches the list via the normal HTTP API.
- WebSocket CORS is `*` (gap).
