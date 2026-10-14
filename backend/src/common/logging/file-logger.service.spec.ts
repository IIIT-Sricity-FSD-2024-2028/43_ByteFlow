import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { FileLoggerService } from "./file-logger.service";

describe("FileLoggerService", () => {
  let tmpDir: string;
  let logger: FileLoggerService;

  const getLocalDateStr = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "filelogger-test-"));
    logger = new FileLoggerService(tmpDir);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("should produce correct line format with ISO timestamp, level, context, and message", async () => {
    logger.log("Hello world", "TestContext");
    await logger.flush();

    const dateStr = getLocalDateStr();
    const appFile = path.join(tmpDir, `app-${dateStr}.log`);
    expect(fs.existsSync(appFile)).toBe(true);

    const content = fs.readFileSync(appFile, "utf-8").trim();
    expect(content).toMatch(/^\[.+\] LOG \[TestContext\] Hello world$/);
  });

  it("should serialize objects as JSON rather than [object Object]", async () => {
    logger.log({ foo: "bar" }, "Test");
    await logger.flush();

    const dateStr = getLocalDateStr();
    const appFile = path.join(tmpDir, `app-${dateStr}.log`);
    const content = fs.readFileSync(appFile, "utf-8").trim();

    expect(content).toContain('{"foo":"bar"}');
    expect(content).not.toContain("[object Object]");
  });

  it("should normalize multiline messages into a single line", async () => {
    logger.log("line1\nline2\nline3", "Test");
    await logger.flush();

    const dateStr = getLocalDateStr();
    const appFile = path.join(tmpDir, `app-${dateStr}.log`);
    const content = fs.readFileSync(appFile, "utf-8").trim();
    const lines = content.split("\n");

    expect(lines.length).toBe(1);
    expect(content).toContain("line1 | line2 | line3");
  });

  it("should write errors to both app and error log files", async () => {
    logger.error("Something failed", undefined, "TestContext");
    await logger.flush();

    const dateStr = getLocalDateStr();
    const appFile = path.join(tmpDir, `app-${dateStr}.log`);
    const errorFile = path.join(tmpDir, `error-${dateStr}.log`);

    expect(fs.existsSync(appFile)).toBe(true);
    expect(fs.existsSync(errorFile)).toBe(true);

    const appContent = fs.readFileSync(appFile, "utf-8").trim();
    const errorContent = fs.readFileSync(errorFile, "utf-8").trim();

    expect(appContent).toContain("ERROR");
    expect(appContent).toContain("Something failed");
    expect(errorContent).toContain("ERROR");
    expect(errorContent).toContain("Something failed");
    expect(appContent).toBe(errorContent);
  });

  it("should preserve stack information in the normalized log line", async () => {
    const stack = "Error: fail\n    at Object.<anonymous> (test.ts:1:1)";
    logger.error("fail", stack, "TestContext");
    await logger.flush();

    const dateStr = getLocalDateStr();
    const appFile = path.join(tmpDir, `app-${dateStr}.log`);
    const content = fs.readFileSync(appFile, "utf-8").trim();

    // Stack should be present but normalized to single line
    expect(content).toContain("fail");
    expect(content).toContain("Object.<anonymous>");
    // Should be a single line
    const lines = content.split("\n");
    expect(lines.length).toBe(1);
  });

  it("should sweep old log files and retain current ones", async () => {
    const oldFile = path.join(tmpDir, "app-2020-01-01.log");
    const dateStr = getLocalDateStr();
    const currentFile = path.join(tmpDir, `app-${dateStr}.log`);

    fs.writeFileSync(oldFile, "old content\n", "utf-8");
    fs.writeFileSync(currentFile, "current content\n", "utf-8");

    await logger.sweepOldLogs();

    expect(fs.existsSync(oldFile)).toBe(false);
    expect(fs.existsSync(currentFile)).toBe(true);
  });

  it("should not throw when file write fails", () => {
    // Create a logger pointing to a non-writable path
    const badDir = path.join(tmpDir, "nonexistent", "deeply", "nested");
    // Don't create the directory — force mkdirSync in constructor
    // to succeed but then make the dir read-only to cause write failure
    fs.mkdirSync(badDir, { recursive: true });
    fs.chmodSync(badDir, 0o444);

    const badLogger = new FileLoggerService(badDir);

    // Should not throw
    expect(() => {
      badLogger.log("This should not crash", "Test");
    }).not.toThrow();

    // Restore permissions for cleanup
    fs.chmodSync(badDir, 0o755);
  });
});
