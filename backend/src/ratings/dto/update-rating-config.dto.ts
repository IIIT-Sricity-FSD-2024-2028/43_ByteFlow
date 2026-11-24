import {
  IsBoolean,
  IsNumber,
  IsObject,
  IsOptional,
  Min,
} from "class-validator";

export class UpdateRatingConfigDto {
  @IsOptional()
  @IsNumber()
  initialRating?: number;

  @IsOptional()
  @IsNumber()
  minRating?: number;

  @IsOptional()
  @IsNumber()
  maxRating?: number;

  @IsOptional()
  @IsNumber()
  warningThreshold?: number;

  @IsOptional()
  @IsNumber()
  severeThreshold?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  supervisorPenaltyAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  farmerPenaltyAmount?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  workerPenaltyAmount?: number;

  @IsOptional()
  @IsBoolean()
  penaltyEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  recentWeight?: number;

  @IsOptional()
  @IsObject()
  notificationTemplates?: any;

  @IsOptional()
  @IsObject()
  parameterDefinitions?: any;
}
