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
export const ISSUE_UPLOADS_DIR = path.join(process.cwd(), "data", "issue-uploads");
export const PAYMENT_PROOFS_DIR = path.join(process.cwd(), "data", "payment-proofs");
export const UPLOAD_DIR_TOKEN = "UPLOAD_DIR";

const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".pdf"]);

@Injectable()
export class UploadService {
  private readonly uploadsDir: string;
  private readonly issueUploadsDir: string;
  private readonly paymentProofsDir: string;

  constructor(
    private readonly fileLogger: FileLoggerService,
    @Optional() @Inject(UPLOAD_DIR_TOKEN) uploadDir?: string,
  ) {
    this.uploadsDir = uploadDir || UPLOADS_DIR;
    this.issueUploadsDir = process.env.ISSUE_UPLOAD_DIR || ISSUE_UPLOADS_DIR;
    this.paymentProofsDir = process.env.PAYMENT_PROOFS_DIR || PAYMENT_PROOFS_DIR;
    fs.mkdirSync(this.uploadsDir, { recursive: true });
    fs.mkdirSync(this.issueUploadsDir, { recursive: true });
    fs.mkdirSync(this.paymentProofsDir, { recursive: true });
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

  /**
   * Store an issue photo in the private issue-uploads directory (Feature 3).
   * These files are NOT under /uploads: they are only served through the
   * authorised GET /issues/:id/attachment/:filename endpoint.
   */
  storeIssueAttachment(file: Express.Multer.File) {
    const extension = path.extname(file.originalname || "").toLowerCase();
    const allowed = new Set([".png", ".jpg", ".jpeg"]);

    try {
      if (!allowed.has(extension)) {
        throw new BadRequestException("Only PNG or JPEG images are allowed");
      }
      if (!this.hasExpectedSignature(file.path, extension)) {
        throw new BadRequestException(
          "File content does not match its declared type",
        );
      }
      const result = {
        filename: path.basename(file.filename),
        originalName: path.basename(file.originalname || ""),
        mimetype: file.mimetype,
        size: file.size,
      };
      this.fileLogger.log(
        `ISSUE_ATTACHMENT ok ${result.filename} (${file.size}B, ${file.mimetype})`,
        "Issues",
      );
      return result;
    } catch (error) {
      this.removeFile(file.path);
      this.logRejected(error);
      throw error;
    }
  }

  /** Resolve a private issue attachment; returns null for unsafe/missing names. */
  resolveIssueAttachment(filename: string): string | null {
    const requested = String(filename || "");
    const safe = path.basename(requested);
    if (!safe || safe !== requested) return null;
    const full = path.join(this.issueUploadsDir, safe);
    return fs.existsSync(full) ? full : null;
  }

  /** Store a payment proof in the private payment-proofs directory (Feature 8). */
  storePaymentProof(file: Express.Multer.File) {
    const extension = path.extname(file.originalname || "").toLowerCase();
    const allowed = new Set([".png", ".jpg", ".jpeg"]);

    try {
      if (!allowed.has(extension)) {
        throw new BadRequestException("Only PNG or JPEG images are allowed");
      }
      if (!this.hasExpectedSignature(file.path, extension)) {
        throw new BadRequestException(
          "File content does not match its declared type",
        );
      }
      const result = {
        filename: path.basename(file.filename),
        originalName: path.basename(file.originalname || ""),
        mimetype: file.mimetype,
        size: file.size,
      };
      this.fileLogger.log(
        `PAYMENT_PROOF ok ${result.filename} (${file.size}B, ${file.mimetype})`,
        "Payments",
      );
      return result;
    } catch (error) {
      this.removeFile(file.path);
      this.logRejected(error);
      throw error;
    }
  }

  /** Resolve a private payment proof; null for unsafe/missing names. */
  resolvePaymentProof(filename: string): string | null {
    const requested = String(filename || "");
    const safe = path.basename(requested);
    if (!safe || safe !== requested) return null;
    const full = path.join(this.paymentProofsDir, safe);
    return fs.existsSync(full) ? full : null;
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
