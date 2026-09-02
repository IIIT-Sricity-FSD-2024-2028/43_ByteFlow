import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import {
  PlansService,
  MAX_FARMERS_PER_PLAN,
  MAX_TOTAL_FARMERS_PER_SUPERVISOR,
} from "../plans/plans.service";
import {
  getApprovedSupervisors,
  isSupervisorVisibleToFarmers,
} from "../common/supervisors/supervisor-approval";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import {
  buildSupervisorPlanId,
  getSystemPlanByCode,
} from "../plans/system-plans";

export interface RequestSupervisionDto {
  /** Encoded plan id (`supervisorId * 10 + planNumber`). */
  planId?: number;
  /** Alternative to planId: explicit supervisor + system plan code. */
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
    private readonly plansService: PlansService,
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  private ensureStore() {
    if (!inMemoryStore.supervisions) inMemoryStore.supervisions = [];
    if (!inMemoryStore.users) inMemoryStore.users = [];
    if (!inMemoryStore.supervisorVerifications) {
      inMemoryStore.supervisorVerifications = [];
    }
    if (!inMemoryStore.idCounters) inMemoryStore.idCounters = {};
    if (!inMemoryStore.idCounters.supervisions) {
      inMemoryStore.idCounters.supervisions = 0;
    }
  }

  public getSupervisorCapacity(supervisorId: number) {
    return this.plansService.getSupervisorCapacity(supervisorId);
  }

  /**
   * Build the farmer-facing view of a supervisor purely from stored data.
   * No placeholder ratings, bios, locations or farmer counts are invented -
   * missing fields are returned as null so the UI can show an empty state.
   */
  private buildSupervisorView(user: any) {
    const verification = (inMemoryStore.supervisorVerifications || []).find(
      (v: any) => Number(v.userId) === Number(user.id),
    );

    const plans = this.plansService.getPlansForSupervisor(Number(user.id));
    const capacity = this.plansService.getSupervisorCapacity(Number(user.id));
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
      serviceArea: user.serviceArea || user.location || user.district || null,
      bio: user.bio || null,

      // Only real, stored review data is exposed - never fabricated.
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

  /**
   * Farmer-facing supervisor discovery.
   * Only supervisors that exist in the database, have been approved by an
   * admin, and are still active are returned.
   */
  async discoverSupervisors(filters: DiscoverFilters = {}) {
    this.ensureStore();

    const approvedSupervisors = getApprovedSupervisors();

    if (approvedSupervisors.length === 0) {
      return [];
    }

    const systemPlanTemplates = this.plansService.getSystemPlans();

    const farmerCountCache = new Map<string, number>();
    const acceptedSupervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) => s && s.status === "accepted",
    );
    for (const sup of approvedSupervisors) {
      for (const template of systemPlanTemplates) {
        const planId = buildSupervisorPlanId(
          Number(sup.id),
          template.planNumber,
        );
        const count = acceptedSupervisions.filter((s: any) => {
          if (Number(s.supervisorId) !== Number(sup.id)) return false;
          if (s.planCode) return s.planCode === template.code;
          return Number(s.planId) === planId;
        }).length;
        farmerCountCache.set(`${sup.id}:${template.code}`, count);
      }
    }

    const filteredSupervisors = approvedSupervisors.filter((sup: any) => {
      if (filters.location) {
        const loc = (sup.serviceArea || sup.location || sup.district || "")
          .toLowerCase()
          .includes(filters.location.toLowerCase());
        if (!loc) return false;
      }
      if (filters.experience) {
        const verification = (inMemoryStore.supervisorVerifications || []).find(
          (v: any) => Number(v.userId) === Number(sup.id),
        );
        const years = parseInt(
          String(
            verification?.experience?.yearsOfExperience ?? sup.experience ?? "",
          ),
          10,
        );
        const required = parseInt(String(filters.experience), 10);
        if (
          Number.isFinite(required) &&
          (!Number.isFinite(years) || years < required)
        ) {
          return false;
        }
      }
      return true;
    });

    const result = filteredSupervisors.map((sup: any) =>
      this.buildSupervisorViewWithCache(sup, farmerCountCache),
    );

    return result.filter((sup) => {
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
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.services.some((s) => s.toLowerCase().includes(q)),
        );
        if (!haystack.includes(q) && !matchesPlan) return false;
      }

      if (filters.crop) {
        const cropQ = filters.crop.toLowerCase();
        const inExpertise = (sup.expertise || "").toLowerCase().includes(cropQ);
        const inPlans = sup.plans.some((p) =>
          p.targetCrops.some((tc) => tc.toLowerCase().includes(cropQ)),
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
        const qual = (sup.qualification || "").toLowerCase();
        if (!qual.includes(filters.qualification.toLowerCase())) return false;
      }

      return true;
    });
  }

  private buildSupervisorViewWithCache(
    user: any,
    farmerCountCache: Map<string, number>,
  ) {
    const verification = (inMemoryStore.supervisorVerifications || []).find(
      (v: any) => Number(v.userId) === Number(user.id),
    );

    const systemPlanTemplates = this.plansService.getSystemPlans();
    const plans = systemPlanTemplates.map((template) => {
      const count = farmerCountCache.get(`${user.id}:${template.code}`) || 0;
      const availableSlots = Math.max(0, MAX_FARMERS_PER_PLAN - count);
      return {
        ...template,
        services: [...template.services],
        targetCrops: [...template.targetCrops],
        id: buildSupervisorPlanId(Number(user.id), template.planNumber),
        supervisorId: Number(user.id),
        isActive: true,
        isSystemPlan: true,
        capacity: MAX_FARMERS_PER_PLAN,
        currentFarmers: count,
        availableSlots,
        isFull: count >= MAX_FARMERS_PER_PLAN,
        availability: count >= MAX_FARMERS_PER_PLAN ? "Full" : "Available",
      };
    });

    const currentFarmers = plans.reduce((sum, p) => sum + p.currentFarmers, 0);
    const maxCapacity = MAX_TOTAL_FARMERS_PER_SUPERVISOR;
    const capacity = {
      currentFarmers,
      maxCapacity,
      availableSlots: Math.max(0, maxCapacity - currentFarmers),
      isFull: plans.every((p) => p.isFull),
    };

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
      serviceArea: user.serviceArea || user.location || user.district || null,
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

  /**
   * Detailed profile for one supervisor. Unapproved supervisors are hidden
   * from farmers exactly like they are in discovery.
   */
  async getSupervisorProfile(supervisorId: number) {
    this.ensureStore();

    const user = inMemoryStore.users.find(
      (u: any) =>
        Number(u.id) === Number(supervisorId) && u.role === "Supervisor",
    );
    if (!user) {
      throw new NotFoundException(
        `Supervisor with ID ${supervisorId} not found.`,
      );
    }
    if (!isSupervisorVisibleToFarmers(user)) {
      throw new ForbiddenException(
        "This supervisor is not yet approved by the FarmOps admin and is not available.",
      );
    }

    return this.buildSupervisorView(user);
  }

  async requestSupervision(farmerId: number, dto: RequestSupervisionDto) {
    this.ensureStore();

    const farmer = inMemoryStore.users.find(
      (u: any) => Number(u.id) === Number(farmerId),
    );
    if (!farmer) {
      throw new NotFoundException("Farmer user not found.");
    }

    // Resolve the selected system plan (by encoded planId, or supervisor + code).
    const plan = this.plansService.resolvePlan({
      planId: dto.planId,
      supervisorId: dto.supervisorId,
      planCode: dto.planCode,
    });

    const supervisor = inMemoryStore.users.find(
      (u: any) => Number(u.id) === Number(plan.supervisorId),
    );
    if (!supervisor) {
      throw new NotFoundException(
        "The supervisor associated with this plan was not found.",
      );
    }
    if (!isSupervisorVisibleToFarmers(supervisor)) {
      throw new BadRequestException(
        "This supervisor is not approved by the FarmOps admin and cannot accept requests.",
      );
    }

    // Capacity gate 1: this specific plan must have fewer than 3 farmers.
    if (plan.isFull) {
      throw new BadRequestException(
        `The ${plan.title} is full (${MAX_FARMERS_PER_PLAN}/${MAX_FARMERS_PER_PLAN} farmers). Please choose another available plan.`,
      );
    }

    // Capacity gate 2: overall supervisor cap of 9 farmers.
    const capacity = this.plansService.getSupervisorCapacity(plan.supervisorId);
    if (capacity.currentFarmers >= MAX_TOTAL_FARMERS_PER_SUPERVISOR) {
      throw new BadRequestException(
        `This supervisor has reached maximum capacity (${MAX_TOTAL_FARMERS_PER_SUPERVISOR}/${MAX_TOTAL_FARMERS_PER_SUPERVISOR} farmers).`,
      );
    }

    const duplicate = inMemoryStore.supervisions.find(
      (s: any) =>
        Number(s.farmerId) === Number(farmerId) &&
        Number(s.supervisorId) === Number(plan.supervisorId) &&
        (s.planCode
          ? s.planCode === plan.code
          : Number(s.planId) === plan.id) &&
        (s.status === "pending" || s.status === "accepted"),
    );
    if (duplicate) {
      throw new BadRequestException(
        duplicate.status === "accepted"
          ? "You already have an active supervision agreement for this plan."
          : "You already have a pending supervision request for this plan.",
      );
    }

    const startDate =
      dto.requestedStartDate || new Date().toISOString().split("T")[0];
    const now = new Date().toISOString();

    const newRequest = {
      id: getNextId("supervisions" as any),

      farmerId: Number(farmer.id),
      farmerName:
        farmer.name ||
        `${farmer.firstName || ""} ${farmer.lastName || ""}`.trim() ||
        null,
      farmerEmail: farmer.email || null,
      farmerPhone: farmer.phone || null,
      farmerLocation: farmer.farmerProfile?.location
        ? [
            farmer.farmerProfile.location.villageTown,
            farmer.farmerProfile.location.district,
            farmer.farmerProfile.location.state,
          ]
            .filter(Boolean)
            .join(", ")
        : farmer.location || null,

      supervisorId: Number(plan.supervisorId),
      supervisorName:
        supervisor.name ||
        `${supervisor.firstName || ""} ${supervisor.lastName || ""}`.trim() ||
        null,
      supervisorEmail: supervisor.email || null,
      supervisorPhone: supervisor.phone || null,

      // Durable identity of the chosen system plan.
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
      startDate: null,
      endDate: null,
      billingCycle: dto.billingCycle || "monthly",
      farmSize: dto.farmSize || null,
      farmSizeMultiplier: Number(dto.farmSizeMultiplier) || 1,
      calculatedPrice: Number(dto.calculatedPrice) || plan.price,
      totalPrice: Number(dto.totalPrice) || plan.price,

      status: "pending",
      rejectionReason: null,
      responseNotes: null,
      createdAt: now,
      updatedAt: now,
    };

    inMemoryStore.supervisions.push(newRequest);
    await saveStore();
    this.broadcastGateway.broadcastSupervisionChange("created", newRequest);
    return newRequest;
  }

  async getFarmerSupervisions(farmerId: number) {
    this.ensureStore();
    return inMemoryStore.supervisions.filter(
      (s: any) => Number(s.farmerId) === Number(farmerId),
    );
  }

  /**
   * Lightweight, farmer-scoped summary for the dashboard's "My Supervisor"
   * card. Returns only the fields the card needs so the dashboard makes a single,
   * cheap request without pulling the heavy discovery payload.
   */
  async getMySupervisionSummary(farmerId: number) {
    this.ensureStore();
    const list = inMemoryStore.supervisions.filter(
      (s: any) => Number(s.farmerId) === Number(farmerId),
    );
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

  /**
   * Single, fast query that powers the farmer dashboard's supervisor section.
   * Includes the farmer's state, lock info, and payment status so the frontend
   * can render immediately with zero redundant roundtrips.
   */
  async getMySupervisionStatus(farmerId: number) {
    const startTime = Date.now();
    const logSlow = (operation: string, ms: number) => {
      if (ms > 50) {
        console.warn(
          `SLOW getMySupervisionStatus.${operation}: ${ms}ms farmerId=${farmerId}`,
        );
      }
    };

    this.ensureStore();
    const requests = await this.getMySupervisionSummary(farmerId);
    logSlow("getMySupervisionSummary", Date.now() - startTime);
    const accepted = requests.find((r: any) => r.status === "accepted") || null;
    const pending = requests.filter((r: any) => r.status === "pending");
    const farmer = inMemoryStore.users.find(
      (u: any) => Number(u.id) === Number(farmerId),
    );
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
    } else {
      state = "unlocked";
      message = "";
    }

    let assignedSupervisor = null;
    if (accepted && accepted.supervisorId) {
      const supUser = inMemoryStore.users.find(
        (u: any) => Number(u.id) === Number(accepted.supervisorId),
      );
      if (supUser) {
        assignedSupervisor = {
          id: supUser.id,
          name: supUser.name || accepted.supervisorName,
          email: supUser.email || null,
          phone: supUser.phone || null,
          qualification: supUser.qualification || "Agricultural Specialist",
          experience: supUser.experience || "5+ Years",
          serviceArea: supUser.serviceArea || supUser.district || "Regional",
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
    this.ensureStore();
    const supervisions = inMemoryStore.supervisions.filter(
      (s: any) => Number(s.supervisorId) === Number(supervisorId),
    );
    return {
      supervisions,
      capacityStats: this.plansService.getSupervisorCapacity(supervisorId),
    };
  }

  async respondSupervisionRequest(
    id: number,
    supervisorId: number,
    dto: RespondSupervisionDto,
  ) {
    this.ensureStore();

    const request = inMemoryStore.supervisions.find(
      (s: any) => Number(s.id) === Number(id),
    );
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
    if (dto.status !== "accepted" && dto.status !== "rejected") {
      throw new BadRequestException("Status must be 'accepted' or 'rejected'.");
    }

    const now = new Date().toISOString();

    const farmer = inMemoryStore.users.find(
      (u: any) => Number(u.id) === Number(request.farmerId),
    );

    if (dto.status === "accepted") {
      const plan = this.plansService.resolvePlan({
        planId: request.planId,
        supervisorId: request.supervisorId,
        planCode: request.planCode,
      });

      // Re-check the per-plan limit at acceptance time.
      if (plan.currentFarmers >= MAX_FARMERS_PER_PLAN) {
        throw new BadRequestException(
          `Cannot accept: ${plan.title} has reached its maximum capacity of ${MAX_FARMERS_PER_PLAN} farmers.`,
        );
      }

      const capacity = this.plansService.getSupervisorCapacity(
        request.supervisorId,
      );
      if (capacity.currentFarmers >= MAX_TOTAL_FARMERS_PER_SUPERVISOR) {
        throw new BadRequestException(
          `Cannot accept: you have reached your maximum overall capacity of ${MAX_TOTAL_FARMERS_PER_SUPERVISOR} farmers.`,
        );
      }

      request.status = "accepted";
      request.respondedAt = now;
      request.updatedAt = now;
      request.responseNotes = dto.responseNotes || null;
      request.startDate =
        request.requestedStartDate || new Date().toISOString().split("T")[0];
      request.endDate = this.calculateEndDate(
        request.startDate,
        request.billingCycle,
        plan.duration,
      );

      const supervisor = inMemoryStore.users.find(
        (u: any) => Number(u.id) === Number(supervisorId),
      );

      if (farmer) {
        farmer.assignedSupervisorId = Number(supervisorId);
        farmer.assignedSupervisorName =
          supervisor?.name || request.supervisorName;
        farmer.activePlanId = plan.id;
        farmer.activePlanCode = plan.code;
        farmer.activePlanTitle = plan.title;
        if (farmer.paymentStatus !== "paid") {
          farmer.paymentStatus = "unpaid";
        }
      }
    } else {
      request.status = "rejected";
      request.rejectionReason =
        dto.rejectionReason || "Request declined by supervisor.";
      request.respondedAt = now;
      request.updatedAt = now;
    }

    await saveStore();
    this.broadcastGateway.broadcastSupervisionChange("updated", request);
    if (farmer) {
      this.broadcastGateway.broadcastUserChange("updated", farmer);
    }
    return request;
  }

  private calculateEndDate(
    startDateStr: string,
    billingCycle?: string,
    planDuration?: string,
  ): string {
    const start = new Date(startDateStr);
    const cycle = (billingCycle || "").toLowerCase();

    if (
      cycle.includes("5 year") ||
      cycle.includes("five") ||
      cycle.includes("60")
    ) {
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
    this.ensureStore();

    const request = inMemoryStore.supervisions.find(
      (s: any) => Number(s.id) === Number(id),
    );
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
    request.rejectionReason = reason || "Cancelled by user";
    request.updatedAt = new Date().toISOString();

    const farmer = inMemoryStore.users.find(
      (u: any) => Number(u.id) === Number(request.farmerId),
    );
    if (
      farmer &&
      Number(farmer.assignedSupervisorId) === Number(request.supervisorId)
    ) {
      const hasOtherActive = inMemoryStore.supervisions.some(
        (s: any) =>
          Number(s.id) !== Number(id) &&
          Number(s.farmerId) === Number(request.farmerId) &&
          s.status === "accepted",
      );
      if (!hasOtherActive) {
        delete farmer.assignedSupervisorId;
        delete farmer.assignedSupervisorName;
        delete farmer.activePlanId;
        delete farmer.activePlanCode;
        delete farmer.activePlanTitle;
      }
    }

    await saveStore();
    this.broadcastGateway.broadcastSupervisionChange("updated", request);
    if (farmer) {
      this.broadcastGateway.broadcastUserChange("updated", farmer);
    }
    return request;
  }
}
