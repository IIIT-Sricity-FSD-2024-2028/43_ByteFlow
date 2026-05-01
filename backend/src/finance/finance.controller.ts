import { Controller, Get, Post, Put, Body, Headers, HttpCode, HttpStatus, UseGuards, ForbiddenException } from "@nestjs/common";
import { FinanceService } from "./finance.service";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";

@Controller("finance")
@UseGuards(RolesGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get()
  async getFinance(
    @Headers('x-role') role: string,
    @Headers('x-user-id') userId: string
  ) {
    if (role !== UserRole.SUPERUSER && role !== UserRole.SUPERVISOR && role !== UserRole.FARMER) {
      throw new ForbiddenException('You do not have permission to view finance data');
    }
    return this.financeService.getFinance(userId ? parseInt(userId, 10) : undefined);
  }

  @Get("summary")
  async getSummary(
    @Headers('x-role') role: string,
    @Headers('x-user-id') userId: string
  ) {
    if (role !== UserRole.SUPERUSER && role !== UserRole.SUPERVISOR && role !== UserRole.FARMER) {
      throw new ForbiddenException('You do not have permission to view finance data');
    }
    return this.financeService.getSummary(userId ? parseInt(userId, 10) : undefined);
  }

  @Get("expenses")
  async getExpenseCategories(@Headers('x-role') role: string) {
    if (role !== UserRole.SUPERUSER && role !== UserRole.SUPERVISOR && role !== UserRole.FARMER) {
      throw new ForbiddenException('You do not have permission to view finance data');
    }
    return this.financeService.getExpenseCategories();
  }

  @Post()
  @Roles(UserRole.SUPERUSER, UserRole.FARMER)
  @HttpCode(HttpStatus.OK)
  async saveFinance(
    @Body() dto: CreateFinanceDto,
    @Headers("x-user-id") userId: string
  ) {
    return this.financeService.saveFinance(dto, userId);
  }

  @Put()
  @Roles(UserRole.SUPERUSER, UserRole.FARMER)
  @HttpCode(HttpStatus.OK)
  async updateFinance(
    @Body() dto: UpdateFinanceDto,
    @Headers("x-user-id") userId: string
  ) {
    return this.financeService.updateFinance(dto, userId);
  }

  @Put("expenses")
  @Roles(UserRole.SUPERUSER, UserRole.FARMER)
  @HttpCode(HttpStatus.OK)
  async updateExpenseCategories(@Body() dto: { expenseCategories: string[] }) {
    return this.financeService.updateExpenseCategories(dto.expenseCategories);
  }
}