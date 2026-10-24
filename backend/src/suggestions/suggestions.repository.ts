import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Suggestion, SuggestionStatus } from "./entities/suggestion.entity";
import {
  CreateSuggestionDto,
  UpdateSuggestionDto,
} from "./dto/create-suggestion.dto";

@Injectable()
export class SuggestionsRepository {
  constructor(
    @InjectRepository(Suggestion)
    private readonly repository: Repository<Suggestion>,
  ) {}

  async findAll(): Promise<Suggestion[]> {
    return this.repository.find({ order: { createdAt: "DESC" } });
  }

  async findById(id: number): Promise<Suggestion | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByFarmer(farmerId: number): Promise<Suggestion[]> {
    return this.repository.find({
      where: { farmerId },
      order: { createdAt: "DESC" },
    });
  }

  async findBySupervisor(supervisorId: number): Promise<Suggestion[]> {
    return this.repository.find({
      where: { supervisorId },
      order: { createdAt: "DESC" },
    });
  }

  async findPendingByFarmer(farmerId: number): Promise<Suggestion[]> {
    return this.repository.find({
      where: { farmerId, status: SuggestionStatus.PENDING },
      order: { createdAt: "DESC" },
    });
  }

  async create(
    dto: CreateSuggestionDto,
    farmerName: string,
    supervisorId: number,
  ): Promise<Suggestion> {
    const suggestion = this.repository.create({
      farmerId: (dto as any).farmerId,
      farmerName,
      supervisorId,
      message: (dto as any).message,
      subject: (dto as any).subject || null,
      status: SuggestionStatus.PENDING,
    });
    return this.repository.save(suggestion);
  }

  async update(id: number, dto: UpdateSuggestionDto): Promise<Suggestion> {
    const suggestion = await this.findById(id);
    if (!suggestion) throw new Error(`Suggestion #${id} not found`);
    Object.assign(suggestion, dto);
    return this.repository.save(suggestion);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }
}
