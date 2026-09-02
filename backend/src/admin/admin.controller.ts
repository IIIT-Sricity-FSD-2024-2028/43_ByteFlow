import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseIntPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsIn,
  MinLength,
} from "class-validator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { AdminService } from "./admin.service";

class CreateAdminDto {
  @IsString()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  @IsIn([
    "TechnicalAdmin",
    "SupervisorVerificationAdmin",
    "OperationsAdmin",
    "MasterAdmin",
    "Admin",
    "Admin1",
    "Admin2",
    "Admin3",
  ])
  role: string;

  @IsOptional()
  @IsString()
  @IsIn(["active", "disabled"])
  status?: string;
}

class UpdateAdminDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsString()
  @IsIn([
    "TechnicalAdmin",
    "SupervisorVerificationAdmin",
    "OperationsAdmin",
    "MasterAdmin",
    "Admin",
    "Admin1",
    "Admin2",
    "Admin3",
  ])
  role?: string;

  @IsOptional()
  @IsString()
  @IsIn(["active", "disabled"])
  status?: string;
}

class UpdateRoleDto {
  @IsString()
  @IsNotEmpty()
  @IsIn([
    "TechnicalAdmin",
    "SupervisorVerificationAdmin",
    "OperationsAdmin",
    "MasterAdmin",
    "Admin",
    "Admin1",
    "Admin2",
    "Admin3",
  ])
  role: string;
}

class UpdateStatusDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(["active", "disabled"])
  status: string;
}

class SearchUsersDto {
  @IsOptional()
  @IsString()
  query?: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  verified?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  offset?: string;
}

class ResolveEscalationDto {
  @IsString()
  @IsNotEmpty()
  resolution: string;
}

class SystemReportDto {
  @IsOptional()
  @IsString()
  dateFrom?: string;

  @IsOptional()
  @IsString()
  dateTo?: string;
}

@ApiTags("Admin Management")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("admin")
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get("accounts")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get all admin accounts (Superuser only)" })
  @ApiResponse({ status: 200, description: "List of admin accounts" })
  async getAccounts(@Request() req: any) {
    return this.adminService.getAccounts(req.user.role as UserRole);
  }

  @Post("accounts")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Create new admin account (Superuser only)" })
  @ApiResponse({ status: 201, description: "Admin account created" })
  async createAccount(@Body() dto: CreateAdminDto, @Request() req: any) {
    return this.adminService.createAccount(
      {
        email: dto.email,
        password: dto.password,
        name: dto.name,
        role: dto.role as UserRole,
        status: dto.status,
      },
      req.user.id,
      req.user.role as UserRole,
    );
  }

  @Put("accounts/:id")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Update admin account (Superuser only)" })
  @ApiResponse({ status: 200, description: "Admin account updated" })
  async updateAccount(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateAdminDto,
    @Request() req: any,
  ) {
    return this.adminService.updateAccount(
      id,
      {
        name: dto.name,
        email: dto.email,
        password: dto.password,
        role: dto.role as UserRole,
        status: dto.status,
      },
      req.user.id,
      req.user.role as UserRole,
    );
  }

  @Patch("accounts/:id/role")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Change admin role (Superuser only)" })
  @ApiResponse({ status: 200, description: "Admin role updated" })
  async updateRole(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @Request() req: any,
  ) {
    return this.adminService.updateRole(
      id,
      dto.role as UserRole,
      req.user.id,
      req.user.role as UserRole,
    );
  }

  @Patch("accounts/:id/status")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Enable or disable admin account (Superuser only)" })
  @ApiResponse({ status: 200, description: "Admin status updated" })
  async updateStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
    @Request() req: any,
  ) {
    return this.adminService.updateStatus(
      id,
      dto.status as "active" | "disabled",
      req.user.id,
      req.user.role as UserRole,
    );
  }

  @Delete("accounts/:id")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Delete admin account (Superuser only)" })
  @ApiResponse({ status: 200, description: "Admin account deleted" })
  async deleteAccount(
    @Param("id", ParseIntPipe) id: number,
    @Request() req: any,
  ) {
    return this.adminService.deleteAccount(
      id,
      req.user.id,
      req.user.role as UserRole,
    );
  }

  @Get("audit-logs")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get audit logs (Superuser only)" })
  @ApiResponse({ status: 200, description: "Audit logs" })
  async getAuditLogs(
    @Query("actorId") actorId?: string,
    @Query("action") action?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
    @Request() req?: any,
  ) {
    return this.adminService.getAuditLogs(
      {
        actorId: actorId ? parseInt(actorId, 10) : undefined,
        action,
        from,
        to,
        limit: limit ? parseInt(limit, 10) : undefined,
        offset: offset ? parseInt(offset, 10) : undefined,
      },
      req.user.role as UserRole,
    );
  }

  @Get("overview")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({
    summary: "Get platform-wide overview stats (Superuser only)",
  })
  @ApiResponse({ status: 200, description: "Platform overview statistics" })
  async getOverview(@Request() req: any) {
    return this.adminService.getOverviewStats(req.user.role as UserRole);
  }

  @Get("escalations")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({
    summary: "Get escalated items from all admins (Superuser only)",
  })
  @ApiResponse({ status: 200, description: "List of escalated items" })
  async getEscalations(@Request() req: any) {
    return this.adminService.getEscalations(req.user.role as UserRole);
  }

  @Patch("escalations/:id/resolve")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Resolve an escalation (Superuser only)" })
  @ApiResponse({ status: 200, description: "Escalation resolved" })
  async resolveEscalation(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ResolveEscalationDto,
    @Request() req: any,
  ) {
    return this.adminService.resolveEscalation(
      id,
      dto.resolution,
      req.user.id,
      req.user.role as UserRole,
    );
  }

  @Get("reports/system")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get system-wide reports (Superuser only)" })
  @ApiResponse({ status: 200, description: "System report data" })
  async getSystemReport(
    @Query("dateFrom") dateFrom?: string,
    @Query("dateTo") dateTo?: string,
    @Request() req?: any,
  ) {
    return this.adminService.getSystemReport(
      { dateFrom, dateTo },
      req.user.role as UserRole,
    );
  }

  @Get("users/search")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Search users with filters (Superuser only)" })
  @ApiResponse({ status: 200, description: "Search results" })
  async searchUsers(@Query() dto: SearchUsersDto, @Request() req: any) {
    return this.adminService.searchUsers(
      {
        query: dto.query,
        role: dto.role,
        status: dto.status,
        verified: dto.verified ? dto.verified === "true" : undefined,
        limit: dto.limit ? parseInt(dto.limit, 10) : undefined,
        offset: dto.offset ? parseInt(dto.offset, 10) : undefined,
      },
      req.user.role as UserRole,
    );
  }

  @Get("users/export")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Export users as CSV (Superuser only)" })
  @ApiResponse({ status: 200, description: "CSV export of users" })
  async exportUsers(@Request() req: any) {
    return this.adminService.exportUsers(req.user.role as UserRole);
  }

  @Get("transactions")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({
    summary:
      "Get all payment transactions with 10% org / 90% supervisor breakdown",
  })
  @ApiResponse({ status: 200, description: "List of transactions" })
  async getTransactions(@Request() req: any) {
    return this.adminService.getTransactions(req.user.role as UserRole);
  }

  @Get("transactions/:id")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get transaction details by ID or TxnId" })
  @ApiResponse({ status: 200, description: "Transaction details" })
  async getTransactionDetails(@Param("id") id: string, @Request() req: any) {
    return this.adminService.getTransactionById(id, req.user.role as UserRole);
  }
}
