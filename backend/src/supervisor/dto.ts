import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, Equals, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { CERTIFICATION_TYPES, CONSENT_VERSION, DEGREE_LEVELS, DOCUMENT_TYPES, GENDERS, ID_TYPES } from './rules';

const trimmed = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || undefined : value);
const Trim = () => Transform(trimmed);
const ENTRY_KEY = /^[A-Za-z0-9_-]{1,36}$/;

export class PersonalDto {
  @ApiProperty() @IsString() @IsNotEmpty({ message: 'Date of birth is required' }) dob: string;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsIn(GENDERS) gender?: string;
}
export class EducationDto {
  @ApiProperty() @IsIn(DEGREE_LEVELS, { message: 'Choose a degree level' }) degreeLevel: string;
  @ApiProperty() @Trim() @IsString({ message: 'Degree programme is required' }) @MinLength(2) @MaxLength(200) program: string;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(200) specialization?: string;
  @ApiProperty() @Trim() @IsString({ message: 'Institution is required' }) @MinLength(3, { message: 'Enter your institution (at least 3 characters)' }) @MaxLength(200) institutionName: string;
  @ApiProperty() @IsString() state: string;
  @ApiProperty() @IsInt({ message: 'Graduation year is required' }) @Min(1950) @Max(2100) graduationYear: number;
}
export class ExperienceDto {
  @ApiProperty() @IsInt({ message: 'Experience must be a whole number' }) @Min(0) @Max(50, { message: 'Experience must be 50 years or less' }) years: number;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(200) employer?: string;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() startDate?: string;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(300) skills?: string;
}
export class QualificationsDto {
  @ApiProperty() @ValidateNested() @Type(() => PersonalDto) personal: PersonalDto;
  @ApiProperty() @ValidateNested() @Type(() => EducationDto) education: EducationDto;
  @ApiProperty() @ValidateNested() @Type(() => ExperienceDto) experience: ExperienceDto;
}
export class CertificationDto {
  @ApiProperty() @Matches(ENTRY_KEY, { message: 'Invalid certification reference' }) id: string;
  @ApiProperty() @IsIn(CERTIFICATION_TYPES) type: string;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(200) name?: string;
  @ApiProperty() @Trim() @IsString({ message: 'Issuing authority is required' }) @MinLength(2) @MaxLength(200) issuer: string;
  @ApiProperty() @IsString() @IsNotEmpty({ message: 'Issue date is required' }) issueDate: string;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() expiryDate?: string;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(500) description?: string;
}
export class CertificationsDto {
  @ApiProperty({ type: [CertificationDto] }) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(5) @ArrayUnique((c: CertificationDto) => c.id) @ValidateNested({ each: true }) @Type(() => CertificationDto)
  certifications: CertificationDto[];
}
export class IdentityDto {
  @ApiProperty() @IsIn(ID_TYPES, { message: 'Choose a government ID type' }) governmentIdType: string;
  @ApiProperty() @IsString() @Length(4, 30, { message: 'Enter your ID number' }) governmentIdNumber: string;
}
export class SubmitDto {
  @ApiProperty() @IsBoolean() @Equals(true, { message: 'Accept the declaration to submit' }) accepted: boolean;
  @ApiProperty() @Equals(CONSENT_VERSION, { message: 'The declaration has changed. Reload and read it again.' }) version: string;
}
export class UploadDto {
  @ApiProperty() @IsIn(DOCUMENT_TYPES) docType: string;
  @ApiPropertyOptional() @IsOptional() @IsIn(['live_camera', 'file_upload']) captureSource?: string;
  // The certification entry for a certificate, or the ID type for a government ID.
  @ApiPropertyOptional() @IsOptional() @Matches(ENTRY_KEY) entryKey?: string;
}

export class NotesDto {
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
export class ReasonDto {
  @ApiProperty() @Trim() @IsString({ message: 'Give a reason' }) @MinLength(5, { message: 'Give a reason the applicant can act on' }) @MaxLength(2000) reason: string;
}
export class DocumentReviewDto {
  @ApiProperty() @IsIn(['VERIFIED', 'REJECTED']) decision: 'VERIFIED' | 'REJECTED';
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(1000) reason?: string;
}
export class IdentityCheckDto {
  @ApiProperty() @IsBoolean() photoMatchesId: boolean;
  @ApiPropertyOptional() @Trim() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}
