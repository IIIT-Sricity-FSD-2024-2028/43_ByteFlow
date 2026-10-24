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
  Res,
} from "@nestjs/common";
import type { Response } from "express";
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
import { PdfService } from "../common/pdf/pdf.service";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";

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
  constructor(
    private readonly financeService: FinanceService,
    private readonly pdfService: PdfService,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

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

  @Get("export.csv")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.ADMIN)
  @ApiOperation({ summary: "Export finance transactions as CSV (Feature 5)" })
  async exportCsv(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userId: string,
    @Res() res: Response,
    @Query("fromDate") fromDate?: string,
    @Query("toDate") toDate?: string,
    @Query("type") type?: string,
  ) {
    const requesterId = parseInt(userId, 10);
    if (!requesterId) {
      throw new ForbiddenException("User ID is required in header x-user-id");
    }
    const [{ totals, farmer }, transactions] = await Promise.all([
      this.buildExportContext(requesterId, role, fromDate, toDate),
      this.financeService.getTransactions(requesterId, {
        type,
        fromDate,
        toDate,
        role,
      }),
    ]);

    const lines: string[] = [];
    lines.push("ByteFlow Finance Export");
    lines.push(`Farmer,${csvCell(farmer.name)}`);
    lines.push(`Farm,${csvCell(farmer.farmName || "")}`);
    lines.push(`Range,${csvCell(fromDate || "start")} to ${csvCell(toDate || "today")}`);
    lines.push(`Generated,${csvCell(new Date().toISOString())}`);
    lines.push(`Revenue,${totals.revenue.toFixed(2)}`);
    lines.push(`Expenses,${Number(totals.expenses).toFixed(2)}`);
    lines.push(`Net income,${totals.netIncome.toFixed(2)}`);
    lines.push("");
    lines.push("Date,Type,Subtype,Counterparty,Amount,Status,Reference,Notes");
    for (const tx of transactions) {
      lines.push(
        [
          csvCell(String(tx.date || "").slice(0, 10)),
          csvCell(tx.type || ""),
          csvCell(tx.subtype || ""),
          csvCell(tx.recipient || ""),
          Number(tx.amount || 0).toFixed(2),
          csvCell(tx.status || ""),
          csvCell(tx.transactionRef || ""),
          csvCell(tx.notes || ""),
        ].join(","),
      );
    }
    lines.push("");
    lines.push(
      `Transactions counted,${transactions.length}`,
    );

    const filename = `ByteFlow-finance-${fromDate || "start"}-${toDate || "today"}.csv`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send("\ufeff" + lines.join("\n"));
  }

  @Get("export.pdf")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.ADMIN)
  @ApiOperation({ summary: "Export finance report as PDF (Feature 5)" })
  async exportPdf(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userId: string,
    @Res() res: Response,
    @Query("fromDate") fromDate?: string,
    @Query("toDate") toDate?: string,
    @Query("type") type?: string,
  ) {
    const requesterId = parseInt(userId, 10);
    if (!requesterId) {
      throw new ForbiddenException("User ID is required in header x-user-id");
    }
    const [{ totals, farmer }, transactions] = await Promise.all([
      this.buildExportContext(requesterId, role, fromDate, toDate),
      this.financeService.getTransactions(requesterId, {
        type,
        fromDate,
        toDate,
        role,
      }),
    ]);

    const buffer = await this.pdfService.financeReport({
      farmerName: farmer.name,
      farmName: farmer.farmName,
      rangeLabel: `${fromDate || "start"} to ${toDate || "today"}`,
      currency: "INR",
      totals,
      transactions,
    });

    const filename = `ByteFlow-finance-${fromDate || "start"}-${toDate || "today"}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(buffer);
  }

  private async buildExportContext(
    requesterId: number,
    role: string,
    fromDate?: string,
    toDate?: string,
  ) {
    const summary: any = await this.financeService.getSummary(requesterId, role);
    const expenseTotal = (Object.values(summary.expenses || {}) as any[]).reduce(
      (sum: number, value: any) => sum + (Number(value) || 0),
      0,
    );
    const user: any = await this.usersRepository.findOne({
      where: { id: requesterId },
    });
    return {
      totals: {
        revenue: Number(summary.revenue || 0),
        expenses: expenseTotal,
        netIncome: Number(summary.netIncome || 0),
      },
      farmer: {
        name: user?.name || `Farmer #${requesterId}`,
        farmName: user?.farmerProfile?.farmName,
      },
    };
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

/** Formula-injection-safe CSV cell (Feature 5). */
function csvCell(value: any): string {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}
