import { IsEnum, IsOptional, IsString } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  SystemErrorStatus,
} from "../entities/system-error.entity";

export class UpdateSystemErrorStatusDto {
  @ApiPropertyOptional({ enum: ["Open", "Investigating", "In Progress", "Resolved", "Closed"] })
  @IsEnum(["Open", "Investigating", "In Progress", "Resolved", "Closed"] as const)
  status: SystemErrorStatus;

  @ApiPropertyOptional({ example: "Root cause identified and fixed" })
  @IsOptional()
  @IsString()
  note?: string;
}
