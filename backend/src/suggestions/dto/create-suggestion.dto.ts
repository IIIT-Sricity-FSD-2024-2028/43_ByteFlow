import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsString, IsNotEmpty, IsOptional, IsNumber } from "class-validator";
import { SuggestionStatus } from "../entities/suggestion.entity";

export class CreateSuggestionDto {
  @ApiProperty({ example: "Improve irrigation schedule" })
  @IsString()
  @IsNotEmpty()
  message: string;

  @ApiPropertyOptional({ example: "Irrigation Tip" })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiProperty({ example: 3 })
  @IsNumber()
  farmerId: number;
}

export class UpdateSuggestionDto {
  @ApiPropertyOptional({ example: "Updated crop report" })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiPropertyOptional({ example: "Supervisor crop report and next-season plan" })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiPropertyOptional({ enum: SuggestionStatus, example: "addressed" })
  @IsOptional()
  status?: SuggestionStatus;

  @ApiPropertyOptional({ example: "Implemented the suggestion" })
  @IsOptional()
  @IsString()
  responseNote?: string;

  @ApiPropertyOptional()
  @IsOptional()
  respondedBy?: number;

  @ApiPropertyOptional()
  @IsOptional()
  respondedAt?: string;
}
