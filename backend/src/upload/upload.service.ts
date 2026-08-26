import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { FileLoggerService } from "../common/logging/file-logger.service";

export const UPLOADS_DIR = path.join(process.cwd(), "uploads");
export const UPLOAD_DIR_TOKEN = "UPLOAD_DIR";

const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".pdf"]);

@Injectable()
export class UploadService {
  private readonly uploadsDir: string;

  constructor(
    private readonly fileLogger: FileLoggerService,
    @Optional() @Inject(UPLOAD_DIR_TOKEN) uploadDir?: string,
  ) {
    this.uploadsDir = uploadDir || UPLOADS_DIR;
    fs.mkdirSync(this.uploadsDir, { recursive: true });
  }

  storeFile(file: Express.Multer.File) {
    const extension = path.extname(file.originalname || "").toLowerCase();

    try {
      if (!ALLOWED_EXTENSIONS.has(extension)) {
        throw new BadRequestException(
          "Unsupported file extension. Allowed: png, jpg, jpeg, pdf",
        );
      }

      if (!this.hasExpectedSignature(file.path, extension)) {
        throw new BadRequestException(
          "File content does not match its declared type",
        );
      }

      const storedName = path.basename(file.filename);
      const originalName = path.basename(file.originalname || "");
      const result = {
        url: `/uploads/${storedName}`,
        originalName,
        size: file.size,
        mimetype: file.mimetype,
      };

      this.fileLogger.log(
        `UPLOAD ok ${storedName} (${file.size}B, ${file.mimetype})`,
        "Upload",
      );
      return result;
    } catch (error) {
      this.removeFile(file.path);
      this.logRejected(error);
      throw error;
    }
  }

  private hasExpectedSignature(filePath: string, extension: string): boolean {
    let header: Buffer;
    try {
      const descriptor = fs.openSync(filePath, "r");
      try {
        header = Buffer.alloc(4);
        const bytesRead = fs.readSync(descriptor, header, 0, 4, 0);
        header = header.subarray(0, bytesRead);
      } finally {
        fs.closeSync(descriptor);
      }
    } catch {
      return false;
    }

    if (extension === ".png") {
      return (
        header.length >= 4 &&
        header.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
      );
    }
    if (extension === ".jpg" || extension === ".jpeg") {
      return (
        header.length >= 2 &&
        header.subarray(0, 2).equals(Buffer.from([0xff, 0xd8]))
      );
    }
    return (
      header.length >= 4 && header.subarray(0, 4).equals(Buffer.from("%PDF"))
    );
  }

  private removeFile(filePath: string): void {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Cleanup must never mask a validation error.
    }
  }

  private logRejected(error: unknown): void {
    try {
      const reason = error instanceof Error ? error.message : String(error);
      this.fileLogger.error(`UPLOAD rejected ${reason}`, undefined, "Upload");
    } catch {
      // Logging must not alter the original upload result.
    }
  }
}
