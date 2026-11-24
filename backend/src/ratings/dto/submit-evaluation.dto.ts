import { IsEnum, IsInt, IsObject, IsOptional, Min } from "class-validator";
import { RatingEvaluationType } from "../entities/rating.enums";

export class SubmitEvaluationDto {
  @IsEnum(RatingEvaluationType)
  evaluationType: RatingEvaluationType;

  @IsOptional()
  @IsInt()
  @Min(1)
  inspectionId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  taskId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  evaluatedUserId?: number;

  /** Map of parameter key -> integer score (1..10). */
  @IsObject()
  scores: Record<string, number>;
}
