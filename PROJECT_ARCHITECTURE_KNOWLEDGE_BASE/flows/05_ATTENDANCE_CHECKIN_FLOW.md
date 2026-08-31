# Attendance check-in flow

Source: `backend/src/attendance/attendance.controller.ts`, `backend/src/attendance/attendance.service.ts`, `backend/src/attendance/attendance.repository.ts`, `backend/src/common/gateways/broadcast.gateway.ts`.

## Sequence (worker check-in)

1. **Worker** opens `frontend/worker-attendance/index.html`.
2. Clicks "Check In". The page script calls `apiClient.checkIn(userId)`.
3. `apiClient.checkIn` → `request('/attendance/check-in', { method: 'POST', body: JSON.stringify({ userId }) })`.
4. **Network** → `POST /api/attendance/check-in`.
5. **Express middlewares** → no `RequestLoggingMiddleware` (AttendanceController is not bound).
6. **RolesGuard** (class-level on AttendanceController) — no `@Roles()` on the route → `return true`.
7. **ValidationPipe** validates the body (must include `userId`).
8. **AttendanceController.checkIn** → `attendanceService.checkIn(userId)`.
9. **AttendanceService.checkIn**:
   - Build a new attendance record: `{ id, userId, checkInTime: new Date(), status: 'pending_approval' }`.
   - `repository.create(record)`.
   - `broadcastGateway.broadcastAttendanceChange('checkIn', record)`.
   - Return record.
10. **Repository** assigns id, pushes, saves.
11. **BroadcastGateway** notifies the worker's room + Farmer/Supervisor rooms with `attendance:change`.
12. **ResponseInterceptor** wraps the record.
13. **HTTP 201** with envelope.
14. **Frontend** displays the new pending check-in.

## Check-out

- Worker clicks "Check Out". `apiClient.checkOut(userId)` → `PATCH /api/attendance/check-out`.
- Service appends `checkOutTime`, sets `status` to `pending_approval` (or similar).
- Broadcasts `attendance:change` with action `checkOut`.

## Approval

- Farmer/Supervisor opens attendance-management. `apiClient.approveAttendance(userId)` → `PATCH /api/attendance/approve`.
- Service flips `status` to `present` (or `approved`).
- BroadcastGateway sends `checkin:approved` to the worker's room, plus `attendance:change` to all role rooms.

## What the professor might ask

- **Q: How does the worker know their check-in was approved?**
  A: They receive a `checkin:approved` Socket.IO event with the attendance record.
- **Q: Who can approve attendance?**
  A: Anyone with valid `x-role` + `x-user-id` headers can call `PATCH /api/attendance/approve` because the route has no `@Roles()` decorator. INFERENCE: this is a gap — in practice the calling code only does so when the role is Farmer or Supervisor.
- **Q: Can a worker check in twice in one day?**
  A: Depends on the service logic. The repository's `create` will push a second record; if the service does a duplicate check, the second call would be rejected. This needs verification by reading the service code.
