import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

export interface CreatePlanDto {
  title: string;
  description: string;
  services: string[];
  targetCrops: string[];
  duration: string;
  price: number;
  frequency: string;
  limitations?: string;
  isActive?: boolean;
}

export interface UpdatePlanDto {
  title?: string;
  description?: string;
  services?: string[];
  targetCrops?: string[];
  duration?: string;
  price?: number;
  frequency?: string;
  limitations?: string;
  isActive?: boolean;
}

@Injectable()
export class PlansService {
  private ensureStore() {
    if (!inMemoryStore.plans) {
      inMemoryStore.plans = [];
    }
    if (!inMemoryStore.idCounters.plans) {
      inMemoryStore.idCounters.plans = 0;
    }
  }

  async createPlan(supervisorId: number, dto: CreatePlanDto) {
    this.ensureStore();
    if (!dto.title || !dto.description) {
      throw new BadRequestException("Plan title and description are required.");
    }

    const newPlan = {
      id: getNextId("plans" as any),
      supervisorId,
      title: dto.title,
      description: dto.description,
      services: Array.isArray(dto.services) ? dto.services : (dto.services ? [dto.services] : []),
      targetCrops: Array.isArray(dto.targetCrops) ? dto.targetCrops : (dto.targetCrops ? [dto.targetCrops] : []),
      duration: dto.duration || "3 Months",
      price: Number(dto.price) || 0,
      frequency: dto.frequency || "Weekly check-ins",
      limitations: dto.limitations || "",
      isActive: dto.isActive !== undefined ? Boolean(dto.isActive) : true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    inMemoryStore.plans.push(newPlan);
    await saveStore();
    return newPlan;
  }

  async getPlansBySupervisor(supervisorId: number, includeInactive = false) {
    this.ensureStore();
    return inMemoryStore.plans.filter((p: any) => {
      if (Number(p.supervisorId) !== Number(supervisorId)) return false;
      if (!includeInactive && p.isActive === false) return false;
      return true;
    });
  }

  async getAllActivePlans() {
    this.ensureStore();
    return inMemoryStore.plans.filter((p: any) => p.isActive !== false);
  }

  async getPlanById(id: number) {
    this.ensureStore();
    const plan = inMemoryStore.plans.find((p: any) => Number(p.id) === Number(id));
    if (!plan) {
      throw new NotFoundException(`Plan with ID ${id} not found.`);
    }
    return plan;
  }

  async updatePlan(id: number, supervisorId: number, dto: UpdatePlanDto) {
    this.ensureStore();
    const plan = await this.getPlanById(id);
    if (Number(plan.supervisorId) !== Number(supervisorId)) {
      throw new ForbiddenException("You can only edit your own plans.");
    }

    if (dto.title !== undefined) plan.title = dto.title;
    if (dto.description !== undefined) plan.description = dto.description;
    if (dto.services !== undefined) plan.services = Array.isArray(dto.services) ? dto.services : [dto.services];
    if (dto.targetCrops !== undefined) plan.targetCrops = Array.isArray(dto.targetCrops) ? dto.targetCrops : [dto.targetCrops];
    if (dto.duration !== undefined) plan.duration = dto.duration;
    if (dto.price !== undefined) plan.price = Number(dto.price);
    if (dto.frequency !== undefined) plan.frequency = dto.frequency;
    if (dto.limitations !== undefined) plan.limitations = dto.limitations;
    if (dto.isActive !== undefined) plan.isActive = Boolean(dto.isActive);
    plan.updatedAt = new Date().toISOString();

    await saveStore();
    return plan;
  }

  async togglePlanStatus(id: number, supervisorId: number, isActive?: boolean) {
    this.ensureStore();
    const plan = await this.getPlanById(id);
    if (Number(plan.supervisorId) !== Number(supervisorId)) {
      throw new ForbiddenException("You can only toggle status of your own plans.");
    }

    plan.isActive = isActive !== undefined ? Boolean(isActive) : !plan.isActive;
    plan.updatedAt = new Date().toISOString();
    await saveStore();
    return plan;
  }

  async deletePlan(id: number, supervisorId: number) {
    this.ensureStore();
    const index = inMemoryStore.plans.findIndex((p: any) => Number(p.id) === Number(id));
    if (index === -1) {
      throw new NotFoundException(`Plan with ID ${id} not found.`);
    }
    const plan = inMemoryStore.plans[index];
    if (Number(plan.supervisorId) !== Number(supervisorId)) {
      throw new ForbiddenException("You can only delete your own plans.");
    }

    inMemoryStore.plans.splice(index, 1);
    await saveStore();
    return { success: true, message: "Plan deleted successfully." };
  }
}
