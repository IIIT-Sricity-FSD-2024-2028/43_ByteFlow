import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  OnModuleInit,
  OnModuleDestroy,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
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
import { BILLING_CYCLES, getFarmSize, pricePlan } from "../plans/plan-pricing";
import { NotificationsService } from "../notifications/notifications.service";
import { FarmLocationService } from "../farm-weather/farm-location.service";
import {
  configuredRadiusKm,
  haversineKm,
} from "../common/geo/distance";

export interface RequestSupervisionDto {
  planId?: number;
  supervisorId?: number;
  planCode?: string;
  notes?: string;
  requestedStartDate?: string;
  billingCycle?: string;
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

/** Product decision (2026-10-26): pending requests expire after 7 days. */
export const SUPERVISION_REQUEST_TTL_DAYS = 7;

@Injectable()
export class SupervisionsService implements OnModuleInit, OnModuleDestroy {
  private expiryTimer?: NodeJS.Timeout;
  private expiryRunning = false;
  constructor(
    @InjectRepository(Supervision)
    private readonly repository: Repository<Supervision>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(SupervisorVerification)
    private readonly verifications: Repository<SupervisorVerification>,
    private readonly plansService: PlansService,
    private readonly farmLocations: FarmLocationService,
    private readonly broadcastGateway: BroadcastGateway,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  public async getSupervisorCapacity(supervisorId: number) {
    return this.plansService.getSupervisorCapacity(supervisorId);
  }

  // ------------------------------------------------------------------
  // Scheduled expiry (G-20 M2)
  // ------------------------------------------------------------------

  onModuleInit(): void {
    // Correctness lives in the conditional UPDATE below, not in this timer: a
    // restart simply sweeps again, and several instances can run concurrently.
    this.expiryTimer = setInterval(() => {
      void this.runExpirySweep();
    }, 60_000);
    this.expiryTimer.unref?.();
    void this.runExpirySweep();
  }

  onModuleDestroy(): void {
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  /** Re-entrancy guard so a slow sweep cannot overlap itself in one process. */
  async runExpirySweep(): Promise<{ expired: number; ids: number[] }> {
    if (this.expiryRunning) return { expired: 0, ids: [] };
    this.expiryRunning = true;
    try {
      return await this.expireDueRequests();
    } catch {
      return { expired: 0, ids: [] };
    } finally {
      this.expiryRunning = false;
    }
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
      expertise: Array.isArray(verification?.experience?.skills)
        ? verification.experience.skills.join(", ")
        : verification?.experience?.skills || user.expertise || null,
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
    // The supervisor needs to know where the farm is (weather warnings, visits).
    const location = (farmer as any).farmerProfile?.location;
    if (!location?.district || !location?.state || !location?.pinCode) {
      throw new BadRequestException("Add your farm location before requesting a supervisor.");
    }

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

    // Geographic eligibility is re-checked here from the persisted farm
    // location and the supervisor's persisted workplace. The distance the
    // browser displayed is never trusted.
    const farmCoordinates = await this.farmLocations.getCoordinates(farmerId);
    if (!farmCoordinates) {
      throw new BadRequestException(
        "Confirm your farm location before requesting a supervisor.",
      );
    }
    const workplace = {
      latitude: Number(supervisor.workplaceLatitude),
      longitude: Number(supervisor.workplaceLongitude),
    };
    if (
      !Number.isFinite(workplace.latitude) ||
      !Number.isFinite(workplace.longitude)
    ) {
      throw new BadRequestException(
        "This supervisor has no verified workplace location and cannot accept requests.",
      );
    }
    const distanceKm = haversineKm(farmCoordinates, workplace);
    const radiusKm = configuredRadiusKm();
    if (distanceKm > radiusKm + 0.001) {
      throw new BadRequestException(
        `This supervisor's workplace is ${Math.round(distanceKm * 10) / 10} km from your farm, outside the ${radiusKm} km service limit. Choose a supervisor nearer your farm.`,
      );
    }

    // Priced here from the saved profile; amounts sent by the browser are ignored.
    const price = pricePlan(plan.price, farmer.farmerProfile, dto.billingCycle || undefined);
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

      // The database enforces one accepted agreement per farmer
      // (supervisions_accepted_farmer_uq). Refuse a new request up front with an
      // actionable message instead of letting the accept step fail later.
      const activeAgreement = await repo.findOne({
        where: { farmerId, status: "accepted" as any },
      });
      if (activeAgreement) {
        throw new ConflictException(
          activeAgreement.supervisorId === plan.supervisorId
            ? "You already have an active supervision agreement with this supervisor. Open My Plans to see it."
            : `You already have an active supervision agreement with ${activeAgreement.supervisorName || "another supervisor"}. A farmer can hold one active agreement at a time; cancel or finish it before requesting another.`,
        );
      }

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
        ...price,
        status: "pending",
        expiresAt: new Date(Date.now() + SUPERVISION_REQUEST_TTL_DAYS * 86_400_000),
        revision: 1,
        history: [
          {
            at: new Date().toISOString(),
            action: "request_created",
            actorId: Number(farmer.id),
            actorRole: "Farmer",
            to: "pending",
            notes: plan.title,
          },
        ],
      } as any) as unknown as Supervision;
      return repo.save(entity);
    });

    this.broadcastGateway.broadcastSupervisionChange("created", created);

    const farmerLabel =
      farmer.name ||
      `${farmer.firstName || ""} ${farmer.lastName || ""}`.trim() ||
      "A farmer";
    await this.notifications.createForUsers([Number(plan.supervisorId)], {
      type: "supervision_requested",
      title: "New supervision request",
      body: [
        `${farmerLabel} requested ${plan.title}.`,
        created.farmerLocation && `Location: ${created.farmerLocation}.`,
        farmer.farmerProfile?.farmArea &&
          `Land: ${parseFloat(farmer.farmerProfile.farmArea)} ${farmer.farmerProfile.farmAreaUnit || "Acres"}.`,
        created.farmerPhone && `Phone: ${created.farmerPhone}.`,
      ]
        .filter(Boolean)
        .join(" "),
      link: "/supervisor/dashboard",
      dedupeKey: `supervision:${created.id}:requested`,
    });
    await this.notifications.createForUsers([Number(farmer.id)], {
      type: "supervision_pending",
      title: "Supervision request sent",
      body: `${supervisor.name || "The supervisor"} has been asked to review your ${plan.title} request.`,
      link: "/farmer/my-plans",
      dedupeKey: `supervision:${created.id}:pending`,
    });
    return created;
  }

  /** The multiplier and billing cycles the plan page shows to this farmer. */
  async getPricing(farmerId: number) {
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException("Farmer user not found.");
    return { ...getFarmSize(farmer.farmerProfile), cycles: BILLING_CYCLES };
  }

  private async repriceRequest(request: Supervision, billingCycle?: string) {
    const farmer = await this.users.findOne({ where: { id: request.farmerId } });
    const plan = await this.plansService.resolvePlan({
      planId: request.planId,
      supervisorId: request.supervisorId,
      planCode: request.planCode,
    });
    return pricePlan(plan.price, farmer?.farmerProfile, billingCycle || undefined);
  }

  /**
   * A farmer's supervision history.
   *
   * `forSupervisorId` scopes the read to that supervisor's own relationship
   * with the farmer. Without it a supervisor could read a different
   * supervisor's request — including the plan, price and the farmer's soil and
   * irrigation profile — by passing any farmer id.
   */
  async getFarmerSupervisions(farmerId: number, forSupervisorId?: number) {
    return this.repository.find({
      where:
        forSupervisorId !== undefined
          ? { farmerId, supervisorId: forSupervisorId }
          : { farmerId },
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

    // The farm location is asked on the plan page, together with the first
    // supervisor request, so a new farmer is sent to choose a supervisor.
    if (requests.length === 0 || (!accepted && pending.length === 0)) {
      state = "no_supervisor";
      message = profileCompleted
        ? "Please choose a supervisor first to access this feature."
        : "Please choose a supervisor. You will enter your farm location when you request a plan.";
    } else if (!profileCompleted) {
      state = "profile_incomplete";
      message = "Please add your farm location.";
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
      // Shown to new farmers too: the farm location is asked with the request.
      showChooseBanner: !accepted && pending.length === 0,
      requests,
    };
  }

  async getSupervisorSupervisions(supervisorId: number) {
    const supervisions = await this.repository.find({
      where: { supervisorId },
      order: { createdAt: "DESC" },
    });
    const openIds = supervisions
      .filter((s) => ["pending", "changes_requested", "accepted"].includes(s.status))
      .map((s) => s.farmerId);
    const farmers = openIds.length
      ? await this.users.find({ where: { id: In(openIds) } })
      : [];
    return {
      // What the farmer entered about their land, while the request is open.
      supervisions: supervisions.map((s) => {
        const profile = openIds.includes(s.farmerId)
          ? farmers.find((f) => f.id === s.farmerId)?.farmerProfile
          : null;
        return {
          ...s,
          farmArea: profile?.farmArea ?? null,
          farmAreaUnit: profile?.farmAreaUnit ?? null,
          farmerPinCode: profile?.location?.pinCode ?? null,
          soilType: profile?.soilType ?? null,
          irrigationSource: profile?.irrigationSource ?? null,
        };
      }),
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

    const result = await this.dataSource.transaction(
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

        // Only a live pending request can be answered. Without this, an
        // expired/changes-requested/accepted row could be re-responded to.
        if (request.status !== "pending") {
          throw new BadRequestException(
            `This request is '${request.status}' and can no longer be answered.`,
          );
        }

        const history = Array.isArray(request.history) ? [...request.history] : [];
        history.push({
          at: new Date().toISOString(),
          action: dto.status === "accepted" ? "accepted" : "rejected",
          actorId: Number(supervisorId),
          actorRole: "Supervisor",
          from: "pending",
          to: dto.status,
          notes: dto.rejectionReason || dto.responseNotes || null,
        });
        request.history = history;

        const farmer = await manager.getRepository(User).findOne({
          where: { id: request.farmerId },
        });

        if (dto.status === "accepted") {
          // A farmer can hold one active agreement. Checked inside the lock so a
          // concurrent accept cannot slip past it.
          const existing = await manager.getRepository(Supervision).findOne({
            where: { farmerId: request.farmerId, status: "accepted" as any },
          });
          if (existing && Number(existing.id) !== Number(request.id)) {
            throw new ConflictException(
              "This farmer already has an active supervision agreement with another supervisor.",
            );
          }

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
    ).catch((error: any) => {
      // Last line of defence: the unique index is the only guarantee against a
      // second active agreement, so translate its violation into a conflict the
      // supervisor can understand instead of a 500.
      if (
        error?.code === "23505" &&
        /supervisions_accepted_farmer_uq/.test(
          `${error?.constraint || ""} ${error?.detail || ""}`,
        )
      ) {
        throw new ConflictException(
          "This farmer already has an active supervision agreement with another supervisor.",
        );
      }
      throw error;
    });

    const { request, farmer } = result;

    this.broadcastGateway.broadcastSupervisionChange("updated", request);
    if (farmer) this.broadcastGateway.broadcastUserChange("updated", farmer);

    if (farmer) {
      const accepted = request.status === "accepted";
      await this.notifications.createForUsers([Number(farmer.id)], {
        type: accepted ? "supervision_accepted" : "supervision_rejected",
        title: accepted
          ? "Supervision request accepted"
          : "Supervision request declined",
        body: accepted
          ? `${request.supervisorName || "Your supervisor"} accepted your request. Complete the payment to unlock farm features.`
          : request.rejectionReason || "Your supervision request was declined.",
        link: accepted ? "/farmer/payment" : "/farmer/my-plans",
        dedupeKey: `supervision:${request.id}:${request.status}`,
      });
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
    if (/5[ -]year/.test(cycle) || cycle.includes("five") || cycle.includes("60")) {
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

        const previousStatus = request.status;
        request.status = "cancelled";
        request.cancelledReason = reason || "Cancelled by user";
        // Every other lifecycle transition appends to the shared timeline;
        // cancellation used to change the status silently, so the event was
        // invisible in the history the UI renders.
        const history = Array.isArray(request.history) ? [...request.history] : [];
        history.push({
          at: new Date().toISOString(),
          action: "cancelled",
          actorRole: userRole,
          actorId: Number(userId),
          from: previousStatus,
          to: "cancelled",
          notes: request.cancelledReason,
        });
        request.history = history;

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

    const cancelledByFarmer = Number(request.farmerId) === Number(userId);
    if (cancelledByFarmer) {
      await this.notifications.createForUsers([Number(request.supervisorId)], {
        type: "supervision_cancelled",
        title: "Supervision ended",
        body: `${request.farmerName || "The farmer"} ended the supervision agreement.`,
        link: "/supervisor/dashboard",
        dedupeKey: `supervision:${request.id}:cancelled:farmer`,
      });
    } else if (farmer) {
      await this.notifications.createForUsers([Number(request.farmerId)], {
        type: "supervision_cancelled",
        title: "Supervision ended",
        body: `${request.supervisorName || "Your supervisor"} ended the supervision agreement.`,
        link: "/farmer/my-plans",
        dedupeKey: `supervision:${request.id}:cancelled:supervisor`,
      });
    }
    return request;
  }

  // ------------------------------------------------------------------
  // G-20 lifecycle: request changes, resubmit, request again, expiry
  // ------------------------------------------------------------------

  /** Supervisor asks the farmer to change the request (distinct from rejection). */
  async requestChanges(id: number, supervisorId: number, explanation: string) {
    const text = String(explanation || "").trim();
    if (text.length < 10) {
      throw new BadRequestException(
        "Explain what the farmer needs to change (at least 10 characters).",
      );
    }
    if (text.length > 1000) {
      throw new BadRequestException("Explanation must be 1000 characters or fewer.");
    }

    const request = await this.repository.findOne({ where: { id } });
    if (!request) throw new NotFoundException(`Supervision request with ID ${id} not found.`);
    if (Number(request.supervisorId) !== Number(supervisorId)) {
      throw new ForbiddenException(
        "You can only respond to supervision requests sent to you.",
      );
    }
    if (request.status !== "pending") {
      throw new BadRequestException(
        `This request is '${request.status}' and cannot be sent back for changes.`,
      );
    }

    request.status = "changes_requested";
    request.changeRequest = text;
    request.changeRequestedAt = new Date();
    request.history = [
      ...(Array.isArray(request.history) ? request.history : []),
      {
        at: new Date().toISOString(),
        action: "changes_requested",
        actorId: Number(supervisorId),
        actorRole: "Supervisor",
        from: "pending",
        to: "changes_requested",
        notes: text,
      },
    ];
    const saved = await this.repository.save(request);

    await this.notifications.createForUsers([Number(saved.farmerId)], {
      type: "supervision_changes_requested",
      title: "Your supervisor asked for changes",
      body: text,
      link: "/farmer/my-plans",
      dedupeKey: `supervision:${saved.id}:changes:${saved.revision}`,
    });
    this.broadcastGateway.broadcastSupervisionChange("updated", saved);
    return saved;
  }

  /**
   * Farmer resubmits after a change request. Same request id (so the thread and
   * decisions stay together), revision incremented, fresh 7-day window.
   */
  async resubmitRequest(
    id: number,
    farmerId: number,
    dto: { notes?: string; requestedStartDate?: string; billingCycle?: string },
  ) {
    const request = await this.repository.findOne({ where: { id } });
    if (!request) throw new NotFoundException(`Supervision request with ID ${id} not found.`);
    if (Number(request.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("You can only edit your own supervision requests.");
    }
    if (request.status !== "changes_requested") {
      throw new BadRequestException(
        `Only a request awaiting changes can be resubmitted (current: '${request.status}').`,
      );
    }

    const price = await this.repriceRequest(request, dto.billingCycle || request.billingCycle);
    const previousChange = request.changeRequest;
    request.status = "pending";
    request.revision = Number(request.revision || 1) + 1;
    request.expiresAt = new Date(
      Date.now() + SUPERVISION_REQUEST_TTL_DAYS * 86_400_000,
    );
    if (dto.notes !== undefined) request.notes = String(dto.notes).slice(0, 2000);
    if (dto.requestedStartDate) request.requestedStartDate = dto.requestedStartDate;
    Object.assign(request, price);
    request.respondedAt = null;
    request.history = [
      ...(Array.isArray(request.history) ? request.history : []),
      {
        at: new Date().toISOString(),
        action: "resubmitted",
        actorId: Number(farmerId),
        actorRole: "Farmer",
        from: "changes_requested",
        to: "pending",
        notes: previousChange ? `Addressed: ${previousChange}` : null,
      },
    ];
    const saved = await this.repository.save(request);

    await this.notifications.createForUsers([Number(saved.supervisorId)], {
      type: "supervision_resubmitted",
      title: "Supervision request updated",
      body: `${saved.farmerName || "The farmer"} updated the request you asked to change.`,
      link: "/supervisor/dashboard",
      dedupeKey: `supervision:${saved.id}:resubmitted:${saved.revision}`,
    });
    this.broadcastGateway.broadcastSupervisionChange("updated", saved);
    return saved;
  }

  /**
   * Farmer re-raises an expired request. A NEW row is created and linked to the
   * expired one (supersedes_id) so the old request and its history stay intact.
   */
  async requestAgain(id: number, farmerId: number) {
    const previous = await this.repository.findOne({ where: { id } });
    if (!previous) throw new NotFoundException(`Supervision request with ID ${id} not found.`);
    if (Number(previous.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("You can only re-request your own supervision requests.");
    }
    if (previous.status !== "expired") {
      throw new BadRequestException(
        `Only an expired request can be requested again (current: '${previous.status}').`,
      );
    }

    // Idempotency: a retry must not create a second active request.
    const existing = await this.repository.findOne({
      where: {
        farmerId,
        supervisorId: previous.supervisorId,
        status: "pending" as any,
      },
    });
    if (existing) return existing;

    const price = await this.repriceRequest(previous, previous.billingCycle);
    const created = this.repository.create({
      ...previous,
      ...price,
      id: undefined,
      status: "pending",
      revision: 1,
      supersedesId: previous.id,
      expiresAt: new Date(Date.now() + SUPERVISION_REQUEST_TTL_DAYS * 86_400_000),
      respondedAt: null,
      rejectionReason: null,
      changeRequest: null,
      changeRequestedAt: null,
      cancelledReason: null,
      history: [
        {
          at: new Date().toISOString(),
          action: "requested_again",
          actorId: Number(farmerId),
          actorRole: "Farmer",
          from: previous.status,
          to: "pending",
          notes: `Supersedes request #${previous.id}`,
        },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);
    const saved = await this.repository.save(created as any);

    await this.notifications.createForUsers([Number(saved.supervisorId)], {
      type: "supervision_requested",
      title: "Supervision request re-sent",
      body: `${saved.farmerName || "A farmer"} re-sent a request that had expired.`,
      link: "/supervisor/dashboard",
      dedupeKey: `supervision:${saved.id}:requested`,
    });
    await this.notifications.createForUsers([Number(farmerId)], {
      type: "supervision_pending",
      title: "Request sent again",
      body: "Your supervisor has 7 days to respond.",
      link: "/farmer/my-plans",
      dedupeKey: `supervision:${saved.id}:pending`,
    });
    this.broadcastGateway.broadcastSupervisionChange("created", saved);
    return saved;
  }

  /**
   * Expire every pending request whose deadline has passed.
   *
   * Idempotent and concurrency-safe: one conditional UPDATE with RETURNING does
   * the state transition atomically, so overlapping sweeps (or several app
   * instances) can never expire a row twice. Notifications use a per-request
   * dedupe key as a second guard.
   */
  async expireDueRequests(now: Date = new Date()): Promise<{ expired: number; ids: number[] }> {
    const raw: any = await this.repository.query(
      `UPDATE supervisions
            SET status = 'expired',
                responded_at = now(),
                history = coalesce(history, '[]'::jsonb) || jsonb_build_array(
                  jsonb_build_object(
                    'at', now(),
                    'action', 'expired',
                    'actorRole', 'System',
                    'from', 'pending',
                    'to', 'expired',
                    'notes', 'No response within 7 days'
                  )
                )
          WHERE status = 'pending'
            AND expires_at IS NOT NULL
            AND expires_at <= $1
          RETURNING id, farmer_id, supervisor_id`,
      [now],
    );
    // TypeORM's Postgres driver may hand back `[rows, affectedCount]` for a
    // data-modifying statement with RETURNING; normalise both shapes.
    const rows: Array<{ id: number; farmer_id: number; supervisor_id: number }> =
      Array.isArray(raw?.[0]) ? raw[0] : Array.isArray(raw) ? raw : [];

    for (const row of rows) {
      await this.notifications
        .createForUsers([Number(row.farmer_id)], {
          type: "supervision_expired",
          title: "No response — request expired",
          body: "Your supervisor did not respond within 7 days. You can send the request again.",
          link: "/farmer/my-plans",
          dedupeKey: `supervision:${row.id}:expired:farmer`,
        })
        .catch(() => {});
      await this.notifications
        .createForUsers([Number(row.supervisor_id)], {
          type: "supervision_expired",
          title: "A supervision request expired",
          body: "A pending request was not answered within 7 days.",
          link: "/supervisor/dashboard",
          dedupeKey: `supervision:${row.id}:expired:supervisor`,
        })
        .catch(() => {});
    }
    return { expired: rows.length, ids: rows.map((r) => Number(r.id)) };
  }

  /** Append-only lifecycle timeline for one request (participants/admin only). */
  async getRequestHistory(id: number, userId: number, role: string) {
    if (!Number.isFinite(Number(id))) {
      throw new BadRequestException("Invalid supervision request id.");
    }
    const request = await this.repository.findOne({ where: { id } });
    if (!request) throw new NotFoundException(`Supervision request with ID ${id} not found.`);
    const isAdmin = role === "Admin" || role === "Superuser";
    if (
      !isAdmin &&
      Number(request.farmerId) !== Number(userId) &&
      Number(request.supervisorId) !== Number(userId)
    ) {
      throw new ForbiddenException("You can only view your own supervision history.");
    }
    return {
      id: request.id,
      status: request.status,
      expiresAt: request.expiresAt || null,
      revision: request.revision || 1,
      supersedesId: request.supersedesId || null,
      history: Array.isArray(request.history) ? request.history : [],
    };
  }
}
