import {
  IsEnum,
  IsBoolean,
  IsOptional,
  IsString,
  IsArray,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { UserRole } from "../../common/enums/role.enum";
import {
  PermissionModule,
  PermissionAction,
} from "../entities/permission.entity";

export class UpdateRolePermissionDto {
  @ApiProperty({ enum: UserRole, example: UserRole.ADMIN3 })
  @IsEnum(UserRole)
  role: UserRole;

  @ApiProperty({
    enum: PermissionModule,
    example: PermissionModule.USER_MANAGEMENT,
  })
  @IsEnum(PermissionModule)
  module: PermissionModule;

  @ApiProperty({ enum: PermissionAction, example: PermissionAction.VIEW })
  @IsEnum(PermissionAction)
  action: PermissionAction;

  @ApiProperty({ example: true })
  @IsBoolean()
  enabled: boolean;

  @ApiPropertyOptional({ example: "Allow viewing user list" })
  @IsString()
  @IsOptional()
  description?: string;
}

export class RolePermissionEntryDto {
  @ApiProperty({ enum: PermissionModule, example: PermissionModule.USER_MANAGEMENT })
  @IsEnum(PermissionModule)
  module: PermissionModule;

  @ApiProperty({ enum: PermissionAction, example: PermissionAction.VIEW })
  @IsEnum(PermissionAction)
  action: PermissionAction;

  @ApiProperty({ example: true })
  @IsBoolean()
  enabled: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;
}

export class BulkUpdateRolePermissionsDto {
  @ApiProperty({ enum: UserRole, example: UserRole.ADMIN3 })
  @IsEnum(UserRole)
  role: UserRole;

  // Without validation decorators the global whitelist pipe rejected this
  // field ("property permissions should not exist"), so saving never worked.
  @ApiProperty({ type: [RolePermissionEntryDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RolePermissionEntryDto)
  permissions: RolePermissionEntryDto[];
}

export class UserPermissionDto {
  @ApiProperty({ example: 1 })
  userId: number;

  @ApiProperty({
    enum: PermissionModule,
    example: PermissionModule.USER_MANAGEMENT,
  })
  @IsEnum(PermissionModule)
  module: PermissionModule;

  @ApiProperty({ enum: PermissionAction, example: PermissionAction.VIEW })
  @IsEnum(PermissionAction)
  action: PermissionAction;

  @ApiProperty({ example: true })
  @IsBoolean()
  enabled: boolean;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  grantedBy?: number;

  @ApiPropertyOptional({ example: "2026-12-31T23:59:59Z" })
  @IsOptional()
  @IsString()
  expiresAt?: string;
}
