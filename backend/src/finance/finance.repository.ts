import { Injectable } from "@nestjs/common";
import { Finance } from "./entities/finance.entity";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { inMemoryStore, saveStore } from "../common/data-store";

@Injectable()
export class FinanceRepository {
  async find(userId?: number): Promise<Finance | null> {
    if (!userId) return inMemoryStore.finance?.[0] || null;
    return (
      inMemoryStore.finance?.find((f: any) => f.createdBy === userId) || null
    );
  }

  async createOrUpdate(
    dto: CreateFinanceDto,
    userId?: number,
  ): Promise<Finance> {
    const existing = await this.find(userId);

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

    const id = inMemoryStore.finance.length + 1;
    const finance: any = {
      id,
      revenue: dto.revenue || 0,
      expenses: dto.expenses || {
        labour: 0,
        fertilizer: 0,
        equipment: 0,
        seeds: 0,
        water: 0,
        others: 0,
      },
      expenseCategories: dto.expenseCategories || [
        "labour",
        "fertilizer",
        "equipment",
        "seeds",
        "water",
        "others",
      ],
      createdBy: userId || 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    inMemoryStore.finance.push(finance);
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
