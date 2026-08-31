# 17 — RPC Architecture

## Direct answer

**RPC is NOT implemented in this codebase.**

There is no gRPC, no Thrift, no Apache Avro, no JSON-RPC, no SOAP, no message broker client. The only "non-HTTP" transport is the Socket.IO gateway, which is event-based pub/sub rather than request/reply RPC.

## How service-to-service communication actually works

Service-to-service calls are **plain NestJS constructor injection**. For example:

```ts
@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    @Inject(forwardRef(() => CropsService))
    private readonly cropsService: CropsService,
    @Inject(forwardRef(() => TasksService))
    private readonly tasksService: TasksService,
    @Inject(forwardRef(() => IssuesService))
    private readonly issuesService: IssuesService,
    @Inject(forwardRef(() => InspectionsService))
    private readonly inspectionsService: InspectionsService,
  ) {}
}
```

This is in-process method invocation — strictly speaking not even a "remote" call.

The `forwardRef` wrappers are used because the dependency graph has cycles (e.g. `UsersService` ↔ `TasksService`), and NestJS's DI would otherwise refuse to resolve them.

## If a professor asks "Why didn't you use gRPC?"

A reasonable answer (INFERENCE):

- The system is a single-process monolith; RPC adds operational complexity for no win.
- The domain boundaries are already encoded as NestJS module boundaries.
- All persistence is in a shared in-memory store, so cross-service calls don't even need to leave the heap.

## If they ask "Would you use gRPC in production?"

A reasonable answer:

- If the system were split into separate services (e.g. a `finance` microservice), gRPC would be a strong fit for the strong typing and low overhead.
- For this scale and shape, HTTP/JSON via NestJS providers is the correct choice.

## The only "other transport" in the project

`backend/src/common/gateways/broadcast.gateway.ts` is a `@nestjs/websockets` `@WebSocketGateway` over Socket.IO. It is event-based, not RPC:

- Backend pushes: `users:change`, `tasks:change`, `crops:change`, `resources:change`, `issues:change`, `attendance:change`, `presence:online`, `presence:offline`, `checkin:approved`, `checkout:approved`.
- Frontend subscribes: `apiClient.on('users:change', cb)` etc.
- The gateway has room-based routing (`role:Superuser`, `role:Farmer`, `user:<id>`) for selective broadcasting.

Documented in detail in `18_SERVICE_COMMUNICATION.md`.
