import { IsEnum, IsNumber, IsOptional, IsString, Min } from "class-validator";
import {
  PenaltyPaymentStatus,
  PenaltyStatus,
} from "../entities/rating.enums";

export class ReviewPenaltyDto {
  @IsOptional()
  @IsEnum(PenaltyStatus)
  status?: PenaltyStatus;

  @IsOptional()
  @IsEnum(PenaltyPaymentStatus)
  paymentStatus?: PenaltyPaymentStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsString()
  note?: string;
}
