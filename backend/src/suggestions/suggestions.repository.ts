import { Injectable } from "@nestjs/common";
import { Suggestion, SuggestionStatus } from "./entities/suggestion.entity";
import {
  CreateSuggestionDto,
  UpdateSuggestionDto,
} from "./dto/create-suggestion.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class SuggestionsRepository {
  async findAll(): Promise<Suggestion[]> {
    return [...inMemoryStore.suggestions];
  }

  async findById(id: number): Promise<Suggestion | null> {
    return inMemoryStore.suggestions.find((s) => s.id === id) || null;
  }

  async findByFarmer(farmerId: number): Promise<Suggestion[]> {
    return inMemoryStore.suggestions.filter((s) => s.farmerId === farmerId);
  }

  async findBySupervisor(supervisorId: number): Promise<Suggestion[]> {
    return inMemoryStore.suggestions.filter(
      (s) => s.supervisorId === supervisorId,
    );
  }

  async findPendingByFarmer(farmerId: number): Promise<Suggestion[]> {
    return inMemoryStore.suggestions.filter(
      (s) => s.farmerId === farmerId && s.status === SuggestionStatus.PENDING,
    );
  }

  async create(
    dto: CreateSuggestionDto,
    farmerName: string,
    supervisorId: number,
  ): Promise<Suggestion> {
    const id = getNextId("suggestions");
    const suggestion: any = {
      id,
      farmerId: dto.farmerId,
      farmerName,
      supervisorId,
      message: dto.message,
      subject: dto.subject || null,
      status: SuggestionStatus.PENDING,
      createdAt: new Date(),
    };
    inMemoryStore.suggestions.push(suggestion);
    await saveStore();
    return suggestion;
  }

  async update(id: number, dto: UpdateSuggestionDto): Promise<Suggestion> {
    const index = inMemoryStore.suggestions.findIndex((s) => s.id === id);
    if (index === -1) throw new Error(`Suggestion #${id} not found`);
    inMemoryStore.suggestions[index] = {
      ...inMemoryStore.suggestions[index],
      ...dto,
    };
    await saveStore();
    return inMemoryStore.suggestions[index];
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.suggestions.findIndex((s) => s.id === id);
    if (index === -1) return false;
    inMemoryStore.suggestions.splice(index, 1);
    await saveStore();
    return true;
  }
}
