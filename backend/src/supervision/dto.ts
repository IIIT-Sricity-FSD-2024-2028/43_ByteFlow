import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Length, MaxLength, Min } from 'class-validator';
import { PLAN_CODES } from './plans';

const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class TermsDto {
  @ApiPropertyOptional() @IsOptional() @Trim() @IsString() @MaxLength(1000) notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString({ strict: true }) startDate?: string;
}

export class RequestDto extends TermsDto {
  @ApiProperty() @IsInt() @Min(1) supervisorId: number;
  @ApiProperty() @IsIn(PLAN_CODES) planCode: string;
}

export class ReasonDto {
  @ApiPropertyOptional() @IsOptional() @Trim() @IsString() @MaxLength(1000) reason?: string;
}

export class ChangesDto {
  @ApiProperty() @Trim() @IsString() @Length(10, 1000, { message: 'Explain the change in 10 to 1000 characters' }) reason: string;
}

export class OutcomeDto {
  @ApiProperty() @IsIn(['success', 'failed', 'cancelled']) outcome: 'success' | 'failed' | 'cancelled';
}
