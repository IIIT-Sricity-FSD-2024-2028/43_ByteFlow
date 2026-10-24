import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Farmer } from "./entities/farmer.entity";
import { CreateFarmerDto } from "./dto/create-farmer.dto";
import { UpdateFarmerDto } from "./dto/update-farmer.dto";

@Injectable()
export class FarmersRepository {
  constructor(
    @InjectRepository(Farmer)
    private readonly repository: Repository<Farmer>,
  ) {}

  async findById(id: number): Promise<Farmer | null> {
    return this.repository.findOne({ where: { id } });
  }

  async create(dto: CreateFarmerDto): Promise<Farmer> {
    const farmer = this.repository.create({
      ...(dto as any),
      land_problem: (dto as any).land_problem || "None",
    } as any) as unknown as Farmer;
    return this.repository.save(farmer);
  }

  async update(id: number, dto: UpdateFarmerDto): Promise<Farmer> {
    const farmer = await this.findById(id);
    if (!farmer) throw new Error(`Farmer #${id} not found`);
    Object.assign(farmer, dto);
    return this.repository.save(farmer);
  }
}
