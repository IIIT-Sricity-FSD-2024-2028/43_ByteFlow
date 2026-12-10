import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { normalizePhone } from '../auth/auth.dto';
import { AREA_UNITS, INDIA, IRRIGATION_SOURCES, LANGUAGES, OWNERSHIP, SOIL_TYPES, STATES } from './options';

const collapse = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const blankToNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);
const INSIDE_INDIA = 'The farm location must be inside India';

export class BasicDto {
  @ApiProperty() @Transform(collapse) @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' }) @MaxLength(80)
  name: string;

  @ApiProperty()
  @Transform(({ value }) => (typeof value === 'string' ? normalizePhone(value) : value))
  @Matches(/^[0-9]{10,15}$/, { message: 'Please enter a valid phone number (10-15 digits)' })
  phone: string;

  @ApiProperty({ enum: LANGUAGES }) @IsIn(LANGUAGES, { message: 'Choose a language' })
  preferredLanguage: string = 'English';
}

export class AboutDto extends BasicDto {
  @ApiPropertyOptional({ description: 'Years' }) @IsOptional()
  @IsInt({ message: 'Experience must be a whole number of years' })
  @Min(0, { message: 'Experience cannot be negative' }) @Max(80, { message: 'Experience must be 80 years or less' })
  farmingExperience?: number | null;
}

export class FarmDto {
  @ApiPropertyOptional() @Transform(blankToNull) @IsOptional() @IsString() @MaxLength(100)
  farmName?: string | null;

  @ApiProperty()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Farm area must be a number with up to 2 decimals' })
  @Min(0.01, { message: 'Farm area must be greater than 0' })
  @Max(100000, { message: 'Farm area is too large' })
  farmArea: number;

  @ApiProperty({ enum: AREA_UNITS }) @IsIn(AREA_UNITS, { message: 'Choose an area unit' })
  farmAreaUnit: string;

  @ApiPropertyOptional({ enum: OWNERSHIP }) @Transform(blankToNull) @IsOptional() @IsIn(OWNERSHIP)
  ownership?: string | null;

  @ApiPropertyOptional({ enum: SOIL_TYPES }) @Transform(blankToNull) @IsOptional() @IsIn(SOIL_TYPES)
  soilType?: string | null;

  @ApiPropertyOptional({ enum: IRRIGATION_SOURCES }) @Transform(blankToNull) @IsOptional() @IsIn(IRRIGATION_SOURCES)
  irrigationSource?: string | null;

  @ApiPropertyOptional() @Transform(blankToNull) @IsOptional() @IsString() @MaxLength(60)
  farmingMethod?: string | null;

  @ApiPropertyOptional() @Transform(blankToNull) @IsOptional() @IsString() @MaxLength(200)
  pastCrops?: string | null;

  @ApiPropertyOptional() @Transform(blankToNull) @IsOptional() @IsString() @MaxLength(100)
  farmingSpend?: string | null;

  @ApiPropertyOptional() @Transform(blankToNull) @IsOptional() @IsString() @MaxLength(500)
  landProblem?: string | null;
}

export class LocationDto {
  @ApiProperty({ example: 19.9975 })
  @IsNumber({}, { message: 'Latitude must be a number' })
  @Min(INDIA.latitude[0], { message: INSIDE_INDIA }) @Max(INDIA.latitude[1], { message: INSIDE_INDIA })
  latitude: number;

  @ApiProperty({ example: 73.7898 })
  @IsNumber({}, { message: 'Longitude must be a number' })
  @Min(INDIA.longitude[0], { message: INSIDE_INDIA }) @Max(INDIA.longitude[1], { message: INSIDE_INDIA })
  longitude: number;

  @ApiProperty({ enum: ['GPS', 'MAP', 'MANUAL'] }) @IsIn(['GPS', 'MAP', 'MANUAL'])
  source: string;

  @ApiPropertyOptional() @Transform(blankToNull) @IsOptional() @IsString() @MaxLength(300)
  addressLine?: string | null;

  @ApiProperty() @Transform(collapse) @IsString() @IsNotEmpty({ message: 'Village or town is required' }) @MaxLength(120)
  villageTown: string;

  @ApiProperty() @Transform(collapse) @IsString() @IsNotEmpty({ message: 'District is required' }) @MaxLength(120)
  district: string;

  @ApiProperty({ enum: STATES }) @IsIn(STATES, { message: 'Choose a state' })
  state: string;

  @ApiProperty() @Matches(/^[1-9][0-9]{5}$/, { message: 'PIN code must be 6 digits and cannot start with 0' })
  pinCode: string;
}

export class PlaceSearchDto {
  @ApiProperty() @Transform(collapse) @IsString()
  @MinLength(3, { message: 'Type at least 3 characters' }) @MaxLength(120)
  query: string;
}

export class PointDto {
  @ApiProperty() @IsNumber() @Min(INDIA.latitude[0], { message: INSIDE_INDIA }) @Max(INDIA.latitude[1], { message: INSIDE_INDIA })
  latitude: number;

  @ApiProperty() @IsNumber() @Min(INDIA.longitude[0], { message: INSIDE_INDIA }) @Max(INDIA.longitude[1], { message: INSIDE_INDIA })
  longitude: number;
}
