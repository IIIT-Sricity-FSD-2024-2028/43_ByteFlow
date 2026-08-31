# Workflow Q&A

End-to-end traces for major user journeys.

---

**Q1. What happens when a farmer logs in?**
A: `POST /api/auth/login` → `AuthService.login` → `validateUser` (looks up by email/phone, bcrypt compare, status check) → `jwt.sign` → 200 with `{ accessToken, user }` → frontend stores in `localStorage` → routes to farmer dashboard. See `flows/01_LOGIN_FLOW.md`.

**Q2. What happens when a farmer creates a crop?**
A: `POST /api/crops` → `CropsController.create` → `CropsService.create` → `CropsRepository.create` (assign id, push, save JSON) → `BroadcastGateway.broadcastCropChange` → `ResponseInterceptor` wraps → 201 with `{ data: <crop> }`. Other connected Farmers/Supervisors receive `crops:change` and refetch. See `flows/04_CREATE_TASK_FLOW.md` for the analogous task flow.

**Q3. What happens when a worker checks in?**
A: `POST /api/attendance/check-in` → `AttendanceService.checkIn` → `Repository.create` (status `pending_approval`) → `BroadcastGateway.broadcastAttendanceChange('checkIn', record)` → 201. See `flows/05_ATTENDANCE_CHECKIN_FLOW.md`.

**Q4. What happens when a farmer checks attendance approval?**
A: `PATCH /api/attendance/approve` → `AttendanceService.approve` → flips status → `BroadcastGateway.broadcastAttendanceChange('approve', record)` → also sends `checkin:approved` to the worker's personal room. See `flows/05_ATTENDANCE_CHECKIN_FLOW.md`.

**Q5. What happens when a farmer finds a supervisor?**
A: `GET /api/supervisions/discover?crop=...&location=...` → `SupervisionsService.discover` (filters `users` by role and matching plans) → 200 with list. See `flows/06_SUPERVISION_DISCOVERY_FLOW.md`.

**Q6. What happens when a farmer requests supervision?**
A: `POST /api/supervisions/request` → validates planCode against `system-plans.ts` → creates record in `inMemoryStore.supervisions` → 201. The supervisor later responds via `PATCH /api/supervisions/:id/respond`.

**Q7. What happens when a worker uploads a file?**
A: `POST /api/upload` (multipart) → Multer parses → `UploadService.handle` re-validates MIME + magic numbers → writes to `backend/uploads/` → returns `{ url: '/uploads/<name>' }`. The URL 404s because `uploads/` is not mounted as static (F-002). See `flows/07_FILE_UPLOAD_FLOW.md`.

**Q8. What happens when a farmer sends a message?**
A: `POST /api/messages` → `MessagesService.create` → repository insert → broadcast to receiver's room → 201.

**Q9. What happens when a supervisor approves a worker?**
A: `PATCH /api/verifications/supervisors/:userId/approve` → `VerificationsService.approveSupervisor` → flips `user.status` to `active`, marks the verification as approved → broadcast.

**Q10. What happens when a worker applies for leave?**
A: `POST /api/leaves` → `LeavesService.create` → repository insert with `status: 'pending'` → broadcast → 201.

**Q11. What happens when a farmer approves a leave?**
A: `PATCH /api/leaves/:id/approve` → flips status → broadcast.

**Q12. What happens when a farmer adds a fertilizer?**
A: `POST /api/resources` with `type: 'fertilizer'` → `ResourcesService.create` → repository insert → `BroadcastGateway.broadcastResourceChange('created', resource)` → 201.

**Q13. What happens when a farmer issues a task?**
A: `POST /api/tasks` → `TasksService.create` → `TasksRepository.create` → `BroadcastGateway.broadcastTaskChange` (notifies creator, assigned workers, Farmer + Supervisor rooms) → 201. See `flows/04_CREATE_TASK_FLOW.md`.

**Q14. What happens when a supervisor starts an inspection?**
A: `POST /api/inspections` → `InspectionsService.create` → repository insert → broadcast.

**Q15. What happens when a supervisor sends a suggestion?**
A: `POST /api/suggestions` → `SuggestionsService.create` → repository insert → broadcast (or no broadcast depending on the service).

**Q16. What happens when a farmer records a finance entry?**
A: `POST /api/finance` → `FinanceService.create` → repository insert → 201.

**Q17. What happens when a farmer initiates a payment?**
A: `POST /api/payments/initiate` → `PaymentsService.initiate` → creates record in `inMemoryStore.payments` with `status: 'initiated'` → 201. (No real gateway is called.)

**Q18. What happens when a farmer confirms a payment?**
A: `POST /api/payments/:id/confirm` → `PaymentsService.confirm` → flips status to `confirmed` → 200.

**Q19. What happens at app startup?**
A: `start.sh` runs `npm run start:dev` in the background. `main.ts` creates the app, sets helmet/CORS/JSON/global pipes/Swagger, mounts static frontend, calls `initStore` to load the JSON file, validates `JWT_SECRET`, and starts listening. The script polls `http://localhost:$port/global/index.html` until it returns 200.

**Q20. What happens on a fatal error during request handling?**
A: The exception bubbles up to the global `ValidationExceptionFilter`, which returns 500 with `{ success: false, message: "Internal server error" }` and logs the stack to `error-YYYY-MM-DD.log`. The frontend reads `success: false` and shows the error.
