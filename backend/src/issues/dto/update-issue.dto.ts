import { PartialType } from "@nestjs/swagger";
import { CreateIssueDto } from "./create-issue.dto";
import { IsOptional, IsNumber, IsEnum, IsString } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { IssueStatus } from "../../common/enums/issue-status.enum";

export class UpdateIssueDto extends PartialType(CreateIssueDto) {
  @ApiPropertyOptional({ enum: IssueStatus })
  @IsOptional()
  @IsEnum(IssueStatus)
  status?: IssueStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  assigneeId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  resolutionNotes?: string;
}
