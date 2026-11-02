import {
  IsString,
  IsOptional,
  IsNumber,
  IsInt,
  IsArray,
  IsEnum,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { InspectionStatus } from "../entities/inspection.entity";

export class CreateInspectionDto {
  @ApiProperty({ example: "Green Valley Farm" })
  @IsString()
  farmName: string;

  @ApiPropertyOptional({ example: "1" })
  @IsString()
  @IsOptional()
  farmId?: string;

  @ApiProperty({ example: "2026-04-26" })
  @IsString()
  inspectionDate: string;

  @ApiPropertyOptional({ example: "John Inspector" })
  @IsString()
  @IsOptional()
  inspectorName?: string;

  @ApiPropertyOptional({ example: 85 })
  @IsNumber()
  @IsOptional()
  score?: number;

  @ApiPropertyOptional({ enum: InspectionStatus, example: "draft" })
  @IsEnum(InspectionStatus)
  @IsOptional()
  status?: InspectionStatus;

  @ApiPropertyOptional({ example: "Sunny, 28°C" })
  @IsString()
  @IsOptional()
  weather?: string;

  @ApiPropertyOptional({ example: "Soil Health" })
  @IsString()
  @IsOptional()
  inspectionType?: string;

  @ApiPropertyOptional({ example: ["Irrigation", "Pest Control"] })
  @IsArray()
  @IsOptional()
  complianceItems?: string[];

  @ApiPropertyOptional({ example: "Soil moisture is adequate" })
  @IsString()
  @IsOptional()
  observations?: string;

  @ApiPropertyOptional({ example: "Continue current irrigation schedule" })
  @IsString()
  @IsOptional()
  recommendations?: string;

  @ApiPropertyOptional({ example: "Yes" })
  @IsString()
  @IsOptional()
  followUpRequired?: string;

  @ApiPropertyOptional({ example: "2026-05-10" })
  @IsString()
  @IsOptional()
  followUpDate?: string;

  @ApiPropertyOptional({ example: "High" })
  @IsString()
  @IsOptional()
  priority?: string;

  @ApiPropertyOptional({ example: "2026-04-26T10:30:00Z" })
  @IsString()
  @IsOptional()
  submittedAt?: string;

  @ApiPropertyOptional({
    description: "Uploaded evidence photos (POST /api/upload results)",
    example: [{ url: "/uploads/123.png", originalName: "pest.png", mimetype: "image/png", size: 1024 }],
  })
  @IsArray()
  @IsOptional()
  attachments?: any[];

  /**
   * Supervisor flow: completing a supervisor-accepted inspection request.
   * When present the request, its linked task and the new report are closed
   * in one transaction (see InspectionsService.create).
   */
  @ApiPropertyOptional({ example: 12 })
  @IsInt()
  @IsOptional()
  inspectionRequestId?: number;

  @ApiPropertyOptional({ example: 34 })
  @IsInt()
  @IsOptional()
  taskId?: number;
}

export class UpdateInspectionDto {
  @ApiPropertyOptional({ example: "Green Valley Farm" })
  @IsString()
  @IsOptional()
  farmName?: string;

  @ApiPropertyOptional({ example: "1" })
  @IsString()
  @IsOptional()
  farmId?: string;

  @ApiPropertyOptional({ example: "2026-04-26" })
  @IsString()
  @IsOptional()
  inspectionDate?: string;

  @ApiPropertyOptional({ example: "John Inspector" })
  @IsString()
  @IsOptional()
  inspectorName?: string;

  @ApiPropertyOptional({ example: 85 })
  @IsNumber()
  @IsOptional()
  score?: number;

  @ApiPropertyOptional({ enum: InspectionStatus, example: "draft" })
  @IsEnum(InspectionStatus)
  @IsOptional()
  status?: InspectionStatus;

  @ApiPropertyOptional({ example: "Sunny, 28°C" })
  @IsString()
  @IsOptional()
  weather?: string;

  @ApiPropertyOptional({ example: "Soil Health" })
  @IsString()
  @IsOptional()
  inspectionType?: string;

  @ApiPropertyOptional({ example: ["Irrigation", "Pest Control"] })
  @IsArray()
  @IsOptional()
  complianceItems?: string[];

  @ApiPropertyOptional({ example: "Soil moisture is adequate" })
  @IsString()
  @IsOptional()
  observations?: string;

  @ApiPropertyOptional({ example: "Continue current irrigation schedule" })
  @IsString()
  @IsOptional()
  recommendations?: string;

  @ApiPropertyOptional({ example: "Yes" })
  @IsString()
  @IsOptional()
  followUpRequired?: string;

  @ApiPropertyOptional({ example: "2026-05-10" })
  @IsString()
  @IsOptional()
  followUpDate?: string;

  @ApiPropertyOptional({ example: "High" })
  @IsString()
  @IsOptional()
  priority?: string;
  @ApiPropertyOptional({ description: "Uploaded evidence photos" })
  @IsArray()
  @IsOptional()
  attachments?: any[];
}
