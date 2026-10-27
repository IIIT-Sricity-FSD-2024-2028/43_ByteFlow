import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { SuggestionsRepository } from "./suggestions.repository";
import { Suggestion, SuggestionStatus } from "./entities/suggestion.entity";
import {
  CreateSuggestionDto,
  UpdateSuggestionDto,
} from "./dto/create-suggestion.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UsersService } from "../users/users.service";

@Injectable()
export class SuggestionsService {
  constructor(
    private readonly repository: SuggestionsRepository,
    private readonly broadcastGateway: BroadcastGateway,
    private readonly usersService: UsersService,
  ) {}

  async getAll(): Promise<Suggestion[]> {
    return this.repository.findAll();
  }

  async getById(id: number): Promise<Suggestion> {
    const suggestion = await this.repository.findById(id);
    if (!suggestion) throw new NotFoundException(`Suggestion #${id} not found`);
    return suggestion;
  }

  async getByFarmer(farmerId: number): Promise<Suggestion[]> {
    return this.repository.findByFarmer(farmerId);
  }

  async getBySupervisor(supervisorId: number): Promise<Suggestion[]> {
    return this.repository.findBySupervisor(supervisorId);
  }

  async getPendingByFarmer(farmerId: number): Promise<Suggestion[]> {
    return this.repository.findPendingByFarmer(farmerId);
  }

  async create(
    dto: CreateSuggestionDto,
    supervisorId: number,
  ): Promise<Suggestion> {
    const farmer = await this.usersService.getUserById(dto.farmerId);
    const suggestion = await this.repository.create(
      dto,
      farmer.name || `Farmer #${dto.farmerId}`,
      supervisorId,
    );

    this.broadcastGateway.notifyUser(farmer.id, "suggestions:change", {
      action: "created",
      data: suggestion,
    });

    this.broadcastGateway.notifyRole("Farmer", "suggestions:change", {
      action: "created",
      data: suggestion,
    });

    return suggestion;
  }

  async update(
    id: number,
    dto: UpdateSuggestionDto,
    userId: number,
    role: string,
  ): Promise<Suggestion> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundException(`Suggestion #${id} not found`);
    }
    if (role === "Supervisor" && Number(existing.supervisorId) !== Number(userId)) {
      throw new ForbiddenException("You can only edit reports that you created.");
    }
    if (role === "Farmer" && Number(existing.farmerId) !== Number(userId)) {
      throw new ForbiddenException("You can only respond to your own suggestions.");
    }
    if (role === "Farmer" && (dto.message !== undefined || dto.subject !== undefined)) {
      throw new ForbiddenException("Farmers can respond to a report but cannot edit its content.");
    }

    const suggestion = await this.repository.update(id, dto);

    this.broadcastGateway.notifyUser(
      suggestion.farmerId,
      "suggestions:change",
      {
        action: "updated",
        data: suggestion,
      },
    );

    if (suggestion.supervisorId) {
      this.broadcastGateway.notifyUser(
        suggestion.supervisorId,
        "suggestions:change",
        {
          action: "updated",
          data: suggestion,
        },
      );
    }

    return suggestion;
  }

  async delete(id: number, userId: number): Promise<boolean> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundException(`Suggestion #${id} not found`);
    }

    if (existing.supervisorId !== userId) {
      throw new ForbiddenException("You can only delete your own suggestions");
    }

    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.notifyRole("Farmer", "suggestions:change", {
        action: "deleted",
        data: { id },
      });
    }
    return result;
  }
}
