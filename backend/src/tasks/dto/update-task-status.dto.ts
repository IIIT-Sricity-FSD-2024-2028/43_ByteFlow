import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsNumber, IsOptional, Max, Min } from "class-validator";
import { TaskStatus } from "../entities/task.entity";

/**
 * Body for PATCH /tasks/:id/status.
 *
 * Previously the controller typed the body inline, so the global ValidationPipe
 * had no metadata to enforce: any string was persisted as a task status. The
 * enum check keeps the status domain closed (the task table has no CHECK
 * constraint), and `progress` stays optional for the worker progress slider.
 */
export class UpdateTaskStatusDto {
  @ApiProperty({ enum: TaskStatus })
  @IsEnum(TaskStatus)
  status: TaskStatus;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  progress?: number;
}
