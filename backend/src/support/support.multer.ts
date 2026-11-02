import { BadRequestException } from "@nestjs/common";
import { memoryStorage } from "multer";
import {
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_MIME_TYPES,
} from "./support.enums";

/**
 * Multer config for support attachments. Files are held in memory only long
 * enough to validate the size/magic bytes and are then written to the private
 * SUPPORT_UPLOADS_DIR by SupportAttachmentsService — never to public uploads/.
 */
export const supportMulterOptions = {
  storage: memoryStorage(),
  // busboy compares inclusively: with `fileSize: N` a file of exactly N bytes trips
  // LIMIT_FILE_SIZE. The contract, the client validator and SupportAttachmentsService
  // all treat 5 MB as an inclusive maximum (`size > MAX` → reject), so the transport
  // limit is raised by one byte to keep the service the single authority. MAX + 1 is
  // still refused here and re-checked in the service (defence in depth).
  limits: { fileSize: SUPPORT_ATTACHMENT_MAX_BYTES + 1, files: 1 },
  fileFilter: (
    _req: Express.Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile?: boolean) => void,
  ) => {
    const mime = String(file.mimetype || "").toLowerCase();
    if (!SUPPORT_ATTACHMENT_MIME_TYPES.includes(mime)) {
      callback(
        new BadRequestException(
          "Unsupported file type. Allowed: png, jpeg, webp, pdf",
        ),
      );
      return;
    }
    callback(null, true);
  },
};
