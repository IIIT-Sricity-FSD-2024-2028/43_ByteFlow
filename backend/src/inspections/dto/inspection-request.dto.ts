import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, IsNumber } from "class-validator";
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
  message?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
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
