import { Body, Controller, Delete, Get, HttpCode, Module, Param, ParseIntPipe, Patch, Post, Put } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { DataSource, IsNull, MoreThan } from 'typeorm';
import { CurrentUser, RequireRoles, SignedIn } from '../rbac/decorators';
import { Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { AssessmentService, catalogueFor } from './assessment.service';
import { ActionDto, AssessDto, CompleteDto, PlanDto, PlotDto, ProgressDto, RecommendDto, SoilTestDto, WarningDto } from './crops.dto';
import { Notice, WeatherWarning } from './crops.entity';
import { LandService } from './land.service';
import { PlansService } from './plans.service';
import { ROTATION, SOIL_RANGES, VERSION } from './reference';
import { supervisedFarmers } from './supervising';
import { NotFoundException } from '@nestjs/common';
import { WeatherService } from './weather.service';

const Id = (name = 'id') => Param(name, ParseIntPipe);

@ApiTags('Farmer crops')
@ApiCookieAuth()
@RequireRoles(Role.Farmer)
@Controller('farmer/crops')
export class FarmerCropsController {
  constructor(
    private readonly land: LandService, private readonly assessment: AssessmentService,
    private readonly plans: PlansService, private readonly weather: WeatherService,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  @Get('catalogue')
  async catalogue(@CurrentUser() user: User) {
    const { place } = await this.land.farm(user.id);
    return { version: VERSION, place, crops: catalogueFor(place), rotationRules: ROTATION, soilRanges: SOIL_RANGES };
  }

  /** What the dashboard shows. */
  @Get('overview')
  async overview(@CurrentUser() user: User) {
    const [plans, warnings, notices] = await Promise.all([
      this.plans.list(user),
      this.db.manager.find(WeatherWarning, { where: { farmerId: user.id, validUntil: MoreThan(new Date()), acknowledgedAt: IsNull() }, order: { id: 'DESC' } }),
      this.db.manager.find(Notice, { where: { userId: user.id, readAt: IsNull() }, order: { id: 'DESC' }, take: 5 }),
    ]);
    return { plans: plans.filter((p) => !['completed', 'cancelled'].includes(p.status)), warnings, notices };
  }

  @Get('land')
  async farmLand(@CurrentUser() user: User) {
    const plots = await this.land.plots(user.id);
    const [tests, allocation, soil, { profile }] = await Promise.all([this.land.tests(user.id), this.land.allocation(user.id), this.land.soil(user.id, plots[0]), this.land.farm(user.id)]);
    const sizes = await Promise.all(plots.map((p) => this.land.plotArea(p)));
    return {
      plots: plots.map((p, i) => ({ ...p, size: sizes[i], tests: tests.filter((t) => t.plotId === p.id).map((t) => ({ ...t, ratings: this.land.rate(t).ratings })) })),
      allocation, mainSoil: soil, farmSize: profile?.farmArea ?? null,
    };
  }

  @Post('plots')
  async addPlot(@CurrentUser() user: User, @Body() dto: PlotDto) { await this.land.addPlot(user.id, dto); return this.farmLand(user); }
  @Put('plots/:id')
  async editPlot(@CurrentUser() user: User, @Id() id: number, @Body() dto: PlotDto) { await this.land.editPlot(user.id, id, dto); return this.farmLand(user); }
  @Delete('plots/:id')
  async removePlot(@CurrentUser() user: User, @Id() id: number) { await this.land.removePlot(user.id, id); return this.farmLand(user); }
  @Post('plots/:id/soil-tests')
  async addTest(@CurrentUser() user: User, @Id() id: number, @Body() dto: SoilTestDto) { await this.land.saveTest(user.id, dto, id); return this.farmLand(user); }
  @Put('soil-tests/:id')
  async editTest(@CurrentUser() user: User, @Id() id: number, @Body() dto: SoilTestDto) { await this.land.saveTest(user.id, dto, undefined, id); return this.farmLand(user); }
  @Delete('soil-tests/:id')
  async removeTest(@CurrentUser() user: User, @Id() id: number) { await this.land.removeTest(user.id, id); return this.farmLand(user); }

  @Post('assess') @HttpCode(200)
  assess(@CurrentUser() user: User, @Body() dto: AssessDto) { return this.assessment.preview(user.id, dto); }
  @Post('recommendations') @HttpCode(200)
  recommend(@CurrentUser() user: User, @Body() dto: RecommendDto) { return this.assessment.recommend(user.id, dto); }

  @Get('plans')
  list(@CurrentUser() user: User) { return this.plans.list(user); }
  @Get('plans/:id')
  detail(@CurrentUser() user: User, @Id() id: number) { return this.plans.detail(user, id); }
  @Post('plans')
  create(@CurrentUser() user: User, @Body() dto: PlanDto) { return this.plans.save(user, dto); }
  @Put('plans/:id')
  update(@CurrentUser() user: User, @Id() id: number, @Body() dto: PlanDto) { return this.plans.save(user, dto, id); }
  @Delete('plans/:id')
  remove(@CurrentUser() user: User, @Id() id: number) { return this.plans.remove(user, id); }
  @Post('plans/:id/complete') @HttpCode(200)
  complete(@CurrentUser() user: User, @Id() id: number, @Body() dto: CompleteDto) { return this.plans.complete(user, id, dto); }
  @Post('plans/:id/actions/:action') @HttpCode(200)
  act(@CurrentUser() user: User, @Id() id: number, @Param('action') action: string, @Body() dto: ActionDto) { return this.plans.act(user, id, action, dto); }
  @Patch('plans/:id/activities/:activityId')
  progress(@CurrentUser() user: User, @Id() id: number, @Param('activityId') activityId: string, @Body() dto: ProgressDto) { return this.plans.progress(user, id, activityId, dto); }

  @Get('history')
  history(@CurrentUser() user: User) { return this.plans.history(user.id); }

  @Get('weather')
  forecast(@CurrentUser() user: User) { return this.weather.forFarmer(user.id); }
  @Post('weather/warnings/:id/acknowledge') @HttpCode(200)
  acknowledge(@CurrentUser() user: User, @Id() id: number) { return this.weather.acknowledge(user, id); }
}

@ApiTags('Supervisor crops')
@ApiCookieAuth()
@RequireRoles(Role.Supervisor)
@Controller('supervisor/crops')
export class SupervisorCropsController {
  constructor(private readonly land: LandService, private readonly plans: PlansService, private readonly weather: WeatherService, @InjectDataSource() private readonly db: DataSource) {}

  @Get('plans')
  list(@CurrentUser() user: User) { return this.plans.list(user); }
  @Get('plans/:id')
  detail(@CurrentUser() user: User, @Id() id: number) { return this.plans.detail(user, id); }
  @Post('plans/:id/actions/:action') @HttpCode(200)
  act(@CurrentUser() user: User, @Id() id: number, @Param('action') action: string, @Body() dto: ActionDto) { return this.plans.act(user, id, action, dto); }

  /** The land, soil and crop history of a farmer this supervisor advises. */
  @Get('farmers/:id')
  async farmer(@CurrentUser() user: User, @Id() id: number) {
    if (!(await supervisedFarmers(this.db.manager, user.id)).includes(id)) throw new NotFoundException('Farmer not found');
    const [farmer, plots, tests, history, { profile, location }] = await Promise.all([
      this.db.manager.findOneByOrFail(User, { id }), this.land.plots(id), this.land.tests(id), this.plans.history(id), this.land.farm(id),
    ]);
    const sizes = await Promise.all(plots.map((p) => this.land.plotArea(p)));
    return {
      farmer: { id, name: farmer.name, phone: farmer.phone, farmName: profile?.farmName ?? null, location: location ? [location.villageTown, location.district, location.state].join(', ') : null },
      plots: plots.map((p, i) => ({ ...p, size: sizes[i], tests: tests.filter((t) => t.plotId === p.id).map((t) => ({ ...t, ratings: this.land.rate(t).ratings })) })),
      history,
    };
  }

  @Get('weather')
  farms(@CurrentUser() user: User) { return this.weather.farms(user.id); }
  @Get('weather/:farmerId')
  farm(@CurrentUser() user: User, @Id('farmerId') farmerId: number) { return this.weather.farm(user.id, farmerId); }
  @Post('weather/:farmerId/warnings')
  warn(@CurrentUser() user: User, @Id('farmerId') farmerId: number, @Body() dto: WarningDto) { return this.weather.warn(user, farmerId, dto); }
}

// Every signed-in account reads only its own notices.
@ApiTags('Notifications')
@ApiCookieAuth()
@SignedIn()
@Controller('notifications')
export class NotificationsController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  @Get()
  list(@CurrentUser() user: User) {
    return this.db.manager.find(Notice, { where: { userId: user.id }, order: { id: 'DESC' }, take: 50 });
  }
  @Post('read') @HttpCode(200)
  async read(@CurrentUser() user: User) {
    await this.db.manager.update(Notice, { userId: user.id, readAt: IsNull() }, { readAt: new Date() });
    return this.list(user);
  }
}

@Module({ controllers: [FarmerCropsController, SupervisorCropsController, NotificationsController], providers: [LandService, AssessmentService, PlansService, WeatherService] })
export class CropsModule {}
