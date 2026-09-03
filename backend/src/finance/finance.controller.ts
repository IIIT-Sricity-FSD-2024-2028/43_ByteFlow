import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Headers,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  ForbiddenException,
  ParseIntPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiHeader,
  ApiBody,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { FinanceService } from "./finance.service";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";

@ApiTags("Finance")
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: true,
})
@Controller("finance")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get()
  @ApiOperation({ summary: "Get financial data" })
  @ApiResponse({ status: 200, description: "Returns financial overview" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async getFinance(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userId: string,
  ) {
    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      role !== UserRole.FARMER
    ) {
      throw new ForbiddenException(
        "You do not have permission to view finance data",
      );
    }
    return this.financeService.getFinance(
      userId ? parseInt(userId, 10) : undefined,
      role,
    );
  }

  @Get("summary")
  @ApiOperation({ summary: "Get financial summary" })
  @ApiResponse({
    status: 200,
    description: "Returns revenue and expense summary",
  })
  async getSummary(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userId: string,
  ) {
    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      role !== UserRole.FARMER
    ) {
      throw new ForbiddenException(
        "You do not have permission to view finance data",
      );
    }
    return this.financeService.getSummary(
      userId ? parseInt(userId, 10) : undefined,
      role,
    );
  }

  @Get("expenses")
  @ApiOperation({ summary: "Get expense categories" })
  @ApiResponse({
    status: 200,
    description: "Returns list of expense categories",
  })
  async getExpenseCategories(@Headers("x-role") role: string) {
    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERVISOR &&
      role !== UserRole.FARMER
    ) {
      throw new ForbiddenException(
        "You do not have permission to view finance data",
      );
    }
    return this.financeService.getExpenseCategories();
  }

  @Get("transactions")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR)
  @ApiOperation({
    summary:
      "Get financial transactions (worker payments + supervisor payments)",
  })
  @ApiQuery({
    name: "type",
    required: false,
    description: "Filter by type: worker, supervisor",
  })
  @ApiQuery({
    name: "fromDate",
    required: false,
    description: "Filter from date (YYYY-MM-DD)",
  })
  @ApiQuery({
    name: "toDate",
    required: false,
    description: "Filter to date (YYYY-MM-DD)",
  })
  @ApiResponse({ status: 200, description: "Returns financial transactions" })
  async getTransactions(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userId: string,
    @Query("type") type?: string,
    @Query("fromDate") fromDate?: string,
    @Query("toDate") toDate?: string,
  ) {
    return this.financeService.getTransactions(
      userId ? parseInt(userId, 10) : undefined,
      { type, fromDate, toDate, role },
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.FARMER, UserRole.SUPERVISOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Save or create financial record" })
  @ApiBody({ type: CreateFinanceDto })
  @ApiResponse({ status: 200, description: "Finance record saved" })
  async saveFinance(
    @Body() dto: CreateFinanceDto,
    @Headers("x-user-id") userId: string,
  ) {
    return this.financeService.saveFinance(dto, userId);
  }

  @Put()
  @Roles(UserRole.ADMIN, UserRole.FARMER, UserRole.SUPERVISOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Update financial record" })
  @ApiBody({ type: UpdateFinanceDto })
  @ApiResponse({ status: 200, description: "Finance record updated" })
  async updateFinance(
    @Body() dto: UpdateFinanceDto,
    @Headers("x-user-id") userId: string,
  ) {
    return this.financeService.updateFinance(dto, userId);
  }

  @Put("expenses")
  @Roles(UserRole.ADMIN, UserRole.FARMER, UserRole.SUPERVISOR)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Update expense categories" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        expenseCategories: { type: "array", items: { type: "string" } },
      },
    },
  })
  @ApiResponse({ status: 200, description: "Categories updated" })
  async updateExpenseCategories(@Body() dto: { expenseCategories: string[] }) {
    return this.financeService.updateExpenseCategories(dto.expenseCategories);
  }
}
