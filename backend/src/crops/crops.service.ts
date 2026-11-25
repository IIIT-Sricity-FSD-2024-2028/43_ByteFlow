import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { LandService } from "../common/land/land.service";
import { CropsRepository } from "./crops.repository";
import { Crop, CropSeason, CropStatus } from "./entities/crop.entity";
import {
  assertDateOrder,
  assertIsoDate,
  assertMoney,
  assertText,
} from "../common/validation/domain-validation";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { UpdateCropTimelineDto } from "./dto/update-crop-timeline.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { MessagesService } from "../messages/messages.service";
import { UserRole } from "../common/enums/role.enum";
import { normalizeDate } from "../common/utils/date.utils";
import { sanitizeObject } from "../common/utils/sanitize.utils";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";

function normalizeCropInput(crop: Partial<CreateCropDto | UpdateCropDto>): any {
  const normalized: any = { ...crop };

  if (crop.cropName && !crop.name) {
    normalized.name = crop.cropName;
  } else if (crop.name && !crop.cropName) {
    normalized.cropName = crop.name;
  }

  if (crop.plantingDate && !crop.sowingDate) {
    normalized.sowingDate = crop.plantingDate;
  } else if (crop.sowingDate && !crop.plantingDate) {
    normalized.plantingDate = crop.sowingDate;
  }

  if (crop.fieldLocation && !crop.field) {
    normalized.field = crop.fieldLocation;
  } else if (crop.field && !crop.fieldLocation) {
    normalized.fieldLocation = crop.field;
  }

  if (normalized.sowingDate)
    normalized.sowingDate = normalizeDate(normalized.sowingDate);
  if (normalized.plantingDate)
    normalized.plantingDate = normalizeDate(normalized.plantingDate);
  if (normalized.harvestDate)
    normalized.harvestDate = normalizeDate(normalized.harvestDate);

  return normalized;
}

@Injectable()
export class CropsService {
  constructor(
    private readonly cropsRepository: CropsRepository,
    private readonly land: LandService,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    @Inject(forwardRef(() => MessagesService))
    private readonly messagesService: MessagesService,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  private async isSupervisorOf(
    farmerId: number,
    supervisorId: number,
  ): Promise<boolean> {
    const count = await this.usersRepository.count({
      where: { id: farmerId, assignedSupervisorId: supervisorId },
    });
    return count > 0;
  }

  private validateCropPayload(dto: any, partial = false): void {
    assertText(dto.name || dto.cropName, "Crop name", { required: !partial, max: 100 });
    assertMoney(dto.area, "Area", { min: 0, max: 100_000 });
    assertText(dto.variety, "Variety", { max: 100 });
    assertText(dto.field || dto.fieldLocation, "Field", { max: 100 });
    const sowing = assertIsoDate(dto.sowingDate || dto.plantingDate, "Sowing date");
    const harvest = assertIsoDate(dto.harvestDate, "Harvest date");
    assertDateOrder(sowing, "sowing date", harvest, "harvest date");
  }

  async createCrop(
    dto: CreateCropDto,
    userId?: string,
    role?: UserRole,
  ): Promise<Crop> {
    const normalizedDto = normalizeCropInput(dto);
    this.validateCropPayload({ ...normalizedDto, ...dto } as any);
    // Only a farmer's own landholding is checked; admins and supervisors
    // record crops on the farmer's behalf without one of their own.
    if (userId && role !== UserRole.ADMIN && role !== UserRole.SUPERVISOR) {
      await this.land.assertFits(parseInt(userId, 10), Number(normalizedDto.area), "Acres");
    }
    const crop = await this.cropsRepository.create(normalizedDto, userId);
    this.broadcastGateway.broadcastCropChange("created", crop);
    return crop;
  }

  async getAllCrops(userId?: number, role?: UserRole): Promise<Crop[]> {
    return this.cropsRepository.findAll(userId, role);
  }

  async getCropById(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop> {
    const crop = await this.cropsRepository.findById(id, userId, role);
    if (!crop) throw new NotFoundException(`Crop #${id} not found`);
    return crop;
  }

  async getCropsBySeason(
    season: CropSeason,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    return this.cropsRepository.findBySeason(season, userId, role);
  }

  async getCropsByField(
    field: string,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    return this.cropsRepository.findByField(field, userId, role);
  }

  async getCropsByStatus(
    status: CropStatus,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop[]> {
    return this.cropsRepository.findByStatus(status, userId, role);
  }

  async updateCrop(
    id: number,
    dto: UpdateCropDto,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop> {
    this.validateCropPayload(dto as any, true);
    const existingCrop = await this.cropsRepository.findById(id, userId, role);
    if (!existingCrop) throw new NotFoundException(`Crop #${id} not found`);

    if (existingCrop.planId) {
      throw new ForbiddenException("Plan-backed crops must be changed through the crop-plan workflow.");
    }
    if (["harvested", "completed", "cancelled"].includes(String(existingCrop.status).toLowerCase())) {
      throw new ForbiddenException("Completed or cancelled crops cannot be edited.");
    }

    const isOwner = existingCrop.createdBy === userId;
    const isSupervisorOfOwner =
      role === UserRole.SUPERVISOR && userId
        ? await this.isSupervisorOf(
            Number(existingCrop.createdBy),
            Number(userId),
          )
        : false;

    if (role !== UserRole.ADMIN && !isOwner && !isSupervisorOfOwner) {
      throw new ForbiddenException(
        "You can only update your own crops or crops of farmers you supervise",
      );
    }

    const normalizedDto = normalizeCropInput(dto);
    // A new area must still fit in the land the farmer has left; this crop's own
    // previous allocation does not count against itself.
    if (normalizedDto.area !== undefined && role !== UserRole.ADMIN) {
      await this.land.assertFits(Number(existingCrop.createdBy), Number(normalizedDto.area), "Acres", { cropId: id });
    }
    const crop = await this.cropsRepository.update(id, normalizedDto);
    this.broadcastGateway.broadcastCropChange("updated", crop);
    return crop;
  }

  async deleteCrop(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<boolean> {
    const existingCrop = await this.cropsRepository.findById(id, userId, role);
    if (!existingCrop) throw new NotFoundException(`Crop #${id} not found`);

    if (existingCrop.planId) {
      throw new ForbiddenException("Plan-backed crops cannot be permanently deleted.");
    }
    const hasActivityProgress = [...(existingCrop.timeline || []), ...(existingCrop.activities || [])].some((activity: any) => {
      const status = String(activity?.status || "").toLowerCase();
      const notStarted = ["", "pending", "planned", "upcoming", "scheduled", "not_started"].includes(status);
      return !notStarted || activity?.actualStart || activity?.actualEnd || activity?.completedAt || activity?.actualCost != null;
    });
    if (existingCrop.status !== CropStatus.PLANNED || hasActivityProgress) {
      throw new ForbiddenException("Crops with ongoing or completed cultivation cannot be permanently deleted.");
    }

    const isOwner = existingCrop.createdBy === userId;
    const isSupervisorOfOwner =
      role === UserRole.SUPERVISOR && userId
        ? await this.isSupervisorOf(
            Number(existingCrop.createdBy),
            Number(userId),
          )
        : false;

    if (role !== UserRole.ADMIN && !isOwner && !isSupervisorOfOwner) {
      throw new ForbiddenException(
        "You can only delete your own crops or crops of farmers you supervise",
      );
    }

    const result = await this.cropsRepository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastCropChange("deleted", { id });
    }
    return result;
  }

  private async canSuperviseCrop(crop: Crop, userId: number): Promise<boolean> {
    return this.isSupervisorOf(Number(crop.createdBy), Number(userId));
  }

  private async assertTimelineAccess(
    crop: Crop,
    userId?: number,
    role?: UserRole,
  ): Promise<void> {
    if (role === UserRole.ADMIN) return;
    if (
      role === UserRole.SUPERVISOR &&
      userId &&
      (crop.createdBy === userId || (await this.canSuperviseCrop(crop, userId)))
    ) {
      return;
    }
    throw new ForbiddenException(
      "Only the assigned supervisor can manage this crop timeline",
    );
  }

  async getCropTimeline(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<any> {
    const crop = await this.cropsRepository.findById(id, userId, role);
    if (!crop) throw new NotFoundException(`Crop #${id} not found`);

    return {
      cropId: crop.id,
      timeline: crop.timeline || [],
      timelineStatus: crop.timelineStatus || "pending",
      timelineConfirmedBy: crop.timelineConfirmedBy ?? null,
      timelineConfirmedAt: crop.timelineConfirmedAt ?? null,
    };
  }

  async saveCropTimeline(
    id: number,
    dto: UpdateCropTimelineDto,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop> {
    const crop = await this.cropsRepository.findById(id, userId, role);
    if (!crop) throw new NotFoundException(`Crop #${id} not found`);

    await this.assertTimelineAccess(crop, userId, role);

    const updatedCrop = await this.cropsRepository.update(id, {
      timeline: Array.isArray(dto.timeline) ? dto.timeline : [],
      timelineStatus: "pending",
    } as any);
    this.broadcastGateway.broadcastCropChange("updated", updatedCrop);
    return updatedCrop;
  }

  async confirmCropTimeline(
    id: number,
    dto: UpdateCropTimelineDto,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop> {
    const crop = await this.cropsRepository.findById(id, userId, role);
    if (!crop) throw new NotFoundException(`Crop #${id} not found`);

    await this.assertTimelineAccess(crop, userId, role);

    const updatedCrop = await this.cropsRepository.update(id, {
      timeline: Array.isArray(dto.timeline) ? dto.timeline : [],
      timelineStatus: "confirmed",
      timelineConfirmedBy: userId ?? null,
      timelineConfirmedAt: new Date().toISOString(),
    } as any);
    this.broadcastGateway.broadcastCropChange("updated", updatedCrop);
    return updatedCrop;
  }

  async requestCropTimeline(
    id: number,
    userId?: number,
    role?: UserRole,
  ): Promise<Crop> {
    const crop = await this.cropsRepository.findById(id, userId, role);
    if (!crop) throw new NotFoundException(`Crop #${id} not found`);

    const isOwner = userId != null && Number(crop.createdBy) === Number(userId);
    const isAdmin = role === UserRole.ADMIN;
    if (!isAdmin && !isOwner) {
      throw new ForbiddenException(
        "Only the farmer who owns the crop can request an activity timeline",
      );
    }

    const updatedCrop = await this.cropsRepository.update(id, {
      timelineStatus: "requested",
    } as any);
    this.broadcastGateway.broadcastCropChange("updated", updatedCrop);

    // Send a direct message from the farmer to the assigned supervisor
    if (userId) {
      const farmerUser = await this.usersRepository.findOne({
        where: { id: Number(userId) },
      });
      if (farmerUser && farmerUser.assignedSupervisorId) {
        const supervisorId = Number(farmerUser.assignedSupervisorId);
        const farmerName = farmerUser.name || "Farmer";
        const cropName = (crop as any).cropName || crop.name || "Unnamed Crop";
        const cropDetails = [
          crop.variety ? `Variety: ${crop.variety}` : null,
          crop.area
            ? `Area: ${crop.area} ${(crop as any).areaUnit || "acres"}`
            : null,
          crop.season ? `Season: ${crop.season}` : null,
          crop.sowingDate || (crop as any).plantingDate
            ? `Sowing: ${crop.sowingDate || (crop as any).plantingDate}`
            : null,
          crop.harvestDate ? `Harvest: ${crop.harvestDate}` : null,
          crop.field ? `Field: ${crop.field}` : null,
          crop.soilType ? `Soil: ${crop.soilType}` : null,
          crop.irrigationType ? `Irrigation: ${crop.irrigationType}` : null,
          crop.estimatedBudget
            ? `Budget: ₹${Number(crop.estimatedBudget).toLocaleString()}`
            : null,
          crop.expectedYield
            ? `Expected Yield: ${crop.expectedYield} qtl`
            : null,
          crop.notes ? `Notes: ${crop.notes}` : null,
        ]
          .filter(Boolean)
          .join(" | ");

        const content = `[Timeline Request] ${farmerName} has requested an activity timeline for "${cropName}". ${cropDetails ? "Crop Details: " + cropDetails : ""} Please review and assign a timeline.`;

        this.messagesService.create({
          senderId: Number(userId),
          receiverId: supervisorId,
          content,
        });
      }
    }

    return updatedCrop;
  }
}
