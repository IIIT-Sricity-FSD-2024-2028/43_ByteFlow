import { Injectable } from "@nestjs/common";
import { Finance } from "./entities/finance.entity";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { inMemoryStore, saveStore } from "../common/data-store";

@Injectable()
export class FinanceRepository {

  async find(): Promise<Finance | null> {
    return inMemoryStore.finance?.[0] || null;
  }

  async createOrUpdate(dto: CreateFinanceDto, userId?: number): Promise<Finance> {
    const existing = await this.find();
    
    if (existing) {
      Object.assign(existing, {
        ...dto,
        revenue: dto.revenue ?? existing.revenue,
        expenses: { ...existing.expenses, ...dto.expenses },
        expenseCategories: dto.expenseCategories ?? existing.expenseCategories,
        updatedAt: new Date(),
      });
      await saveStore();
      return existing;
    }

    const finance: any = {
      id: 1,
      revenue: dto.revenue || 244000,
      expenses: dto.expenses || {
        labour: 45000,
        fertilizer: 22000,
        equipment: 18000,
        seeds: 15000,
        water: 8000,
        others: 12000,
      },
      expenseCategories: dto.expenseCategories || ['labour', 'fertilizer', 'equipment', 'seeds', 'water', 'others'],
      createdBy: userId || 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    inMemoryStore.finance = [finance];
    await saveStore();
    return finance;
  }

  async updateCategories(categories: string[]): Promise<Finance> {
    const existing = await this.find();
    if (!existing) {
      return this.createOrUpdate({ expenseCategories: categories });
    }

    existing.expenseCategories = categories;
    existing.updatedAt = new Date();
    await saveStore();
    return existing;
  }
}