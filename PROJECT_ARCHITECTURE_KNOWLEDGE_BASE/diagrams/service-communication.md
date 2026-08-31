# Service communication

```mermaid
flowchart TB
    subgraph External
        Browser[Browser]
    end

    subgraph NestJS
        subgraph HTTP
            AuthC[AuthController]
            UsersC[UsersController]
            TasksC[TasksController]
            CropsC[CropsController]
            Others[Other 20 controllers]
        end
        subgraph DI
            AuthS[AuthService]
            UsersS[UsersService]
            TasksS[TasksService]
            CropsS[CropsService]
            OthersS[Other services]
        end
        subgraph Store
            Store2[inMemoryStore]
        end
        subgraph Realtime
            GW[BroadcastGateway]
        end
    end

    Browser -->|HTTP| AuthC & UsersC & TasksC & CropsC & Others
    Browser -.->|WebSocket| GW
    AuthC --> AuthS
    UsersC --> UsersS
    TasksC --> TasksS
    CropsC --> CropsS
    Others --> OthersS
    AuthS -->|uses| UsersS
    UsersS -->|forwardRef| TasksS & CropsS
    UsersS -->|forwardRef| GW
    TasksS & CropsS & OthersS --> Store2
    TasksS & CropsS & OthersS -.->|broadcastXxxChange| GW
    GW -.->|emit to rooms| Browser
```

Notes:
- All service-to-service calls are plain constructor injection (some via `forwardRef`).
- The only non-HTTP transport is the Socket.IO gateway.
- There is no RPC, no message broker, no event bus.
