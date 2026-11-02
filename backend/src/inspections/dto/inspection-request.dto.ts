import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsOptional,
  IsString,
  IsNumber,
  Matches,
  MaxLength,
} from "class-validator";
import {
  RequestType,
  RequestStatus,
} from "../entities/inspection-request.entity";

export class CreateInspectionRequestDto {
  @ApiProperty({ enum: RequestType })
  @IsEnum(RequestType)
  requestType: RequestType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: "message must be at most 2000 characters" })
  message?: string;

  @ApiPropertyOptional({ example: "2026-04-26" })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: "preferredDate must use the YYYY-MM-DD format",
  })
  preferredDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  farmName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  farmId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  farmerId?: number | string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  farmerName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  createdAt?: string | Date;
}

export class UpdateInspectionRequestDto {
  @ApiPropertyOptional({ enum: RequestStatus })
  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  responseNote?: string;

  @ApiPropertyOptional()
  @IsOptional()
  respondedBy?: number;

  @ApiPropertyOptional()
  @IsOptional()
  respondedAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  supervisorId?: number;
}
