import {
  IsNumber,
  IsString,
  IsDateString,
  IsOptional,
  Min,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateWorkerPaymentDto {
  @ApiProperty({ description: "Worker ID" })
  @IsNumber()
  workerId: number;

  @ApiPropertyOptional({ description: "Payment period start date (YYYY-MM-DD); defaults to unpaid attendance" })
  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @ApiPropertyOptional({ description: "Payment period end date (YYYY-MM-DD); defaults to unpaid attendance" })
  @IsOptional()
  @IsDateString()
  periodEnd?: string;

  @ApiPropertyOptional({
    description:
      "Override wage rate (optional, uses worker's configured rate if not provided)",
  })
  @IsNumber()
  @IsOptional()
  @Min(0)
  overrideWageRate?: number;

  @ApiPropertyOptional({ description: "Override eligible days (optional)" })
  @IsNumber()
  @IsOptional()
  @Min(0)
  overrideEligibleDays?: number;

  @ApiPropertyOptional({ description: "Notes for the payment" })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class CalculatePaymentDto {
  @ApiProperty({ description: "Worker ID" })
  @IsNumber()
  workerId: number;

  @ApiPropertyOptional({ description: "Optional payment period start date; defaults to unpaid attendance" })
  @IsOptional()
  @IsDateString()
  periodStart?: string;

  @ApiPropertyOptional({ description: "Optional payment period end date; defaults to unpaid attendance" })
  @IsOptional()
  @IsDateString()
  periodEnd?: string;
}

export class ConfirmPaymentDto {
  @ApiPropertyOptional({ description: "Payment method" })
  @IsString()
  @IsOptional()
  paymentMethod?: string;

  @ApiPropertyOptional({ description: "Transaction reference" })
  @IsString()
  @IsOptional()
  transactionRef?: string;

  @ApiPropertyOptional({
    description: "Actual amount paid (if different from calculated)",
  })
  @IsNumber()
  @IsOptional()
  @Min(0)
  actualAmount?: number;

  @ApiPropertyOptional({ description: "Notes" })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class WorkerPaymentFilterDto {
  @ApiPropertyOptional({ description: "Filter by worker ID" })
  @IsNumber()
  @IsOptional()
  workerId?: number;

  @ApiPropertyOptional({ description: "Filter by status" })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: "Filter from date (YYYY-MM-DD)" })
  @IsDateString()
  @IsOptional()
  fromDate?: string;

  @ApiPropertyOptional({ description: "Filter to date (YYYY-MM-DD)" })
  @IsDateString()
  @IsOptional()
  toDate?: string;
}
