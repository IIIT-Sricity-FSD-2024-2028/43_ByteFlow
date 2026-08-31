import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Request,
  BadRequestException,
} from "@nestjs/common";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  Matches,
  MinLength,
  IsIn,
} from "class-validator";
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
    description: "The admin role being selected (Superuser, TechnicalAdmin, SupervisorVerificationAdmin, OperationsAdmin)",
  })
  @IsString()
  @IsNotEmpty()
  requestedRole: string;
}

class RegisterDto {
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

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  @ApiOperation({ summary: "User login" })
  @ApiResponse({
    status: 200,
    description: "Returns JWT access token and user info",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async login(@Body() dto: LoginDto) {
    const identifier = dto.email || dto.phone;
    if (!identifier) {
      throw new BadRequestException("Email or phone is required");
    }
    const result = await this.authService.login(identifier, dto.password);
    return { success: true, data: result };
  }

  @Post("admin-login")
  @ApiOperation({ summary: "Admin login with role verification" })
  @ApiResponse({
    status: 200,
    description: "Returns JWT access token and admin user info after verifying role match",
  })
  @ApiResponse({ status: 401, description: "Invalid credentials" })
  @ApiResponse({ status: 403, description: "Role mismatch - cannot impersonate requested role" })
  async adminLogin(@Body() dto: AdminLoginDto) {
    const result = await this.authService.adminLogin(dto.email, dto.password, dto.requestedRole);
    return { success: true, data: result };
  }

  @Post("register")
  @ApiOperation({ summary: "User registration" })
  @ApiResponse({ status: 201, description: "User created successfully" })
  async register(@Body() dto: RegisterDto) {
    const result = await this.authService.register(dto);
    return { success: true, data: result };
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get current user profile (using JWT)" })
  @ApiResponse({ status: 200, description: "Returns user profile" })
  async me(@Request() req: any) {
    return req.user;
  }
}
