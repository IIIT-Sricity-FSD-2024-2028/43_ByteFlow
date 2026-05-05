import { IsNumber, IsString } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateWageDto {
  @ApiProperty({ description: "User ID of the worker" })
  @IsNumber()
  userId: number;

  @ApiProperty({ description: "Month of the wage record" })
  @IsString()
  month: string;

  @ApiProperty({ description: "Hours worked by the worker" })
  @IsNumber()
  hoursWorked: number;

  @ApiProperty({ description: "Daily rate for the worker" })
  @IsNumber()
  dailyRate: number;
}
