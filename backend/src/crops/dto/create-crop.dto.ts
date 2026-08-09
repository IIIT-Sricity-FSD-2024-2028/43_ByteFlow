import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsEnum,
  IsOptional,
  Min,
  Max,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { CropStatus, CropSeason } from "../../common/enums/crop-status.enum";

export class CreateCropDto {
  @ApiProperty({ example: "Wheat" })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: "Wheat" })
  @IsString()
  @IsOptional()
  cropName?: string;

  @ApiPropertyOptional({ example: "HD-2967" })
  @IsString()
  @IsOptional()
  variety?: string;

  @ApiProperty({ example: 15 })
  @IsNumber()
  @Min(0)
  area: number;

  @ApiPropertyOptional({ example: "Field A" })
  @IsString()
  @IsOptional()
  field?: string;

  @ApiPropertyOptional({ example: "Field A" })
  @IsString()
  @IsOptional()
  fieldLocation?: string;

  @ApiProperty({ enum: CropSeason, example: CropSeason.RABI })
  @IsEnum(CropSeason)
  season: CropSeason;

  @ApiPropertyOptional({ example: "2025-11-15" })
  @IsString()
  @IsOptional()
  sowingDate?: string;

  @ApiPropertyOptional({ example: "2025-11-15" })
  @IsString()
  @IsOptional()
  plantingDate?: string;

  @ApiPropertyOptional({ example: "2026-04-20" })
  @IsString()
  @IsOptional()
  harvestDate?: string;

  @ApiPropertyOptional({ enum: CropStatus, example: CropStatus.GROWING })
  @IsEnum(CropStatus)
  @IsOptional()
  status?: CropStatus;

  @ApiPropertyOptional({ example: 85 })
  @IsNumber()
  @Min(0)
  @Max(100)
  @IsOptional()
  health?: number;

  @ApiPropertyOptional({ example: "Drip Irrigation" })
  @IsString()
  @IsOptional()
  irrigationType?: string;

  @ApiPropertyOptional({ example: "Loamy" })
  @IsString()
  @IsOptional()
  soilType?: string;

  @ApiPropertyOptional({ example: 50000 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  estimatedBudget?: number;

  @ApiPropertyOptional({ example: 45 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  expectedYield?: number;

  @ApiPropertyOptional({ example: "Some notes" })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsNumber()
  @Min(1)
  @IsOptional()
  createdBy?: number;

  @ApiPropertyOptional()
  @IsOptional()
  activities?: any[];
}
