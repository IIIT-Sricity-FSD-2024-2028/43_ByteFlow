import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  MinLength,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IssueCategory,
  IssuePriority,
} from "../../common/enums/issue-status.enum";

export class CreateIssueDto {
  @ApiProperty() @IsString() @IsNotEmpty() title: string;
  @ApiProperty() @IsString() @MinLength(20) description: string;
  @ApiProperty({ enum: IssueCategory })
  @IsEnum(IssueCategory)
  category: IssueCategory;
  @ApiProperty({ enum: IssuePriority })
  @IsEnum(IssuePriority)
  priority: IssuePriority;
  @ApiPropertyOptional() @IsString() @IsOptional() location?: string;
}
