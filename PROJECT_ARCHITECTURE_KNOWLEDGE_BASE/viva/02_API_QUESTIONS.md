# API Q&A

---

**Q1. How does the frontend call the backend?**
A: Through `frontend/api-client.js`. Each method is a one-line `request(endpoint, options)` that uses `fetch` with `Authorization`, `x-role`, and `x-user-id` headers. The base URL is `window.location.origin + '/api'`.

**Q2. How is an API endpoint defined?**
A: With NestJS decorators: `@Controller('module')` on the class, `@Get/@Post/@Put/@Patch/@Delete('path')` on the method. See e.g. `backend/src/users/users.controller.ts`.

**Q3. Which controller handles this request?**
A: Depends on the URL. The full mapping is in `api/00_API_INDEX.md`. The prefix is always `/api`. Example: `/api/tasks/123` → `TasksController` (`backend/src/tasks/tasks.controller.ts`).

**Q4. Which service does it call?**
A: The controller method invokes the corresponding service. Example: `TasksController.findAll` → `tasksService.findAll` (`backend/src/tasks/tasks.service.ts`).

**Q5. How is input validated?**
A: By the global `ValidationPipe` (`main.ts`) using `class-validator` decorators on DTOs. See `15_PIPES_VALIDATION.md`.

**Q6. How is the response generated?**
A: The service returns a plain object; the global `ResponseInterceptor` wraps it in `{ success: true, data, message: "Operation successful" }`.

**Q7. How are API errors handled?**
A: Any throw is caught by the global `ValidationExceptionFilter` (`backend/src/common/filters/validation-exception.filter.ts`), which returns `{ success: false, data: null, message, errors? }` with an appropriate HTTP status.

**Q8. Where is the route table?**
A: Implicitly in each `*.controller.ts`. Use `grep -rE '@(Get|Post|Put|Patch|Delete)\(' backend/src --include='*.controller.ts'` to list them. The full table is in `api/00_API_INDEX.md`.

**Q9. How does the API know who the user is?**
A: Two ways. For `/auth/me`, the JWT in the Authorization header is decoded. For all other endpoints, `x-user-id` and `x-role` headers are read by `RolesGuard` and the user is re-fetched from the store.

**Q10. How does the API know the user has permission?**
A: `RolesGuard` checks `@Roles(...)` metadata. If no metadata is set, the guard returns true. This is the source of finding F-001 on `GET /api/users`.

**Q11. Can a user call this API directly?**
A: Yes. The frontend is just a UI. Any user (or attacker) with valid headers can call any endpoint whose `@Roles()` allows their role.

**Q12. Where are DTOs?**
A: Under each module's `dto/` directory. Example: `backend/src/auth/auth.controller.ts` has `LoginDto` and `RegisterDto` defined inline.

**Q13. How is pagination done?**
A: It is not. All list endpoints return the full array. This is a known gap. See `36_TECHNICAL_DEBT.md`.

**Q14. How is filtering done?**
A: In the repository, using JavaScript array methods. For example `inMemoryStore.users.filter(...)`.

**Q15. How is sorting done?**
A: Either default insertion order or hand-written in the service.

**Q16. How is a file uploaded?**
A: `POST /api/upload` with `multipart/form-data`. Multer parses; `UploadService` re-validates MIME and magic numbers. See `flows/07_FILE_UPLOAD_FLOW.md`.

**Q17. Why does the returned file URL 404?**
A: `main.ts` does not mount `backend/uploads/` as static assets. This is finding F-002. The fix is to add `app.useStaticAssets(path.join(__dirname, '..', 'uploads'), { prefix: '/uploads/' })`.

**Q18. How is a chat message sent?**
A: `POST /api/messages` with `{ senderId, receiverId, content, conversationId }`. The service persists and broadcasts via `BroadcastGateway` to the receiver's room.

**Q19. How is a chat message received in real time?**
A: The frontend subscribes to events like `messages:change` (this codebase doesn't define one; messages are read on demand via `GET /messages/conversation`). The socket is registered in `api-client.js`. The general pattern is `apiClient.enableAutoRefresh({...})`.

**Q20. How is Swagger configured?**
A: In `main.ts`, via the `DocumentBuilder`. It is mounted at `/api/docs`.

**Q21. What is the response shape?**
A: `{ success, data, message }` on success; `{ success: false, data: null, message, errors? }` on error. See `08_API_ARCHITECTURE.md`.

**Q22. How do I add a new endpoint?**
A: Add a method to a controller, decorate with `@Get/@Post/...`, declare a DTO, call a service method. Register nothing — NestJS auto-discovers decorated providers in imported modules.

**Q23. How do I add a new module?**
A: Create a folder under `backend/src/`, add it to `AppModule.imports`, and ensure the controller is decorated.
