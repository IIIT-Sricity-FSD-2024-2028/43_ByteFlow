import { Injectable, NotFoundException, Inject, forwardRef } from "@nestjs/common";
import { CropsRepository } from "./crops.repository";
import { Crop, CropSeason } from "./entities/crop.entity";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { normalizeDate } from "../common/utils/date.utils";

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

  if (normalized.sowingDate) normalized.sowingDate = normalizeDate(normalized.sowingDate);
  if (normalized.plantingDate) normalized.plantingDate = normalizeDate(normalized.plantingDate);
  if (normalized.harvestDate) normalized.harvestDate = normalizeDate(normalized.harvestDate);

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
    this.broadcastGateway.broadcastCropChange('created', crop);
    return crop;
  }

  async getAllCrops(): Promise<Crop[]> {
    return this.cropsRepository.findAll();
  }

  async getCropById(id: number): Promise<Crop> {
    const crop = await this.cropsRepository.findById(id);
    if (!crop) throw new NotFoundException(`Crop #${id} not found`);
    return crop;
  }

  async getCropsBySeason(season: CropSeason): Promise<Crop[]> {
    return this.cropsRepository.findBySeason(season);
  }

  async getCropsByField(field: string): Promise<Crop[]> {
    return this.cropsRepository.findByField(field);
  }

  async updateCrop(id: number, dto: UpdateCropDto): Promise<Crop> {
    const normalizedDto = normalizeCropInput(dto);
    const crop = await this.cropsRepository.update(id, normalizedDto);
    this.broadcastGateway.broadcastCropChange('updated', crop);
    return crop;
  }

  async deleteCrop(id: number): Promise<boolean> {
    const crop = await this.cropsRepository.findById(id);
    if (!crop) throw new NotFoundException(`Crop #${id} not found`);
    const result = await this.cropsRepository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastCropChange('deleted', { id });
    }
    return result;
  }
}