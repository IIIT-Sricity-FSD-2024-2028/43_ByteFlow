import { Injectable, NotFoundException } from "@nestjs/common";
import { FarmersRepository } from "./farmers.repository";
import { Farmer } from "./entities/farmer.entity";
import { CreateFarmerDto } from "./dto/create-farmer.dto";
import { UpdateFarmerDto } from "./dto/update-farmer.dto";

@Injectable()
export class FarmersService {
  constructor(private readonly repository: FarmersRepository) {}

  async create(dto: CreateFarmerDto): Promise<Farmer> {
    return this.repository.create(dto);
  }

  async getById(id: number): Promise<Farmer> {
    const farmer = await this.repository.findById(id);
    if (!farmer) throw new NotFoundException(`Farmer #${id} not found`);
    return farmer;
  }

  async update(id: number, dto: UpdateFarmerDto): Promise<Farmer> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException(`Farmer #${id} not found`);
    return this.repository.update(id, dto);
  }
}
