import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import * as crypto from "crypto";
import {
  configuredRadiusKm,
  isValidCoordinates,
  isValidLatitude,
  isValidLongitude,
} from "../common/geo/distance";
import { INDIAN_STATES } from "../verifications/verification.constants";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Not, Repository } from "typeorm";
import { UsersRepository } from "./users.repository";
import { User, UserRole } from "./entities/user.entity";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { CropsService } from "../crops/crops.service";
import { TasksService } from "../tasks/tasks.service";
import { IssuesService } from "../issues/issues.service";
import { InspectionsService } from "../inspections/inspections.service";
import { Farmer } from "../farmers/entities/farmer.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { AdminAuditLog } from "../admin/entities/admin-audit-log.entity";
import { FarmLocation } from "../farm-weather/entities/farm-location.entity";
import { RegisterFarmDto } from "../farm-weather/dto/farm-weather.dto";
import { normalisePlace } from "../farm-weather/geo.util";
import { NotificationsService } from "../notifications/notifications.service";
import { RatingProfilesService } from "../ratings/rating-profiles.service";

import { buildDisplayName } from "./name.utils";
import { prepareFarmerProfileUpdate } from "./farmer-profile.utils";
import { nextSessionVersion } from "../auth/session-version";
import { isWorkerOfFarmer } from "../worker-farmer-requests/farmer-worker-ids";

function normalizeUserInput(user: Partial<CreateUserDto | UpdateUserDto>): any {
  const normalized = { ...user };
  if (user.name && !user.firstName && !user.lastName) {
    const parts = user.name.trim().split(/\s+/).filter(Boolean);
    normalized.firstName = parts[0] || "";
    normalized.lastName = parts.slice(1).join(" ");
  }

  if (!normalized.name && (normalized.firstName || normalized.lastName)) {
    // Only derive a display name when the patch actually carries name parts.
    // Deriving from an empty partial update would compute '' and blank the
    // stored name on every unrelated update (e.g. verification submit).
    normalized.name = buildDisplayName(
      normalized.firstName,
      normalized.lastName,
      user.name,
    );
  }

  if (normalized.firstName && normalized.lastName) {
    if (
      normalized.lastName.toLowerCase() === normalized.firstName.toLowerCase()
    ) {
      normalized.lastName = "";
      normalized.name = buildDisplayName(
        normalized.firstName,
        normalized.lastName,
        user.name,
      );
    }
  }

  if (user.phoneNumber && !user.phone) {
    normalized.phone = user.phoneNumber;
  } else if (user.phone && !user.phoneNumber) {
    normalized.phoneNumber = user.phone;
  }

  if (user.field && !user.assignedLocation) {
    normalized.assignedLocation = user.field;
  } else if (user.assignedLocation && !user.field) {
    normalized.field = user.assignedLocation;
  }

  return normalized;
}

export interface SupervisorWorkplaceView {
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  address: string | null;
  locality: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  pinCode: string | null;
  source: string | null;
  confirmed: boolean;
  setAt: Date | null;
  serviceRadiusKm: number | null;
  maxRadiusKm: number;
  /** A valid, confirmed coordinate pair — the verification/discovery gate. */
  locationComplete: boolean;
  /** Complete location plus the existing approval/lifecycle flags. */
  discoverable: boolean;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    @Inject(forwardRef(() => CropsService))
    private readonly cropsService: CropsService,
    @Inject(forwardRef(() => TasksService))
    private readonly tasksService: TasksService,
    @Inject(forwardRef(() => IssuesService))
    private readonly issuesService: IssuesService,
    @Inject(forwardRef(() => InspectionsService))
    private readonly inspectionsService: InspectionsService,
    @InjectRepository(Farmer)
    private readonly farmersRepository: Repository<Farmer>,
    @InjectRepository(Supervision)
    private readonly supervisionsRepository: Repository<Supervision>,
    @InjectRepository(WorkerFarmerRequest)
    private readonly workerRequestsRepository: Repository<WorkerFarmerRequest>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogsRepository: Repository<AdminAuditLog>,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly ratingProfiles: RatingProfilesService,
  ) {}

  async createUser(dto: CreateUserDto, createdBy?: number): Promise<User> {
    const normalizedDto = normalizeUserInput(dto);
    const user = await this.usersRepository.create(normalizedDto, createdBy);
    this.broadcastGateway.broadcastUserChange("created", user);
    // Rated roles start at 1,000 immediately; admins have no rating profile.
    if (this.ratingProfiles.isRatedRole(user.role)) {
      await this.ratingProfiles.ensureProfile(user.id, user.role);
    }
    return user;
  }

  async getAllUsers(userId?: number, role?: UserRole): Promise<User[]> {
    // If no userId and no role provided, return all users (needed for auth validation)
    if (!userId && !role) {
      return this.usersRepository.findAllUnfiltered();
    }
    return this.usersRepository.findAll(userId, role);
  }

  async getUserById(id: number): Promise<User> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  /** Server-side paginated user list (page 1-based, limit capped at 100). */
  async getUsersPaged(
    userId: number | undefined,
    role: UserRole | undefined,
    opts: {
      page?: number;
      limit?: number;
      q?: string;
      role?: string;
      status?: string;
      excludeAdmin?: boolean;
    },
  ) {
    const page = Math.max(1, Number(opts.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(opts.limit) || 20));
    const result = await this.usersRepository.findPaged(userId, role, {
      ...opts,
      page,
      limit,
    });
    return {
      items: result.items,
      total: result.total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(result.total / limit)),
    };
  }

  async getUsersByRole(
    role: UserRole,
    userId?: number,
    roleType?: UserRole,
  ): Promise<User[]> {
    return this.usersRepository.findByRole(role, userId, roleType);
  }

  async searchUsers(query: string): Promise<User[]> {
    return this.usersRepository.search(query);
  }

  async getUserStats(): Promise<{
    total: number;
    active: number;
    blocked: number;
    pending: number;
  }> {
    const allUsers = await this.usersRepository.findAllUnfiltered();
    return {
      total: allUsers.length,
      active: allUsers.filter(
        (u) => u.status === "active" || u.status === "VERIFIED",
      ).length,
      blocked: allUsers.filter((u) => u.status === "blocked").length,
      pending: allUsers.filter(
        (u) => u.status === "pending" || u.status === "PENDING_VERIFICATION",
      ).length,
    };
  }

  async updateUser(
    id: number,
    dto: UpdateUserDto,
    updatedBy?: number,
  ): Promise<User> {
    const normalizedDto = normalizeUserInput(dto);
    const user = await this.usersRepository.update(id, normalizedDto);
    if (dto.password) this.broadcastGateway.endSessions(id);
    // A role change into a rated role must also provision its profile.
    if (this.ratingProfiles.isRatedRole(user.role)) {
      await this.ratingProfiles.ensureProfile(user.id, user.role);
    }
    this.broadcastGateway.broadcastUserChange("updated", user);
    return user;
  }

  /** Whether a worker currently works for a farmer (accepted link or primary). */
  async isFarmerWorker(farmerId: number, workerId: number): Promise<boolean> {
    return isWorkerOfFarmer(this.dataSource.manager, farmerId, workerId);
  }

  /** The next accepted farmer to fall back to when the primary link ends. */
  private async nextFarmerForWorker(
    workerId: number,
    exceptFarmerId: number,
  ): Promise<number | null> {
    const next = await this.workerRequestsRepository.findOne({
      where: {
        workerId,
        farmerId: Not(exceptFarmerId),
        status: "accepted" as any,
      },
      order: { createdAt: "DESC" },
    });
    return next ? Number(next.farmerId) : null;
  }

  /**
   * Set a supervisor's verified workplace.
   *
   * This is the point the farmer search measures from, so the coordinates are
   * validated here. Saving a workplace does NOT make the supervisor
   * discoverable on its own — the nearby query additionally requires an
   * approved, verified, active supervisor.
   */
  async updateSupervisorWorkplace(
    supervisorId: number,
    input: {
      latitude: number;
      longitude: number;
      accuracyM?: number;
      address?: string;
      locality?: string;
      city?: string;
      district?: string;
      state?: string;
      pinCode?: string;
      source?: string;
      sourceLabel?: string;
      serviceRadiusKm?: number;
    },
  ): Promise<SupervisorWorkplaceView> {
    // Raw read: `findById` strips the location fields from the response.
    const supervisor = await this.usersRepository.findRawById(supervisorId);
    if (!supervisor) {
      throw new NotFoundException(`Supervisor #${supervisorId} not found`);
    }
    if (supervisor.role !== UserRole.SUPERVISOR) {
      throw new ForbiddenException("Only a supervisor has a workplace location.");
    }
    if (!isValidLatitude(input?.latitude) || !isValidLongitude(input?.longitude)) {
      throw new BadRequestException(
        "Latitude must be between -90 and 90 and longitude between -180 and 180.",
      );
    }
    const maxRadiusKm = configuredRadiusKm();
    if (
      input.serviceRadiusKm !== undefined &&
      (!Number.isFinite(Number(input.serviceRadiusKm)) ||
        Number(input.serviceRadiusKm) < 1 ||
        Number(input.serviceRadiusKm) > maxRadiusKm)
    ) {
      throw new BadRequestException(
        `Service radius must be between 1 and ${maxRadiusKm} km.`,
      );
    }

    const text = (value: unknown, max: number): string | null => {
      if (value === undefined || value === null) return null;
      const trimmed = String(value).trim();
      return trimmed ? trimmed.slice(0, max) : null;
    };

    const pinCode = text(input.pinCode, 10);
    if (pinCode !== null && !/^[1-9][0-9]{5}$/.test(pinCode)) {
      throw new BadRequestException("PIN code must be 6 digits.");
    }
    const state = text(input.state, 60);
    if (state !== null && !(INDIAN_STATES as unknown as string[]).includes(state)) {
      throw new BadRequestException("Select a valid Indian state or union territory.");
    }
    const source =
      input.source === "GPS" || input.source === "MANUAL" ? input.source : "MANUAL";

    // Accuracy is only meaningful for a GPS capture. Manual points store NULL
    // rather than an invented precision.
    let accuracyM: string | null = null;
    if (source === "GPS" && input.accuracyM !== undefined && input.accuracyM !== null) {
      const accuracy = Number(input.accuracyM);
      if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100000) {
        throw new BadRequestException(
          "Location accuracy must be a number of metres between 0 and 100000.",
        );
      }
      accuracyM = accuracy.toFixed(1);
    }

    await this.usersRepository.update(supervisorId, {
      workplaceLatitude: Number(input.latitude).toFixed(7),
      workplaceLongitude: Number(input.longitude).toFixed(7),
      workplaceAccuracyM: accuracyM,
      workplaceAddress: text(input.address, 300),
      workplaceLocality: text(input.locality, 120),
      workplaceCity: text(input.city, 120),
      workplaceDistrict: text(input.district, 120),
      workplaceState: state,
      workplacePin: pinCode,
      workplaceSource: source,
      workplaceConfirmed: true,
      serviceRadiusKm:
        input.serviceRadiusKm !== undefined
          ? String(Number(input.serviceRadiusKm))
          : supervisor.serviceRadiusKm ?? String(maxRadiusKm),
      workplaceSetAt: new Date(),
    } as any);

    // Broadcast the sanitised row (the raw read still carries the password).
    const safe = await this.usersRepository.findById(supervisorId);
    this.broadcastGateway.broadcastUserChange("updated", safe ?? { id: supervisorId });
    return this.getSupervisorWorkplace(supervisorId);
  }

  /**
   * The shaped workplace view for a supervisor.
   *
   * Reads raw (the generic serialisers strip location) and never returns the
   * password or any other secret. Used by the supervisor's own settings, the
   * verification workflow and the authorised administrator backfill endpoint.
   */
  async getSupervisorWorkplace(
    supervisorId: number,
  ): Promise<SupervisorWorkplaceView> {
    const user = await this.usersRepository.findRawById(supervisorId);
    if (!user) {
      throw new NotFoundException(`Supervisor #${supervisorId} not found`);
    }

    const toNumber = (value: unknown): number | null => {
      if (value === null || value === undefined || value === "") return null;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const latitude = toNumber(user.workplaceLatitude);
    const longitude = toNumber(user.workplaceLongitude);
    const hasValidCoordinates = isValidCoordinates(latitude, longitude);
    const confirmed =
      Boolean(user.workplaceConfirmed) && hasValidCoordinates;

    return {
      latitude: hasValidCoordinates ? latitude : null,
      longitude: hasValidCoordinates ? longitude : null,
      accuracyM: toNumber(user.workplaceAccuracyM),
      address: user.workplaceAddress ?? null,
      locality: user.workplaceLocality ?? null,
      city: user.workplaceCity ?? null,
      district: user.workplaceDistrict ?? null,
      state: user.workplaceState ?? null,
      pinCode: user.workplacePin ?? null,
      source: user.workplaceSource ?? null,
      confirmed,
      setAt: user.workplaceSetAt ?? null,
      serviceRadiusKm: toNumber(user.serviceRadiusKm),
      maxRadiusKm: configuredRadiusKm(),
      locationComplete: confirmed,
      discoverable:
        confirmed &&
        Boolean(user.approvedByAdmin) &&
        Boolean(user.isVerified) &&
        user.isActive !== false,
    };
  }

  async unassignWorker(workerId: number, farmerId: number): Promise<User> {
    const worker = await this.usersRepository.findById(workerId);
    if (!worker || worker.role !== UserRole.WORKER) {
      throw new NotFoundException(`Worker #${workerId} not found`);
    }
    if (!(await isWorkerOfFarmer(this.dataSource.manager, farmerId, workerId))) {
      throw new ForbiddenException("You can only unassign your own workers");
    }
    const active = await this.dataSource.query(
      `SELECT COUNT(*)::int AS count
         FROM tasks t
         JOIN task_workers tw ON tw.task_id = t.id
        WHERE tw.worker_id = $1
          AND t.status IN ('pending','in-progress','pending-review')`,
      [workerId],
    );
    const activeCount = Number(active?.[0]?.count || 0);
    if (activeCount > 0) {
      throw new BadRequestException(
        `This worker still has ${activeCount} active task${activeCount === 1 ? "" : "s"}. Reassign or cancel them before unassigning.`,
      );
    }
    const updated = await this.usersRepository.update(workerId, {
      assignedFarmerId: Number(worker.assignedFarmerId) === Number(farmerId)
        ? await this.nextFarmerForWorker(workerId, farmerId)
        : worker.assignedFarmerId ?? null,
    } as any);
    await this.workerRequestsRepository
      .update(
        { workerId, farmerId, status: "accepted" as any },
        { status: "ended" as any },
      )
      .catch(() => undefined);
    this.broadcastGateway.broadcastUserChange("updated", updated);
    await this.notifications.createForUsers([workerId], {
      type: "worker_unassigned",
      title: "You were unassigned",
      body: "The farmer ended your work assignment. Your task and wage history is unchanged.",
      link: "/worker/dashboard",
      dedupeKey: `worker:${workerId}:unassigned:${farmerId}:${new Date().toISOString().slice(0, 10)}`,
    });
    return updated;
  }

  async deleteUser(
    id: number,
    deletedBy?: number,
    role?: UserRole,
  ): Promise<boolean> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException(`User #${id} not found`);
    const isSuperuser = role === UserRole.SUPERUSER;
    const isAdmin = role === UserRole.ADMIN;
    if (
      !isSuperuser &&
      !isAdmin &&
      user.createdBy &&
      user.createdBy !== deletedBy
    ) {
      throw new ForbiddenException("You can only delete workers you created");
    }
    const result = await this.usersRepository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastUserChange("deleted", { id });
    }
    return result;
  }

  async getFarmersOverviewForSupervisor(supervisorId: number): Promise<any> {
    // A supervisor id is required. There is deliberately no "no id means every
    // farmer" fallback: that branch leaked the whole farmer table to any
    // authenticated supervisor and must never come back.
    if (!Number.isInteger(Number(supervisorId)) || Number(supervisorId) <= 0) {
      throw new BadRequestException("A valid supervisor ID is required.");
    }
    const farmers: User[] = await this.usersRepository.findBySupervisor(
      Number(supervisorId),
    );

    const farmerIds = farmers.map((f) => f.id);

    const allCrops = await this.cropsService.getAllCrops();
    const allTasks = await this.tasksService.getAllTasks();
    const issues = await this.issuesService.getAll();
    const allInspections = await this.inspectionsService.getAll();

    const crops = allCrops.filter((c) => farmerIds.includes(c.createdBy));
    const tasks = allTasks.filter((t) => farmerIds.includes(t.createdBy));

    const activeCrops = crops.filter(
      (c) => c.status === "growing" || c.status === "sown",
    ).length;
    const activeTasks = tasks.filter(
      (t) => t.status === "in-progress" || t.status === "pending",
    ).length;
    const pendingIssues = issues.filter(
      (i) =>
        farmerIds.includes(i.reporterId) &&
        (i.status === "open" || i.status === "in-progress"),
    ).length;

    // Filter inspections by this supervisor's farmers
    const inspections = allInspections.filter((i) => {
      const id = Number((i as any).farmerId ?? parseInt(String(i.farmId), 10));
      return Number.isFinite(id) && farmerIds.includes(id);
    });

    // Calculate inspection stats per farmer for last inspection date
    const farmerInspectionMap = new Map<number, string>();
    inspections.forEach((inspection) => {
      const farmId = Number(
        (inspection as any).farmerId ?? parseInt(String(inspection.farmId), 10),
      );
      if (!Number.isFinite(farmId)) return;
      const existing = farmerInspectionMap.get(farmId);
      if (!existing || String(inspection.inspectionDate) > existing) {
        farmerInspectionMap.set(farmId, String(inspection.inspectionDate));
      }
    });

    // Calculate inspection stats
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const today = now.toISOString().split("T")[0];

    const completedThisMonthCount = inspections.filter((i) => {
      if (i.status !== "completed") return false;
      const inspectionDate = i.inspectionDate;
      return (
        inspectionDate >= startOfMonth.toISOString().split("T")[0] &&
        inspectionDate <= endOfMonth.toISOString().split("T")[0]
      );
    }).length;

    const pendingInspectionsCount = inspections.filter(
      (i) => i.status === "draft" || i.status === "submitted",
    ).length;

    const scheduledInspectionsCount = inspections.filter((i) => {
      if (i.status === "completed") return false;
      return i.inspectionDate > today;
    }).length;

    return {
      totalFarmers: farmers.length,
      activeCrops,
      activeTasks,
      pendingIssues,
      completedThisMonth: completedThisMonthCount,
      pendingInspections: pendingInspectionsCount,
      scheduledInspections: scheduledInspectionsCount,
      farmers: farmers.map((f) => {
        const lastInspection = farmerInspectionMap.get(f.id);
        return {
          id: f.id,
          name: f.name,
          ownerName: f.name,
          ownerEmail: f.email || null,
          ownerPhone: f.phone || null,
          field: f.field,
          status: lastInspection ? "active" : "needs-inspection",
          assignedSupervisorId: f.assignedSupervisorId,
          cropsCount: crops.filter((c) => c.createdBy === f.id).length,
          tasksCount: tasks.filter((t) => t.createdBy === f.id).length,
          lastInspection: lastInspection,
        };
      }),
    };
  }

  async getFarmersBySupervisor(supervisorId: number): Promise<User[]> {
    return this.usersRepository.findBySupervisor(supervisorId);
  }

  async getPendingApprovals(): Promise<User[]> {
    const allUsers = await this.usersRepository.findAllUnfiltered();
    return allUsers.filter((u) => u.status === "pending");
  }

  async approveUser(id: number): Promise<User> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException(`User #${id} not found`);
    if (user.status !== "pending") {
      throw new ForbiddenException("User is not in pending status");
    }
    const updated = await this.usersRepository.update(id, {
      status: "active",
    } as any);
    this.broadcastGateway.broadcastUserChange("updated", updated);
    return updated;
  }

  async rejectUser(id: number): Promise<boolean> {
    const user = await this.usersRepository.findById(id);
    if (!user) throw new NotFoundException(`User #${id} not found`);
    if (user.status !== "pending") {
      throw new ForbiddenException("User is not in pending status");
    }
    const result = await this.usersRepository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastUserChange("deleted", { id });
    }
    return result;
  }

  /**
   * Farm location from sign-up. This is all a new farmer has to give before
   * choosing a supervisor, so the profile counts as complete; the other farm
   * details (farm name, ownership, experience...) are optional and edited later
   * in Profile settings.
   */
  async saveRegistrationFarm(
    userId: number,
    farm: RegisterFarmDto,
    account: { name?: string; phone?: string } = {},
  ): Promise<void> {
    const { villageTown, district, state, pinCode, coordinates, ...land } = farm;
    const location = { villageTown, district, state, pinCode };
    const contact: Record<string, string> = {};
    if (account.name) contact.fullName = account.name;
    if (account.phone) contact.phone = account.phone;
    await this.usersRepository.update(userId, {
      farmerProfile: { ...contact, location, ...land },
      farmerProfileCompleted: true,
    } as any);
    if (coordinates) {
      await this.dataSource.getRepository(FarmLocation).save({
        farmerId: userId,
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        precision: "gps",
        addressKey: [villageTown, district, state].map(normalisePlace).join("|"),
      });
    }
  }

  async updateFarmerProfile(userId: number, profileData: any): Promise<User> {
    const user = await this.usersRepository.findById(userId);
    if (!user) throw new NotFoundException(`User #${userId} not found`);

    const { profile, userChanges } = prepareFarmerProfileUpdate(
      user.farmerProfile,
      profileData,
    );

    const updatePayload: any = {
      farmerProfileCompleted: true,
      farmerProfile: profile,
      ...userChanges,
    };

    const updated = await this.usersRepository.update(userId, updatePayload);
    profileData = profile;
    this.broadcastGateway.broadcastUserChange("updated", updated);

    // Synchronize Crops to CropsService & Crops Repository
    if (Array.isArray(profileData?.crops) && profileData.crops.length > 0) {
      try {
        const existingCrops = await this.cropsService.getAllCrops(
          userId,
          UserRole.FARMER,
        );
        for (const cropItem of profileData.crops) {
          const cropName = (cropItem.cropName || cropItem.name || "").trim();
          const area = parseFloat(cropItem.area) || 0;
          if (!cropName || area <= 0) continue;

          const cropSoil =
            cropItem.soilType || profileData.soilType || "Alluvial Soil";
          const cropIrrigation =
            cropItem.irrigationSource ||
            cropItem.irrigationType ||
            profileData.irrigationSource ||
            "Borewell";

          const matchingExisting = existingCrops.find(
            (c) =>
              (c.name && c.name.toLowerCase() === cropName.toLowerCase()) ||
              ((c as any).cropName &&
                (c as any).cropName.toLowerCase() === cropName.toLowerCase()),
          );

          if (matchingExisting) {
            await this.cropsService.updateCrop(
              matchingExisting.id,
              {
                area: area,
                variety: cropItem.variety || matchingExisting.variety || "",
                season:
                  cropItem.season ||
                  matchingExisting.season ||
                  ("Kharif" as any),
                field:
                  profileData.farmName || matchingExisting.field || "Main Farm",
                soilType: cropSoil,
                irrigationType: cropIrrigation,
              } as any,
              userId,
              UserRole.FARMER,
            );
          } else {
            await this.cropsService.createCrop(
              {
                name: cropName,
                cropName: cropName,
                area: area,
                variety: cropItem.variety || "",
                season: cropItem.season || ("Kharif" as any),
                status: (cropItem.status as any) || ("growing" as any),
                field: profileData.farmName || "Main Farm",
                soilType: cropSoil,
                irrigationType: cropIrrigation,
                health: 100,
              },
              String(userId),
            );
          }
        }
      } catch (cropErr) {
        console.error(
          "Failed to sync crops during farmer profile update:",
          cropErr,
        );
      }
    }

    // Synchronize Farm details in the relational mirror
    try {
      const farmLoc = profileData.location
        ? [
            profileData.location.villageTown,
            profileData.location.district,
            profileData.location.state,
          ]
            .filter(Boolean)
            .join(", ")
        : "";
      const existingFarmer = await this.farmersRepository.findOne({
        where: [{ phone: updated.phone }, { name: updated.name }],
      });
      if (existingFarmer) {
        existingFarmer.name = updated.name;
        if (farmLoc) existingFarmer.location = farmLoc;
        if (profileData.farmArea)
          existingFarmer.land_area = String(profileData.farmArea);
        if (profileData.ownership)
          existingFarmer.land_ownership = profileData.ownership;
        const firstCropSoil =
          profileData.crops?.[0]?.soilType || profileData.soilType;
        if (firstCropSoil) existingFarmer.soil_type = firstCropSoil;
        const firstCropIrrigation =
          profileData.crops?.[0]?.irrigationSource ||
          profileData.irrigationSource;
        if (firstCropIrrigation)
          existingFarmer.water_source = firstCropIrrigation;
        if (profileData.primaryCrop)
          existingFarmer.past_crop = profileData.primaryCrop;
        await this.farmersRepository.save(existingFarmer);
      }
    } catch (farmErr) {
      console.error(
        "Failed to sync farmer details during profile update:",
        farmErr,
      );
    }

    return updated;
  }

  /**
   * Self-service account deletion (Feature 9).
   *
   * The account is anonymised in place and disabled; operational and financial
   * records (tasks, attendance, issues, payments) are retained but no longer
   * point at identifiable personal data. Sessions are revoked by bumping the
   * token version and replacing the password hash with a random secret.
   */
  async deleteOwnAccount(
    userId: number,
    input: { password?: string; confirm?: string },
  ): Promise<{ message: string; anonymized: string[]; retained: string[] }> {
    // Must read the raw row: the repository's public read is sanitised.
    const user: any = await this.usersRepository.findRawById(userId);
    if (!user || user.deletedAt || user.status === "deleted") {
      throw new UnauthorizedException("This account has already been deleted");
    }
    if (String(input?.confirm || "") !== "DELETE") {
      throw new BadRequestException(
        "Type DELETE in the confirmation field to delete your account",
      );
    }
    const password = String(input?.password || "");
    if (!password) {
      throw new BadRequestException(
        "Enter your current password to confirm deletion",
      );
    }
    const matches = await bcrypt.compare(password, user.password || "");
    if (!matches) {
      throw new BadRequestException("Current password is incorrect");
    }

    const originalRole = user.role;
    const hashedPassword = await bcrypt.hash(
      crypto.randomBytes(32).toString("hex"),
      10,
    );

    await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      user.deletedAt = new Date();
      user.status = "deleted";
      user.name = "Deleted User";
      user.firstName = "";
      user.lastName = "";
      user.email = `deleted-${user.id}-${Date.now()}@deleted.byteflow.invalid`;
      user.phone = null;
      user.farmerProfile = null;
      user.farmerProfileCompleted = false;
      user.attendanceLocation = null;
      user.assignedFarmerId = null;
      user.assignedSupervisorId = null;
      user.isActive = false;
      user.password = hashedPassword;
      user.tokenVersion = nextSessionVersion(user.tokenVersion);
      await users.save(user);
      await manager.getRepository(FarmLocation).delete({ farmerId: userId });

      // Cancel pending relationships; keep completed/financial history.
      await manager.getRepository(Supervision).update(
        { farmerId: userId, status: "pending" as any },
        { status: "cancelled" as any, cancelledReason: "Farmer account deleted" },
      );
      await manager.getRepository(WorkerFarmerRequest).update(
        [
          { workerId: userId, status: "pending" as any },
          { workerId: userId, status: "accepted" as any },
          { farmerId: userId, status: "pending" as any },
          { farmerId: userId, status: "accepted" as any },
        ],
        { status: "cancelled" as any, cancelledReason: "Account deleted" },
      );

      await manager.getRepository(AdminAuditLog).save({
        id: `audit_${Date.now()}_deleted_${userId}`,
        timestamp: new Date(),
        actorId: Number(userId),
        actorRole: originalRole,
        action: "ACCOUNT_DELETED",
        targetType: "User",
        targetId: String(userId),
        result: "SUCCESS",
        metadata: { selfService: true },
      } as any);
    });

    this.broadcastGateway.endSessions(userId);
    return {
      message: "Your account has been deleted and personal data anonymised.",
      anonymized: [
        "name",
        "email",
        "phone",
        "farmer profile and farm details",
        "attendance location",
        "password and active sessions",
      ],
      retained: [
        "tasks, attendance and issues (now linked to an anonymised account)",
        "payment and wage records required for financial history",
        "audit log entry for this deletion",
      ],
    };
  }
}
