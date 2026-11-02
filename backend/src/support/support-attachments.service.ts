import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { randomBytes } from "crypto";
import { In } from "typeorm";
import {
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_MIME_TYPES,
  SupportHistoryEvent,
  SupportVisibility,
} from "./support.enums";
import { SupportAttachment } from "./entities/support-attachment.entity";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";
import { ResolvedActor, SupportAccessService } from "./support.access";

const EXTENSION_BY_MIME: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

export interface AttachmentDto {
  id: number;
  ticketId: number;
  messageId: number | null;
  originalFilename: string;
  mimeType: string;
  fileSize: number;
  visibility: string;
  createdAt: Date;
  downloadUrl: string;
}

/**
 * Support attachments live in a private directory (`backend/data/support-uploads`,
 * overridable via SUPPORT_UPLOADS_DIR) — never under `uploads/`, which main.ts
 * serves publicly. Files are only readable through the authorised
 * GET /support/tickets/:id/attachments/:attachmentId endpoints.
 */
@Injectable()
export class SupportAttachmentsService {
  private readonly logger = new Logger(SupportAttachmentsService.name);
  private readonly directory: string;

  constructor(
    @Inject(SUPPORT_REPOS) private readonly repos: SupportRepos,
    private readonly access: SupportAccessService,
  ) {
    this.directory =
      process.env.SUPPORT_UPLOADS_DIR ||
      path.join(process.cwd(), "data", "support-uploads");
    fs.mkdirSync(this.directory, { recursive: true });
  }

  getDirectory(): string {
    return this.directory;
  }

  private toDto(row: SupportAttachment): AttachmentDto {
    return {
      id: Number(row.id),
      ticketId: Number(row.ticketId),
      messageId: row.messageId === null || row.messageId === undefined ? null : Number(row.messageId),
      originalFilename: row.originalFilename,
      mimeType: row.mimeType,
      fileSize: Number(row.fileSize),
      visibility: row.visibility,
      createdAt: row.createdAt,
      downloadUrl: `/api/support/tickets/${row.ticketId}/attachments/${row.id}`,
    };
  }

  /** Magic-byte check: the declared mime type must match the content. */
  private signatureMatches(buffer: Buffer, mimeType: string): boolean {
    if (!buffer || buffer.length < 4) return false;
    switch (mimeType) {
      case "image/png":
        return (
          buffer[0] === 0x89 &&
          buffer[1] === 0x50 &&
          buffer[2] === 0x4e &&
          buffer[3] === 0x47
        );
      case "image/jpeg":
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
      case "image/webp":
        return (
          buffer.slice(0, 4).toString("ascii") === "RIFF" &&
          buffer.slice(8, 12).toString("ascii") === "WEBP"
        );
      case "application/pdf":
        return buffer.slice(0, 4).toString("ascii") === "%PDF";
      default:
        return false;
    }
  }

  async save(
    ticket: SupportTicket,
    file: Express.Multer.File | undefined,
    actor: ResolvedActor,
    visibility: string = SupportVisibility.CUSTOMER,
  ): Promise<AttachmentDto> {
    if (!file || !file.buffer) {
      throw new BadRequestException("No file uploaded");
    }
    this.access.assertAttachmentVisibility(visibility, actor);

    const mimeType = String(file.mimetype || "").toLowerCase();
    if (!SUPPORT_ATTACHMENT_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestException(
        "Unsupported file type. Allowed: png, jpeg, webp, pdf",
      );
    }
    if (!file.size || file.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
      throw new BadRequestException("File must be between 1 byte and 5 MB");
    }
    if (!this.signatureMatches(file.buffer, mimeType)) {
      throw new BadRequestException(
        "File content does not match its declared type",
      );
    }

    const extension = EXTENSION_BY_MIME[mimeType];
    const storedName = `${ticket.id}-${randomBytes(8).toString("hex")}${extension}`;
    const absolute = path.join(this.directory, storedName);

    await fs.promises.writeFile(absolute, file.buffer);

    const row = await this.repos.attachments.save(
      this.repos.attachments.create({
        ticketId: ticket.id,
        messageId: null,
        uploaderUserId: actor.userId,
        originalFilename: path.basename(file.originalname || storedName).slice(0, 255),
        storageKey: storedName,
        mimeType,
        fileSize: file.size,
        visibility,
      } as any),
    );

    await this.repos.history.save(
      this.repos.history.create({
        ticketId: ticket.id,
        actorUserId: actor.userId,
        actorRole: actor.role,
        eventType: SupportHistoryEvent.ATTACHMENT_ADDED,
        newValue: visibility,
        description:
          visibility === SupportVisibility.INTERNAL
            ? "Internal attachment added"
            : "Attachment added",
      } as any),
    );

    this.logger.log(
      `support attachment stored ticket=${ticket.id} size=${file.size} mime=${mimeType}`,
    );
    return this.toDto(row);
  }

  /** Customer-visible rows only when `visibility` is 'CUSTOMER'. */
  async listForTicket(
    ticketId: number,
    visibility?: string,
  ): Promise<AttachmentDto[]> {
    const qb = this.repos.attachments
      .createQueryBuilder("a")
      .where("a.ticket_id = :ticketId", { ticketId })
      .orderBy("a.created_at", "ASC")
      .addOrderBy("a.id", "ASC");
    if (visibility) {
      qb.andWhere("a.visibility = :visibility", { visibility });
    }
    const rows = await qb.getMany();
    return rows.map((row) => this.toDto(row));
  }

  async resolveDownload(
    ticket: SupportTicket,
    attachmentId: number,
    actor: ResolvedActor,
  ): Promise<{ absolutePath: string; mimeType: string; originalFilename: string }> {
    const row = await this.repos.attachments.findOne({
      where: { id: Number(attachmentId), ticketId: Number(ticket.id) },
    });
    if (!row) throw new NotFoundException("Attachment not found");

    const isStaff = this.access.isAdminRole(actor.role) || this.access.isAgentRole(actor.role);
    if (!isStaff) {
      if (row.visibility === SupportVisibility.INTERNAL) {
        throw new ForbiddenException("You do not have access to this attachment");
      }
      if (Number(ticket.customerUserId) !== actor.userId) {
        throw new ForbiddenException("You do not have access to this attachment");
      }
    } else {
      this.access.assertAgentCanRead(ticket, actor);
    }

    const stored = path.basename(String(row.storageKey));
    if (!stored || stored !== row.storageKey) {
      throw new NotFoundException("Attachment not found");
    }
    const absolutePath = path.join(this.directory, stored);
    if (!fs.existsSync(absolutePath)) {
      throw new NotFoundException("Attachment file is missing");
    }
    return {
      absolutePath,
      mimeType: row.mimeType,
      originalFilename: row.originalFilename,
    };
  }

  /**
   * Links already-uploaded attachments to a message. The attachment must
   * belong to the ticket and its visibility must match the message visibility.
   */
  async linkToMessage(
    ticket: SupportTicket,
    attachmentIds: number[] | undefined,
    messageId: number,
    expectedVisibility: string,
    actor: ResolvedActor,
  ): Promise<AttachmentDto[]> {
    if (!attachmentIds || !attachmentIds.length) return [];
    const rows = await this.repos.attachments.find({
      where: { id: In(attachmentIds.map((value) => Number(value))), ticketId: ticket.id },
    });
    if (rows.length !== attachmentIds.length) {
      throw new BadRequestException(
        "One or more attachments do not belong to this ticket",
      );
    }
    for (const row of rows) {
      if (row.visibility !== expectedVisibility) {
        throw new BadRequestException(
          "Attachment visibility does not match the message",
        );
      }
      if (Number(row.uploaderUserId) !== actor.userId && !this.access.isAdminRole(actor.role)) {
        throw new ForbiddenException("You can only link your own attachments");
      }
      row.messageId = messageId;
      await this.repos.attachments.save(row);
    }
    return rows.map((row) => this.toDto(row));
  }
}
