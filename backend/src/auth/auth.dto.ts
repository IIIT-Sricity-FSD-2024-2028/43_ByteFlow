import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { PUBLIC_ROLES, Role } from '../rbac/roles';
import { IsStrongPassword } from './password';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
export const normalizeEmail = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
export const normalizePhone = (value: string) => value.replace(/[\s+-]/g, '');

export class AccountDto {
  @ApiProperty({ example: 'Ramesh Patel' })
  @Transform(trim) @IsString() @IsNotEmpty({ message: 'Name is required' }) @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'ramesh@example.com' })
  @Transform(normalizeEmail) @IsEmail({}, { message: 'Please enter a valid email address' }) @MaxLength(254)
  email: string;

  @ApiProperty()
  @IsStrongPassword()
  password: string;
}

export class RegisterDto extends AccountDto {
  @ApiProperty({ example: '9876543210' })
  @Transform(({ value }) => (typeof value === 'string' ? normalizePhone(value) : value))
  @Matches(/^[0-9]{10,15}$/, { message: 'Please enter a valid phone number (10-15 digits)' })
  phone: string;

  @ApiProperty({ enum: PUBLIC_ROLES })
  @IsIn(PUBLIC_ROLES, { message: 'Role must be Farmer, Worker or Supervisor' })
  role: Role;
}

const loginIdentifier = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  return text.includes('@') ? text.toLowerCase() : normalizePhone(text);
};

export class IdentifierDto {
  @ApiProperty({ description: 'Email address or phone number' })
  @Transform(loginIdentifier)
  @IsString() @IsNotEmpty({ message: 'Email or phone number is required' }) @MaxLength(254)
  identifier: string;
}

export class PhoneDto {
  @Matches(/^[0-9]{10,15}$/, { message: 'Please enter a valid phone number (10-15 digits)' })
  phone: string;
}

export class LoginDto extends IdentifierDto {
  @ApiProperty()
  @IsString() @IsNotEmpty({ message: 'Password is required' }) @MaxLength(200)
  password: string;
}

export class ResetPasswordDto extends IdentifierDto {
  @ApiProperty({ example: '123456' })
  @Matches(/^[0-9]{6}$/, { message: 'Enter the 6-digit reset code' })
  code: string;

  @ApiProperty()
  @IsStrongPassword()
  newPassword: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString() @IsNotEmpty({ message: 'Current password is required' }) @MaxLength(200)
  currentPassword: string;

  @ApiProperty()
  @IsStrongPassword()
  newPassword: string;
}
