import { Injectable, NotFoundException, ForbiddenException, BadRequestException, Inject, forwardRef } from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { PlansService, MAX_FARMERS_PER_PLAN, MAX_PLANS_PER_SUPERVISOR, MAX_TOTAL_FARMERS_PER_SUPERVISOR } from "../plans/plans.service";

export interface RequestSupervisionDto {
  planId: number;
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

@Injectable()
export class SupervisionsService {
  constructor(
    @Inject(forwardRef(() => PlansService))
    private readonly plansService: PlansService
  ) {}

  private ensureStore() {
    if (!inMemoryStore.supervisions) {
      inMemoryStore.supervisions = [];
    }
    if (!inMemoryStore.plans) {
      inMemoryStore.plans = [];
    }
    if (!inMemoryStore.users) {
      inMemoryStore.users = [];
    }
    if (!inMemoryStore.supervisorVerifications) {
      inMemoryStore.supervisorVerifications = [];
    }
    if (!inMemoryStore.idCounters) {
      inMemoryStore.idCounters = {};
    }
    if (!inMemoryStore.idCounters.supervisions) {
      inMemoryStore.idCounters.supervisions = 0;
    }
  }

  public getPlanCapacity(planId: number, supervisorId: number) {
    const activeSupervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) => Number(s.planId) === Number(planId) && s.status === "accepted"
    );
    const currentFarmers = activeSupervisions.length;
    const capacity = MAX_FARMERS_PER_PLAN;
    const availableSlots = Math.max(0, capacity - currentFarmers);
    const isFull = currentFarmers >= capacity;
    const availability = isFull ? "Full" : "Available";

    return {
      capacity,
      currentFarmers,
      availableSlots,
      isFull,
      availability,
    };
  }

  public getSupervisorCapacity(supervisorId: number) {
    const activeSupervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) => Number(s.supervisorId) === Number(supervisorId) && s.status === "accepted"
    );
    const currentFarmers = activeSupervisions.length;
    const maxCapacity = MAX_TOTAL_FARMERS_PER_SUPERVISOR;
    const availableSlots = Math.max(0, maxCapacity - currentFarmers);
    const isFull = currentFarmers >= maxCapacity;

    const plans = inMemoryStore.plans.filter(
      (p: any) => Number(p.supervisorId) === Number(supervisorId) && p.isActive !== false
    );
    const planBreakdowns = plans.map((p: any) => ({
      planId: p.id,
      title: p.title,
      ...this.getPlanCapacity(p.id, supervisorId),
    }));

    return {
      currentFarmers,
      maxCapacity,
      availableSlots,
      isFull,
      planBreakdowns,
    };
  }

  async discoverSupervisors(filters: {
    search?: string;
    crop?: string;
    experience?: string;
    qualification?: string;
    location?: string;
    minPrice?: number;
    maxPrice?: number;
  }) {
    this.ensureStore();
    const supervisors = inMemoryStore.users.filter((u: any) => u.role === "Supervisor");
    const verifications = inMemoryStore.supervisorVerifications || [];

    // Filter to only verified supervisors
    const verifiedSupervisors = supervisors.filter((sup: any) => {
      const verif = verifications.find((v: any) => Number(v.userId) === Number(sup.id)) || {};
      return verif.status === "VERIFIED" || sup.status === "VERIFIED" || sup.isVerified === true;
    });

    const result = verifiedSupervisors.map((sup: any) => {
      const verif = verifications.find((v: any) => Number(v.userId) === Number(sup.id)) || {};
      this.plansService.ensureSupervisorDefaultPlans(Number(sup.id));

      const rawPlans = (inMemoryStore.plans || []).filter(
        (p: any) => Number(p.supervisorId) === Number(sup.id) && p.isActive !== false
      );

      const plans = rawPlans.map((p: any) => {
        const cap = this.getPlanCapacity(p.id, sup.id);
        return {
          ...p,
          ...cap,
        };
      });

      const supCapacity = this.getSupervisorCapacity(sup.id);
      const availablePlans = plans.filter((p: any) => !p.isFull);
      const minPrice = plans.length > 0 ? Math.min(...plans.map((p: any) => Number(p.price) || 0)) : 0;

      const qualification = verif.education?.highestQualification || sup.qualification || "B.Sc Agriculture";
      const experience = verif.experience?.yearsOfExperience || sup.experience || "5+ Years";
      const expertise = verif.experience?.skills || sup.expertise || "Crop Health, Soil Management, Pest Guidance";
      const serviceArea = sup.location || sup.serviceArea || "Regional Farm District";
      const bio = sup.bio || `Certified supervisor with over ${experience} in organic & sustainable farming.`;

      return {
        id: sup.id,
        name: sup.name || `${sup.firstName || ''} ${sup.lastName || ''}`.trim() || 'Supervisor',
        email: sup.email,
        phone: sup.phone,
        status: sup.status || "active",
        isVerified: true,
        qualification,
        experience,
        expertise,
        serviceArea,
        bio,
        rating: sup.rating || 4.8,
        reviewCount: sup.reviewCount || 14,
        totalFarmersCount: supCapacity.currentFarmers,
        maxCapacity: MAX_TOTAL_FARMERS_PER_SUPERVISOR,
        availableSlots: supCapacity.availableSlots,
        isFullyBooked: supCapacity.isFull || availablePlans.length === 0,
        plansCount: plans.length,
        availablePlansCount: availablePlans.length,
        plans,
        minPrice,
      };
    });

    // Apply filtering
    return result.filter((sup: any) => {
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const matchesName = sup.name.toLowerCase().includes(q);
        const matchesExpertise = sup.expertise.toLowerCase().includes(q);
        const matchesQual = sup.qualification.toLowerCase().includes(q);
        const matchesLoc = sup.serviceArea.toLowerCase().includes(q);
        if (!matchesName && !matchesExpertise && !matchesQual && !matchesLoc) return false;
      }
      if (filters.crop) {
        const cropQ = filters.crop.toLowerCase();
        const matchesInExp = sup.expertise.toLowerCase().includes(cropQ);
        const matchesInPlans = sup.plans.some((p: any) =>
          p.targetCrops && p.targetCrops.some((tc: string) => tc.toLowerCase().includes(cropQ))
        );
        if (!matchesInExp && !matchesInPlans) return false;
      }
      if (filters.location && !sup.serviceArea.toLowerCase().includes(filters.location.toLowerCase())) {
        return false;
      }
      if (filters.minPrice !== undefined && sup.minPrice < Number(filters.minPrice)) {
        return false;
      }
      if (filters.maxPrice !== undefined && sup.minPrice > Number(filters.maxPrice)) {
        return false;
      }
      return true;
    });
  }

  async getSupervisorProfile(supervisorId: number) {
    this.ensureStore();
    this.plansService.ensureSupervisorDefaultPlans(Number(supervisorId));
    const supervisors = await this.discoverSupervisors({});
    let supervisor = supervisors.find((s: any) => Number(s.id) === Number(supervisorId));

    if (!supervisor) {
      // If not in verified list yet, load base user if supervisor
      const user = inMemoryStore.users.find((u: any) => Number(u.id) === Number(supervisorId) && u.role === "Supervisor");
      if (!user) {
        throw new NotFoundException(`Supervisor with ID ${supervisorId} not found.`);
      }
      const rawPlans = inMemoryStore.plans.filter((p: any) => Number(p.supervisorId) === Number(user.id));
      const plans = rawPlans.map((p: any) => ({
        ...p,
        ...this.getPlanCapacity(p.id, user.id),
      }));
      const supCapacity = this.getSupervisorCapacity(user.id);
      supervisor = {
        id: user.id,
        name: user.name || 'Supervisor',
        email: user.email,
        phone: user.phone,
        status: user.status || 'active',
        isVerified: true,
        qualification: user.qualification || 'Agricultural Specialist',
        experience: user.experience || '5+ Years',
        expertise: user.expertise || 'Agronomy & Crop Management',
        serviceArea: user.location || 'Regional Farm District',
        bio: user.bio || 'Experienced agricultural supervisor.',
        rating: user.rating || 4.8,
        reviewCount: user.reviewCount || 12,
        totalFarmersCount: supCapacity.currentFarmers,
        maxCapacity: MAX_TOTAL_FARMERS_PER_SUPERVISOR,
        availableSlots: supCapacity.availableSlots,
        isFullyBooked: supCapacity.isFull,
        plansCount: plans.length,
        availablePlansCount: plans.filter((p: any) => !p.isFull).length,
        plans,
        minPrice: plans.length > 0 ? Math.min(...plans.map((p: any) => Number(p.price) || 0)) : 0,
      };
    }
    return supervisor;
  }

  async requestSupervision(farmerId: number, dto: RequestSupervisionDto) {
    this.ensureStore();
    const farmer = inMemoryStore.users.find((u: any) => Number(u.id) === Number(farmerId));
    if (!farmer) {
      throw new NotFoundException("Farmer user not found.");
    }

    const plan = inMemoryStore.plans.find((p: any) => Number(p.id) === Number(dto.planId));
    if (!plan) {
      throw new NotFoundException("Supervision plan not found.");
    }
    if (plan.isActive === false) {
      throw new BadRequestException("This supervision plan is currently inactive and cannot be requested.");
    }

    // Capacity Check 1: Check if the plan is full (Max 3 farmers per plan)
    const planCapacity = this.getPlanCapacity(plan.id, plan.supervisorId);
    if (planCapacity.isFull) {
      throw new BadRequestException(`This plan (${plan.title}) is full (3/3 farmers). Please choose another available plan.`);
    }

    // Capacity Check 2: Check if supervisor has reached total capacity (Max 9 farmers)
    const supCapacity = this.getSupervisorCapacity(plan.supervisorId);
    if (supCapacity.isFull) {
      throw new BadRequestException("This supervisor has reached maximum capacity (9/9 farmers).");
    }

    const supervisor = inMemoryStore.users.find((u: any) => Number(u.id) === Number(plan.supervisorId));
    if (!supervisor) {
      throw new NotFoundException("Supervisor associated with this plan not found.");
    }

    // Check for existing pending or active request for the EXACT SAME plan & farmer
    const existingSamePlan = inMemoryStore.supervisions.find(
      (s: any) =>
        Number(s.farmerId) === Number(farmerId) &&
        Number(s.planId) === Number(plan.id) &&
        (s.status === "pending" || s.status === "accepted")
    );

    if (existingSamePlan) {
      if (existingSamePlan.status === "accepted") {
        throw new BadRequestException("You already have an active supervision agreement for this plan.");
      }
      throw new BadRequestException("You already have a pending supervision request for this exact plan.");
    }

    const startDate = dto.requestedStartDate || new Date().toISOString().split("T")[0];

    const newRequest = {
      id: getNextId("supervisions" as any),
      farmerId: Number(farmer.id),
      farmerName: farmer.name || `${farmer.firstName || ''} ${farmer.lastName || ''}`.trim() || `Farmer #${farmerId}`,
      farmerEmail: farmer.email || 'farmer@farmops.com',
      farmerPhone: farmer.phone || '+91 98765 43210',
      farmerLocation: farmer.district ? `${farmer.village ? farmer.village + ', ' : ''}${farmer.district}, ${farmer.state || ''}` : (farmer.location || 'Regional Farm District'),
      supervisorId: Number(plan.supervisorId),
      supervisorName: supervisor.name || `${supervisor.firstName || ''} ${supervisor.lastName || ''}`.trim() || `Supervisor #${plan.supervisorId}`,
      supervisorEmail: supervisor.email,
      supervisorPhone: supervisor.phone,
      planId: Number(plan.id),
      planSnapshot: {
        id: Number(plan.id),
        title: plan.title,
        description: plan.description,
        services: Array.isArray(plan.services) ? plan.services : [plan.services],
        targetCrops: Array.isArray(plan.targetCrops) ? plan.targetCrops : [plan.targetCrops],
        duration: plan.duration || '3 Months',
        price: Number(plan.price) || 0,
        frequency: plan.frequency || 'Weekly check-ins',
        limitations: plan.limitations || '',
      },
      notes: dto.notes || "",
      requestedStartDate: startDate,
      startDate: null,
      endDate: null,
      billingCycle: dto.billingCycle || "monthly",
      farmSize: dto.farmSize || (farmer.crops ? `${farmer.crops.reduce((acc: number, c: any) => acc + (Number(c.area) || 0), 0)} acres` : "Not specified"),
      farmSizeMultiplier: Number(dto.farmSizeMultiplier) || 1,
      calculatedPrice: Number(dto.calculatedPrice) || Number(plan.price) || 0,
      totalPrice: Number(dto.totalPrice) || Number(plan.price) || 0,
      status: "pending",
      rejectionReason: null,
      responseNotes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    inMemoryStore.supervisions.push(newRequest);
    await saveStore();
    return newRequest;
  }

  async getFarmerSupervisions(farmerId: number) {
    this.ensureStore();
    return inMemoryStore.supervisions.filter((s: any) => Number(s.farmerId) === Number(farmerId));
  }

  async getSupervisorSupervisions(supervisorId: number) {
    this.ensureStore();
    const supervisions = inMemoryStore.supervisions.filter((s: any) => Number(s.supervisorId) === Number(supervisorId));
    const capacityStats = this.getSupervisorCapacity(supervisorId);

    return {
      supervisions,
      capacityStats,
    };
  }

  async respondSupervisionRequest(id: number, supervisorId: number, dto: RespondSupervisionDto) {
    this.ensureStore();
    const request = inMemoryStore.supervisions.find((s: any) => Number(s.id) === Number(id));
    if (!request) {
      throw new NotFoundException(`Supervision request with ID ${id} not found.`);
    }

    if (Number(request.supervisorId) !== Number(supervisorId)) {
      throw new ForbiddenException("You can only respond to supervision requests sent to you.");
    }

    if (dto.status !== "accepted" && dto.status !== "rejected") {
      throw new BadRequestException("Status must be 'accepted' or 'rejected'.");
    }

    if (dto.status === "accepted") {
      // STRICT CAPACITY RECHECK DURING APPROVAL
      // 1. Re-check plan capacity (Max 3 farmers)
      const planCap = this.getPlanCapacity(request.planId, supervisorId);
      if (planCap.currentFarmers >= MAX_FARMERS_PER_PLAN) {
        throw new BadRequestException(
          `Cannot accept request: This plan (${request.planSnapshot?.title || 'Selected Plan'}) has reached its maximum capacity of ${MAX_FARMERS_PER_PLAN} farmers.`
        );
      }

      // 2. Re-check supervisor total capacity (Max 9 farmers)
      const supCap = this.getSupervisorCapacity(supervisorId);
      if (supCap.currentFarmers >= MAX_TOTAL_FARMERS_PER_SUPERVISOR) {
        throw new BadRequestException(
          `Cannot accept request: You have reached your maximum overall capacity of ${MAX_TOTAL_FARMERS_PER_SUPERVISOR} farmers.`
        );
      }

      request.status = "accepted";
      request.respondedAt = new Date().toISOString();
      request.updatedAt = new Date().toISOString();
      request.startDate = request.requestedStartDate || new Date().toISOString().split("T")[0];

      // Calculate end date based on billing cycle, else plan duration
      const cycle = (request.billingCycle || "").toLowerCase();
      const start = new Date(request.startDate);
      if (cycle.includes("5 year") || cycle.includes("five") || cycle.includes("60")) {
        start.setFullYear(start.getFullYear() + 5);
      } else if (cycle.includes("year")) {
        start.setFullYear(start.getFullYear() + 1);
      } else if (cycle.includes("month")) {
        start.setMonth(start.getMonth() + 1);
      } else {
        const durationStr = request.planSnapshot?.duration || "3 Months";
        if (durationStr.toLowerCase().includes("month")) {
          const months = parseInt(durationStr, 10) || 3;
          start.setMonth(start.getMonth() + months);
        } else if (durationStr.toLowerCase().includes("year")) {
          const years = parseInt(durationStr, 10) || 1;
          start.setFullYear(start.getFullYear() + years);
        } else {
          start.setMonth(start.getMonth() + 3);
        }
      }
      request.endDate = start.toISOString().split("T")[0];

      // Update farmer entity in data store with assignment info
      const farmer = inMemoryStore.users.find((u: any) => Number(u.id) === Number(request.farmerId));
      if (farmer) {
        farmer.assignedSupervisorId = Number(supervisorId);
        farmer.activePlanId = Number(request.planId);
        farmer.activePlanTitle = request.planSnapshot?.title || "Supervision Plan";
      }
    } else {
      // Rejected
      request.status = "rejected";
      request.rejectionReason = dto.rejectionReason || "Request declined by supervisor.";
      request.respondedAt = new Date().toISOString();
      request.updatedAt = new Date().toISOString();
    }

    await saveStore();
    return request;
  }

  async cancelSupervision(id: number, userId: number, userRole: string, reason?: string) {
    this.ensureStore();
    const request = inMemoryStore.supervisions.find((s: any) => Number(s.id) === Number(id));
    if (!request) {
      throw new NotFoundException(`Supervision request with ID ${id} not found.`);
    }

    if (Number(request.farmerId) !== Number(userId) && Number(request.supervisorId) !== Number(userId) && userRole !== "Superuser") {
      throw new ForbiddenException("Not authorized to cancel this supervision.");
    }

    request.status = "cancelled";
    request.rejectionReason = reason || "Cancelled by user";
    request.updatedAt = new Date().toISOString();

    // If active supervisor assignment, unassign if no other active exists
    if (request.farmerId) {
      const farmer = inMemoryStore.users.find((u: any) => Number(u.id) === Number(request.farmerId));
      if (farmer && Number(farmer.assignedSupervisorId) === Number(request.supervisorId)) {
        const hasOtherActive = inMemoryStore.supervisions.some(
          (s: any) => Number(s.id) !== Number(id) && Number(s.farmerId) === Number(request.farmerId) && s.status === "accepted"
        );
        if (!hasOtherActive) {
          delete farmer.assignedSupervisorId;
          delete farmer.activePlanId;
          delete farmer.activePlanTitle;
        }
      }
    }

    await saveStore();
    return request;
  }
}
