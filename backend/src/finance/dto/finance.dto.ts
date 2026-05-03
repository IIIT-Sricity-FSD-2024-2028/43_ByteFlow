import {
  IsNumber,
  IsObject,
  IsOptional,
  IsArray,
  IsString,
} from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class CreateFinanceDto {
  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  revenue?: number;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  expenses?: {
    labour?: number;
    fertilizer?: number;
    equipment?: number;
    seeds?: number;
    water?: number;
    others?: number;
  };

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  expenseCategories?: string[];
}

export class UpdateFinanceDto {
  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  revenue?: number;

  @ApiPropertyOptional()
  @IsObject()
  @IsOptional()
  expenses?: {
    labour?: number;
    fertilizer?: number;
    equipment?: number;
    seeds?: number;
    water?: number;
    others?: number;
  };

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  expenseCategories?: string[];
}
