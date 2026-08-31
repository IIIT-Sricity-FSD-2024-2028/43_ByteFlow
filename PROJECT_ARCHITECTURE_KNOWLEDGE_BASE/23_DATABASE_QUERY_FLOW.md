# 23 — Database Query Flow

How a request becomes a "query" against the in-memory store.

## Generic flow

```
HTTP request
  → RolesGuard (or none)
  → ValidationPipe
  → Controller method
    → Service method
      → Repository method
        → inMemoryStore.<array>.filter / find / push / splice
        → saveData() (if mutating)
  → ResponseInterceptor
  → HTTP response
```

There is no SQL planner, no query optimiser, no connection pool. "Query" means a JavaScript array method.

## Read example: `GET /api/tasks`

```
Request
  → TasksController.findAll
    → TasksService.findAll
      → TasksRepository.findAll
        → return inMemoryStore.tasks  (the entire array)
```

For `findAll`, the repository simply returns the array reference. The interceptor wraps it.

## Filtered read: `GET /api/tasks/worker/:workerId`

```
TasksController.findByWorker(@Param('workerId') id)
  → TasksService.findByWorker(id)
    → TasksRepository.findByWorker(id)
      → inMemoryStore.tasks.filter(t => t.assignedWorkers?.includes(+id))
```

Linear scan. O(n) in the number of tasks.

## Search: `GET /api/users/search/query?q=...`

```
UsersController.search(@Query('q') q)
  → UsersService.searchUsers(q)
    → UsersRepository.search(q)
      → inMemoryStore.users.filter(u =>
          u.name?.toLowerCase().includes(q.toLowerCase()) ||
          u.email?.toLowerCase().includes(q.toLowerCase()) ||
          u.phone?.includes(q)
        )
```

Linear scan with case-insensitive substring match.

## Write: `POST /api/tasks`

```
TasksController.create(@Body() body)
  → TasksService.create(body, xUserId)
    → TasksRepository.create(body)
      → const id = ++inMemoryStore.idCounters.tasks
      → const task = { id, ...body, createdAt: new Date() }
      → inMemoryStore.tasks.push(task)
      → await saveData(inMemoryStore)   // fs.writeFileSync
    → broadcastTaskChange('created', task)
  → return task
```

`saveData` blocks the event loop.

## Aggregation: `GET /api/finance/summary`

```
FinanceController.getSummary
  → FinanceService.getSummary
    → iterate inMemoryStore.finance, accumulate by type/category
    → return derived object
```

All done in memory; no caching.

## Eager vs lazy loading

- There is no concept of lazy vs eager loading — everything is in memory.
- "Loading" is just reading the array.

## N+1 risk

- A service that loops over a list and looks up each element by ID will be O(n*m). For example, `UsersService.getFarmersOverviewForSupervisor` may iterate farmers and, for each, look up their crops/tasks.
- This is fine for small datasets. The audit does not flag any N+1 as a known issue.

## Transactions

- None. A "transaction" would be: capture current state, mutate, save, on error restore. Not implemented.

## Pagination

- Not implemented. `findAll` returns the full array.

## Filtering and sorting

- All filtering is hand-written in the repository.
- Sorting is either default (insertion order) or custom in the service.

## Indexes

- None. Every read is O(n) over the array.

## Caching

- The in-memory store IS the cache. There is no second-level cache.

## Query logging

- None. There is no SQL log, no query log, no slow-query log.

## What the professor might ask

- **Q: How do you handle N+1?**
  A: We don't currently. For the dataset sizes, it's not a problem. A real DB with proper indexes would solve it.
- **Q: Where is the SQL?**
  A: There isn't one. We use JavaScript array methods.
- **Q: How do you avoid race conditions?**
  A: Node.js is single-threaded, so within a single process there are no race conditions. Across processes, the in-memory store is unsafe — that is one of the reasons we recommend migrating to Postgres.
- **Q: How do you do a join?**
  A: We don't. We iterate and look up. The `getFarmersOverview` service is the closest thing to a join.
