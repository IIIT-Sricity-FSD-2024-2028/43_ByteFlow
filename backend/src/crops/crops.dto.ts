import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { AREA_UNITS, IRRIGATION_SOURCES, SOIL_TYPES } from '../farmer/options';
import { HAZARD_TYPES } from './weather/farm-weather.types';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const DATE = { strict: true };
const date = { message: 'Enter a valid date' };

export class PlotDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Give the plot a name' }) @MaxLength(80) name: string;
  @IsNumber({}, { message: 'Enter the area' }) @Min(0.01, { message: 'Enter an area above 0' }) @Max(100000) area: number;
  @IsIn(AREA_UNITS) areaUnit: string;
  @IsOptional() @ValidateIf((_, v) => v !== '') @IsIn(SOIL_TYPES) soilType?: string;
  @IsOptional() @ValidateIf((_, v) => v !== '') @IsIn(IRRIGATION_SOURCES) irrigation?: string;
}

const Reading = (max: number) => (target: object, key: string) => {
  IsOptional()(target, key); IsNumber()(target, key); Min(0)(target, key); Max(max)(target, key);
};
export class SoilTestDto {
  @IsDateString(DATE, date) testedOn: string;
  @IsOptional() @Trim() @IsString() @MaxLength(120) lab?: string;
  @Reading(14) ph?: number;
  @Reading(100) organicCarbon?: number;
  @Reading(5000) nitrogen?: number;
  @Reading(2000) phosphorus?: number;
  @Reading(5000) potassium?: number;
}

export class RecommendDto {
  @IsOptional() @IsInt() plotId?: number;
  @IsOptional() @IsDateString(DATE, date) sowingDate?: string;
  @IsOptional() @IsNumber() @Min(0.01) area?: number;
  @IsOptional() @IsNumber() @Min(0) budget?: number;
}
export class AssessDto extends RecommendDto {
  @IsString() @IsNotEmpty({ message: 'Choose a crop' }) cropId: string;
  @IsOptional() @IsString() @MaxLength(30) season?: string;
  @IsOptional() @IsInt() planId?: number;
}
export class PlanDto extends AssessDto {
  @IsOptional() @Trim() @IsString() @MaxLength(120) variety?: string;
  @IsOptional() @IsObject() overrides?: Record<string, string>;
  @IsOptional() @IsBoolean() submit?: boolean;
}

export class ActionDto {
  @IsOptional() @Trim() @IsString() @MaxLength(2000) message?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(60) activityIds?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(60) activities?: Record<string, unknown>[];
  @IsOptional() @IsObject() overrides?: Record<string, string>;
}
export class ProgressDto {
  @IsOptional() @IsBoolean() done?: boolean;
  @IsOptional() @IsDateString(DATE, date) actualStart?: string;
  @IsOptional() @IsDateString(DATE, date) actualEnd?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(1e9) actualCost?: number;
  @IsOptional() @Trim() @IsString() @MaxLength(500) note?: string;
}
export class CompleteDto {
  @IsOptional() @IsDateString(DATE, date) actualSowingDate?: string;
  @IsDateString(DATE, { message: 'Enter the harvest date' }) harvestDate: string;
  @IsOptional() @IsNumber() @Min(0) @Max(1e9) actualYield?: number;
  @IsOptional() @IsIn(['quintal', 'kg', 'tonne']) yieldUnit?: string;
}
export class WarningDto {
  @IsIn(HAZARD_TYPES) hazardType: string;
  @IsIn(['low', 'medium', 'high']) severity: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(140) title: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(1000) message: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(168) validHours: number;
}
