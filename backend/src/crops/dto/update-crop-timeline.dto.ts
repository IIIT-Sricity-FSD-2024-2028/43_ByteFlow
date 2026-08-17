import { IsArray, IsOptional, IsString } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class UpdateCropTimelineDto {
  @ApiPropertyOptional({ type: "array", items: { type: "object" } })
  @IsOptional()
  @IsArray()
  timeline?: any[];

  @ApiPropertyOptional({ example: "pending", description: "Timeline status" })
  @IsOptional()
  @IsString()
  timelineStatus?: string;
}
