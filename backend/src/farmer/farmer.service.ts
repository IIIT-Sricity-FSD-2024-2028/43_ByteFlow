import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Not } from 'typeorm';
import { User } from '../users/user.entity';
import { AboutDto, FarmDto, LocationDto } from './farmer.dto';
import { FarmLocation, FarmerProfile } from './farmer.entity';

// Onboarding order from the original: profile and farm position first, then a supervisor.
export type Stage = 'profile_incomplete' | 'no_supervisor' | 'unlocked';

// Every method takes the signed-in farmer's id, so one farmer cannot reach another's records.
@Injectable()
export class FarmerService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async onboarding(farmerId: number, manager: EntityManager = this.db.manager) {
    const user = await manager.findOneByOrFail(User, { id: farmerId });
    const profile = await manager.findOneBy(FarmerProfile, { userId: farmerId });
    const location = await manager.findOneBy(FarmLocation, { farmerId });
    const stage: Stage = user.farmAccessUnlocked ? 'unlocked' : user.farmerProfileCompleted ? 'no_supervisor' : 'profile_incomplete';
    return {
      stage,
      steps: { about: Boolean(profile), farm: Boolean(profile?.farmArea), location: Boolean(location) },
      account: { name: user.name, email: user.email, phone: user.phone },
      profile,
      location,
    };
  }

  saveAbout(farmerId: number, { name, phone, ...details }: AboutDto) {
    return this.change(farmerId, async (manager) => {
      if (await manager.existsBy(User, { phone, id: Not(farmerId) })) throw new ConflictException('Phone number already registered');
      await manager.update(User, { id: farmerId }, { name, phone });
      await manager.upsert(FarmerProfile, { userId: farmerId, ...details }, ['userId']);
    });
  }

  saveFarm(farmerId: number, farm: FarmDto) {
    return this.change(farmerId, async (manager) => {
      const updated = await manager.update(FarmerProfile, { userId: farmerId }, farm);
      if (!updated.affected) throw new ConflictException('Save your details first.');
    });
  }

  saveLocation(farmerId: number, location: LocationDto) {
    return this.change(farmerId, async (manager) => {
      const profile = await manager.findOneBy(FarmerProfile, { userId: farmerId });
      if (!profile?.farmArea) throw new ConflictException('Save your farm details first.');
      await manager.upsert(FarmLocation, { ...location, farmerId, confirmedAt: new Date() }, ['farmerId']);
    });
  }

  // Applies a change and re-derives profile completion from the records, atomically.
  private change(farmerId: number, apply: (manager: EntityManager) => Promise<void>) {
    return this.db.transaction(async (manager) => {
      await apply(manager);
      const { steps } = await this.onboarding(farmerId, manager);
      await manager.update(User, { id: farmerId }, { farmerProfileCompleted: steps.farm && steps.location });
      return this.onboarding(farmerId, manager);
    });
  }
}
