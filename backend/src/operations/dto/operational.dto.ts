import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IncidentCategoryValues,
  IncidentStatusValues,
  IncidentSeverityValues,
  IncidentCategory,
  IncidentSeverity,
  IncidentStatus,
} from "../entities/operational-incident.entity";

export class CreateOperationalIncidentDto {
  @ApiProperty({ example: "Task assignment service is failing" })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: "Tasks are not being assigned to workers" })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: "SERVICE", enum: IncidentCategoryValues })
  @IsOptional()
  @IsEnum(IncidentCategoryValues)
  category?: IncidentCategory;

  @ApiPropertyOptional({ example: "HIGH", enum: IncidentSeverityValues })
  @IsOptional()
  @IsEnum(IncidentSeverityValues)
  severity?: IncidentSeverity;

  @ApiPropertyOptional({ example: "tasks" })
  @IsOptional()
  @IsString()
  module?: string;

  @ApiPropertyOptional({ example: "OPER-20260903-0001" })
  @IsOptional()
  @IsString()
  linkedErrorId?: string;
}

export class UpdateIncidentStatusDto {
  @ApiProperty({ example: "INVESTIGATING", enum: IncidentStatusValues })
  @IsEnum(IncidentStatusValues)
  status: IncidentStatus;

  @ApiPropertyOptional({ example: "Assigning to on-call ops engineer" })
  @IsOptional()
  @IsString()
  note?: string;
}

export class AssignIncidentDto {
  @ApiProperty({ example: "On-call Ops Engineer" })
  @IsString()
  @IsNotEmpty()
  owner: string;

  @ApiPropertyOptional({ example: "Taking responsibility" })
  @IsOptional()
  @IsString()
  note?: string;
}

export class ResolveIncidentDto {
  @ApiProperty({ example: "Root cause: null pointer in task scheduler" })
  @IsString()
  @IsNotEmpty()
  resolutionNotes: string;

  @ApiPropertyOptional({ example: "Fixed by adding null-safety check" })
  @IsOptional()
  @IsString()
  note?: string;
}

export class AddIncidentNoteDto {
  @ApiProperty({ example: "Checked logs, found scheduler crash" })
  @IsString()
  @IsNotEmpty()
  note: string;
}

export class UpdateAlertStatusDto {
  @ApiProperty({ example: "ACKNOWLEDGED", enum: ["OPEN", "ACKNOWLEDGED", "RESOLVED"] })
  @IsString()
  @IsNotEmpty()
  status: "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

  @ApiPropertyOptional({ example: "Linked to incident #3" })
  @IsOptional()
  @IsString()
  note?: string;
}
