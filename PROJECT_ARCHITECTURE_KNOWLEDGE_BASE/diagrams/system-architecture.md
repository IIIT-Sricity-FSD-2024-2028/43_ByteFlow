# System architecture

```mermaid
flowchart TB
    subgraph Browser["Browser (plain HTML + vanilla JS)"]
        UI["Pages under frontend/*/index.html"]
        SDK["api-client.js (852 lines)"]
        LS[("localStorage:<br/>token, user, role, userId")]
        UI --> SDK
        SDK <--> LS
    end

    subgraph Nest["NestJS process (backend/src)"]
        Main["main.ts<br/>helmet, cors, json, static, swagger,<br/>global ValidationPipe"]
        App["app.module.ts<br/>imports 24 modules<br/>APP_INTERCEPTOR + APP_FILTER<br/>binds RequestLoggingMiddleware to 4 controllers"]
        subgraph Guards
            Roles["RolesGuard<br/>(x-role + x-user-id)"]
            JwtGuard["JwtAuthGuard<br/>(only /auth/me)"]
        end
        subgraph Common
            Resp["ResponseInterceptor"]
            Filt["ValidationExceptionFilter"]
            ReqLog["RequestLoggingMiddleware"]
            RateLim["RateLimitMiddleware (NOT WIRED)"]
            Logger["FileLoggerService<br/>(backend/logs/*.log)"]
        end
        subgraph Modules["24 feature modules"]
            Auth["auth"]
            Users["users"]
            Tasks["tasks"]
            Crops["crops"]
            Resources["resources"]
            Issues["issues"]
            Att["attendance"]
            Wages["wages"]
            Leaves["leaves"]
            Msgs["messages"]
            Insp["inspections"]
            Sug["suggestions"]
            Fin["finance"]
            Ver["verifications"]
            Plans["plans"]
            Sups["supervisions"]
            Agri["agribazaar"]
            Anal["analytics"]
            Onb["onboarding"]
            Pay["payments"]
            Up["upload"]
            Farm["farmers"]
            Pres["presence"]
            Common2["common"]
        end
        subgraph Persistence
            Store["inMemoryStore<br/>(17 arrays + idCounters)"]
            File["backend/data/byteflow-data.json"]
            Store <-->|saveData / loadData| File
        end
        subgraph Realtime
            GW["BroadcastGateway<br/>(Socket.IO)"]
        end
    end

    UI -->|HTTP fetch| Main
    SDK -.->|WebSocket| GW
    Main --> App
    App --> Modules
    Modules --> Store
    Modules --> GW
    App --> Resp
    App --> Filt
    App --> ReqLog
    ReqLog --> Logger
    Modules --> Roles
    Auth --> JwtGuard
    Main -->|"static /"| FrontendStatic["frontend/* (static)"]
    Main -->|"static /uploads/* (MISSING — F-002)"| Uploads["backend/uploads/"]
```
