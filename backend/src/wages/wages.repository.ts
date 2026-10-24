import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Wage } from "./entities/wage.entity";
import { CreateWageDto } from "./dto/create-wage.dto";

@Injectable()
export class WagesRepository {
  constructor(
    @InjectRepository(Wage)
    private readonly repository: Repository<Wage>,
  ) {}

  async findByUser(userId: number): Promise<Wage[]> {
    return this.repository.find({
      where: { userId },
      order: { createdAt: "DESC" },
    });
  }

  async calculate(dto: CreateWageDto, creatorId?: number): Promise<Wage> {
    const wage = this.repository.create({
      userId: dto.userId,
      month: dto.month,
      hoursWorked: dto.hoursWorked,
      dailyRate: dto.dailyRate,
      totalAmount: Number(dto.hoursWorked) * Number(dto.dailyRate),
      paymentStatus: "pending",
      createdBy: creatorId || null,
    });
    return this.repository.save(wage);
  }

  async markAsPaid(id: number): Promise<Wage> {
    const wage = await this.repository.findOne({ where: { id } });
    if (!wage) throw new Error("Wage record not found");
    wage.paymentStatus = "paid";
    wage.paymentDate = new Date().toISOString().split("T")[0];
    return this.repository.save(wage);
  }
}
