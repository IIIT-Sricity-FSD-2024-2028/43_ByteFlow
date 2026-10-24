import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Finance } from "./entities/finance.entity";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";

@Injectable()
export class FinanceRepository {
  constructor(
    @InjectRepository(Finance)
    private readonly repository: Repository<Finance>,
  ) {}

  async find(userId?: number): Promise<Finance | null> {
    if (!userId) {
      const rows = await this.repository.find({ order: { id: "ASC" }, take: 1 });
      return rows[0] || null;
    }
    return this.repository.findOne({ where: { createdBy: userId } });
  }

  async createOrUpdate(
    dto: CreateFinanceDto | UpdateFinanceDto,
    userId?: number,
  ): Promise<Finance> {
    const data: any = dto as any;
    const existing = await this.find(userId);

    if (existing) {
      Object.assign(existing, {
        revenue: data.revenue ?? existing.revenue,
        expenses: { ...(existing.expenses || {}), ...(data.expenses || {}) },
        expenseCategories: data.expenseCategories ?? existing.expenseCategories,
      });
      return this.repository.save(existing);
    }

    const finance = this.repository.create({
      revenue: data.revenue || 0,
      expenses: data.expenses || {
        labour: 0,
        fertilizer: 0,
        equipment: 0,
        seeds: 0,
        water: 0,
        others: 0,
      },
      expenseCategories: data.expenseCategories || [
        "labour",
        "fertilizer",
        "equipment",
        "seeds",
        "water",
        "others",
      ],
      createdBy: userId || 1,
    });
    return this.repository.save(finance);
  }

  async updateCategories(categories: string[]): Promise<Finance> {
    const existing = await this.find();
    if (!existing) {
      return this.createOrUpdate({ expenseCategories: categories } as any);
    }
    existing.expenseCategories = categories;
    return this.repository.save(existing);
  }
}
