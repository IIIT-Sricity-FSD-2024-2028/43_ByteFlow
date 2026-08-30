import { IsEnum, IsOptional, IsString } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { ErrorStatus } from "../entities/technical-error.entity";

export class UpdateErrorStatusDto {
  @ApiPropertyOptional({ enum: ["OPEN", "RESOLVED"] })
  @IsEnum(["OPEN", "RESOLVED"] as const)
  status: ErrorStatus;

  @ApiPropertyOptional({ example: "Root cause identified and fixed" })
  @IsOptional()
  @IsString()
  resolutionNote?: string;
}
