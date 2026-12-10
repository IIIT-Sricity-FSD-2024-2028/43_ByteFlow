import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsNotEmpty, IsNumber, IsObject, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

export const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const date = { message: 'Enter a valid date' };
const IsDay = () => IsDateString({ strict: true }, date);
const Money = (min = 0, max = 100000000) => (target: object, key: string) => {
  IsNumber({ maxDecimalPlaces: 2 }, { message: 'Enter an amount with at most 2 decimals' })(target, key);
  Min(min, { message: `Enter at least ${min}` })(target, key); Max(max, { message: `Enter at most ${max}` })(target, key);
};

export const ISSUE_CATEGORIES = ['crop', 'equipment', 'infrastructure', 'water', 'resources', 'other'];
export const ITEM_TYPES = ['seeds', 'fertilizer', 'pesticide', 'equipment', 'water', 'fuel', 'other'];
export const LEAVE_TYPES = ['sick', 'casual', 'annual', 'emergency'];
export const EXPENSE_CATEGORIES = ['labour', 'seeds', 'fertilizer', 'equipment', 'water', 'others'];
export const INCOME_CATEGORIES = ['crop sale', 'other income'];

export class InviteDto {
  @IsOptional() @IsInt() workerId?: number;
  /** The worker's email or phone number, when not picked from search. */
  @IsOptional() @Trim() @IsString() @MaxLength(120) identifier?: string;
  @Money(1, 100000) dailyWage: number;
  @IsOptional() @Trim() @IsString() @MaxLength(500) message?: string;
}
export class ApplyDto {
  @IsInt() farmerId: number;
  @IsOptional() @Trim() @IsString() @MaxLength(500) message?: string;
}
export class RespondDto {
  @IsIn(['accept', 'reject']) decision: 'accept' | 'reject';
  @IsOptional() @Money(1, 100000) dailyWage?: number;
  @IsOptional() @Trim() @IsString() @MaxLength(500) reason?: string;
}
export class ReasonDto { @IsOptional() @Trim() @IsString() @MaxLength(500) reason?: string; }
export class WageRateDto { @Money(1, 100000) dailyWage: number; }

export class PointDto {
  @IsNumber() @Min(-90) @Max(90) latitude: number;
  @IsNumber() @Min(-180) @Max(180) longitude: number;
  @IsInt() @Min(25, { message: 'Radius must be at least 25 metres' }) @Max(5000, { message: 'Radius must be at most 5000 metres' }) radiusMeters: number;
}
export class Position {
  @IsNumber() @Min(-90) @Max(90) latitude: number;
  @IsNumber() @Min(-180) @Max(180) longitude: number;
  @IsOptional() @IsNumber() @Min(0) accuracy?: number;
}
export class CheckInDto {
  @IsOptional() @ValidateNested() @Type(() => Position) location?: Position;
  @IsOptional() @IsIn(['permission_denied', 'timeout', 'unavailable']) locationError?: string;
}
export class DecisionDto {
  @IsIn(['approve', 'reject']) decision: 'approve' | 'reject';
}
export class LeaveDto {
  @IsIn(LEAVE_TYPES) type: string;
  @IsDay() startDate: string;
  @IsDay() endDate: string;
  @Trim() @IsString() @MinLength(10, { message: 'Explain in at least 10 characters' }) @MaxLength(500) reason: string;
}

export class TaskDto {
  @IsInt() planId: number;
  @IsString() @IsNotEmpty() @MaxLength(60) activityId: string;
  @Trim() @IsString() @MinLength(3, { message: 'Give the task a title' }) @MaxLength(120) title: string;
  @IsOptional() @Trim() @IsString() @MaxLength(2000) description?: string;
  @IsIn(['low', 'medium', 'high']) priority: string;
  @IsDay() deadline: string;
  @Money(0.25, 500) estimatedHours: number;
  @IsOptional() @Trim() @IsString() @MaxLength(200) location?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(200) equipment?: string;
  @IsIn(['direct', 'open']) mode: 'direct' | 'open';
  @IsOptional() @IsArray() @ArrayMaxSize(20) @ArrayUnique() @IsInt({ each: true }) workerIds?: number[];
  @IsOptional() @Money(0, 5000) tip?: number;
}
export class AssignDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @ArrayUnique() @IsInt({ each: true }) workerIds: number[]; }
export class TipDto { @Money(0, 5000) tip: number; }
export class AnswerDto { @IsBoolean() accept: boolean; }
export class StartDto { @ValidateNested() @Type(() => Position) @IsNotEmpty({ message: 'Location access is required to record where this task starts.' }) location: Position; }
export class ProgressDto {
  @IsInt() @Min(0) @Max(100) progress: number;
  @IsOptional() @IsBoolean() submit?: boolean;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) note?: string;
}
export class ReviewDto {
  @IsIn(['approve', 'send-back']) decision: 'approve' | 'send-back';
  @IsOptional() @Trim() @IsString() @MaxLength(1000) note?: string;
}

export class IssueDto {
  @IsIn(ISSUE_CATEGORIES) category: string;
  @IsIn(['low', 'medium', 'high']) priority: string;
  @Trim() @IsString() @MinLength(3, { message: 'Give the issue a title' }) @MaxLength(120) title: string;
  @Trim() @IsString() @MinLength(10, { message: 'Describe the problem in at least 10 characters' }) @MaxLength(2000) description: string;
  @IsOptional() @Trim() @IsString() @MaxLength(200) location?: string;
  @IsOptional() @IsInt() taskId?: number;
}
export class NoteDto { @IsOptional() @Trim() @IsString() @MaxLength(1000) note?: string; }

export class ItemDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Name the item' }) @MaxLength(120) name: string;
  @IsIn(ITEM_TYPES) type: string;
  @Trim() @IsString() @IsNotEmpty({ message: 'Enter the unit' }) @MaxLength(20) unit: string;
  @IsOptional() @Money(0) quantity?: number;
  @Money(0) threshold: number;
  @IsOptional() @Trim() @IsString() @MaxLength(120) location?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsObject() details?: Record<string, string>;
}
export class MovementDto {
  @IsIn(['add', 'use', 'correct']) kind: 'add' | 'use' | 'correct';
  /** Added or used amount; for a correction, the counted quantity. */
  @Money(0) quantity: number;
  @IsOptional() @Money(0) cost?: number;
  @IsOptional() @IsDay() date?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(500) note?: string;
  @IsOptional() @IsInt() taskId?: number;
  @IsOptional() @IsInt() planId?: number;
}

export class VisitDto {
  @IsIn(['inspection', 'overview']) type: string;
  @IsDay() preferredDate: string;
  @IsOptional() @Trim() @IsString() @MaxLength(2000) message?: string;
}
export class VisitAnswerDto {
  @IsIn(['accept', 'reject']) decision: 'accept' | 'reject';
  @IsOptional() @IsDay() scheduledDate?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) note?: string;
}
export class ReportDto {
  @IsOptional() @IsInt() requestId?: number;
  @IsOptional() @IsInt() farmerId?: number;
  @IsDay() inspectionDate: string;
  @Trim() @IsString() @IsNotEmpty() @MaxLength(40) type: string;
  @IsInt() @Min(0) @Max(100) score: number;
  @IsOptional() @Trim() @IsString() @MaxLength(4000) observations?: string;
  @IsOptional() @Trim() @IsString() @MaxLength(4000) recommendations?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(100, { each: true }) compliance?: string[];
  @IsOptional() @IsDay() followUpDate?: string;
  @IsOptional() @IsIn(['low', 'medium', 'high']) priority?: string;
  @IsBoolean() submit: boolean;
}

export class Adjustment {
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(-100000) @Max(100000) amount: number;
  @Trim() @IsString() @MinLength(3, { message: 'Say why the wage is adjusted' }) @MaxLength(200) reason: string;
}
export class WagePreviewDto {
  @IsInt() employmentId: number;
  @IsOptional() @IsDay() from?: string;
  @IsOptional() @IsDay() to?: string;
}
export class WageCreateDto extends WagePreviewDto {
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => Adjustment) adjustments?: Adjustment[];
  @IsOptional() @Trim() @IsString() @MaxLength(500) notes?: string;
}
export class WagePayDto {
  @IsIn(['cash', 'bank transfer', 'UPI', 'cheque']) method: string;
  @IsOptional() @Trim() @IsString() @MaxLength(80) reference?: string;
  @IsOptional() @Money(0) paidAmount?: number;
  @IsOptional() @Trim() @IsString() @MaxLength(500) notes?: string;
}

export class WageRuleDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Name the state' }) @MaxLength(80) state: string;
  @IsDay() effectiveFrom: string;
  @IsOptional() @Money(1, 100000) minimumDailyWage?: number;
  @IsOptional() @Money(1, 12) dailyHours?: number;
  @IsOptional() @Money(1, 84) weeklyHours?: number;
  @IsOptional() @Money(1, 4) overtimeMultiplier?: number;
  @Trim() @IsString() @MinLength(10, { message: 'Cite the official notification or Act this comes from' }) @MaxLength(300) source: string;
}

export class EntryDto {
  @IsIn(['income', 'expense']) kind: 'income' | 'expense';
  @Trim() @IsString() @IsNotEmpty({ message: 'Choose a category' }) @MaxLength(40) category: string;
  @Money(0.01) amount: number;
  @IsDay() date: string;
  @IsOptional() @Trim() @IsString() @MaxLength(300) description?: string;
  @IsOptional() @IsInt() planId?: number;
}
