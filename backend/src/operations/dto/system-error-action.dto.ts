import { IsString, IsNotEmpty, IsOptional } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class AssignSystemErrorDto {
  @ApiProperty({ example: "Operations Admin" })
  @IsString()
  @IsNotEmpty()
  assignedTo: string;

  @ApiPropertyOptional({ example: "Assigning for investigation" })
  @IsOptional()
  @IsString()
  note?: string;
}

export class ResolveSystemErrorDto {
  @ApiProperty({ example: "Root cause identified: null pointer in crop service" })
  @IsString()
  @IsNotEmpty()
  resolutionNotes: string;

  @ApiPropertyOptional({ example: "Fixed by adding null check" })
  @IsOptional()
  @IsString()
  note?: string;
}

export class AddSystemErrorNoteDto {
  @ApiProperty({ example: "Investigating further, checking logs" })
  @IsString()
  @IsNotEmpty()
  note: string;
}
