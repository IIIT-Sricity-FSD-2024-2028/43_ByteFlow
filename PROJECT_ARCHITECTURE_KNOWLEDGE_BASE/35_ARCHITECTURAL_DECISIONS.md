# 35 — Architectural Decisions

For each significant decision, what it is, what the evidence is, what is plausible rationale, and what the alternatives are.

## D1. JSON file as the database

- **Decision**: persist all data to `backend/data/byteflow-data.json` via `fs.writeFileSync` after every mutation.
- **Evidence**: `common/data-file.ts`, `common/data-store.ts`, audit finding "TypeORM entities remain dead code".
- **Likely rationale** (INFERENCE): the project started with a Postgres-on-TypeORM plan (per SRS/ER PDF) and was pivoted to a JSON file mid-implementation to reduce setup friction. The dependencies were not removed.
- **Alternatives**: SQLite, lowdb, nedb, MongoDB, Postgres-via-TypeORM, in-memory only.
- **Advantages**: zero setup, easy to inspect, easy to back up, simple to reason about.
- **Disadvantages**: no transactions, no concurrent writes, no horizontal scaling, file grows unboundedly, no queries.

## D2. Custom header authentication for business endpoints

- **Decision**: every business endpoint is protected by `RolesGuard` reading `x-role` and `x-user-id`. JWT is only used on `GET /auth/me`.
- **Evidence**: `common/guards/roles.guard.ts`, `auth/auth.service.ts`, controllers annotated with `@UseGuards(RolesGuard)`.
- **Likely rationale** (INFERENCE): easier to log identity on every request; avoids the friction of passing JWTs through every layer; possibly inspired by an internal "API key + user id" pattern.
- **Alternatives**: pure JWT, session cookies, OAuth2, mTLS.
- **Advantages**: explicit identity in logs; no need to decode JWT per request.
- **Disadvantages**: header values are not signed; the scheme is XSS-vulnerable; it is not stateless in the JWT sense.

## D3. Single-process modular monolith

- **Decision**: one NestJS process, one in-memory store, one JSON file, one Socket.IO server.
- **Evidence**: `start.sh`, no clustering config, single `bootstrap()` in `main.ts`.
- **Likely rationale** (INFERENCE): the system is small enough to be understood end-to-end. There is no operational complexity to hide behind a microservices topology.
- **Alternatives**: microservices, serverless functions.
- **Advantages**: trivial deployment, easy debugging, no network hops, no distributed transactions.
- **Disadvantages**: cannot scale horizontally; a single point of failure; in-memory store is lost on restart (recovered from JSON file).

## D4. Single `api-client.js` SDK in the frontend

- **Decision**: all frontend ↔ backend communication goes through one 852-line file.
- **Evidence**: `frontend/api-client.js`.
- **Likely rationale** (INFERENCE): the frontend is plain HTML/JS, no build step, so one file is the natural shape.
- **Alternatives**: per-page mini-clients, an SPA framework.
- **Advantages**: discoverable, no tooling, easy to grep.
- **Disadvantages**: any change risks breaking many pages; the file is large.

## D5. Global `ResponseInterceptor`

- **Decision**: every response is wrapped in `{ success, data, message }`.
- **Evidence**: `common/interceptors/response.interceptor.ts`.
- **Likely rationale** (INFERENCE): a uniform contract makes the frontend simpler; one place to add observability/timing later.
- **Alternatives**: per-controller response shaping, raw responses.
- **Advantages**: consistency, easier frontend handling.
- **Disadvantages**: extra nesting; if a controller wants to return a non-standard shape, it has to opt out.

## D6. Global `ValidationPipe` with `forbidNonWhitelisted: true`

- **Decision**: reject requests with extra properties.
- **Evidence**: `main.ts` line 67-71.
- **Likely rationale** (INFERENCE): strict input contract; protects against accidentally accepting more than the DTO.
- **Alternatives**: `whitelist: true` only (strip extras silently), per-route pipes.
- **Advantages**: catches frontend mistakes early.
- **Disadvantages**: less forgiving for client iteration; missing DTO fields for less-common endpoints can cause surprising 400s.

## D7. Socket.IO for real-time push

- **Decision**: a single `BroadcastGateway` pushes change events to subscribed clients.
- **Evidence**: `common/gateways/broadcast.gateway.ts`.
- **Likely rationale** (INFERENCE): need a way to update other users' UIs without polling; Socket.IO is the path of least resistance in a Node stack.
- **Alternatives**: Server-Sent Events, WebSockets directly, long-polling.
- **Advantages**: room-based addressing, automatic reconnection, broad browser support.
- **Disadvantages**: requires sticky sessions if scaled; CORS is `*` (gap).

## D8. Helmet with CSP disabled

- **Decision**: helmet on, but `contentSecurityPolicy: false`.
- **Evidence**: `main.ts` line 22 with comment explaining legacy inline scripts.
- **Likely rationale** (INFERENCE): enabling CSP would block the existing inline scripts; the team chose to leave the gap and migrate later.
- **Alternatives**: enable CSP with `unsafe-inline` (still some risk), migrate to nonce/hash-based CSP.
- **Advantages**: lets the existing frontend work.
- **Disadvantages**: XSS attacks have free rein.

## D9. `.env` for secrets, not a secrets manager

- **Decision**: secrets live in `backend/.env`, gitignored.
- **Evidence**: `backend/.env.example`, `backend/.gitignore`.
- **Likely rationale** (INFERENCE): dev-friendly, no infra required.
- **Alternatives**: HashiCorp Vault, AWS Secrets Manager, Doppler, env-only at the orchestrator level.
- **Advantages**: simple.
- **Disadvantages**: not safe in a multi-tenant or production deployment.

## D10. Swagger at `/api/docs`

- **Decision**: serve OpenAPI docs at `/api/docs`.
- **Evidence**: `main.ts` Swagger setup.
- **Likely rationale** (INFERENCE): standard for NestJS projects; gives the frontend team a contract.
- **Alternatives**: Redoc, Stoplight, no docs.
- **Advantages**: discoverable; the frontend can verify expected request/response shapes.
- **Disadvantages**: it can drift from implementation if not regenerated.
