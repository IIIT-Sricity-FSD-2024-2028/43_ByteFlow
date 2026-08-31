# Database Q&A

---

**Q1. What database does the project use?**
A: None in the production sense. Persistence is a JSON file at `backend/data/byteflow-data.json` via `fs.writeFileSync`. See `09_DATABASE_ARCHITECTURE.md`.

**Q2. Why a JSON file?**
A: INFERENCE: the project started with Postgres-on-TypeORM (per the SRS/ER PDF) and was pivoted to a JSON file mid-implementation to reduce setup friction. The TypeORM dependencies were not removed.

**Q3. Where is the in-memory store?**
A: `backend/src/common/data-store.ts` exports `inMemoryStore`. It is a module-level singleton object with 17 arrays and an `idCounters` object.

**Q4. How is data loaded at startup?**
A: `main.ts` calls `await initStore()`. `initStore` calls `loadData()` (`data-file.ts`) which reads the JSON file. If missing, it falls back to `getSeedData()` and writes the file.

**Q5. How is data written?**
A: Every repository mutation calls `saveData(inMemoryStore)`, which calls `fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8')`.

**Q6. Is the write atomic?**
A: No. `fs.writeFileSync` is synchronous and writes the full file. A crash mid-write could leave a partial file.

**Q7. Are there transactions?**
A: No. A repository method mutates the in-memory array and then saves the file. There is no rollback.

**Q8. How are IDs generated?**
A: `++inMemoryStore.idCounters.<entity>` inside the repository.

**Q9. What is the equivalent of a primary key?**
A: The `id` field on every record.

**Q10. What is the equivalent of a foreign key?**
A: Numeric `*Id` fields (e.g. `User.assignedSupervisorId`, `Task.assignedWorkers[]`, `Issue.reporterId`).

**Q11. Are foreign keys enforced?**
A: No. The code looks up by id and throws `NotFoundException` if the id is missing.

**Q12. How are joins done?**
A: They are not. The service iterates and looks up by id, e.g. `UsersService.getFarmersOverviewForSupervisor`.

**Q13. Are there indexes?**
A: No. Every read is a linear scan.

**Q14. How is search implemented?**
A: `String.prototype.includes` on lowercased name/email/phone, e.g. `users.repository.ts` `search(q)`.

**Q15. Are there migrations?**
A: No. Schema changes are made by editing `getSeedData()` and the TypeScript entity classes.

**Q16. How are passwords stored?**
A: bcrypt-hashed (`$2a$10$…`). `data-store.ts` rehashes plaintext passwords at boot if any escape into the JSON file.

**Q17. How do you back up the data?**
A: Copy `backend/data/byteflow-data.json` while the server is not running. There is no built-in backup mechanism.

**Q18. How do you reset the data?**
A: Delete `backend/data/byteflow-data.json` and restart the server. The seed data is restored.

**Q19. What is the size of the data file?**
A: Initially a few KB. It grows with usage. The audit captured a baseline SHA256 and a final SHA256 (different, due to test data) — see `audit-report/19-independent-audit.md` §9.

**Q20. What is the maximum safe dataset size?**
A: Tens of MB before `fs.writeFileSync` becomes a noticeable pause. The hard limit is the Node process's memory and the filesystem's file-size limits.

**Q21. Could you use SQLite?**
A: Yes — drop-in replacement that supports SQL. The existing TypeORM entities could be wired up.

**Q22. Why not SQLite?**
A: INFERENCE: the team wanted zero setup. JSON files require no daemon.

**Q23. Why is TypeORM not used?**
A: Because the entities are dead code; the project pivoted to the JSON file store.

**Q24. What is the equivalent of an `EXPLAIN`?**
A: There isn't one. The "plan" is a JavaScript array method.

**Q25. What is the N+1 problem in this codebase?**
A: A service that loops over a list and looks up each element by id is O(n*m). For small datasets, this is invisible. For larger ones, it is a problem.

**Q26. How would you scale this?**
A: Migrate to Postgres, add indexes, add pagination, add caching, run multiple Node processes behind a load balancer with sticky sessions for Socket.IO (or use the Redis Socket.IO adapter).

**Q27. What happens if the data file is corrupted?**
A: `loadData()` catches the JSON parse error, logs to the error log, and returns `null`. The server then seeds initial data and overwrites the file. The original data is lost.

**Q28. How is concurrency handled?**
A: JavaScript is single-threaded, so within a single process there are no races. Multiple processes (e.g. via PM2 cluster) would corrupt the file.

**Q29. What is the data integrity story?**
A: The audit captured a baseline and final SHA256 to prove no hand-editing occurred during the test. There are no application-level integrity checks.

**Q30. What is the relationship between a User and a Farmer?**
A: A user with `role: "Farmer"` is a Farmer. Their `farmerProfile` is a JSON blob on the user record. The `farmerProfileCompleted` boolean tracks whether they have filled it in.
