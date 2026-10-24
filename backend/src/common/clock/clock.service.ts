import { Injectable } from "@nestjs/common";
import { AsyncLocalStorage } from "async_hooks";

export interface RequestClockStore {
  testDate?: string;
}

/**
 * Request-scoped clock.
 *
 * `today()` preserves ByteFlow's existing UTC date semantics. When the
 * environment explicitly enables test dates (ALLOW_TEST_DATE=true) and a
 * valid `x-test-date` header is present, that date is used instead. This is
 * the only way multiple workdays can be exercised through the real UI.
 * In production the header is ignored.
 */
@Injectable()
export class ClockService {
  private readonly als = new AsyncLocalStorage<RequestClockStore>();

  run<T>(store: RequestClockStore, fn: () => T): T {
    return this.als.run(store, fn);
  }

  testDate(): string | undefined {
    return this.als.getStore()?.testDate;
  }

  today(): string {
    return this.testDate() || new Date().toISOString().slice(0, 10);
  }

  now(): Date {
    return new Date();
  }

  isoNow(): string {
    return new Date().toISOString();
  }
}
