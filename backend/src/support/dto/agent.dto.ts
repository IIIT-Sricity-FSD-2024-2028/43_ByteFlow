import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Min,
} from "class-validator";
import { SUPPORT_PRIORITIES, SUPPORT_STATUSES } from "../support.enums";
import { TicketQueryDto } from "./ticket.dto";

const trim = ({ value }: { value: any }) =>
  typeof value === "string" ? value.trim() : value;

export class AgentTicketQueryDto extends TicketQueryDto {
  @IsOptional()
  @IsIn(["mine", "all", "unassigned"])
  scope?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  assigneeId?: number;
}

export class AssignTicketDto {
  /** Omitted or null assigns to / unassigns from the caller (admin may pass any agent id). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  agentId?: number | null;
}

export class TransferTicketDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  agentId: number;
}

export class ChangeStatusDto {
  @IsIn(SUPPORT_STATUSES)
  status: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class ChangePriorityDto {
  @IsIn(SUPPORT_PRIORITIES)
  priority: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class ReplyDto {
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  body: string;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  attachmentIds?: number[];
}

export class InternalNoteDto {
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  body: string;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  attachmentIds?: number[];
}

export class RequestInfoDto {
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  body: string;
}

export class ResolveTicketDto {
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  body: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  resolutionNote?: string;
}

export class AnalyticsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  from?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  to?: string;
}
