import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from "class-validator";
import { TaskStatus } from "../entities/task.entity";

export class TaskStartLocationDto {
  @ApiProperty({ minimum: -90, maximum: 90 })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({ minimum: -180, maximum: 180 })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  accuracy: number;
}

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

  @ApiPropertyOptional({ type: TaskStartLocationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TaskStartLocationDto)
  startLocation?: TaskStartLocationDto;
}
