import { PartialType } from "@nestjs/swagger";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional } from "class-validator";
import { CreateCropDto } from "./create-crop.dto";

export class UpdateCropDto extends PartialType(CreateCropDto) {
  @ApiPropertyOptional({ description: "Crop activity timeline" })
  @IsOptional()
  timeline?: any[];
}
