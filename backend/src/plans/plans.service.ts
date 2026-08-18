import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

export const MAX_PLANS_PER_SUPERVISOR = 3;
export const MAX_FARMERS_PER_PLAN = 3;
export const MAX_TOTAL_FARMERS_PER_SUPERVISOR = 9;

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
    if (!inMemoryStore.idCounters) {
      inMemoryStore.idCounters = {};
    }
    if (!inMemoryStore.idCounters.plans) {
      inMemoryStore.idCounters.plans = 0;
    }
    if (!inMemoryStore.supervisions) {
      inMemoryStore.supervisions = [];
    }
  }

  public ensureSupervisorDefaultPlans(supervisorId: number) {
    this.ensureStore();
    const existing = inMemoryStore.plans.filter((p: any) => Number(p.supervisorId) === Number(supervisorId));
    if (existing.length === 0) {
      const defaultTemplates = [
        {
          title: "Standard Plan",
          description: "Essential monthly crop monitoring, pest identification, and soil fertilizer guidance for your farm.",
          services: ["Weekly Farming Advice", "Crop Health Monitoring", "Fertilizer Recommendations", "Pest & Disease Guidance", "1 Monthly On-Site Farm Visit"],
          targetCrops: ["Wheat", "Rice", "Maize", "Cotton"],
          duration: "3 Months",
          price: 2500,
          frequency: "Weekly advice & 1 monthly farm visit",
          limitations: "Max farm area 10 acres.",
          isActive: true,
        },
        {
          title: "Premium Plan",
          description: "Comprehensive end-to-end supervision for organic farming including soil health restoration, drip irrigation setup, and bi-weekly site visits.",
          services: ["Bi-Weekly Farm Visits", "Organic Certification Guidance", "Custom Drip Irrigation Plan", "Yield Maximization Strategy", "Priority 24/7 Chat Support"],
          targetCrops: ["Vegetables", "Fruits", "Organic Wheat", "Pulses"],
          duration: "6 Months",
          price: 5500,
          frequency: "Bi-weekly visits & daily messaging support",
          limitations: "Covers up to 25 acres.",
          isActive: true,
        },
        {
          title: "Advanced Plan",
          description: "Expert agronomic advisory service focusing on soil analysis, precision farming, and sustainable crop rotation.",
          services: ["Soil Nutrient Analysis", "Precision Irrigation", "Integrated Pest Management", "Monthly Progress Reports", "Bi-Weekly Farm Visits"],
          targetCrops: ["Sugarcane", "Mustard", "Potato", "Vegetables"],
          duration: "4 Months",
          price: 4000,
          frequency: "Weekly check-ins & 2 farm visits/month",
          limitations: "Standard service region only.",
          isActive: true,
        }
      ];

      for (const tpl of defaultTemplates) {
        inMemoryStore.plans.push({
          id: getNextId("plans" as any),
          supervisorId: Number(supervisorId),
          ...tpl,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      saveStore();
    }
  }

  public enrichPlanWithCapacity(plan: any) {
    const activeSupervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) => Number(s.planId) === Number(plan.id) && s.status === "accepted"
    );
    const currentFarmers = activeSupervisions.length;
    const capacity = MAX_FARMERS_PER_PLAN;
    const availableSlots = Math.max(0, capacity - currentFarmers);
    const isFull = currentFarmers >= capacity;
    const availability = isFull ? "Full" : "Available";

    return {
      ...plan,
      capacity,
      currentFarmers,
      availableSlots,
      isFull,
      availability,
    };
  }

  async createPlan(supervisorId: number, dto: CreatePlanDto) {
    this.ensureStore();
    if (!dto.title || !dto.description) {
      throw new BadRequestException("Plan title and description are required.");
    }

    const currentPlans = inMemoryStore.plans.filter((p: any) => Number(p.supervisorId) === Number(supervisorId));
    if (currentPlans.length >= MAX_PLANS_PER_SUPERVISOR) {
      throw new BadRequestException(`A supervisor can have a maximum of ${MAX_PLANS_PER_SUPERVISOR} plan categories.`);
    }

    const newPlan = {
      id: getNextId("plans" as any),
      supervisorId: Number(supervisorId),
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
    return this.enrichPlanWithCapacity(newPlan);
  }

  async getPlansBySupervisor(supervisorId: number, includeInactive = false) {
    this.ensureStore();
    this.ensureSupervisorDefaultPlans(Number(supervisorId));

    const plans = inMemoryStore.plans.filter((p: any) => {
      if (Number(p.supervisorId) !== Number(supervisorId)) return false;
      if (!includeInactive && p.isActive === false) return false;
      return true;
    });

    return plans.map((p: any) => this.enrichPlanWithCapacity(p));
  }

  async getAllActivePlans() {
    this.ensureStore();
    return inMemoryStore.plans
      .filter((p: any) => p.isActive !== false)
      .map((p: any) => this.enrichPlanWithCapacity(p));
  }

  async getPlanById(id: number) {
    this.ensureStore();
    const plan = inMemoryStore.plans.find((p: any) => Number(p.id) === Number(id));
    if (!plan) {
      throw new NotFoundException(`Plan with ID ${id} not found.`);
    }
    return this.enrichPlanWithCapacity(plan);
  }

  async updatePlan(id: number, supervisorId: number, dto: UpdatePlanDto) {
    this.ensureStore();
    const plan = inMemoryStore.plans.find((p: any) => Number(p.id) === Number(id));
    if (!plan) {
      throw new NotFoundException(`Plan with ID ${id} not found.`);
    }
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
    return this.enrichPlanWithCapacity(plan);
  }

  async togglePlanStatus(id: number, supervisorId: number, isActive?: boolean) {
    this.ensureStore();
    const plan = inMemoryStore.plans.find((p: any) => Number(p.id) === Number(id));
    if (!plan) {
      throw new NotFoundException(`Plan with ID ${id} not found.`);
    }
    if (Number(plan.supervisorId) !== Number(supervisorId)) {
      throw new ForbiddenException("You can only toggle status of your own plans.");
    }

    plan.isActive = isActive !== undefined ? Boolean(isActive) : !plan.isActive;
    plan.updatedAt = new Date().toISOString();
    await saveStore();
    return this.enrichPlanWithCapacity(plan);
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
