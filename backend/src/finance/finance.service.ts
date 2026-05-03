import { Injectable } from "@nestjs/common";
import { FinanceRepository } from "./finance.repository";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { Finance } from "./entities/finance.entity";

@Injectable()
export class FinanceService {
  constructor(private readonly financeRepository: FinanceRepository) {}

  async getFinance(userId?: number): Promise<Finance | null> {
    return this.financeRepository.find(userId);
  }

  async getSummary(
    userId?: number,
  ): Promise<{ revenue: number; expenses: any; netIncome: number }> {
    const finance = await this.financeRepository.find(userId);
    if (!finance) {
      return { revenue: 0, expenses: {}, netIncome: 0 };
    }

    const expenses = finance.expenses || {};
    const totalExpenses = Object.values(expenses).reduce<number>(
      (sum, val) => sum + (Number(val) || 0),
      0,
    );
    const netIncome = Number(finance.revenue) - totalExpenses;

    return {
      revenue: finance.revenue,
      expenses,
      netIncome,
    };
  }

  async saveFinance(dto: CreateFinanceDto, userId?: string): Promise<Finance> {
    return this.financeRepository.createOrUpdate(
      dto,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  async updateFinance(
    dto: UpdateFinanceDto,
    userId?: string,
  ): Promise<Finance> {
    return this.financeRepository.createOrUpdate(
      dto,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  async getExpenseCategories(): Promise<string[]> {
    const finance = await this.financeRepository.find();
    return (
      finance?.expenseCategories || [
        "labour",
        "fertilizer",
        "equipment",
        "seeds",
        "water",
        "others",
      ]
    );
  }

  async updateExpenseCategories(categories: string[]): Promise<Finance> {
    return this.financeRepository.updateCategories(categories);
  }
}
