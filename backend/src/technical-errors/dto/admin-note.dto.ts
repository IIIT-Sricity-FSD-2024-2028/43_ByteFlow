import { IsString, IsNotEmpty, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class AdminNoteDto {
  @ApiProperty({ example: "Investigating root cause" })
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  note: string;

  @ApiProperty({ example: "Tech Admin" })
  @IsString()
  @IsNotEmpty()
  addedBy: string;
}
