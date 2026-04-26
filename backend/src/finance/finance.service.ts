import { Injectable } from "@nestjs/common";
import { FinanceRepository } from "./finance.repository";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { Finance } from "./entities/finance.entity";

@Injectable()
export class FinanceService {
  constructor(private readonly financeRepository: FinanceRepository) {}

  async getFinance(): Promise<Finance | null> {
    return this.financeRepository.find();
  }

  async getSummary(): Promise<{ revenue: number; expenses: any; netIncome: number }> {
    const finance = await this.financeRepository.find();
    if (!finance) {
      return { revenue: 244000, expenses: { labour: 45000, fertilizer: 22000, equipment: 18000, seeds: 15000, water: 8000, others: 12000 }, netIncome: 71000 };
    }

    const expenses = finance.expenses;
    const totalExpenses = Object.values(expenses).reduce((sum: number, val: any) => sum + (val || 0), 0);
    const netIncome = finance.revenue - totalExpenses;

    return {
      revenue: finance.revenue,
      expenses,
      netIncome
    };
  }

  async saveFinance(dto: CreateFinanceDto, userId?: string): Promise<Finance> {
    return this.financeRepository.createOrUpdate(dto, userId ? parseInt(userId, 10) : undefined);
  }

  async updateFinance(dto: UpdateFinanceDto, userId?: string): Promise<Finance> {
    return this.financeRepository.createOrUpdate(dto, userId ? parseInt(userId, 10) : undefined);
  }

  async getExpenseCategories(): Promise<string[]> {
    const finance = await this.financeRepository.find();
    return finance?.expenseCategories || ['labour', 'fertilizer', 'equipment', 'seeds', 'water', 'others'];
  }

  async updateExpenseCategories(categories: string[]): Promise<Finance> {
    return this.financeRepository.updateCategories(categories);
  }
}