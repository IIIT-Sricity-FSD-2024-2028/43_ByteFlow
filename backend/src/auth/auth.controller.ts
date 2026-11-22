import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Request,
  BadRequestException,
  UnauthorizedException,
} from "@nestjs/common";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  Matches,
  MinLength,
  MaxLength,
  IsIn,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { RegisterFarmDto } from "../farm-weather/dto/farm-weather.dto";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiProperty,
  ApiPropertyOptional,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { SecurityEventsService } from "../security-events/security-events.service";
import { UsersService } from "../users/users.service";

class LoginDto {
  @ApiPropertyOptional({ example: "user@example.com" })
  @IsString()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ example: "9876543210" })
  @IsString()
  @IsOptional()
  @Matches(/^[0-9]{10,15}$/, { message: "Phone must be 10-15 digits" })
  phone?: string;

  @ApiProperty({ example: "password123" })
  @IsString()
  @IsNotEmpty()
  password: string;
}

class AdminLoginDto {
  @ApiProperty({ example: "admin@farmops.com" })
  @IsString()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: "password123" })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({
    example: "Superuser",
    description:
      "The admin role being selected (Superuser, TechnicalAdmin, SupervisorVerificationAdmin, OperationsAdmin)",
  })
  @IsString()
  @IsNotEmpty()
  requestedRole: string;
}

class RegisterDto {
  @ApiPropertyOptional({ type: RegisterFarmDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RegisterFarmDto)
  farm?: RegisterFarmDto;

  @ApiPropertyOptional({ example: "Ramesh Patel" })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: "Ramesh" })
  @IsString()
  @IsOptional()
  firstName?: string;

  @ApiPropertyOptional({ example: "Patel" })
  @IsString()
  @IsOptional()
  lastName?: string;

  @ApiProperty({ example: "ramesh@example.com" })
  @IsEmail({}, { message: "Please provide a valid email address" })
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: "password123" })
  @IsString()
  @MinLength(6, { message: "Password must be at least 6 characters" })
  @IsNotEmpty()
  password: string;

  @ApiPropertyOptional({ example: "9876543210" })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ example: "9876543210" })
  @IsString()
  @IsOptional()
  phoneNumber?: string;

  @ApiPropertyOptional({ example: "Farmer" })
  @IsString()
  @IsOptional()
  @IsIn(["Farmer", "Worker", "Supervisor"], {
    message: "Role must be Farmer, Worker or Supervisor",
  })
  role?: string;

  @ApiPropertyOptional({ example: "farmer" })
  @IsString()
  @IsOptional()
  userType?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  confirmPassword?: string;
}

class ForgotPasswordDto {
  @ApiProperty({ example: "user@example.com" })
  @IsString()
  @IsNotEmpty()
  identifier: string;

  @ApiPropertyOptional({
    example: "Worker",
    description: "Only reset an account with this role (the login page's role)",
  })
  @IsString()
  @IsOptional()
  @IsIn(["Farmer", "Worker", "Supervisor"], {
    message: "Role must be Farmer, Worker or Supervisor",
  })
  role?: string;
}

class ResetPasswordDto {
  @ApiProperty({ example: "user@example.com" })
  @IsString()
  @IsNotEmpty()
  identifier: string;

  @ApiProperty({ example: "123456" })
  @IsString()
  @Matches(/^[0-9]{6}$/, {
    message: "Reset code must be the 6-digit code from your email",
  })
  resetToken: string;

  @ApiProperty({ example: "newpassword123" })
  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters" })
  @MaxLength(72, { message: "Password must be at most 72 characters" })
  @Matches(/^(?=.*[A-Za-z])(?=.*[0-9]).+$/, {
    message: "Password must include at least one letter and one number",
  })
  @IsNotEmpty()
  newPassword: string;

  @ApiPropertyOptional({
    example: "Worker",
    description: "Only reset an account with this role (the login page's role)",
  })
  @IsString()
  @IsOptional()
  @IsIn(["Farmer", "Worker", "Supervisor"], {
    message: "Role must be Farmer, Worker or Supervisor",
  })
  role?: string;
}

class ChangePasswordDto {
  @ApiProperty({ example: "oldpassword123" })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty({ example: "newpassword123" })
  @IsString()
  @MinLength(8, { message: "Password must be at least 8 characters" })
  @MaxLength(72, { message: "Password must be at most 72 characters" })
  @Matches(/^(?=.*[A-Za-z])(?=.*[0-9]).+$/, {
    message: "Password must include at least one letter and one number",
  })
  @IsNotEmpty()
  newPassword: string;
}

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly securityEventsService: SecurityEventsService,
    private readonly usersService: UsersService,
  ) {}

  @Post("login")
  @ApiOperation({ summary: "User login" })
  @ApiResponse({
    status: 200,
    description: "Returns JWT access token and user info",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async login(@Body() dto: LoginDto, @Request() req: any) {
    const identifier = dto.email || dto.phone;
    if (!identifier) {
      throw new BadRequestException("Email or phone is required");
    }
    try {
      return await this.authService.login(identifier, dto.password);
    } catch (error) {
      await this.securityEventsService.record({
        eventType: "FAILED_LOGIN",
        endpoint: "/api/auth/login",
        method: "POST",
        statusCode: 401,
        description: error.message || "Invalid credentials",
        userId: identifier,
        ipAddress: req.ip,
      });
      throw error;
    }
  }

  @Post("admin-login")
  @ApiOperation({ summary: "Admin login with role verification" })
  @ApiResponse({
    status: 200,
    description:
      "Returns JWT access token and admin user info after verifying role match",
  })
  @ApiResponse({ status: 401, description: "Invalid credentials" })
  @ApiResponse({
    status: 403,
    description: "Role mismatch - cannot impersonate requested role",
  })
  async adminLogin(@Body() dto: AdminLoginDto, @Request() req: any) {
    try {
      return await this.authService.adminLogin(
        dto.email,
        dto.password,
        dto.requestedRole,
      );
    } catch (error) {
      const eventType =
        error.status === 403 ? "FORBIDDEN_ACCESS" : "FAILED_LOGIN";
      await this.securityEventsService.record({
        eventType,
        endpoint: "/api/auth/admin-login",
        method: "POST",
        statusCode: error.status || 401,
        description: error.message || "Login failed",
        userId: dto.email,
        ipAddress: req.ip,
      });
      throw error;
    }
  }

  @Post("register")
  @ApiOperation({ summary: "User registration" })
  @ApiResponse({ status: 201, description: "User created successfully" })
  async register(@Body() dto: RegisterDto) {
    const result = await this.authService.register(dto);
    return { success: true, data: result };
  }

  @Post("forgot-password")
  @ApiOperation({ summary: "Request password reset" })
  @ApiResponse({
    status: 200,
    description: "Reset code sent if account exists",
  })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.forgotPassword(
      dto.identifier,
      dto.role,
    );
    return { success: true, data: result };
  }

  @Post("reset-password")
  @ApiOperation({ summary: "Reset password with token" })
  @ApiResponse({ status: 200, description: "Password reset successful" })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(
      dto.identifier,
      dto.resetToken,
      dto.newPassword,
      dto.role,
    );
    return { success: true, data: result };
  }

  @Post("change-password")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Change the signed-in user's password" })
  @ApiResponse({ status: 200, description: "Password updated" })
  async changePassword(@Body() dto: ChangePasswordDto, @Request() req: any) {
    // JwtAuthGuard lets token-less requests through, so require a user here.
    const userId = req.user?.id ?? req.user?.sub;
    if (!userId) {
      throw new UnauthorizedException("Please sign in again");
    }
    const result = await this.authService.changePassword(
      Number(userId),
      dto.currentPassword,
      dto.newPassword,
    );
    return { success: true, data: result };
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get current user profile (using JWT)" })
  @ApiResponse({ status: 200, description: "Returns user profile" })
  async me(@Request() req: any) {
    // Return the authoritative user record (sanitised) so the SPA can refresh
    // role/onboarding flags from the database instead of stale browser state.
    if (!req.user || !req.user.id) {
      throw new UnauthorizedException("User not authenticated");
    }
    return this.usersService.getUserById(Number(req.user.id));
  }
}
