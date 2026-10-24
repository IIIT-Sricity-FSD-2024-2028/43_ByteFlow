import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Supervision } from "../supervisions/entities/supervision.entity";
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
  constructor(
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
  ) {}

  /** Number of farmers currently occupying one specific plan of a supervisor. */
  public async countFarmersOnPlan(
    supervisorId: number,
    planCode: SystemPlanCode,
  ): Promise<number> {
    const expectedPlanId = this.buildPlanIdFromCode(supervisorId, planCode);
    return this.supervisions
      .createQueryBuilder("s")
      .where("s.supervisor_id = :supervisorId", { supervisorId })
      .andWhere("s.status = 'accepted'")
      .andWhere(
        "(s.plan_code = :planCode OR (s.plan_code IS NULL AND s.plan_id = :expectedPlanId))",
        { planCode, expectedPlanId },
      )
      .getCount();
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
  public async buildSupervisorPlan(
    supervisorId: number,
    template: SystemPlanTemplate,
  ): Promise<SupervisorPlan> {
    const currentFarmers = await this.countFarmersOnPlan(
      supervisorId,
      template.code,
    );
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

  getSystemPlans(): SystemPlanTemplate[] {
    return getSystemPlanTemplates();
  }

  async getPlansForSupervisor(supervisorId: number): Promise<SupervisorPlan[]> {
    if (!Number.isFinite(Number(supervisorId)) || Number(supervisorId) <= 0) {
      throw new BadRequestException("A valid supervisor ID is required.");
    }
    return Promise.all(
      SYSTEM_PLANS.map((template) =>
        this.buildSupervisorPlan(Number(supervisorId), template),
      ),
    );
  }

  async getPlanById(planId: number): Promise<SupervisorPlan> {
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

  async resolvePlan(input: {
    planId?: number | string;
    supervisorId?: number | string;
    planCode?: string;
    planNumber?: number | string;
  }): Promise<SupervisorPlan> {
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

  async getSupervisorCapacity(supervisorId: number) {
    const plans = await this.getPlansForSupervisor(supervisorId);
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
