import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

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
  private ensureStore() {
    if (!inMemoryStore.supervisions) {
      inMemoryStore.supervisions = [];
    }
    if (!inMemoryStore.plans) {
      inMemoryStore.plans = [];
    }
    if (!inMemoryStore.idCounters) {
      inMemoryStore.idCounters = {};
    }
    if (!inMemoryStore.idCounters.supervisions) {
      inMemoryStore.idCounters.supervisions = 0;
    }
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

    const result = supervisors.map((sup: any) => {
      const verif = verifications.find((v: any) => Number(v.userId) === Number(sup.id)) || {};
      const plans = (inMemoryStore.plans || []).filter((p: any) => Number(p.supervisorId) === Number(sup.id) && p.isActive !== false);

      const activeFarmersCount = (inMemoryStore.users || []).filter(
        (u: any) => u.role === "Farmer" && (Number(u.assignedSupervisorId) === Number(sup.id) || Number(u.supervisorId) === Number(sup.id))
      ).length;

      const activeSupervisionsCount = (inMemoryStore.supervisions || []).filter(
        (s: any) => Number(s.supervisorId) === Number(sup.id) && s.status === "accepted"
      ).length;

      const totalSupervised = Math.max(activeFarmersCount, activeSupervisionsCount);

      const minPrice = plans.length > 0 ? Math.min(...plans.map((p: any) => p.price || 0)) : 0;

      // Extract skills / crops / qualifications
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
        isVerified: verif.status === "VERIFIED" || sup.status === "VERIFIED" || sup.status === "active",
        qualification,
        experience,
        expertise,
        serviceArea,
        bio,
        rating: sup.rating || 4.8,
        reviewCount: sup.reviewCount || 14,
        activeFarmersCount: totalSupervised,
        plansCount: plans.length,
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
          p.targetCrops.some((tc: string) => tc.toLowerCase().includes(cropQ))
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
    const supervisors = await this.discoverSupervisors({});
    const supervisor = supervisors.find((s: any) => Number(s.id) === Number(supervisorId));
    if (!supervisor) {
      throw new NotFoundException(`Supervisor with ID ${supervisorId} not found.`);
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

    const supervisor = inMemoryStore.users.find((u: any) => Number(u.id) === Number(plan.supervisorId));
    if (!supervisor) {
      throw new NotFoundException("Supervisor associated with this plan not found.");
    }

    // Check for existing pending request for the EXACT SAME plan & farmer
    const existingSamePlan = inMemoryStore.supervisions.find(
      (s: any) =>
        Number(s.farmerId) === Number(farmerId) &&
        Number(s.planId) === Number(plan.id) &&
        s.status === "pending"
    );

    if (existingSamePlan) {
      throw new BadRequestException("You already have a pending supervision request for this exact plan.");
    }

    const startDate = dto.requestedStartDate || new Date().toISOString().split("T")[0];

    const newRequest = {
      id: getNextId("supervisions" as any),
      farmerId: Number(farmer.id),
      farmerName: farmer.name || `${farmer.firstName || ''} ${farmer.lastName || ''}`.trim() || `Farmer #${farmerId}`,
      farmerEmail: farmer.email || 'farmer@farmops.com',
      farmerPhone: farmer.phone || '+91 98765 43210',
      farmerLocation: farmer.location || farmer.district || 'Regional Farm District',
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
      farmSize: dto.farmSize || "Not specified",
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
    return inMemoryStore.supervisions.filter((s: any) => Number(s.supervisorId) === Number(supervisorId));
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

    request.status = dto.status;
    request.respondedAt = new Date().toISOString();
    request.updatedAt = new Date().toISOString();

    if (dto.status === "rejected") {
      request.rejectionReason = dto.rejectionReason || "Request declined by supervisor.";
    } else if (dto.status === "accepted") {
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

      // Update farmer's assignedSupervisorId in user record
      const farmer = inMemoryStore.users.find((u: any) => Number(u.id) === Number(request.farmerId));
      if (farmer) {
        farmer.assignedSupervisorId = Number(supervisorId);
      }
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

    // If active supervisor assignment, unassign if needed
    if (request.farmerId) {
      const farmer = inMemoryStore.users.find((u: any) => Number(u.id) === Number(request.farmerId));
      if (farmer && Number(farmer.assignedSupervisorId) === Number(request.supervisorId)) {
        // check if other active supervision exists
        const hasOtherActive = inMemoryStore.supervisions.some(
          (s: any) => Number(s.id) !== Number(id) && Number(s.farmerId) === Number(request.farmerId) && s.status === "accepted"
        );
        if (!hasOtherActive) {
          delete farmer.assignedSupervisorId;
        }
      }
    }

    await saveStore();
    return request;
  }
}
