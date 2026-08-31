# RPC Q&A

---

**Q1. Does this project use RPC?**
A: No.

**Q2. Why not?**
A: The system is a single-process monolith. There is no need to call out to a remote service; constructor injection suffices.

**Q3. What does the project use instead of RPC?**
A: Plain HTTP REST under `/api/*` and Socket.IO events for push.

**Q4. How do services communicate?**
A: Via constructor injection in NestJS. For example, `UsersService` injects `CropsService`, `TasksService`, `IssuesService`, `InspectionsService`, and `BroadcastGateway` (the last via `forwardRef` to break the cycle).

**Q5. What is `forwardRef`?**
A: A NestJS helper for resolving circular dependencies. `@Inject(forwardRef(() => OtherService))` allows the DI container to break the cycle.

**Q6. Are there any cross-process calls?**
A: No. Everything is in-process.

**Q7. Is there a message broker?**
A: No. No RabbitMQ, no Kafka, no Redis pub/sub.

**Q8. Could you add gRPC later?**
A: Yes. NestJS has first-class gRPC support (`@nestjs/microservices`). You would add it, create a `.proto` file, and switch certain modules to a microservice transport. The current modules are mostly HTTP, so it would be a partial migration.

**Q9. What would be a good candidate to extract as a microservice?**
A: `finance` (privacy and scale concerns), or `analytics` (compute-heavy). Neither is currently large enough to justify it.

**Q10. What about Thrift or Avro?**
A: Not used. NestJS supports them but the team did not.

**Q11. How does the frontend talk to the backend if not via RPC?**
A: HTTP (fetch) for the API, WebSocket (Socket.IO) for push. See `06_FRONTEND_ARCHITECTURE.md`.

**Q12. Is Socket.IO RPC?**
A: No. Socket.IO is event-based, not request/response. You can build RPC on top of it (by waiting for an ack), but the project does not do that.

**Q13. What is the closest thing to RPC in this project?**
A: The fact that you can `emit('register', data)` and the server returns an ack with `{ event: 'registered', data: { role: 'Farmer' } }`. But this is not used as a general RPC mechanism.

**Q14. If you had to add RPC, what would you do?**
A: Add `@nestjs/microservices`, choose a transport (gRPC is the standard), define a `.proto`, and move some endpoints to a microservice. The current HTTP API can stay for the rest.

**Q15. Is JSON-RPC used?**
A: No. The HTTP API uses standard REST + JSON envelopes, not JSON-RPC.
