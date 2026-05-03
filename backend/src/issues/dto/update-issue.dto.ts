import { PartialType } from "@nestjs/swagger";
import { CreateIssueDto } from "./create-issue.dto";
import { IsOptional, IsNumber } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class UpdateIssueDto extends PartialType(CreateIssueDto) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  assigneeId?: number;
}
