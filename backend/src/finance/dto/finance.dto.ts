import { IsNumber, IsObject, IsOptional, IsArray, IsString } from 'class-validator';

export class CreateFinanceDto {
  @IsNumber()
  @IsOptional()
  revenue?: number;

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

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  expenseCategories?: string[];
}

export class UpdateFinanceDto {
  @IsNumber()
  @IsOptional()
  revenue?: number;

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

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  expenseCategories?: string[];
}