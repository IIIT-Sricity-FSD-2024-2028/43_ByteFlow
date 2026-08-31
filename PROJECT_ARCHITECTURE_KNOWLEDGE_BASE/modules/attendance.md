# Attendance module

## Purpose

Worker check-in / check-out, approval, history.

## Files

- `backend/src/attendance/attendance.controller.ts`
- `backend/src/attendance/attendance.service.ts`
- `backend/src/attendance/attendance.repository.ts`
- `backend/src/attendance/dto/`
- `backend/src/attendance/entities/`

## Endpoints

- `POST /api/attendance/check-in`
- `PATCH /api/attendance/check-out`
- `PATCH /api/attendance/approve`
- `GET /api/attendance/by-date/:date`
- `GET /api/attendance/user/:userId`
- `PUT /api/attendance/:id`

## Behaviour

- `AttendanceService` broadcasts `attendance:change` to the worker, role:Farmer, role:Supervisor.
- On approval, also broadcasts `checkin:approved` or `checkout:approved` to the worker's personal room.
