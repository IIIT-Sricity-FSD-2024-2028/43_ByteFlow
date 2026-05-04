import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsEnum,
  IsOptional,
  Min,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { ResourceType } from "../../common/enums/resource-type.enum";

export class CreateResourceDto {
  @ApiProperty({ example: "Wheat Seeds" })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ enum: ResourceType, example: ResourceType.SEEDS })
  @IsEnum(ResourceType)
  @IsNotEmpty()
  type: ResourceType;

  @ApiProperty({ example: 500 })
  @IsNumber()
  @Min(0)
  quantity: number;

  @ApiProperty({ example: "kg" })
  @IsString()
  @IsNotEmpty()
  unit: string;

  @ApiProperty({ example: 100 })
  @IsNumber()
  @Min(0)
  threshold: number;

  @ApiPropertyOptional({ example: "Storage A" })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ example: "Good quality seeds" })
  @IsString()
  @IsOptional()
  notes?: string;

  @ApiPropertyOptional({ example: "Coragen" })
  @IsString()
  @IsOptional()
  brand?: string;

  @ApiPropertyOptional({ example: "Stem borer, Leaf folder" })
  @IsString()
  @IsOptional()
  targetPests?: string;

  @ApiPropertyOptional({ example: "Rice, Cotton, Vegetables" })
  @IsString()
  @IsOptional()
  suitableCrops?: string;

  @ApiPropertyOptional({ example: "Contact & Systemic" })
  @IsString()
  @IsOptional()
  modeOfAction?: string;

  @ApiPropertyOptional({ example: "60 ml/acre" })
  @IsString()
  @IsOptional()
  dosage?: string;

  @ApiPropertyOptional({ example: "3 days" })
  @IsString()
  @IsOptional()
  preHarvestInterval?: string;

  @ApiPropertyOptional({ example: "15-20 days" })
  @IsString()
  @IsOptional()
  residualEffect?: string;

  @ApiPropertyOptional({ example: "46% N" })
  @IsString()
  @IsOptional()
  nutrientContent?: string;

  @ApiPropertyOptional({ example: "Broadcasting, Top dressing" })
  @IsString()
  @IsOptional()
  applicationMethod?: string;

  @ApiPropertyOptional({ example: "Split application - Basal + Top dressing" })
  @IsString()
  @IsOptional()
  timing?: string;

  @ApiPropertyOptional({ example: "Vegetative growth" })
  @IsString()
  @IsOptional()
  cropsStage?: string;

  @ApiPropertyOptional({ example: 95 })
  @IsNumber()
  @IsOptional()
  effectiveness?: number;

  @ApiPropertyOptional({ example: "good" })
  @IsString()
  @IsOptional()
  status?: string;
}
