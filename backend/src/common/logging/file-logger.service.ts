import { Injectable, LoggerService, Optional, Inject } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";

export const LOG_DIR = path.join(process.cwd(), "logs");
export const LOG_DIR_TOKEN = "FILE_LOGGER_LOG_DIR";

@Injectable()
export class FileLoggerService implements LoggerService {
  private static instance: FileLoggerService | null = null;
  private readonly logDir: string;

  private pendingWrites: { file: string; content: string }[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly FLUSH_INTERVAL_MS = 100;
  private readonly MAX_PENDING_WRITES = 50;

  constructor(@Optional() @Inject(LOG_DIR_TOKEN) logDir?: string) {
    logDir = logDir || LOG_DIR;
    this.logDir = logDir;
    FileLoggerService.instance = this;
    try {
      if (!fs.existsSync(this.logDir)) {
        fs.mkdirSync(this.logDir, { recursive: true });
      }
      this.sweepOldLogsAsync();
    } catch (_err) {
      // Never allow logging setup to crash the application
    }
  }

  log(message: any, context?: string): void {
    this.writeLine("LOG", message, context);
  }

  error(message: any, stack?: string, context?: string): void {
    this.writeLine("ERROR", message, context, stack);
  }

  warn(message: any, context?: string): void {
    this.writeLine("WARN", message, context);
  }

  debug(message: any, context?: string): void {
    this.writeLine("DEBUG", message, context);
  }

  verbose(message: any, context?: string): void {
    this.writeLine("VERBOSE", message, context);
  }

  logRequest(entry: {
    method: string;
    url: string;
    status: number;
    durationMs: number;
    userId?: string;
    role?: string;
  }): void {
    const parts = [
      `${entry.method} ${entry.url} ${entry.status} ${entry.durationMs}ms`,
    ];
    if (entry.userId) parts.push(`userId=${entry.userId}`);
    if (entry.role) parts.push(`role=${entry.role}`);
    this.writeLine("LOG", parts.join(" "), "Request");
  }

  logError(entry: {
    method?: string;
    url?: string;
    status?: number;
    name?: string;
    message: string;
    stack?: string;
  }): void {
    const parts: string[] = [];
    if (entry.method && entry.url) {
      parts.push(`${entry.method} ${entry.url}`);
    }
    if (entry.status) parts.push(`${entry.status}`);
    if (entry.name) parts.push(`${entry.name}:`);
    parts.push(entry.message);
    this.writeLine("ERROR", parts.join(" "), "Error", entry.stack);
  }

  static writeToErrorLog(entry: {
    method?: string;
    url?: string;
    status?: number;
    name?: string;
    message: string;
    stack?: string;
  }): void {
    try {
      FileLoggerService.instance?.logError(entry);
    } catch {
      // never throw
    }
  }

  public sweepOldLogs(maxAgeDays = 7): Promise<void> {
    // Non-blocking background sweep; awaitable for callers that need completion.
    return this.sweepOldLogsAsync(maxAgeDays);
  }

  private async sweepOldLogsAsync(maxAgeDays = 7): Promise<void> {
    try {
      const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
      const files = await fs.promises.readdir(this.logDir);
      for (const file of files) {
        if (!file.endsWith(".log")) continue;

        const filePath = path.join(this.logDir, file);
        let shouldDelete = false;

        const dateMatch = file.match(/(\d{4}-\d{2}-\d{2})\.log$/);
        if (dateMatch) {
          const fileDate = new Date(dateMatch[1]);
          if (!isNaN(fileDate.getTime()) && fileDate.getTime() < cutoff) {
            shouldDelete = true;
          }
        } else {
          try {
            const stat = await fs.promises.stat(filePath);
            if (stat.mtimeMs < cutoff) {
              shouldDelete = true;
            }
          } catch (_e) {
            // Ignore stat failures
          }
        }

        if (shouldDelete) {
          try {
            await fs.promises.unlink(filePath);
          } catch (_e) {
            // Ignore deletion failures
          }
        }
      }
    } catch (_err) {
      // Never throw from rotation
    }
  }

  // ── Internal line-writing abstraction (async, batched) ─────────────

  /** Flush buffered log lines to disk now (test / shutdown hook). */
  async flush(): Promise<void> {
    await this.flushNow();
  }

  private enqueueWrite(file: string, content: string): void {
    this.pendingWrites.push({ file, content });

    if (this.pendingWrites.length >= this.MAX_PENDING_WRITES) {
      this.flushNow();
    } else if (!this.flushTimer) {
      this.flushTimer = setTimeout(
        () => this.flushNow(),
        this.FLUSH_INTERVAL_MS,
      );
    }
  }

  private async flushNow(): Promise<void> {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.pendingWrites.length === 0) return;

    const writes = this.pendingWrites.splice(0);
    await Promise.all(
      writes.map(({ file, content }) =>
        fs.promises.appendFile(file, content, "utf-8").catch(() => {}),
      ),
    );
  }

  private writeLine(
    level: string,
    message: any,
    context?: string,
    stack?: string,
  ): void {
    try {
      const timestamp = new Date().toISOString();
      const ctx = context || "App";
      const serialized = this.serialize(message, stack);
      const normalized = this.normalizeLine(serialized);
      const line = `[${timestamp}] ${level} [${ctx}] ${normalized}\n`;

      const dateStr = this.getLocalDateStr();
      const appFile = path.join(this.logDir, `app-${dateStr}.log`);

      this.enqueueWrite(appFile, line);

      if (level === "ERROR") {
        const errorFile = path.join(this.logDir, `error-${dateStr}.log`);
        this.enqueueWrite(errorFile, line);
      }

      this.mirrorToConsole(level, line);
    } catch (_err) {
      try {
        process.stderr.write(`[FileLogger] Failed: ${String(_err)}\n`);
      } catch {}
    }
  }

  private serialize(message: any, stack?: string): string {
    let result: string;

    if (message instanceof Error) {
      result = message.message;
    } else if (typeof message === "object" && message !== null) {
      try {
        result = JSON.stringify(message);
      } catch (_e) {
        result = String(message);
      }
    } else {
      result = String(message);
    }

    if (stack) {
      result = `${result} | ${stack}`;
    }

    return result;
  }

  private normalizeLine(line: string): string {
    return line.replace(/\r\n|\r|\n/g, " | ");
  }

  private getLocalDateStr(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  private mirrorToConsole(level: string, line: string): void {
    switch (level) {
      case "ERROR":
        console.error(line);
        break;
      case "WARN":
        console.warn(line);
        break;
      case "DEBUG":
        console.debug(line);
        break;
      case "VERBOSE":
        console.log(line);
        break;
      default:
        console.log(line);
        break;
    }
  }
}
