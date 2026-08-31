# 09 — Database Architecture

## TL;DR

**There is no relational database.** Persistence is a JSON file at `backend/data/byteflow-data.json`, hydrated into a single in-memory object at boot and rewritten on every mutation. This is **not a production database** — it is a single-process in-memory store with a file backup.

If the professor asks "what is the database", the honest answer is: "an in-memory JavaScript object persisted to a JSON file. TypeORM and `pg` are declared dependencies but not used at runtime."

---

## Where it lives

| Concern | File |
| --- | --- |
| The in-memory store | `backend/src/common/data-store.ts` |
| File I/O | `backend/src/common/data-file.ts` |
| Initial seed data | `getSeedData()` in `data-store.ts` |
| The on-disk file | `backend/data/byteflow-data.json` |

## The in-memory store shape

Defined in `data-store.ts` as `inMemoryStore`:

```ts
inMemoryStore = {
  farmers: [],
  users: [],
  crops: [],
  tasks: [],
  resources: [],
  issues: [],
  attendance: [],
  wages: [],
  leaves: [],
  inspections: [],
  inspectionRequests: [],
  suggestions: [],
  messages: [],
  finance: [],
  supervisorVerifications: [],
  supervisions: [],
  payments: [],
  idCounters: { ... }
}
```

`plans` and `plans` ID counter are explicitly deleted in `initStore` — plans are system-owned (see `system-plans.ts`).

## How it loads

`main.ts` calls `await initStore()` before `app.listen()`. `initStore()` does:

1. `loadData()` reads `backend/data/byteflow-data.json`. If it exists, parses it. If not, returns `null`.
2. If the file existed, copies the arrays into `inMemoryStore` and runs:
   - Duplicate-name cleanup.
   - Plaintext-password → bcrypt hash migration (only for records whose password doesn't start with `$2a$` or `$2b$`).
   - Legacy-plan migration (calls `migrateLegacyPlans`).
3. If the file did NOT exist, calls `getSeedData()` (the seed function in the same file), hashes all seed passwords, and writes the file.

## How it saves

`saveData(inMemoryStore)` → `fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8')`. Synchronous, blocking, no transactions, no atomicity guarantees.

Every repository call that mutates the store also calls `saveData()`.

## ID generation

`inMemoryStore.idCounters` is a plain object with numeric counters. Each entity is responsible for `++inMemoryStore.idCounters.<entity>`. This means IDs are sequential per process, never collide, and are reset only by manual edit of the JSON file.

## "Tables"

There are no SQL tables. The closest mental model is:

| In-memory array | "Table" | Read by | Written by |
| --- | --- | --- | --- |
| `farmers` | Farmer profile | `FarmersService`, `UsersService` | `FarmersService` |
| `users` | All users | `AuthService`, `UsersService`, `TasksService`, `AttendanceService`, … | `UsersService`, `AuthService.register` |
| `crops` | Crops | `CropsService`, `UsersService` | `CropsService` |
| `tasks` | Tasks | `TasksService`, `UsersService` | `TasksService` |
| `resources` | Inventory | `ResourcesService` | `ResourcesService` |
| `issues` | Issues | `IssuesService`, `UsersService` | `IssuesService` |
| `attendance` | Worker attendance | `AttendanceService` | `AttendanceService` |
| `wages` | Wage records | `WagesService` | `WagesService` |
| `leaves` | Leave applications | `LeavesService` | `LeavesService` |
| `inspections` | Inspections | `InspectionsService`, `UsersService` | `InspectionsService` |
| `inspectionRequests` | Inspection requests | `InspectionsService` | `InspectionsService` |
| `suggestions` | Suggestions | `SuggestionsService` | `SuggestionsService` |
| `messages` | Chat messages | `MessagesService` | `MessagesService` |
| `finance` | Finance records | `FinanceService` | `FinanceService` |
| `supervisorVerifications` | KYC submissions | `VerificationsService` | `VerificationsService` |
| `supervisions` | Supervision links | `SupervisionsService` | `SupervisionsService` |
| `payments` | Payment intents | `PaymentsService` | `PaymentsService` |

## Relationships (logical, not enforced)

There are no foreign keys. Relationships are encoded as numeric fields:

- `User.assignedSupervisorId` → `User.id` of the supervisor.
- `User.assignedFarmerId` → `User.id` of the farmer.
- `Task.assignedWorkers` (array of `User.id`).
- `Issue.assignedTo` (single `User.id`).
- `Message.senderId` / `Message.receiverId` (User.id).
- `Supervision.farmerId` / `supervisorId`.
- `Wage.userId`.

These are read by hand-written lookups; there is no ORM join.

## Indexes / performance

- None. Every "query" is a linear scan of the array.
- Search in `users.repository.ts` uses `String.includes` on lowercased name/email/phone.

## Transactions

- None. The `saveData()` call is a single `fs.writeFileSync` after the in-memory mutation. If the process crashes between the mutation and the write, the change is lost.

## Migrations

- None. Schema changes are made by editing `getSeedData()` and the entity TypeScript classes.
- A self-migration runs at boot to:
  - hash plaintext passwords that escaped into the JSON file,
  - migrate legacy supervision plans to one of the three system plans (see `system-plans.ts`).

## Concurrency

- None. NestJS runs in a single Node process; JavaScript is single-threaded. But because the store is also a singleton in module scope, a multi-worker deployment (e.g. `node --cluster`) would corrupt it.

## Scaling

- Cannot scale horizontally. Adding CPU/memory helps until the in-memory store grows too large to fit or the file IO becomes a bottleneck.
- Recommended next step (per audit F-002 follow-up): replace with Postgres via the existing TypeORM entities.

## What the SRS/ER diagrams claim vs what exists

- `Database Schema.pdf` and `ER Diagram.pdf` describe a relational schema with entities, primary keys, and foreign keys.
- The implementation does **not** implement that schema; the TypeORM entities approximate some of it but are never registered.
- Treat the PDFs as **design intent**, not as documentation of the running system.
