import { Body, ConflictException, Controller, Get, Injectable, Module, Put } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { ApiCookieAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DataSource, EntityManager, Not } from 'typeorm';
import { BasicDto, LocationDto } from '../farmer/farmer.dto';
import { CurrentUser, DuringOnboarding } from '../rbac/decorators';
import { Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { WorkerLocation, WorkerProfile } from './worker.entity';

export const AVAILABILITY = ['Full-time', 'Part-time', 'Seasonal', 'Not available'];

export class WorkDto {
  @ApiProperty({ type: [String] })
  @Transform(({ value }) => (Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim() : v)).filter(Boolean) : value))
  @IsArray() @ArrayMinSize(1, { message: 'Choose at least one skill' }) @ArrayMaxSize(20, { message: 'Choose up to 20 skills' })
  @ArrayUnique() @IsString({ each: true }) @MaxLength(40, { each: true }) @MinLength(2, { each: true })
  skills: string[];

  @ApiProperty() @IsInt({ message: 'Experience must be a whole number of years' }) @Min(0) @Max(60, { message: 'Experience must be 60 years or less' })
  experienceYears: number;

  @ApiProperty({ enum: AVAILABILITY }) @IsIn(AVAILABILITY, { message: 'Choose your availability' })
  availability: string;
}

// Every method takes the signed-in worker's id, so one worker cannot reach another's records.
@Injectable()
export class WorkerService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async get(workerId: number, manager: EntityManager = this.db.manager) {
    const user = await manager.findOneByOrFail(User, { id: workerId });
    const profile = await manager.findOneBy(WorkerProfile, { userId: workerId });
    const location = await manager.findOneBy(WorkerLocation, { workerId });
    return {
      completed: user.profileCompleted,
      steps: { about: Boolean(profile), work: Boolean(profile?.availability), location: Boolean(location) },
      account: { name: user.name, email: user.email, phone: user.phone },
      profile,
      location,
    };
  }

  saveAbout(workerId: number, { name, phone, preferredLanguage }: BasicDto) {
    return this.change(workerId, async (manager) => {
      if (await manager.existsBy(User, { phone, id: Not(workerId) })) throw new ConflictException('Phone number already registered');
      await manager.update(User, { id: workerId }, { name, phone });
      await manager.upsert(WorkerProfile, { userId: workerId, preferredLanguage }, ['userId']);
    });
  }

  saveWork(workerId: number, work: WorkDto) {
    return this.change(workerId, async (manager) => {
      const updated = await manager.update(WorkerProfile, { userId: workerId }, work);
      if (!updated.affected) throw new ConflictException('Save your details first.');
    });
  }

  saveLocation(workerId: number, location: LocationDto) {
    return this.change(workerId, async (manager) => {
      const profile = await manager.findOneBy(WorkerProfile, { userId: workerId });
      if (!profile?.availability) throw new ConflictException('Save your work details first.');
      await manager.upsert(WorkerLocation, { ...location, workerId, confirmedAt: new Date() }, ['workerId']);
    });
  }

  private change(workerId: number, apply: (manager: EntityManager) => Promise<void>) {
    return this.db.transaction(async (manager) => {
      await apply(manager);
      const { steps } = await this.get(workerId, manager);
      await manager.update(User, { id: workerId }, { profileCompleted: steps.work && steps.location });
      return this.get(workerId, manager);
    });
  }
}

@ApiTags('Worker profile')
@ApiCookieAuth()
@DuringOnboarding(Role.Worker)
@Controller('worker')
export class WorkerController {
  constructor(private readonly workers: WorkerService) {}

  @Get('profile')
  get(@CurrentUser() user: User) {
    return this.workers.get(user.id);
  }

  @Put('profile/about')
  about(@CurrentUser() user: User, @Body() dto: BasicDto) {
    return this.workers.saveAbout(user.id, dto);
  }

  @Put('profile/work')
  work(@CurrentUser() user: User, @Body() dto: WorkDto) {
    return this.workers.saveWork(user.id, dto);
  }

  @Put('location')
  location(@CurrentUser() user: User, @Body() dto: LocationDto) {
    return this.workers.saveLocation(user.id, dto);
  }
}

@Module({ controllers: [WorkerController], providers: [WorkerService] })
export class WorkerModule {}
