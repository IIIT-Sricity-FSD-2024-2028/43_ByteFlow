import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { diskStorage } from "multer";
import { createHash, randomBytes } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { VERIFICATION_DOCUMENT_TYPE } from "./verification.constants";

export const VERIFICATION_DOCS_DIR =
  process.env.VERIFICATION_DOCS_DIR ||
  path.join(process.cwd(), "data", "verification-docs");

export const VERIFICATION_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const VERIFICATION_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PASSPORT_MIN_DIMENSION = 600;

const IMAGE_MIME = new Set(["image/png", "image/jpeg"]);
const DOCUMENT_MIME = new Set(["image/png", "image/jpeg", "application/pdf"]);
const IMAGE_ONLY_TYPES = new Set<string>([
  VERIFICATION_DOCUMENT_TYPE.PASSPORT_PHOTO,
  VERIFICATION_DOCUMENT_TYPE.LIVE_SELFIE,
]);

fs.mkdirSync(VERIFICATION_DOCS_DIR, { recursive: true });

export const verificationMulterOptions = {
  storage: diskStorage({
    destination: (_req: any, _file: any, callback: any) =>
      callback(null, VERIFICATION_DOCS_DIR),
    filename: (_req: any, file: any, callback: any) => {
      const extension = normalizeExtension(file.originalname);
      callback(null, `${Date.now()}-${randomBytes(8).toString("hex")}${extension}`);
    },
  }),
  limits: { fileSize: VERIFICATION_UPLOAD_MAX_BYTES },
  fileFilter: (
    _req: any,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile?: boolean) => void,
  ) => {
    if (!DOCUMENT_MIME.has(file.mimetype)) {
      callback(
        new BadRequestException(
          "Only PDF, PNG or JPEG files are accepted for verification documents.",
        ),
      );
      return;
    }
    callback(null, true);
  },
};

function normalizeExtension(originalName: string): string {
  const ext = path.extname(String(originalName || "")).toLowerCase();
  if (ext === ".jpeg") return ".jpg";
  return [".png", ".jpg", ".pdf"].includes(ext) ? ext : "";
}

export interface StoredVerificationFile {
  storedName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sha256: string;
}

@Injectable()
export class PrivateFileService {
  private readonly logger = new Logger(PrivateFileService.name);

  /**
   * Validate a multer-written upload and replace it with the sanitized copy.
   * The declared mimetype, the extension and the file signature must agree.
   */
  async store(
    file: Express.Multer.File,
    docType: string,
  ): Promise<StoredVerificationFile> {
    const fail = (message: string): never => {
      this.removeQuietly(file?.path);
      throw new BadRequestException(message);
    };
    if (!file?.path) fail("No file was received.");
    const extension = normalizeExtension(file.originalname || "");
    if (!extension) fail("Unsupported file extension. Allowed: png, jpg, jpeg, pdf.");

    const expectedMime: Record<string, string> = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".pdf": "application/pdf",
    };
    if (expectedMime[extension] !== file.mimetype) {
      fail("File content does not match its declared type.");
    }
    if (IMAGE_ONLY_TYPES.has(docType) && !IMAGE_MIME.has(file.mimetype)) {
      fail("This document must be a PNG or JPEG image.");
    }

    let buffer: Buffer;
    try {
      buffer = fs.readFileSync(file.path);
    } catch {
      return fail("The uploaded file could not be read.");
    }
    if (!this.signatureMatches(buffer, extension)) {
      fail("File content does not match its declared type.");
    }
    if (extension === ".pdf" && !buffer.subarray(0, 5).toString("latin1").startsWith("%PDF-")) {
      fail("The PDF file is not valid.");
    }

    const maxBytes = IMAGE_ONLY_TYPES.has(docType)
      ? VERIFICATION_PHOTO_MAX_BYTES
      : VERIFICATION_UPLOAD_MAX_BYTES;
    if (buffer.length > maxBytes) {
      fail(`This document must be smaller than ${Math.round(maxBytes / (1024 * 1024))}MB.`);
    }

    let width: number | null = null;
    let height: number | null = null;
    if (file.mimetype !== "application/pdf") {
      const dimensions = readImageDimensions(buffer, file.mimetype);
      if (!dimensions) fail("The image file is not readable.");
      width = dimensions.width;
      height = dimensions.height;
      if (docType === VERIFICATION_DOCUMENT_TYPE.PASSPORT_PHOTO) {
        if (width < PASSPORT_MIN_DIMENSION || height < PASSPORT_MIN_DIMENSION) {
          fail(
            `Passport photograph must be at least ${PASSPORT_MIN_DIMENSION} x ${PASSPORT_MIN_DIMENSION} pixels (received ${width} x ${height}).`,
          );
        }
      }
      if (docType === VERIFICATION_DOCUMENT_TYPE.LIVE_SELFIE) {
        if (width < 320 || height < 240) {
          fail(`Live selfie resolution is too low (${width} x ${height}).`);
        }
      }
      buffer = await this.stripImageMetadata(buffer, file.mimetype);
    }

    try {
      fs.writeFileSync(file.path, buffer);
    } catch {
      return fail("The uploaded file could not be stored securely.");
    }

    return {
      storedName: path.basename(file.filename),
      originalName: path.basename(file.originalname || "document").slice(0, 200),
      mimeType: file.mimetype,
      sizeBytes: buffer.length,
      width,
      height,
      sha256: createHash("sha256").update(buffer).digest("hex"),
    };
  }

  resolve(storedName: string): string | null {
    const requested = String(storedName || "");
    const safe = path.basename(requested);
    if (!safe || safe !== requested) return null;
    const full = path.join(VERIFICATION_DOCS_DIR, safe);
    return fs.existsSync(full) ? full : null;
  }

  removeQuietly(filePath?: string): void {
    if (!filePath) return;
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Already gone or never written.
    }
  }

  private signatureMatches(buffer: Buffer, extension: string): boolean {
    if (extension === ".png") {
      return (
        buffer.length >= 8 &&
        buffer.subarray(0, 8).equals(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        )
      );
    }
    if (extension === ".jpg") {
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (extension === ".pdf") {
      return buffer.length >= 5 && buffer.subarray(0, 5).toString("latin1") === "%PDF-";
    }
    return false;
  }

  /**
   * Re-encode through sharp when it is available (strips EXIF, ICC, polyglot
   * trailers). Without sharp, fall back to removing metadata segments, which
   * still strips EXIF/XMP/IPTC but does not decode the pixels.
   */
  private async stripImageMetadata(
    buffer: Buffer,
    mimeType: string,
  ): Promise<Buffer> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const sharp = require("sharp");
      if (mimeType === "image/png") {
        return await sharp(buffer).png({ compressionLevel: 9 }).toBuffer();
      }
      return await sharp(buffer).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    } catch {
      if (mimeType === "image/png") return stripPngMetadata(buffer);
      if (mimeType === "image/jpeg") return stripJpegMetadata(buffer);
      return buffer;
    }
  }
}

/** Minimal PNG dimension parser (IHDR is always the first chunk). */
export function readPngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24) return null;
  if (buffer.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return null;
  if (buffer.subarray(12, 16).toString("latin1") !== "IHDR") return null;
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

/** Walk JPEG segments until the first SOF marker. */
export function readJpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    const length = buffer.readUInt16BE(offset + 2);
    const isSof =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isSof) {
      return {
        height: buffer.readUInt16BE(offset + 5),
        width: buffer.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + length;
  }
  return null;
}

export function readImageDimensions(
  buffer: Buffer,
  mimeType: string,
): { width: number; height: number } | null {
  if (mimeType === "image/png") return readPngDimensions(buffer);
  if (mimeType === "image/jpeg") return readJpegDimensions(buffer);
  return null;
}

/** Remove EXIF/XMP/IPTC/comment segments from a JPEG without decoding it. */
export function stripJpegMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) return buffer;
  const parts: Buffer[] = [buffer.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) {
      parts.push(buffer.subarray(offset));
      break;
    }
    const marker = buffer[offset + 1];
    if (marker === 0xd9) {
      parts.push(buffer.subarray(offset, offset + 2));
      break;
    }
    if (marker === 0xda) {
      parts.push(buffer.subarray(offset));
      break;
    }
    const length = buffer.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > buffer.length) {
      parts.push(buffer.subarray(offset));
      break;
    }
    const drop =
      marker === 0xe1 || // EXIF / XMP
      marker === 0xed || // IPTC
      marker === 0xfe; // comment
    if (!drop) parts.push(buffer.subarray(offset, offset + 2 + length));
    offset += 2 + length;
  }
  return Buffer.concat(parts);
}

const PNG_CHUNKS_TO_DROP = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);

/** Rebuild a PNG without ancillary text/EXIF chunks. */
export function stripPngMetadata(buffer: Buffer): Buffer {
  if (readPngDimensions(buffer) === null) return buffer;
  const parts: Buffer[] = [buffer.subarray(0, 8)];
  let offset = 8;
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("latin1");
    const total = 12 + length;
    if (offset + total > buffer.length) break;
    if (!PNG_CHUNKS_TO_DROP.has(type)) {
      parts.push(buffer.subarray(offset, offset + total));
    }
    offset += total;
  }
  return Buffer.concat(parts);
}
