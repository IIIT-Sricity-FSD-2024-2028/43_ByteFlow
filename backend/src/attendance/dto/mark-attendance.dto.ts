import { IsNumber, IsOptional, IsString } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class MarkAttendanceDto {
  @ApiProperty({ example: 1 })
  @IsNumber()
  userId: number;

  @ApiPropertyOptional({ example: 6 })
  @IsNumber()
  @IsOptional()
  farmerId?: number;

  @ApiPropertyOptional({ example: "2026-04-26" })
  @IsString()
  @IsOptional()
  date?: string;
}
