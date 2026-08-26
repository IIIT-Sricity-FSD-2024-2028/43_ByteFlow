import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { inMemoryStore } from "../common/data-store";
import {
  MAX_FARMERS_PER_PLAN,
  MAX_TOTAL_FARMERS_PER_SUPERVISOR,
  SYSTEM_PLANS,
  SystemPlanCode,
  SystemPlanTemplate,
  TOTAL_SYSTEM_PLANS,
  buildSupervisorPlanId,
  decodeSupervisorPlanId,
  getSystemPlanByCode,
  getSystemPlanByNumber,
  getSystemPlanTemplates,
  normalizePlanCode,
} from "./system-plans";

export {
  MAX_FARMERS_PER_PLAN,
  MAX_TOTAL_FARMERS_PER_SUPERVISOR,
  TOTAL_SYSTEM_PLANS,
};

export interface SupervisorPlan extends SystemPlanTemplate {
  id: number;
  supervisorId: number;
  /** System plans are always active; supervisors cannot disable them. */
  isActive: true;
  isSystemPlan: true;
  capacity: number;
  currentFarmers: number;
  availableSlots: number;
  isFull: boolean;
  availability: "Available" | "Full";
}

@Injectable()
export class PlansService {
  /** Accepted supervisions are the only ones that consume a plan slot. */
  private getAcceptedSupervisions(): any[] {
    return (inMemoryStore.supervisions || []).filter(
      (s: any) => s && s.status === "accepted",
    );
  }

  /**
   * Number of farmers currently occupying one specific plan of one supervisor.
   * Matching is done on (supervisorId, planCode) which is the durable identity
   * of a system plan assignment, with a fallback to the encoded planId.
   */
  public countFarmersOnPlan(
    supervisorId: number,
    planCode: SystemPlanCode,
  ): number {
    const expectedPlanId = this.buildPlanIdFromCode(supervisorId, planCode);

    return this.getAcceptedSupervisions().filter((s: any) => {
      if (Number(s.supervisorId) !== Number(supervisorId)) return false;
      if (s.planCode) return s.planCode === planCode;
      return Number(s.planId) === expectedPlanId;
    }).length;
  }

  private buildPlanIdFromCode(
    supervisorId: number,
    planCode: SystemPlanCode,
  ): number {
    const template = getSystemPlanByCode(planCode);
    if (!template) {
      throw new BadRequestException(`Unknown system plan '${planCode}'.`);
    }
    return buildSupervisorPlanId(supervisorId, template.planNumber);
  }

  /** Compose one system plan template into a concrete plan for a supervisor. */
  public buildSupervisorPlan(
    supervisorId: number,
    template: SystemPlanTemplate,
  ): SupervisorPlan {
    const currentFarmers = this.countFarmersOnPlan(supervisorId, template.code);
    const availableSlots = Math.max(0, MAX_FARMERS_PER_PLAN - currentFarmers);
    const isFull = currentFarmers >= MAX_FARMERS_PER_PLAN;

    return {
      ...template,
      services: [...template.services],
      targetCrops: [...template.targetCrops],
      id: buildSupervisorPlanId(supervisorId, template.planNumber),
      supervisorId: Number(supervisorId),
      isActive: true,
      isSystemPlan: true,
      capacity: MAX_FARMERS_PER_PLAN,
      currentFarmers,
      availableSlots,
      isFull,
      availability: isFull ? "Full" : "Available",
    };
  }

  /** The three FarmOps plan definitions, without supervisor context. */
  getSystemPlans(): SystemPlanTemplate[] {
    return getSystemPlanTemplates();
  }

  /** The three plans of a specific supervisor, including live capacity. */
  getPlansForSupervisor(supervisorId: number): SupervisorPlan[] {
    if (!Number.isFinite(Number(supervisorId)) || Number(supervisorId) <= 0) {
      throw new BadRequestException("A valid supervisor ID is required.");
    }
    return SYSTEM_PLANS.map((template) =>
      this.buildSupervisorPlan(Number(supervisorId), template),
    );
  }

  /** Resolve a plan from its encoded id. */
  getPlanById(planId: number): SupervisorPlan {
    const decoded = decodeSupervisorPlanId(planId);
    if (!decoded) {
      throw new NotFoundException(
        `Plan '${planId}' is not a valid FarmOps plan.`,
      );
    }
    const template = getSystemPlanByNumber(decoded.planNumber);
    if (!template) {
      throw new NotFoundException(
        `Plan '${planId}' is not a valid FarmOps plan.`,
      );
    }
    return this.buildSupervisorPlan(decoded.supervisorId, template);
  }

  /**
   * Resolve a plan from any accepted client input: an encoded planId, or an
   * explicit supervisorId together with a plan code / plan number.
   */
  resolvePlan(input: {
    planId?: number | string;
    supervisorId?: number | string;
    planCode?: string;
    planNumber?: number | string;
  }): SupervisorPlan {
    const { planId, supervisorId, planCode, planNumber } = input || {};

    if (planId !== undefined && planId !== null && String(planId) !== "") {
      const decoded = decodeSupervisorPlanId(planId);
      if (decoded) {
        const template = getSystemPlanByNumber(decoded.planNumber);
        if (template) {
          return this.buildSupervisorPlan(decoded.supervisorId, template);
        }
      }
    }

    const supId = Number(supervisorId);
    if (!Number.isFinite(supId) || supId <= 0) {
      throw new BadRequestException(
        "Unable to resolve the selected plan. Provide a valid planId, or a supervisorId with a planCode.",
      );
    }

    const code = normalizePlanCode(planCode) ?? normalizePlanCode(planNumber);
    if (!code) {
      throw new BadRequestException(
        `Invalid plan selection. Choose one of: ${SYSTEM_PLANS.map((p) => p.code).join(", ")}.`,
      );
    }

    const template = getSystemPlanByCode(code)!;
    return this.buildSupervisorPlan(supId, template);
  }

  /** Aggregate capacity across all three plans of a supervisor. */
  getSupervisorCapacity(supervisorId: number) {
    const plans = this.getPlansForSupervisor(supervisorId);
    const currentFarmers = plans.reduce((sum, p) => sum + p.currentFarmers, 0);
    const maxCapacity = MAX_TOTAL_FARMERS_PER_SUPERVISOR;

    return {
      currentFarmers,
      maxCapacity,
      availableSlots: Math.max(0, maxCapacity - currentFarmers),
      isFull: plans.every((p) => p.isFull),
      plansCount: plans.length,
      availablePlansCount: plans.filter((p) => !p.isFull).length,
      planBreakdowns: plans.map((p) => ({
        planId: p.id,
        planCode: p.code,
        title: p.title,
        capacity: p.capacity,
        currentFarmers: p.currentFarmers,
        availableSlots: p.availableSlots,
        isFull: p.isFull,
        availability: p.availability,
      })),
    };
  }
}
