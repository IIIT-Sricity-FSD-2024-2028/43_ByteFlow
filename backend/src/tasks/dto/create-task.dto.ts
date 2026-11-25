import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  IsNumber,
  IsArray,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { TaskStatus, TaskPriority } from "../../common/enums/task-status.enum";

export class CreateTaskDto {
  @ApiPropertyOptional({ example: "Plow Field A" })
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ example: "Plow Field A" })
  @IsString()
  @IsOptional()
  taskName?: string;

  @ApiPropertyOptional({ example: "Plow the entire field" })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: "Short description" })
  @IsString()
  @IsOptional()
  shortDesc?: string;

  @ApiPropertyOptional({ example: "Detailed description" })
  @IsString()
  @IsOptional()
  detailedDescription?: string;

  @ApiPropertyOptional({ enum: TaskStatus, example: TaskStatus.PENDING })
  @IsEnum(TaskStatus)
  @IsOptional()
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: TaskPriority, example: TaskPriority.HIGH })
  @IsEnum(TaskPriority)
  @IsOptional()
  priority: TaskPriority;

  @ApiPropertyOptional({ example: "2024-12-31" })
  @IsString()
  @IsOptional()
  deadline?: string;

  @ApiPropertyOptional({ example: "2024-12-31" })
  @IsString()
  @IsOptional()
  dueDate?: string;

  @ApiPropertyOptional({ example: "18:00" })
  @IsString()
  @IsOptional()
  deadlineTime?: string;

  @ApiPropertyOptional({ example: "Field A" })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ example: "Field A" })
  @IsString()
  @IsOptional()
  field?: string;

  @ApiPropertyOptional({ example: "10 acres" })
  @IsString()
  @IsOptional()
  fieldSize?: string;

  @ApiPropertyOptional({ example: "5 km" })
  @IsString()
  @IsOptional()
  distance?: string;

  @ApiPropertyOptional({ example: "4 hours" })
  @IsString()
  @IsOptional()
  duration?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsNumber()
  @IsOptional()
  workerId?: number;

  @ApiPropertyOptional({ example: 3 })
  @IsNumber()
  @IsOptional()
  cropId?: number;

  @ApiPropertyOptional({
    example: "land-prep",
    description:
      "Activity id from the accepted crop-plan timeline. Required for farmer-created tasks together with cropId.",
  })
  @IsString()
  @IsOptional()
  planActivityId?: string;

  @ApiPropertyOptional({ example: 4 })
  @IsNumber()
  @IsOptional()
  assignedTo?: number;

  @ApiPropertyOptional({ example: 2 })
  @IsNumber()
  @IsOptional()
  currentWorkers?: number;

  @ApiPropertyOptional({ example: 4 })
  @IsNumber()
  @IsOptional()
  totalWorkers?: number;

  @ApiPropertyOptional({ example: ["tractor", "plow"] })
  @IsArray()
  @IsOptional()
  equipment?: string[];

  @ApiPropertyOptional({ example: [1, 2, 3] })
  @IsArray()
  @IsOptional()
  assignedWorkers?: number[];

  @ApiPropertyOptional({ example: 1 })
  @IsNumber()
  @IsOptional()
  inspectionRequestId?: number;
}
