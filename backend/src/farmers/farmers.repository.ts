import { Injectable } from "@nestjs/common";
import { Farmer } from "./entities/farmer.entity";
import { CreateFarmerDto } from "./dto/create-farmer.dto";
import { UpdateFarmerDto } from "./dto/update-farmer.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class FarmersRepository {
  async findById(id: number): Promise<Farmer | null> {
    return inMemoryStore.farmers.find((f) => f.id === id) || null;
  }

  async create(dto: CreateFarmerDto): Promise<Farmer> {
    const id = getNextId("farmers");
    const farmer: any = {
      id,
      ...dto,
      land_problem: dto.land_problem || "None",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    inMemoryStore.farmers.push(farmer);
    await saveStore();
    return farmer;
  }

  async update(id: number, dto: UpdateFarmerDto): Promise<Farmer> {
    const index = inMemoryStore.farmers.findIndex((f) => f.id === id);
    if (index === -1) throw new Error(`Farmer #${id} not found`);

    inMemoryStore.farmers[index] = {
      ...inMemoryStore.farmers[index],
      ...dto,
      updatedAt: new Date(),
    };
    await saveStore();
    return inMemoryStore.farmers[index];
  }
}
