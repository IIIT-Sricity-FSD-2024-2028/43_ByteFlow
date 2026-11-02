import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from "class-validator";
import { SUPPORT_PRIORITIES, SUPPORT_STATUSES } from "../support.enums";

const trim = ({ value }: { value: any }) =>
  typeof value === "string" ? value.trim() : value;

export class CreateAgentDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(200)
  email: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @Length(6, 72)
  password?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  jobTitle?: string;
}

export class UpdateAgentDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === "string" ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(200)
  email?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  jobTitle?: string;
}

export class AdminAssignTicketDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  agentId?: number | null;
}

export class AdminTicketQueryDto {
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
  @Type(() => Number)
  @IsInt()
  @Min(1)
  assigneeId?: number;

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
  limit?: number;

  @IsOptional()
  @IsIn(["newest", "oldest", "priority", "updated", "activity"])
  sort?: string;
}

export class CreateCategoryDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;
}

export class UpdateCategoryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  displayOrder?: number;
}

export class UpdateSlaPolicyDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  firstResponseMinutes: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  resolutionMinutes: number;

  @IsOptional()
  @IsBoolean()
  useBusinessHours?: boolean;
}

export class UpdateSettingsDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: "businessDayStart must be HH:MM or HH:MM:SS",
  })
  businessDayStart?: string;

  @IsOptional()
  @Matches(/^\d{2}:\d{2}(:\d{2})?$/, {
    message: "businessDayEnd must be HH:MM or HH:MM:SS",
  })
  businessDayEnd?: string;

  @IsOptional()
  @Matches(/^[1-7](,[1-7])*$/, {
    message: "businessDays must be a comma separated list of ISO weekdays",
  })
  businessDays?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  reopenWindowDays?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxCustomerUrgentOpen?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  slaWarningMinutes?: number;

  @IsOptional()
  @IsBoolean()
  internalNotesSharedWithAgents?: boolean;
}

export class CreateKbArticleDto {
  @Transform(trim)
  @IsString()
  @Length(2, 200)
  title: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  summary?: string;

  @IsString()
  @Length(1, 20000)
  body: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number | null;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class UpdateKbArticleDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 200)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  summary?: string;

  @IsOptional()
  @IsString()
  @Length(1, 20000)
  body?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number | null;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class KbQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;
}

export class SupportAttachmentVisibilityDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  visibility?: string;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  attachmentIds?: number[];
}
