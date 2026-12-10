import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { AccountDto } from '../auth/auth.dto';
import { Role, STAFF_ROLES } from '../rbac/roles';

export class CreateStaffDto extends AccountDto {
  @ApiProperty({ enum: STAFF_ROLES })
  @IsIn(STAFF_ROLES, { message: 'Choose a staff role' })
  role: Role;
}

export class RolePermissionsDto {
  @ApiProperty({ type: [String] })
  @IsArray() @IsString({ each: true })
  permissions: string[];
}

export class UserPermissionDto {
  @ApiProperty() @IsString()
  permission: string;

  @ApiProperty() @IsBoolean()
  granted: boolean;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  expiresAt?: string;
}

export class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page?: number;
}

export class ListQuery extends PageQuery {
  @IsOptional() @IsString() @MaxLength(100)
  search?: string;

  @IsOptional() @IsString() @MaxLength(40)
  status?: string;
}

export class UserQuery extends ListQuery {
  @IsOptional() @IsString() @MaxLength(40)
  role?: string;
}

export class AuditQuery extends PageQuery {
  @IsOptional() @IsString() @MaxLength(60)
  action?: string;

  @IsOptional() @IsString() @MaxLength(40)
  actorRole?: string;

  @IsOptional() @IsString() @MaxLength(40)
  targetType?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  userId?: number;

  @IsOptional() @IsDateString()
  from?: string;

  @IsOptional() @IsDateString()
  to?: string;
}

export class AccountStatusDto {
  @IsIn(['active', 'blocked'])
  status: 'active' | 'blocked';

  @IsOptional() @IsString() @MaxLength(500)
  reason?: string;
}

export class AccountRoleDto {
  @IsIn(STAFF_ROLES, { message: 'Choose a staff role' })
  role: Role;
}
