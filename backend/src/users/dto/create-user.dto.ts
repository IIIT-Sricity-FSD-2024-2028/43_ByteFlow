import {
  IsString,
  IsNotEmpty,
  MinLength,
  IsEmail,
  IsEnum,
  IsOptional,
  IsNumber,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { UserRole } from "../../common/enums/role.enum";

export class CreateUserDto {
  @ApiPropertyOptional({ example: "John Doe" })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: "John" })
  @IsString()
  @IsOptional()
  firstName?: string;

  @ApiPropertyOptional({ example: "Doe" })
  @IsString()
  @IsOptional()
  lastName?: string;

  @ApiPropertyOptional({ example: "9876543210" })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ example: "9876543210" })
  @IsString()
  @IsOptional()
  phoneNumber?: string;

  @ApiPropertyOptional({ example: "john@example.com" })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ example: "password123" })
  @IsString()
  @IsOptional()
  password?: string;

  @ApiProperty({ enum: UserRole, example: UserRole.WORKER })
  @IsEnum(UserRole)
  @IsNotEmpty()
  role: UserRole;

  @ApiPropertyOptional({ example: "Field A" })
  @IsString()
  @IsOptional()
  field?: string;

  @ApiPropertyOptional({ example: "Field A" })
  @IsString()
  @IsOptional()
  assignedLocation?: string;

  @ApiPropertyOptional({ example: "Field Worker" })
  @IsString()
  @IsOptional()
  jobTitle?: string;

  @ApiPropertyOptional({ example: ["farming", "irrigation"] })
  @IsString({ each: true })
  @IsOptional()
  skills?: string[];

  @ApiPropertyOptional({ example: "active" })
  @IsString()
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({
    example: 500,
    description: "Worker daily wage rate used by the wage engine",
  })
  @IsNumber()
  @IsOptional()
  dailyWageRate?: number;

  @ApiPropertyOptional({ example: "2026-10-21" })
  @IsString()
  @IsOptional()
  lastInspection?: string;
}
