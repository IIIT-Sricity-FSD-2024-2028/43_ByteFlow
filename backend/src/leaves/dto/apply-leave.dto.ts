import { IsString, IsNotEmpty, IsNumber, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class ApplyLeaveDto {
  @ApiProperty() @IsNumber() userId: number;
  @ApiProperty() @IsString() @IsNotEmpty() leaveType: string;
  @ApiProperty() @IsString() startDate: string;
  @ApiProperty() @IsString() endDate: string;
  @ApiProperty() @IsString() @MinLength(10) reason: string;
}
