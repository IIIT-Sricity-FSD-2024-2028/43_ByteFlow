import {
  BadRequestException,
  Controller,
  FileTypeValidator,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { diskStorage } from "multer";
import * as fs from "fs";
import * as path from "path";
import { randomBytes } from "crypto";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { FileLoggerService } from "../common/logging/file-logger.service";
import {
  ISSUE_UPLOADS_DIR,
  PAYMENT_PROOFS_DIR,
  UPLOADS_DIR,
  UploadService,
} from "./upload.service";

const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "application/pdf",
]);
let uploadLogger: FileLoggerService | undefined;

function logMulterRejection(reason: string): void {
  try {
    uploadLogger?.error(`UPLOAD rejected ${reason}`, undefined, "Upload");
  } catch {
    // A logging failure must not affect Multer's rejection.
  }
}

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(ISSUE_UPLOADS_DIR, { recursive: true });
fs.mkdirSync(PAYMENT_PROOFS_DIR, { recursive: true });

/** Multer options for issue photos: private directory, images only. */
export const paymentProofMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, callback) =>
      callback(null, PAYMENT_PROOFS_DIR),
    filename: (_req, file, callback) => {
      const extension = path.extname(file.originalname || "").toLowerCase();
      callback(
        null,
        `${Date.now()}-${randomBytes(6).toString("hex")}${extension}`,
      );
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile?: boolean) => void,
  ) => {
    if (!["image/png", "image/jpeg"].includes(file.mimetype)) {
      logMulterRejection("Unsupported payment proof type");
      callback(new BadRequestException("Only PNG or JPEG images are allowed"));
      return;
    }
    callback(null, true);
  },
};

export const issueMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, callback) =>
      callback(null, ISSUE_UPLOADS_DIR),
    filename: (_req, file, callback) => {
      const extension = path.extname(file.originalname || "").toLowerCase();
      callback(
        null,
        `${Date.now()}-${randomBytes(6).toString("hex")}${extension}`,
      );
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile?: boolean) => void,
  ) => {
    if (!["image/png", "image/jpeg"].includes(file.mimetype)) {
      logMulterRejection("Unsupported issue photo type");
      callback(new BadRequestException("Only PNG or JPEG images are allowed"));
      return;
    }
    callback(null, true);
  },
};

export const multerOptions = {
  storage: diskStorage({
    destination: (_req, _file, callback) => callback(null, UPLOADS_DIR),
    filename: (_req, file, callback) => {
      const extension = path.extname(file.originalname || "").toLowerCase();
      callback(
        null,
        `${Date.now()}-${randomBytes(6).toString("hex")}${extension}`,
      );
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile?: boolean) => void,
  ) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      logMulterRejection("Unsupported file type");
      callback(new BadRequestException("Unsupported file type"));
      return;
    }
    callback(null, true);
  },
};

@ApiTags("Upload")
@Controller("upload")
@UseGuards(RolesGuard)
export class UploadController {
  constructor(
    private readonly uploadService: UploadService,
    private readonly fileLogger: FileLoggerService,
  ) {
    uploadLogger = fileLogger;
  }

  @ApiOperation({ summary: "Upload a file (png/jpg/jpeg/pdf, max 5MB)" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
      required: ["file"],
    },
  })
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @Post()
  @UseInterceptors(FileInterceptor("file", multerOptions))
  upload(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }),
          new FileTypeValidator({
            fileType: /(image\/(png|jpeg))|(application\/pdf)/,
            // diskStorage exposes a file path rather than an in-memory buffer.
            // UploadService performs the corresponding magic-number validation.
            skipMagicNumbersValidation: true,
          }),
        ],
        fileIsRequired: true,
      }),
    )
    file: Express.Multer.File,
  ) {
    try {
      return this.uploadService.storeFile(file);
    } catch (error) {
      try {
        const reason = error instanceof Error ? error.message : String(error);
        this.fileLogger.error(`UPLOAD rejected ${reason}`, undefined, "Upload");
      } catch {
        // Preserve the upload error if logging is unavailable.
      }
      throw error;
    }
  }
}
