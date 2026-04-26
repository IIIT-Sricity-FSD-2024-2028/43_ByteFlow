import { Controller, Get, Post, Put, Body, Headers, HttpCode, HttpStatus } from "@nestjs/common";
import { FinanceService } from "./finance.service";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";

@Controller("finance")
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get()
  async getFinance() {
    return this.financeService.getFinance();
  }

  @Get("summary")
  async getSummary() {
    return this.financeService.getSummary();
  }

  @Get("expenses")
  async getExpenseCategories() {
    return this.financeService.getExpenseCategories();
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  async saveFinance(
    @Body() dto: CreateFinanceDto,
    @Headers("x-user-id") userId: string
  ) {
    return this.financeService.saveFinance(dto, userId);
  }

  @Put()
  @HttpCode(HttpStatus.OK)
  async updateFinance(
    @Body() dto: UpdateFinanceDto,
    @Headers("x-user-id") userId: string
  ) {
    return this.financeService.updateFinance(dto, userId);
  }

  @Put("expenses")
  @HttpCode(HttpStatus.OK)
  async updateExpenseCategories(@Body() dto: { expenseCategories: string[] }) {
    return this.financeService.updateExpenseCategories(dto.expenseCategories);
  }
}