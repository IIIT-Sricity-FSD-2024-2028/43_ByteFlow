import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  CERTIFICATION_TYPES,
  DEGREE_LEVELS,
  GOVERNMENT_ID_TYPES,
  INDIAN_STATES,
  MAX_EXPERIENCE_YEARS,
  MIN_GRADUATION_YEAR,
  VERIFICATION_DOCUMENT_TYPES,
} from "../verification.constants";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class PersonalDetailsDto {
  @ApiProperty({ example: "1992-04-18", description: "Date of birth (YYYY-MM-DD)" })
  @IsString()
  @Matches(DATE_ONLY, { message: "Date of birth must be YYYY-MM-DD." })
  dob: string;

  @ApiPropertyOptional({ example: "Female", enum: ["Female", "Male", "Other", "Prefer not to say"] })
  @IsOptional()
  @IsIn(["Female", "Male", "Other", "Prefer not to say"])
  gender?: string;
}

export class EducationDto {
  @ApiProperty({ enum: DEGREE_LEVELS, example: "UG" })
  @IsIn(DEGREE_LEVELS, { message: "Degree level must be UG, PG, PhD or Diploma." })
  degreeLevel: (typeof DEGREE_LEVELS)[number];

  @ApiProperty({ example: "B.Sc. (Hons.) Agriculture" })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  program: string;

  @ApiPropertyOptional({ example: "Agronomy" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  specialization?: string;

  @ApiPropertyOptional({ example: 12, description: "reference_institutions.id when picked from the list" })
  @IsOptional()
  @IsInt()
  @Min(1)
  institutionId?: number;

  @ApiPropertyOptional({ example: "Punjab Agricultural University" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  institutionName?: string;

  @ApiProperty({ example: "Punjab" })
  @IsIn(INDIAN_STATES as unknown as string[], { message: "Select a valid Indian state or union territory." })
  state: string;

  @ApiProperty({ example: 2018 })
  @IsInt()
  @Min(MIN_GRADUATION_YEAR)
  @Max(2100)
  graduationYear: number;
}

export class ExperienceDto {
  @ApiProperty({ example: 5 })
  @IsInt()
  @Min(0)
  @Max(MAX_EXPERIENCE_YEARS)
  years: number;

  @ApiPropertyOptional({ example: "AgriCorp Pvt Ltd" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  employer?: string;

  @ApiPropertyOptional({ example: "2019-06-01" })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: "Employment start date must be YYYY-MM-DD." })
  startDate?: string;

  @ApiPropertyOptional({ example: "Pest management, drip irrigation" })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  skills?: string;
}

export class CertificationDto {
  @ApiProperty({ enum: CERTIFICATION_TYPES, example: "CCA" })
  @IsIn(CERTIFICATION_TYPES)
  type: (typeof CERTIFICATION_TYPES)[number];

  @ApiPropertyOptional({ example: "Certified Crop Advisor (CCA)" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiProperty({ example: "American Society of Agronomy" })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  issuer: string;

  @ApiProperty({ example: "2021-03-15" })
  @IsString()
  @Matches(DATE_ONLY, { message: "Certification issue date must be YYYY-MM-DD." })
  issueDate: string;

  @ApiPropertyOptional({ example: "2026-03-14" })
  @IsOptional()
  @IsString()
  @Matches(DATE_ONLY, { message: "Certification expiry date must be YYYY-MM-DD." })
  expiryDate?: string;

  @ApiPropertyOptional({ example: "Nutrient and pest management certification." })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class IdentityDto {
  @ApiProperty({ enum: GOVERNMENT_ID_TYPES, example: "AADHAAR" })
  @IsIn(GOVERNMENT_ID_TYPES)
  governmentIdType: (typeof GOVERNMENT_ID_TYPES)[number];

  @ApiProperty({ example: "1234 5678 9012" })
  @IsString()
  @Length(4, 30)
  governmentIdNumber: string;
}

export class ConsentDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  accepted: boolean;

  @ApiProperty({ example: "2026-11" })
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  version: string;
}

export class SubmitVerificationDto {
  @ApiProperty({ type: PersonalDetailsDto })
  @ValidateNested()
  @Type(() => PersonalDetailsDto)
  personal: PersonalDetailsDto;

  @ApiProperty({ type: EducationDto })
  @ValidateNested()
  @Type(() => EducationDto)
  education: EducationDto;

  @ApiPropertyOptional({ type: ExperienceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExperienceDto)
  experience?: ExperienceDto;

  @ApiProperty({ type: [CertificationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CertificationDto)
  certifications: CertificationDto[];

  @ApiProperty({ type: IdentityDto })
  @ValidateNested()
  @Type(() => IdentityDto)
  identity: IdentityDto;

  @ApiProperty({ type: ConsentDto })
  @ValidateNested()
  @Type(() => ConsentDto)
  consent: ConsentDto;

  @ApiProperty({
    example: [101, 102, 103, 104, 105],
    description: "Ids returned by POST /verifications/uploads (already owned by the caller).",
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsInt({ each: true })
  documentIds: number[];

  @ApiPropertyOptional({ example: "3f4a9c2e-8b17-4c6d-9e02-1a2b3c4d5e6f" })
  @IsOptional()
  @IsString()
  @Length(8, 100)
  idempotencyKey?: string;
}

export class UploadVerificationDocumentDto {
  @ApiProperty({ enum: VERIFICATION_DOCUMENT_TYPES, example: "GOVERNMENT_ID" })
  @IsIn(VERIFICATION_DOCUMENT_TYPES)
  docType: (typeof VERIFICATION_DOCUMENT_TYPES)[number];

  @ApiPropertyOptional({ example: "live_camera", enum: ["live_camera", "file_upload"] })
  @IsOptional()
  @IsIn(["live_camera", "file_upload"])
  captureSource?: "live_camera" | "file_upload";

  @ApiPropertyOptional({
    example: '{"capturedAt":"2026-11-25T10:12:03.000Z","frames":1}',
    description: "Opaque capture metadata for live selfies.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  captureMeta?: string;
}

export class ProcessVerificationDto {
  @ApiProperty({ enum: ["APPROVED", "REJECTED", "REQUEST_INFO"] })
  @IsIn(["APPROVED", "REJECTED", "REQUEST_INFO"])
  action: "APPROVED" | "REJECTED" | "REQUEST_INFO";

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  infoRequestReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerNotes?: string;
}

export class ApproveVerificationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerNotes?: string;
}

/**
 * Body for the reject / request-info routes. The action is implied by the
 * route, so requiring `action` here made the documented payload (a reason)
 * fail validation for every caller, including the admin console.
 */
export class DecisionReasonDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  infoRequestReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewerNotes?: string;
}

export class DocumentReviewDto {
  @ApiProperty({ enum: ["VERIFIED", "REJECTED"] })
  @IsIn(["VERIFIED", "REJECTED"])
  decision: "VERIFIED" | "REJECTED";

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}

export class IdentityCheckDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  photoMatchesId: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class RejectSupervisorDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string;
}

export class SuspendVerificationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
