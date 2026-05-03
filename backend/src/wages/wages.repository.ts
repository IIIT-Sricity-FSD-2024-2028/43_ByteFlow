import { Injectable } from "@nestjs/common";
import { Wage } from "./entities/wage.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

export interface CreateWageDto {
  userId: number;
  month: string;
  hoursWorked: number;
  dailyRate: number;
}

@Injectable()
export class WagesRepository {
  async findByUser(userId: number): Promise<Wage[]> {
    return inMemoryStore.wages.filter((w) => w.userId === userId);
  }

  async calculate(dto: CreateWageDto, creatorId?: number): Promise<Wage> {
    const id = getNextId("wages");
    const wage: any = {
      id,
      userId: dto.userId,
      month: dto.month,
      hoursWorked: dto.hoursWorked,
      dailyRate: dto.dailyRate,
      totalAmount: dto.hoursWorked * dto.dailyRate,
      paymentStatus: "pending",
      createdBy: creatorId || null,
      createdAt: new Date(),
    };
    inMemoryStore.wages.push(wage);
    await saveStore();
    return wage;
  }

  async markAsPaid(id: number): Promise<Wage> {
    const index = inMemoryStore.wages.findIndex((w) => w.id === id);
    if (index === -1) throw new Error("Wage record not found");

    inMemoryStore.wages[index].paymentStatus = "paid";
    inMemoryStore.wages[index].paymentDate = new Date()
      .toISOString()
      .split("T")[0];
    await saveStore();
    return inMemoryStore.wages[index];
  }
}
