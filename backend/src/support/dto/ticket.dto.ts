import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import {
  SUPPORT_PRIORITIES,
  SUPPORT_STATUSES,
  SupportPriority,
} from "../support.enums";

const trim = ({ value }: { value: any }) =>
  typeof value === "string" ? value.trim() : value;

export class CreateTicketDto {
  @Transform(trim)
  @IsString()
  @Length(3, 200)
  subject: string;

  @Transform(trim)
  @IsString()
  @Length(10, 5000)
  description: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId: number;

  @IsIn(SUPPORT_PRIORITIES)
  priority: SupportPriority;

  /**
   * Accepted for contract-shape compatibility. Tickets are created before any
   * attachment can exist (support_attachments.ticket_id is NOT NULL), so a
   * non-empty list is rejected with 400 — upload via
   * POST /support/tickets/:id/attachments after creation.
   */
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  attachmentIds?: number[];
}

export class TicketQueryDto {
  @IsOptional()
  @IsIn(SUPPORT_STATUSES)
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @IsIn(SUPPORT_PRIORITIES)
  priority?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  from?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsIn(["newest", "oldest", "priority", "updated", "activity"])
  sort?: string;
}

export class CreateMessageDto {
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  body: string;
}

export class FeedbackDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  feedback?: string;
}

export class ReopenTicketDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
