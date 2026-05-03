import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { CropsRepository } from "./crops.repository";
import { Crop, CropSeason, CropStatus } from "./entities/crop.entity";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";
import { normalizeDate } from "../common/utils/date.utils";
import { sanitizeObject } from "../common/utils/sanitize.utils";
import { inMemoryStore } from "../common/data-store";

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
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async createCrop(dto: CreateCropDto, userId?: string): Promise<Crop> {
    const normalizedDto = normalizeCropInput(dto);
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
    const existingCrop = await this.cropsRepository.findById(id, userId, role);
    if (!existingCrop) throw new NotFoundException(`Crop #${id} not found`);

    const isOwner = existingCrop.createdBy === userId;
    const isSupervisorOfOwner =
      role === UserRole.SUPERVISOR && userId
        ? inMemoryStore.users.some(
            (u: any) =>
              u.id === existingCrop.createdBy &&
              u.assignedSupervisorId === userId,
          )
        : false;

    if (role !== UserRole.SUPERUSER && !isOwner && !isSupervisorOfOwner) {
      throw new ForbiddenException(
        "You can only update your own crops or crops of farmers you supervise",
      );
    }

    const normalizedDto = normalizeCropInput(dto);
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

    const isOwner = existingCrop.createdBy === userId;
    const isSupervisorOfOwner =
      role === UserRole.SUPERVISOR && userId
        ? inMemoryStore.users.some(
            (u: any) =>
              u.id === existingCrop.createdBy &&
              u.assignedSupervisorId === userId,
          )
        : false;

    if (role !== UserRole.SUPERUSER && !isOwner && !isSupervisorOfOwner) {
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
}
