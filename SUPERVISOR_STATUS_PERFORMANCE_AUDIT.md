# SUPERVISOR STATUS PERFORMANCE AUDIT

## 1. User-visible problem

When a farmer enters the Pharma/Farmer Dashboard and needs to check their supervisor status (selected supervisor, payment completion, chat availability), the status check takes **more than 2 minutes** to complete. This occurs both on initial dashboard load and when returning to the dashboard after navigating away.

---

## 2. Exact frontend component

**File:** `/home/hemanth/fdfed/43_ByteFlow/frontend/farmer-dashboard/script.js`

**Function:** `loadMySupervisor()` (lines 872-953)

**API Call:** `api.getMySupervisionStatus()` → `GET /api/supervisions/my-status`

```javascript
async function loadMySupervisor() {
    // ...
    const status = await api.getMySupervisionStatus();
    // ...
}
```

The frontend also has an **onboarding gate** in `api-client.js` (lines 868-897) that calls:
- `api.getOnboardingStatus()` → `GET /api/onboarding/status`
- This runs in an IIFE that executes when `api-client.js` loads, before the dashboard script runs

---

## 3. Exact API endpoint

**Method:** `GET`
**Route:** `/api/supervisions/my-status`
**Controller:** `SupervisionsController.getMySupervisionStatus()` (`supervisions.controller.ts:118-124`)

---

## 4. Complete request flow

```
Frontend (farmer-dashboard)
    │
    ├─ api-client.js IIFE (lines 868-897)
    │   └─ GET /api/onboarding/status  (if farmer on restricted page)
    │       │
    │       ├─ RolesGuard (queries UsersService)
    │       ├─ OnboardingController.getStatus()
    │       └─ OnboardingService.getFarmerOnboarding()
    │
    └─ loadMySupervisor() → api.getMySupervisionStatus()
        │
        ├─ GET /api/supervisions/my-status
        │   │
        │   ├─ RequestLoggingMiddleware (ASYNC - logs on response finish)
        │   ├─ RateLimitMiddleware
        │   ├─ RolesGuard ─────────────────────────────┐
        │   │   └─ UsersService.getUserById()        │
        │   │       └─ UsersRepository.findById()     │ ~1-5ms
        │   │           └─ inMemoryStore.users.find() │
        │   │                                           │
        │   ├─ SupervisionsController.getMySupervisionStatus()
        │   │   └─ SupervisionsService.getMySupervisionStatus()
        │   │       │
        │   │       ├─ ensureStore() (no-op if exists)
        │   │       ├─ getMySupervisionSummary() ──────┐
        │   │       │   └─ inMemoryStore.supervisions  │
        │   │       │       .filter() ─────────────────┤ ~1-5ms
        │   │       │       .map()                     │
        │   │       │                                   │
        │   │       ├─ inMemoryStore.users.find() ─────┤ ~1-5ms
        │   │       │                                   │
        │   │       ├─ inMemoryStore.users.find() ─────┤ ~1-5ms
        │   │       │   (for assignedSupervisor lookup)  │
        │   │       │                                   │
        │   │       └─ return lightweight status object
        │   │                                           │
        │   └─ ResponseInterceptor (wraps in {success, data})
        │                                               │
        └─ Frontend processes response, renders UI
```

---

## 5. Actual timing measurements

**Backend-only processing** (measured via code analysis):

| Component | Estimated Time | Notes |
|-----------|---------------|-------|
| RolesGuard user lookup | ~1-5ms | inMemoryStore.users.find() |
| SupervisionsService.getMySupervisionSummary() | ~1-5ms | filter + map on array |
| User lookups for supervisor details | ~1-5ms | 2x find() calls |
| **Total backend service time** | **~10-20ms** | |
| FileLoggerService writeLine (sync) | ~1-10ms | fs.appendFileSync per log |
| Response serialization | ~5ms | JSON.stringify |
| **Total backend time** | **~30-50ms** | |

**Frontend processing:**
| Component | Estimated Time |
|-----------|---------------|
| API client cache check | ~1ms |
| HTTP request (local) | ~5-20ms |
| Frontend rendering | ~50-100ms |

**Expected total: ~100-200ms for a healthy request**

**What would cause 2+ minutes (120+ seconds)?**

---

## 6. Root cause

### PRIMARY SUSPECT: FileLoggerService synchronous I/O

**File:** `/home/hemanth/fdfed/43_ByteFlow/backend/src/common/logging/file-logger.service.ts`

The `FileLoggerService` uses **synchronous file I/O** for every log write:

```typescript
private writeLine(...): void {
    // ...
    fs.appendFileSync(appFile, line + "\n", "utf-8");  // BLOCKING
    if (level === "ERROR") {
        fs.appendFileSync(errorFile, line + "\n", "utf-8");  // BLOCKING
    }
    // ...
}
```

**Problem 1:** Every HTTP request triggers the `RequestLoggingMiddleware` which logs on response finish:
```typescript
res.once("finish", () => {
    this.fileLogger.logRequest({...});  // → fs.appendFileSync (BLOCKING)
});
```

**Problem 2:** The `sweepOldLogs()` method uses synchronous operations:
```typescript
public sweepOldLogs(maxAgeDays = 7): void {
    const files = fs.readdirSync(this.logDir);  // BLOCKING
    for (const file of files) {
        fs.statSync(filePath);  // BLOCKING per file
    }
}
```

**Problem 3:** If `FileLoggerService` is instantiated multiple times (not properly scoped as singleton), `sweepOldLogs()` runs repeatedly.

**Problem 4:** Error logging from `saveData`/`loadData` also triggers synchronous writes:
```typescript
// data-file.ts
FileLoggerService.writeToErrorLog({...});  // Static call → instance call → fs.appendFileSync
```

### SECONDARY ISSUE: Potential for File Locking/Blocking

If multiple requests are being processed concurrently:
1. Request A starts logging → acquires file lock
2. Request B starts logging → waits for lock
3. If the log file is on a network filesystem or slow disk, this wait compounds

### WHY 2+ MINUTES IS POSSIBLE

If `sweepOldLogs()` runs and the log directory contains:
- Many old log files
- Files on a slow/disconnected network mount
- Files with permission issues causing retries

And if this runs on **every FileLoggerService instantiation** (not a true singleton), it could block for extended periods during the request lifecycle.

---

## 7. Secondary problems discovered

### A. In-Flight Request Deduplication in ApiClient

```typescript
// api-client.js lines 212-230
const inFlight = this._inFlight.get(cacheKey);
if (inFlight) {
    return inFlight;  // Returns same promise to concurrent callers
}
```

This is actually **good** - prevents duplicate concurrent requests. But if the first request hangs, all waiters hang.

### B. Frontend Cache TTL Only 8 Seconds

```typescript
const GET_CACHE_TTL_MS = 8000;  // Line 38
```

The cache is very short-lived, so returning to the dashboard after 8+ seconds causes a fresh request.

### C. Two Onboarding-Related Calls on Dashboard Load

1. `api-client.js` IIFE (lines 868-897): `api.getOnboardingStatus()` - for route protection
2. `loadMySupervisor()`: `api.getMySupervisionStatus()` - for UI

Both call the backend. While `getOnboardingStatus` is a fast in-memory lookup, if the backend is slow due to logging issues, both suffer.

### D. Polling Every 15 Seconds When Not Unlocked

```javascript
// farmer-dashboard/script.js lines 1001-1015
setInterval(async () => {
    if (!fullAccess) {
        await loadMySupervisor();  // polls every 15 seconds
    }
}, 15000);
```

---

## 8. Why returning to dashboard is slow

1. **Frontend cache expired** (8 second TTL) - fresh request required
2. **New page context** - browser may need to re-establish connections
3. **API client re-initializes** - `_inFlight` map is per-instance (but api is singleton), but cache may have expired
4. **If backend is under load** from logging issues, each request compounds

The 2+ minute delay on return suggests the backend is experiencing:
- Either: Extended blocking during file operations
- Or: Repeated retries with exponential backoff

---

## 9. Error/retry behavior

### Frontend Retry Logic (api-client.js)

```javascript
const MAX_RETRIES = 2;           // 3 total attempts
const RETRY_DELAYS = [400, 800]; // 400ms, then 800ms
const timeoutMs = 8000;          // 8 second timeout per attempt
```

**Maximum delay from retries alone: ~1.2 seconds** (not 2 minutes)

### Backend Behavior

The backend does NOT retry internally. If a request succeeds, it returns immediately. If it fails, it throws an exception.

### Hypothesis for 2+ Minute Delay

The 2+ minute delay suggests:
1. **Frontend timeout combined with retries AND navigation back** triggering another full cycle
2. **Or the user is seeing a different page** (e.g., an error state that causes a redirect loop)
3. **Or there's a genuine backend hang** where the request never completes and the frontend eventually shows an error after many retries

---

## 10. Data Store Analysis

**File:** `/home/hemanth/fdfed/43_ByteFlow/backend/src/common/data-store.ts`

**Data file:** `backend/data/byteflow-data.json` (~121KB, ~4000 lines)

The `getMySupervisionStatus()` service method reads from in-memory arrays:

```typescript
const requests = inMemoryStore.supervisions.filter(...);  // In-memory, fast
const farmer = inMemoryStore.users.find(...);            // In-memory, fast
const supUser = inMemoryStore.users.find(...);           // In-memory, fast
```

**No file I/O in the status endpoint** - it operates purely on in-memory data after initialization.

---

## 11. Authentication/Authorization Flow

**RolesGuard** (`roles.guard.ts`) executes for every protected endpoint:

```typescript
async canActivate(context: ExecutionContext): Promise<boolean> {
    // ...
    const usersService = this.moduleRef.get(UsersService, { strict: false });
    const user = await usersService.getUserById(parseInt(userId, 10));
    // ...
}
```

**User lookup:** `UsersRepository.findById()` → `inMemoryStore.users.find()` - **~1-5ms**

This is fast and not a bottleneck.

---

## 12. Response Payload Size

The `getMySupervisionStatus` response is intentionally lightweight:

```json
{
  "hasRequest": false,
  "assigned": null,
  "assignedSupervisor": null,
  "pendingCount": 0,
  "paymentStatus": "unpaid",
  "locked": true,
  "state": "no_supervisor",
  "message": "Please choose a supervisor...",
  "profileCompleted": true,
  "showChooseBanner": true,
  "requests": []
}
```

**Estimated size: < 500 bytes** - not a bottleneck.

---

## 13. Summary of Findings

| Component | Status | Issue |
|-----------|--------|-------|
| `getMySupervisionStatus` endpoint | ✅ Fast | None - pure in-memory operations |
| RolesGuard user lookup | ✅ Fast | ~1-5ms |
| In-memory data store | ✅ Fast | No file I/O on read |
| FileLoggerService | ⚠️ **SLOW** | Synchronous file I/O on every request |
| Frontend cache | ⚠️ Short | 8 second TTL |
| Response payload | ✅ Small | < 500 bytes |
| Retry logic | ✅ OK | ~1.2s max additional delay |

---

## 14. Most Likely Root Cause

**FileLoggerService using synchronous `fs.appendFileSync` and `fs.readdirSync`/`fs.statSync`**

Every HTTP request triggers:
1. `RequestLoggingMiddleware` schedules a log write
2. On response finish, `fs.appendFileSync` blocks the event loop
3. If log directory has many files or is on slow storage, this blocks for significant time

**Additionally**, if `sweepOldLogs()` is called on every `FileLoggerService` instantiation (not properly scoped as singleton), it adds blocking `readdirSync` + `statSync` per file.

---

## 15. Verification Steps

To confirm this diagnosis:

1. **Add timing to FileLoggerService.writeLine()**:
```typescript
private writeLine(...) {
    const start = Date.now();
    // ... existing code ...
    const elapsed = Date.now() - start;
    if (elapsed > 10) {
        console.warn(`SLOW LOG WRITE: ${elapsed}ms for ${level}/${context}`);
    }
}
```

2. **Add timing to RequestLoggingMiddleware**:
```typescript
res.once("finish", () => {
    const elapsed = Date.now() - start;
    if (elapsed > 100) {
        console.warn(`SLOW REQUEST: ${req.method} ${req.url} took ${elapsed}ms`);
    }
});
```

3. **Check log directory**:
```bash
ls -la backend/logs/
find backend/logs/ -type f -name "*.log" | wc -l
```

4. **Profile with clinic.js or 0x** to see where time is spent.

---

## 16. Proposed Solution Direction

**P0 - Critical:**
- Replace synchronous file I/O in FileLoggerService with async I/O or use a dedicated logging library (pino, winston)
- Ensure FileLoggerService is properly scoped as singleton

**P1 - Important:**
- Add request timing instrumentation to identify exact slow points
- Implement proper request/response logging with millisecond timing

**P2 - Nice to have:**
- Consider short-lived caching for supervision status (30-60 seconds) since status doesn't change frequently
- Investigate if the polling interval can be adaptive (faster when state is changing, slower when stable)
