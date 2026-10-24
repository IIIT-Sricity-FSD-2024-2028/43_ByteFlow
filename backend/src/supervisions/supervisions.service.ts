import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import {
  PlansService,
  MAX_FARMERS_PER_PLAN,
  MAX_TOTAL_FARMERS_PER_SUPERVISOR,
} from "../plans/plans.service";
import {
  filterVisibleSupervisors,
  isSupervisorVisibleToFarmers,
} from "../common/supervisors/supervisor-approval";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import {
  buildSupervisorPlanId,
} from "../plans/system-plans";
import { Supervision } from "./entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";

export interface RequestSupervisionDto {
  planId?: number;
  supervisorId?: number;
  planCode?: string;
  notes?: string;
  requestedStartDate?: string;
  billingCycle?: string;
  farmSize?: string;
  farmSizeMultiplier?: number;
  calculatedPrice?: number;
  totalPrice?: number;
}

export interface RespondSupervisionDto {
  status: "accepted" | "rejected";
  rejectionReason?: string;
  responseNotes?: string;
}

export interface DiscoverFilters {
  search?: string;
  crop?: string;
  experience?: string;
  qualification?: string;
  location?: string;
  minPrice?: number;
  maxPrice?: number;
}

@Injectable()
export class SupervisionsService {
  constructor(
    @InjectRepository(Supervision)
    private readonly repository: Repository<Supervision>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(SupervisorVerification)
    private readonly verifications: Repository<SupervisorVerification>,
    private readonly plansService: PlansService,
    private readonly broadcastGateway: BroadcastGateway,
    private readonly dataSource: DataSource,
  ) {}

  public async getSupervisorCapacity(supervisorId: number) {
    return this.plansService.getSupervisorCapacity(supervisorId);
  }

  private async verificationFor(userId: number) {
    return this.verifications.findOne({ where: { userId } });
  }

  private async buildSupervisorView(user: any, verification: any) {
    const plans = await this.plansService.getPlansForSupervisor(Number(user.id));
    const capacity = await this.plansService.getSupervisorCapacity(Number(user.id));
    const availablePlans = plans.filter((p) => !p.isFull);

    const profileName =
      user.name ||
      `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
      null;

    return {
      id: user.id,
      name: profileName,
      email: user.email || null,
      phone: user.phone || null,
      status: user.status || null,
      isVerified: true,
      isApproved: true,

      qualification:
        verification?.education?.highestQualification ||
        user.qualification ||
        null,
      fieldOfStudy: verification?.education?.fieldOfStudy || null,
      institution: verification?.education?.institution || null,
      experience:
        verification?.experience?.yearsOfExperience || user.experience || null,
      expertise: verification?.experience?.skills || user.expertise || null,
      previousEmployers: verification?.experience?.previousEmployers || null,
      certifications: verification?.certifications || user.certifications || [],
      serviceArea: user.serviceArea || user.field || null,
      bio: user.bio || null,

      rating: user.rating ?? null,
      reviewCount: user.reviewCount ?? null,

      totalFarmersCount: capacity.currentFarmers,
      maxCapacity: MAX_TOTAL_FARMERS_PER_SUPERVISOR,
      availableSlots: capacity.availableSlots,
      isFullyBooked: capacity.isFull,
      plansCount: plans.length,
      availablePlansCount: availablePlans.length,
      plans,
      minPrice: plans.length ? Math.min(...plans.map((p) => p.price)) : null,
      approvedAt: verification?.updatedAt || null,
    };
  }

  async discoverSupervisors(filters: DiscoverFilters = {}) {
    const [supervisors, verificationRows] = await Promise.all([
      this.users.find({ where: { role: "Supervisor" as any } }),
      this.verifications.find(),
    ]);
    const visible = filterVisibleSupervisors(supervisors, verificationRows);
    if (!visible.length) return [];

    const views = await Promise.all(
      visible.map((user) =>
        this.buildSupervisorView(
          user,
          verificationRows.find((v) => Number(v.userId) === Number(user.id)),
        ),
      ),
    );

    return views.filter((sup: any) => {
      if (filters.location) {
        const loc = String(sup.serviceArea || "")
          .toLowerCase()
          .includes(filters.location.toLowerCase());
        if (!loc) return false;
      }
      if (filters.experience) {
        const years = parseInt(String(sup.experience ?? ""), 10);
        const required = parseInt(String(filters.experience), 10);
        if (Number.isFinite(required) && (!Number.isFinite(years) || years < required)) {
          return false;
        }
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const haystack = [
          sup.name,
          sup.expertise,
          sup.qualification,
          sup.serviceArea,
          sup.bio,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const matchesPlan = sup.plans.some(
          (p: any) =>
            p.title.toLowerCase().includes(q) ||
            p.services.some((s: string) => s.toLowerCase().includes(q)),
        );
        if (!haystack.includes(q) && !matchesPlan) return false;
      }
      if (filters.crop) {
        const cropQ = filters.crop.toLowerCase();
        const inExpertise = String(sup.expertise || "").toLowerCase().includes(cropQ);
        const inPlans = sup.plans.some((p: any) =>
          p.targetCrops.some((tc: string) => tc.toLowerCase().includes(cropQ)),
        );
        if (!inExpertise && !inPlans) return false;
      }
      if (filters.minPrice !== undefined && sup.minPrice !== null) {
        if (sup.minPrice < Number(filters.minPrice)) return false;
      }
      if (filters.maxPrice !== undefined && sup.minPrice !== null) {
        if (sup.minPrice > Number(filters.maxPrice)) return false;
      }
      if (filters.qualification) {
        const qual = String(sup.qualification || "").toLowerCase();
        if (!qual.includes(filters.qualification.toLowerCase())) return false;
      }
      return true;
    });
  }

  async getSupervisorProfile(supervisorId: number) {
    const user = await this.users.findOne({
      where: { id: supervisorId, role: "Supervisor" as any },
    });
    if (!user) {
      throw new NotFoundException(`Supervisor with ID ${supervisorId} not found.`);
    }
    const verification = await this.verificationFor(supervisorId);
    if (!isSupervisorVisibleToFarmers(user, verification)) {
      throw new ForbiddenException(
        "This supervisor is not yet approved by the FarmOps admin and is not available.",
      );
    }
    return this.buildSupervisorView(user, verification);
  }

  async requestSupervision(farmerId: number, dto: RequestSupervisionDto) {
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException("Farmer user not found.");

    const plan = await this.plansService.resolvePlan({
      planId: dto.planId,
      supervisorId: dto.supervisorId,
      planCode: dto.planCode,
    });

    const supervisor = await this.users.findOne({
      where: { id: plan.supervisorId },
    });
    if (!supervisor) {
      throw new NotFoundException(
        "The supervisor associated with this plan was not found.",
      );
    }
    const verification = await this.verificationFor(plan.supervisorId);
    if (!isSupervisorVisibleToFarmers(supervisor, verification)) {
      throw new BadRequestException(
        "This supervisor is not approved by the FarmOps admin and cannot accept requests.",
      );
    }

    const startDate =
      dto.requestedStartDate || new Date().toISOString().split("T")[0];

    const created = await this.dataSource.transaction(async (manager) => {
      await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        `supervision:${plan.supervisorId}`,
      ]);

      // Re-check capacity under the lock so parallel requests cannot overbook.
      const livePlan = await this.plansService.resolvePlan({
        planId: plan.id,
        supervisorId: plan.supervisorId,
        planCode: plan.code,
      });
      if (livePlan.isFull) {
        throw new BadRequestException(
          `The ${livePlan.title} is full (${MAX_FARMERS_PER_PLAN}/${MAX_FARMERS_PER_PLAN} farmers). Please choose another available plan.`,
        );
      }
      const capacity = await this.plansService.getSupervisorCapacity(
        plan.supervisorId,
      );
      if (capacity.currentFarmers >= MAX_TOTAL_FARMERS_PER_SUPERVISOR) {
        throw new BadRequestException(
          `This supervisor has reached maximum capacity (${MAX_TOTAL_FARMERS_PER_SUPERVISOR}/${MAX_TOTAL_FARMERS_PER_SUPERVISOR} farmers).`,
        );
      }

      const repo = manager.getRepository(Supervision);
      const duplicate = await repo
        .createQueryBuilder("s")
        .where("s.farmer_id = :farmerId", { farmerId })
        .andWhere("s.supervisor_id = :supervisorId", {
          supervisorId: plan.supervisorId,
        })
        .andWhere(
          "(s.plan_code = :planCode OR (s.plan_code IS NULL AND s.plan_id = :planId))",
          { planCode: plan.code, planId: plan.id },
        )
        .andWhere("s.status IN ('pending','accepted')")
        .getOne();
      if (duplicate) {
        throw new BadRequestException(
          duplicate.status === "accepted"
            ? "You already have an active supervision agreement for this plan."
            : "You already have a pending supervision request for this plan.",
        );
      }

      const entity = repo.create({
        farmerId: Number(farmer.id),
        farmerName:
          farmer.name ||
          `${farmer.firstName || ""} ${farmer.lastName || ""}`.trim() ||
          null,
        farmerEmail: farmer.email || null,
        farmerPhone: farmer.phone || null,
        farmerLocation: (farmer as any).farmerProfile?.location
          ? [
              (farmer as any).farmerProfile.location.villageTown,
              (farmer as any).farmerProfile.location.district,
              (farmer as any).farmerProfile.location.state,
            ]
              .filter(Boolean)
              .join(", ")
          : null,
        supervisorId: Number(plan.supervisorId),
        supervisorName:
          supervisor.name ||
          `${supervisor.firstName || ""} ${supervisor.lastName || ""}`.trim() ||
          null,
        supervisorEmail: supervisor.email || null,
        supervisorPhone: supervisor.phone || null,
        planId: plan.id,
        planCode: plan.code,
        planNumber: plan.planNumber,
        planSnapshot: {
          id: plan.id,
          code: plan.code,
          planNumber: plan.planNumber,
          title: plan.title,
          description: plan.description,
          services: [...plan.services],
          targetCrops: [...plan.targetCrops],
          duration: plan.duration,
          price: plan.price,
          frequency: plan.frequency,
          limitations: plan.limitations,
        },
        notes: dto.notes || "",
        requestedStartDate: startDate,
        billingCycle: dto.billingCycle || "monthly",
        farmSize: dto.farmSize || null,
        farmSizeMultiplier: Number(dto.farmSizeMultiplier) || 1,
        calculatedPrice: Number(dto.calculatedPrice) || plan.price,
        totalPrice: Number(dto.totalPrice) || plan.price,
        status: "pending",
      } as any) as unknown as Supervision;
      return repo.save(entity);
    });

    this.broadcastGateway.broadcastSupervisionChange("created", created);
    return created;
  }

  async getFarmerSupervisions(farmerId: number) {
    return this.repository.find({
      where: { farmerId },
      order: { createdAt: "DESC" },
    });
  }

  async getMySupervisionSummary(farmerId: number) {
    const list = await this.getFarmerSupervisions(farmerId);
    return list.map((s: any) => ({
      id: s.id,
      supervisorId: s.supervisorId,
      supervisorName: s.supervisorName,
      planTitle: s.planSnapshot?.title || "Supervision Plan",
      planCode: s.planCode,
      price: Number(s.totalPrice || s.planSnapshot?.price || 0),
      duration: s.planSnapshot?.duration || "3 Months",
      frequency: s.planSnapshot?.frequency || "Weekly",
      services: s.planSnapshot?.services || [],
      notes: s.notes || "",
      requestedStartDate: s.requestedStartDate || null,
      startDate: s.startDate || null,
      endDate: s.endDate || null,
      status: s.status,
      rejectionReason: s.rejectionReason || null,
      createdAt: s.createdAt,
    }));
  }

  async getMySupervisionStatus(farmerId: number) {
    const requests = await this.getMySupervisionSummary(farmerId);
    const accepted = requests.find((r: any) => r.status === "accepted") || null;
    const pending = requests.filter((r: any) => r.status === "pending");
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    const profileCompleted = !!farmer?.farmerProfileCompleted;
    const paymentStatus: "paid" | "unpaid" =
      farmer?.paymentStatus === "paid" ? "paid" : "unpaid";
    const locked = !(accepted && paymentStatus === "paid");

    let state:
      | "profile_incomplete"
      | "no_supervisor"
      | "request_pending"
      | "payment_pending"
      | "unlocked" = "unlocked";
    let message = "";

    if (!profileCompleted) {
      state = "profile_incomplete";
      message = "Please complete your farmer profile first.";
    } else if (requests.length === 0 || (!accepted && pending.length === 0)) {
      state = "no_supervisor";
      message = "Please choose a supervisor first to access this feature.";
    } else if (!accepted) {
      state = "request_pending";
      message = "Your supervisor request is pending approval.";
    } else if (paymentStatus !== "paid") {
      state = "payment_pending";
      message =
        "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.";
    }

    let assignedSupervisor = null;
    if (accepted && (accepted as any).supervisorId) {
      const supUser: any = await this.users.findOne({
        where: { id: (accepted as any).supervisorId },
      });
      if (supUser) {
        assignedSupervisor = {
          id: supUser.id,
          name: supUser.name || (accepted as any).supervisorName,
          email: supUser.email || null,
          phone: supUser.phone || null,
          qualification: supUser.qualification || "Agricultural Specialist",
          experience: supUser.experience || "5+ Years",
          serviceArea: supUser.serviceArea || "Regional",
        };
      }
    }

    return {
      hasRequest: requests.length > 0,
      assigned: accepted,
      assignedSupervisor,
      pendingCount: pending.length,
      paymentStatus,
      locked,
      state,
      message,
      profileCompleted,
      showChooseBanner: profileCompleted && !accepted && pending.length === 0,
      requests,
    };
  }

  async getSupervisorSupervisions(supervisorId: number) {
    const supervisions = await this.repository.find({
      where: { supervisorId },
      order: { createdAt: "DESC" },
    });
    return {
      supervisions,
      capacityStats: await this.plansService.getSupervisorCapacity(supervisorId),
    };
  }

  async respondSupervisionRequest(
    id: number,
    supervisorId: number,
    dto: RespondSupervisionDto,
  ) {
    if (dto.status !== "accepted" && dto.status !== "rejected") {
      throw new BadRequestException("Status must be 'accepted' or 'rejected'.");
    }

    const { request, farmer } = await this.dataSource.transaction(
      async (manager) => {
        await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
          `supervision:${supervisorId}`,
        ]);
        const repo = manager.getRepository(Supervision);
        const request = await repo.findOne({ where: { id } });
        if (!request) {
          throw new NotFoundException(
            `Supervision request with ID ${id} not found.`,
          );
        }
        if (Number(request.supervisorId) !== Number(supervisorId)) {
          throw new ForbiddenException(
            "You can only respond to supervision requests sent to you.",
          );
        }

        const farmer = await manager.getRepository(User).findOne({
          where: { id: request.farmerId },
        });

        if (dto.status === "accepted") {
          const plan = await this.plansService.resolvePlan({
            planId: request.planId,
            supervisorId: request.supervisorId,
            planCode: request.planCode,
          });
          if (plan.currentFarmers >= MAX_FARMERS_PER_PLAN) {
            throw new BadRequestException(
              `Cannot accept: ${plan.title} has reached its maximum capacity of ${MAX_FARMERS_PER_PLAN} farmers.`,
            );
          }
          const capacity = await this.plansService.getSupervisorCapacity(
            request.supervisorId,
          );
          if (capacity.currentFarmers >= MAX_TOTAL_FARMERS_PER_SUPERVISOR) {
            throw new BadRequestException(
              `Cannot accept: you have reached your maximum overall capacity of ${MAX_TOTAL_FARMERS_PER_SUPERVISOR} farmers.`,
            );
          }

          request.status = "accepted";
          request.respondedAt = new Date();
          request.responseNotes = dto.responseNotes || null;
          request.startDate =
            request.requestedStartDate || new Date().toISOString().split("T")[0];
          request.endDate = this.calculateEndDate(
            request.startDate,
            request.billingCycle,
            plan.duration,
          );

          if (farmer) {
            farmer.assignedSupervisorId = Number(supervisorId);
            farmer.assignedSupervisorName =
              request.supervisorName || farmer.assignedSupervisorName;
            farmer.activePlanId = plan.id;
            farmer.activePlanCode = plan.code;
            farmer.activePlanTitle = plan.title;
            if (farmer.paymentStatus !== "paid") {
              farmer.paymentStatus = "unpaid";
            }
            await manager.getRepository(User).save(farmer);
          }
        } else {
          request.status = "rejected";
          request.rejectionReason =
            dto.rejectionReason || "Request declined by supervisor.";
          request.respondedAt = new Date();
        }

        return { request: await repo.save(request), farmer };
      },
    );

    this.broadcastGateway.broadcastSupervisionChange("updated", request);
    if (farmer) this.broadcastGateway.broadcastUserChange("updated", farmer);
    return request;
  }

  private calculateEndDate(
    startDateStr: string,
    billingCycle?: string,
    planDuration?: string,
  ): string {
    const start = new Date(startDateStr);
    const cycle = (billingCycle || "").toLowerCase();
    if (cycle.includes("5 year") || cycle.includes("five") || cycle.includes("60")) {
      start.setFullYear(start.getFullYear() + 5);
    } else if (cycle.includes("year")) {
      start.setFullYear(start.getFullYear() + 1);
    } else if (cycle.includes("month")) {
      start.setMonth(start.getMonth() + 1);
    } else {
      const duration = (planDuration || "3 Months").toLowerCase();
      if (duration.includes("year")) {
        start.setFullYear(start.getFullYear() + (parseInt(duration, 10) || 1));
      } else {
        start.setMonth(start.getMonth() + (parseInt(duration, 10) || 3));
      }
    }
    return start.toISOString().split("T")[0];
  }

  async cancelSupervision(
    id: number,
    userId: number,
    userRole: string,
    reason?: string,
  ) {
    const { request, farmer } = await this.dataSource.transaction(
      async (manager) => {
        const repo = manager.getRepository(Supervision);
        const request = await repo.findOne({ where: { id } });
        if (!request) {
          throw new NotFoundException(
            `Supervision request with ID ${id} not found.`,
          );
        }
        if (
          Number(request.farmerId) !== Number(userId) &&
          Number(request.supervisorId) !== Number(userId) &&
          userRole !== "Admin"
        ) {
          throw new ForbiddenException(
            "Not authorized to cancel this supervision.",
          );
        }

        request.status = "cancelled";
        request.cancelledReason = reason || "Cancelled by user";

        const farmer = await manager.getRepository(User).findOne({
          where: { id: request.farmerId },
        });
        if (
          farmer &&
          Number(farmer.assignedSupervisorId) === Number(request.supervisorId)
        ) {
          const other = await repo
            .createQueryBuilder("s")
            .where("s.id <> :id", { id })
            .andWhere("s.farmer_id = :farmerId", { farmerId: request.farmerId })
            .andWhere("s.status = 'accepted'")
            .getOne();
          if (!other) {
            farmer.assignedSupervisorId = null;
            farmer.assignedSupervisorName = null;
            farmer.activePlanId = null;
            farmer.activePlanCode = null;
            farmer.activePlanTitle = null;
            await manager.getRepository(User).save(farmer);
          }
        }

        return { request: await repo.save(request), farmer };
      },
    );

    this.broadcastGateway.broadcastSupervisionChange("updated", request);
    if (farmer) this.broadcastGateway.broadcastUserChange("updated", farmer);
    return request;
  }
}
