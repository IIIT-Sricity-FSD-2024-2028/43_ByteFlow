# 33 — Performance

This project has not been load-tested. The `backend/test-full-capacity-and-chat.js` is a hand-written ad-hoc test, not a benchmark suite.

## Where the bottlenecks are

1. **In-memory store is a single object.** Every "query" is a linear scan. With N users, M tasks, K issues, each list endpoint is O(N+M+K). For the dataset sizes this is a non-issue.
2. **JSON file is rewritten on every mutation.** `fs.writeFileSync` is synchronous and blocks the event loop. With many concurrent mutations, this becomes the bottleneck.
3. **No indexing.** Searches are O(n) `.includes` matches on lowercased strings.
4. **No pagination.** `GET /api/users` returns the entire user list. Same for tasks, crops, resources, etc.
5. **Single Node process.** CPU-bound work blocks the event loop.
6. **No caching.** Every read hits the in-memory array. There is no Redis, no in-process LRU.

## WebSocket considerations

- A single Socket.IO gateway with a single Node process. No Redis adapter, so it does not scale across multiple processes.
- Room-based broadcast (`role:Superuser`, `user:<id>`) is fine for the dataset size.

## File-system considerations

- `fs.writeFileSync` is synchronous. A large store (e.g. 100MB) would cause visible pauses on each save.
- The store is also reloaded in full on every restart.

## What would change at scale

| Bottleneck | Fix |
| --- | --- |
| Linear scans | Indexes, hash maps, or a real DB |
| Synchronous file writes | Async writes, batched saves, or a real DB |
| No pagination | Add `?limit=&offset=` and DB-side cursors |
| Single process | Migrate to Postgres + run N processes behind LB |
| No caching | Add Redis for hot reads (e.g. online users, finance summary) |
| No request IDs | Add a correlation ID per request to help debugging at scale |

## What the professor might ask

- **Q: How would you handle 10,000 concurrent users?**
  A: Migrate to Postgres, add Redis, run multiple Node processes behind a load balancer with sticky sessions for Socket.IO (or switch to the Redis Socket.IO adapter), and add CDN-cached static assets.
- **Q: What is the slowest endpoint today?**
  A: Likely `GET /api/users` (no pagination, linear scan, sanitization loop) and any finance summary endpoint that aggregates across `inMemoryStore.finance`.
