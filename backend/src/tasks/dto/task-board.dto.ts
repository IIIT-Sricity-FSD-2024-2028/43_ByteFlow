import { ApiProperty } from "@nestjs/swagger";
import { IsNumber, Max, Min } from "class-validator";
import { MAX_TASK_TIP } from "../entities/task-tip.entity";

export class TaskTipDto {
  @ApiProperty({ minimum: 0, maximum: MAX_TASK_TIP, description: "Tip in rupees; 0 removes the tip" })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: "Tip must be a number with at most 2 decimals." })
  @Min(0, { message: "Tip cannot be less than ₹0." })
  @Max(MAX_TASK_TIP, { message: `Tip cannot be more than ₹${MAX_TASK_TIP}.` })
  amount: number;
}
