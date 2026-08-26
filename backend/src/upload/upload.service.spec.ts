import { BadRequestException } from "@nestjs/common";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { FileLoggerService } from "../common/logging/file-logger.service";
import { UploadService } from "./upload.service";

describe("UploadService", () => {
  let tempDir: string;
  let service: UploadService;
  const logger = {
    log: jest.fn(),
    error: jest.fn(),
  } as unknown as FileLoggerService;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "byteflow-upload-"));
    service = new UploadService(logger, tempDir);
  });

  afterEach(() => fs.rmSync(tempDir, { recursive: true, force: true }));

  function file(
    name: string,
    contents: Buffer,
    originalName = name,
  ): Express.Multer.File {
    const filePath = path.join(tempDir, name);
    fs.writeFileSync(filePath, contents);
    return {
      path: filePath,
      filename: name,
      originalname: originalName,
      size: contents.length,
      mimetype: "image/png",
    } as Express.Multer.File;
  }

  it("rejects an unsupported extension and removes its stored file", () => {
    const uploaded = file("generated.exe", Buffer.from("MZ"), "malware.exe");
    expect(() => service.storeFile(uploaded)).toThrow(BadRequestException);
    expect(() => service.storeFile(uploaded)).toThrow(
      "Unsupported file extension",
    );
    expect(fs.existsSync(uploaded.path)).toBe(false);
  });

  it("accepts a valid PNG and returns sanitized metadata", () => {
    const contents = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]);
    const uploaded = file(
      "1700000000000-abcdef123456.png",
      contents,
      "../../certificate.png",
    );
    const result = service.storeFile(uploaded);
    expect(result).toEqual(
      expect.objectContaining({
        originalName: "certificate.png",
        size: contents.length,
        mimetype: "image/png",
      }),
    );
    expect(result.url).toMatch(/^\/uploads\//);
    expect(result.url).not.toContain("certificate.png");
  });

  it("rejects a PNG with an invalid magic number and removes it", () => {
    const uploaded = file("generated.png", Buffer.from("MZ"), "fake.png");
    expect(() => service.storeFile(uploaded)).toThrow(
      "File content does not match its declared type",
    );
    expect(fs.existsSync(uploaded.path)).toBe(false);
  });

  it("accepts a PDF header", () => {
    const uploaded = file(
      "generated.pdf",
      Buffer.from("%PDF-1.7"),
      "document.pdf",
    );
    uploaded.mimetype = "application/pdf";
    expect(service.storeFile(uploaded).url).toMatch(/\.pdf$/);
  });
});
