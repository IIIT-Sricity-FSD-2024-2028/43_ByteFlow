# 28 — Dependencies

## Backend (`backend/package.json`)

### Runtime

| Package | Version | Purpose | Where used |
| --- | --- | --- | --- |
| `@nestjs/common` | ^10.0.0 | NestJS core decorators, exceptions | every controller/service |
| `@nestjs/core` | ^10.0.0 | NestJS runtime | bootstrap |
| `@nestjs/config` | ^3.0.0 | `.env` loading | `app.module.ts` |
| `@nestjs/platform-express` | ^10.0.0 | Express adapter | bootstrap |
| `@nestjs/platform-socket.io` | ^10.4.22 | Socket.IO adapter | gateway |
| `@nestjs/websockets` | ^10.4.22 | WebSocket support | gateway |
| `@nestjs/jwt` | ^10.2.0 | JWT helpers (unused in this codebase; we use `jsonwebtoken` directly) | (declared, not used directly) |
| `@nestjs/passport` | ^10.0.3 | Passport integration | auth |
| `@nestjs/swagger` | ^7.0.0 | OpenAPI doc generation | `main.ts` |
| `@nestjs/typeorm` | ^11.0.1 | TypeORM integration | **not used at runtime** |
| `passport` | ^0.7.0 | Auth strategies | auth |
| `passport-jwt` | ^4.0.1 | JWT strategy | `auth/strategies/jwt.strategy.ts` |
| `passport-local` | ^1.0.0 | Local strategy (email/password) | `auth/strategies/local.strategy.ts` (probably unused) |
| `bcryptjs` | ^2.4.3 | Password hashing | `auth/auth.service.ts`, `data-store.ts` |
| `class-validator` | ^0.14.0 | DTO validation | every DTO |
| `class-transformer` | ^0.5.1 | DTO transformation | `ValidationPipe` |
| `helmet` | ^8.3.0 | HTTP security headers | `main.ts` |
| `jsonwebtoken` | ^9.0.2 | JWT sign/verify | `auth.service.ts` |
| `pg` | ^8.20.0 | Postgres driver | **not used at runtime** |
| `qrcode` | ^1.5.4 | QR code generation | uncertain |
| `reflect-metadata` | ^0.1.13 | decorator metadata | NestJS |
| `rxjs` | ^7.8.2 | Observables | NestJS + `ResponseInterceptor` |
| `socket.io` | ^4.8.3 | WebSocket server | gateway |
| `swagger-ui-express` | ^5.0.0 | Swagger UI | `main.ts` |
| `typeorm` | ^0.3.28 | ORM | **not used at runtime** |

### Dev

| Package | Version | Purpose |
| --- | --- | --- |
| `@nestjs/cli` | ^10.0.0 | `nest build`, `nest start` |
| `@nestjs/schematics` | ^10.0.0 | scaffolding |
| `@nestjs/testing` | ^10.0.0 | test helpers |
| `@types/bcryptjs` | ^2.4.6 | types |
| `@types/express` | ^4.17.17 | types |
| `@types/jest` | ^29.5.2 | types |
| `@types/jsonwebtoken` | ^9.0.5 | types |
| `@types/multer` | ^2.2.0 | types |
| `@types/node` | ^20.3.1 | types |
| `@types/passport-jwt` | ^4.0.1 | types |
| `@types/passport-local` | ^1.0.38 | types |
| `@types/qrcode` | ^1.5.6 | types |
| `@types/supertest` | ^2.0.11 | types |
| `@typescript-eslint/*` | ^6.0.0 | lint |
| `eslint`, `eslint-config-prettier`, `eslint-plugin-prettier` | various | lint + format |
| `jest` | ^29.5.0 | tests |
| `prettier` | ^3.0.0 | format |
| `source-map-support` | ^0.5.21 | stack traces |
| `supertest` | ^6.3.3 | HTTP test client |
| `ts-jest` | ^29.1.0 | TS in Jest |
| `ts-loader` | ^9.4.3 | TS webpack loader |
| `ts-node` | ^10.9.1 | TS REPL |
| `tsconfig-paths` | ^4.2.0 | path aliases |
| `typescript` | ^5.1.3 | language |

## Frontend

**No `package.json` exists.** `frontend/package-lock.json` is empty.

- `api-client.js` is the only SDK.
- Socket.IO client is loaded from `/socket.io/socket.io.js` (served by the backend) with a CDN fallback (`https://cdn.socket.io/4.7.2/socket.io.min.js`).
- Two small helper files: `figma-api.js`, `figma-example.js`.

## Why so many unused TypeORM/Postgres deps?

INFERENCE: the project started with a Postgres-on-TypeORM plan (per the SRS/ER diagram PDFs) and was pivoted to a JSON-file store mid-implementation. The dependencies were not removed.

## Grouping by purpose

- **Framework**: `@nestjs/*` packages.
- **Auth**: `passport`, `passport-jwt`, `passport-local`, `bcryptjs`, `jsonwebtoken`.
- **Validation**: `class-validator`, `class-transformer`.
- **Realtime**: `socket.io`, `@nestjs/websockets`, `@nestjs/platform-socket.io`.
- **API documentation**: `@nestjs/swagger`, `swagger-ui-express`.
- **Database (declared)**: `typeorm`, `@nestjs/typeorm`, `pg`.
- **Security**: `helmet`.
- **Testing**: `jest`, `ts-jest`, `supertest`, `@nestjs/testing`.
- **Build**: `typescript`, `ts-loader`, `ts-node`, `@nestjs/cli`.
- **Lint/format**: `eslint`, `prettier`, `eslint-config-prettier`, `@typescript-eslint/*`.
