# SUPERVISOR STATUS OPTIMIZATION PLAN

## Priority: P0 — Critical Issues

---

### P0-1: FileLoggerService Synchronous File I/O

**Current Behavior:**
- `FileLoggerService.writeLine()` uses `fs.appendFileSync()` which blocks the Node.js event loop
- Every HTTP request triggers at least one synchronous file write via `RequestLoggingMiddleware`
- Error logging from `saveData`/`loadData` also triggers synchronous writes
- `sweepOldLogs()` uses synchronous `fs.readdirSync()` and `fs.statSync()`

**Problem:**
- Blocking file I/O on every request can cause request queuing
- If log directory is on slow storage or contains many files, delays compound
- Event loop blocking affects all concurrent requests

**Proposed Change:**
Replace `fs.appendFileSync` with async `fs.promises.appendFile` and batch writes using a queue:

```typescript
private writeQueue: string[] = [];
private flushTimer: NodeJS.Timeout | null = null;

private writeLine(...) {
    const line = `[${timestamp}] ${level} [${ctx}] ${normalized}\n`;
    this.writeQueue.push(line);

    // Batch writes every 100ms or when queue reaches 10 items
    if (!this.flushTimer || this.writeQueue.length >= 10) {
        this.flush();
    }
}

private async flush(): Promise<void> {
    if (this.writeQueue.length === 0) return;
    const lines = this.writeQueue.splice(0);
    const content = lines.join('');
    await fs.promises.appendFile(this.appFile, content, 'utf-8');
}
```

Or use a proper logging library like `pino` with async transport.

**Expected Improvement:**
- Remove event loop blocking from request path
- Request latency should drop from potentially seconds to <100ms

**Risk:**
- Low - logging is fire-and-forget, failures are already swallowed
- Need to ensure log files are eventually written (handle crashes during batching)

**How it will be tested:**
1. Add timing instrumentation to `writeLine()`
2. Load test with Apache Bench: `ab -n 1000 -c 10 http://localhost:3000/api/supervisions/my-status`
3. Verify p99 latency < 200ms

---

## Priority: P1 — Important Improvements

---

### P1-1: Add Request Timing Instrumentation

**Current Behavior:**
- No built-in timing for request lifecycle stages
- Difficult to pinpoint exact slow points without manual profiling

**Problem:**
- Hard to verify where time is spent
- Can't proactively detect performance regressions

**Proposed Change:**
Add timing to key components:

1. **RequestLoggingMiddleware** - measure full request lifecycle
2. **RolesGuard** - measure user lookup time
3. **SupervisionsService.getMySupervisionStatus()** - measure service time

```typescript
// In RequestLoggingMiddleware
const start = Date.now();
// ... request processing ...
res.once('finish', () => {
    const total = Date.now() - start;
    this.fileLogger.logRequest({
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        durationMs: total,
        // ... other fields
    });
    // Log warning if > 500ms
    if (total > 500) {
        console.warn(`SLOW REQUEST: ${req.method} ${req.url} ${total}ms`);
    }
});
```

**Expected Improvement:**
- Ability to identify slow requests in production
- Faster diagnosis of future performance issues

**Risk:**
- Minimal - adds a few clock calls and conditional logging

**How it will be tested:**
- Manual testing with varied loads
- Verify slow requests (>500ms) are logged

---

### P1-2: Frontend Cache Optimization for Supervision Status

**Current Behavior:**
- Frontend cache TTL is only 8 seconds (`GET_CACHE_TTL_MS = 8000`)
- Cache key includes full endpoint + query string
- No distinction between "status check" and "data update" endpoints

**Problem:**
- Returning to dashboard after 8+ seconds triggers new request
- Status data is stable and rarely changes rapidly

**Proposed Change:**
Create a dedicated caching strategy for supervision status:

```typescript
// In ApiClient
const STATUS_CACHE_TTL_MS = 30000; // 30 seconds for status checks

async getMySupervisionStatus() {
    const cacheKey = 'GET /api/supervisions/my-status';

    // Check cache first with longer TTL for status
    const cached = this._getCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < STATUS_CACHE_TTL_MS) {
        return cached.data;
    }

    // Use deduplication for in-flight requests
    // ... existing logic ...
}
```

**Expected Improvement:**
- Reduce redundant requests when navigating between pages
- Status check latency should be ~0ms for cached responses

**Risk:**
- Medium - status might not reflect immediate changes (e.g., supervisor just accepted)
- Mitigation: Status changes require user action (submitting request, completing payment), so 30s delay is acceptable

**How it will be tested:**
1. Load dashboard
2. Navigate away
3. Return within 30 seconds - should be instant (cached)
4. Return after 30 seconds - should fetch fresh data

---

### P1-3: Prevent Multiple Concurrent Status Requests

**Current Behavior:**
- If `loadMySupervisor()` is called while a previous call is in-flight, the second call returns the same promise via `_inFlight` deduplication
- However, if multiple dashboard loads happen quickly, requests might queue

**Problem:**
- Concurrent calls might create multiple in-flight requests if cache miss happens during high concurrency

**Proposed Change:**
The existing `_inFlight` deduplication is already good. Verify it works correctly and add explicit deduplication for the status endpoint:

```typescript
// In getMySupervisionStatus - ensure single request for status
const CACHE_KEY_STATUS = 'supervision_status';
if (this._inFlight.has(CACHE_KEY_STATUS)) {
    return this._inFlight.get(CACHE_KEY_STATUS);
}
```

**Expected Improvement:**
- Eliminate redundant concurrent requests to status endpoint
- Better behavior under high concurrency

**Risk:**
- Low - leverages existing infrastructure

**How it will be tested:**
- Simulate rapid dashboard reloads
- Verify only one request is made to `/api/supervisions/my-status`

---

## Priority: P2 — Architectural Improvements

---

### P2-1: Adaptive Polling Interval

**Current Behavior:**
- Polling every 15 seconds when farmer is in non-unlocked state
- Constant interval regardless of activity

**Problem:**
- Wastes resources polling when state is stable
- Might miss rapid changes

**Proposed Change:**
Implement exponential backoff for polling:

```javascript
let pollInterval = 15000;
const MIN_POLL_INTERVAL = 5000;
const MAX_POLL_INTERVAL = 60000;

async function pollWithBackoff() {
    try {
        await loadMySupervisor();
        // On success, reset to minimum interval
        pollInterval = MIN_POLL_INTERVAL;
    } catch (error) {
        // On error, double the interval (up to max)
        pollInterval = Math.min(pollInterval * 2, MAX_POLL_INTERVAL);
    }
}

setInterval(pollWithBackoff, pollInterval);
```

**Expected Improvement:**
- Reduce server load during stable periods
- Faster updates during state transitions

**Risk:**
- Medium - introduces complexity in polling logic
- State transitions might be missed if polling is too slow

**How it will be tested:**
1. Monitor network requests during stable period - should see sparse requests
2. Trigger state change - should see increased polling frequency

---

### P2-2: Response Compression

**Current Behavior:**
- No compression on API responses
- 121KB data file is loaded into memory, but API responses are small

**Problem:**
- Unnecessary bandwidth for larger responses
- Slower perceived performance on slow connections

**Proposed Change:**
Enable compression in NestJS:

```typescript
// In main.ts
import compression from 'compression';
app.use(compression());
```

**Expected Improvement:**
- 50-70% reduction in response size for compressible payloads
- Faster perceived response time

**Risk:**
- Low - standard middleware
- CPU overhead for compression (minimal for small payloads)

**How it will be tested:**
- Compare response sizes with/without compression
- Verify latency improvement

---

## Summary of Changes

| Priority | Item | Impact | Effort |
|----------|------|--------|--------|
| P0 | FileLoggerService async I/O | Eliminate blocking I/O | Medium |
| P1 | Request timing instrumentation | Better observability | Low |
| P1 | Status cache TTL increase | Reduce redundant requests | Low |
| P2 | Adaptive polling | Better resource usage | Low |
| P2 | Response compression | Faster responses | Low |

---

## Testing Strategy

### Before Changes
1. Run load test baseline: `ab -n 100 -c 10 http://localhost:3000/api/supervisions/my-status`
2. Measure p50, p95, p99 latencies
3. Note any requests > 1000ms

### After Changes
1. Repeat load test
2. Compare latencies - should see significant improvement
3. Verify no requests > 500ms under normal load

### Functional Testing
1. **Scenario 1:** Login → Open Dashboard - Status should load < 1 second
2. **Scenario 2:** Dashboard → Other Page → Dashboard - Should use cache if < 30 seconds
3. **Scenario 3:** No supervisor selected - Status appears quickly
4. **Scenario 4:** Supervisor selected, payment incomplete - Correct state shown
5. **Scenario 5:** Supervisor selected, payment complete - Chat available indicator
6. **Scenario 6:** Payment status changes - Dashboard reflects within 30 seconds
7. **Scenario 7:** Backend unavailable - Graceful error, not hung request
8. **Scenario 8:** Unauthorized user - Security intact, error returned
