// Forecasts, hazards and warnings for a farm's coordinates, and the periodic check that tells the supervisor.
import { Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, MoreThan } from 'typeorm';
import { User } from '../users/user.entity';
import { WarningDto } from './crops.dto';
import { CropPlan, PlanVersion, Progress, WeatherWarning } from './crops.entity';
import { LandService } from './land.service';
import { addDays, formatDate, todayIst } from './logic/dates';
import { notify } from './notices';
import { withProgress } from './plans.service';
import { pairs, supervisedFarmers, supervisorOf } from './supervising';
import { Conflict, findConflicts, suggestTimeline, WORK_LIMITS } from './weather/advice';
import { CycloneFeed } from './weather/cyclone.feed';
import { ForecastClient } from './weather/forecast.client';
import { assessForecast } from './weather/forecast-risk';
import { Hazard, LEVEL_RANK } from './weather/farm-weather.types';
import { OfficialAlertsFeed } from './weather/official-alerts.feed';

const RUNNING = ['active', 'pending_farmer', 'revision_requested', 'cancellation_requested'] as const;

@Injectable()
export class WeatherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WeatherService.name);
  private readonly forecasts = new ForecastClient();
  private readonly official = new OfficialAlertsFeed();
  private readonly cyclones = new CycloneFeed();
  private timer?: NodeJS.Timeout;
  private checking = false;

  constructor(@InjectDataSource() private readonly db: DataSource, private readonly land: LandService) {}

  onModuleInit() {
    // Tests turn it on with a short interval.
    const every = Number(process.env.WEATHER_MONITOR_MS ?? (process.env.NODE_ENV === 'test' ? 0 : 15 * 60_000));
    if (every > 0) this.timer = setInterval(() => void this.check(), every).unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** "unknown" unless every source answered: a silent feed is never reported as fair weather. */
  async assess(farmerId: number) {
    const { location } = await this.land.farm(farmerId);
    if (!location) return { location: null, forecast: null, hazards: [] as Hazard[], risk: 'unknown', sources: { forecast: false, officialAlerts: false, cyclones: false } };
    const point = { latitude: location.latitude, longitude: location.longitude, precision: 'gps' };
    const [forecast, official, cyclone] = await Promise.all([
      this.forecasts.get(point),
      this.official.near(point, { villageTown: location.villageTown, district: location.district, state: location.state }),
      this.cyclones.near(point),
    ]);
    const hazards = [...official.hazards, ...cyclone.hazards, ...(forecast ? assessForecast(forecast.days) : [])].sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
    const sources = { forecast: Boolean(forecast) && !forecast!.stale, officialAlerts: official.ok, cyclones: cyclone.ok };
    const complete = Object.values(sources).every(Boolean);
    const worst = hazards[0]?.level;
    const risk = worst && (complete || worst !== 'low') ? worst : complete ? 'clear' : 'unknown';
    return { location: { village: location.villageTown, district: location.district, state: location.state }, forecast, hazards, risk, sources };
  }

  /** Each running crop's accepted timeline against the forecast. */
  private async crops(farmerId: number, forecast: Awaited<ReturnType<ForecastClient['get']>>) {
    const plans = await this.db.manager.findBy(CropPlan, { farmerId, status: In([...RUNNING]) });
    const accepted = plans.filter((p) => p.acceptedVersionId);
    if (!accepted.length) return [];
    const [versions, progress] = await Promise.all([
      this.db.manager.findBy(PlanVersion, { id: In(accepted.map((p) => p.acceptedVersionId!)) }),
      this.db.manager.findBy(Progress, { planId: In(accepted.map((p) => p.id)) }),
    ]);
    const today = todayIst();
    return accepted.map((plan) => {
      const activities = withProgress(versions.find((v) => v.id === plan.acceptedVersionId)!.activities, progress.filter((r) => r.planId === plan.id), true);
      // Old or missing forecasts are not a basis for moving work.
      const conflicts: Conflict[] = forecast && !forecast.stale ? findConflicts(activities, forecast.days, today) : [];
      return {
        planId: plan.id, cropName: plan.cropName, status: plan.status, versionId: plan.acceptedVersionId!, supervisorId: plan.supervisorId,
        conflicts, suggested: conflicts.some((c) => c.suggestedStart) ? suggestTimeline(activities, conflicts) : null, activities,
      };
    });
  }

  private warnings(where: object) {
    return this.db.manager.find(WeatherWarning, { where, order: { id: 'DESC' }, take: 20 });
  }

  async forFarmer(farmerId: number) {
    const weather = await this.assess(farmerId);
    const [crops, warnings, supervisorId] = await Promise.all([this.crops(farmerId, weather.forecast), this.warnings({ farmerId }), supervisorOf(this.db.manager, farmerId)]);
    return {
      ...weather,
      crops: crops.map(({ activities: _a, suggested: _s, ...c }) => c),
      warnings: warnings.map((w) => ({ ...w, active: w.validUntil > new Date() })),
      hasSupervisor: Boolean(supervisorId), workLimits: WORK_LIMITS,
    };
  }

  async acknowledge(user: User, id: number) {
    const warning = await this.db.manager.findOneBy(WeatherWarning, { id, farmerId: user.id });
    if (!warning) throw new NotFoundException('Warning not found');
    if (!warning.acknowledgedAt) {
      await this.db.manager.update(WeatherWarning, { id }, { acknowledgedAt: new Date() });
      await notify(this.db.manager, warning.supervisorId, 'Farmer saw your weather warning', `${user.name} acknowledged "${warning.title}".`, `/supervisor/weather-alerts/${user.id}`, `warning-seen:${id}`);
    }
    return { id };
  }

  private async mine(supervisorId: number, farmerId: number) {
    if (!(await supervisedFarmers(this.db.manager, supervisorId)).includes(farmerId)) throw new NotFoundException('Farmer not found');
    const farmer = await this.db.manager.findOneByOrFail(User, { id: farmerId });
    return { id: farmer.id, name: farmer.name, phone: farmer.phone };
  }

  async farms(supervisorId: number) {
    const ids = await supervisedFarmers(this.db.manager, supervisorId);
    if (!ids.length) return [];
    const farmers = await this.db.manager.findBy(User, { id: In(ids) });
    const rows = await Promise.all(farmers.map(async (f) => {
      const weather = await this.assess(f.id);
      const crops = await this.crops(f.id, weather.forecast);
      return {
        farmer: { id: f.id, name: f.name }, location: weather.location, risk: weather.risk, current: weather.forecast?.current ?? null,
        hazards: weather.hazards, crops: crops.map((c) => c.cropName), conflicts: crops.reduce((n, c) => n + c.conflicts.length, 0),
      };
    }));
    const order = ['high', 'medium', 'unknown', 'low', 'clear'];
    return rows.sort((a, b) => order.indexOf(a.risk) - order.indexOf(b.risk) || b.conflicts - a.conflicts);
  }

  async farm(supervisorId: number, farmerId: number) {
    const farmer = await this.mine(supervisorId, farmerId);
    const weather = await this.assess(farmerId);
    const [crops, warnings] = await Promise.all([this.crops(farmerId, weather.forecast), this.warnings({ farmerId, supervisorId })]);
    return { farmer, ...weather, crops: crops.map(({ activities: _a, ...c }) => c), warnings, workLimits: WORK_LIMITS };
  }

  async warn(supervisor: User, farmerId: number, dto: WarningDto) {
    await this.mine(supervisor.id, farmerId);
    const { validHours, ...fields } = dto;
    await this.db.transaction(async (manager) => {
      const warning = await manager.save(WeatherWarning, { ...fields, farmerId, supervisorId: supervisor.id, supervisorName: supervisor.name, validUntil: new Date(Date.now() + validHours * 3_600_000) });
      await notify(manager, farmerId, `Weather warning: ${warning.title}`, warning.message, '/farmer/weather/warnings', `warning:${warning.id}`);
    });
    return this.farm(supervisor.id, farmerId);
  }

  /** Tells supervisors about hazards and conflicts, and both people about overdue work. Never changes a plan. */
  async check() {
    if (this.checking) return;
    this.checking = true;
    try {
      const today = todayIst();
      for (const { farmerId, supervisorId } of await pairs(this.db.manager)) {
        const farmer = await this.db.manager.findOneByOrFail(User, { id: farmerId });
        const weather = await this.assess(farmerId);
        const seen = new Set<string>();
        for (const hazard of weather.hazards) {
          if (seen.has(hazard.type)) continue;
          seen.add(hazard.type);
          await notify(this.db.manager, supervisorId, `${hazard.level.toUpperCase()} alert: ${hazard.title}`, `${farmer.name}'s farm. ${hazard.description} The farmer hears of it only if you send a warning.`,
            `/supervisor/weather-alerts/${farmerId}`, `hazard:${farmerId}:${hazard.type}:${hazard.level}:${today}`);
        }
        for (const crop of await this.crops(farmerId, weather.forecast)) {
          for (const c of crop.conflicts) {
            await notify(this.db.manager, supervisorId, `Weather may disrupt ${c.title.toLowerCase()}`, `${farmer.name}, ${crop.cropName}: ${c.problem} on ${formatDate(c.date)}. ${c.advice}`,
              `/supervisor/weather-alerts/${farmerId}`, `conflict:${crop.versionId}:${c.activityId}:${c.date}`);
          }
          for (const a of crop.activities.filter((x) => !x.done && !x.overdue && x.start && x.start >= today && x.start <= addDays(today, 1))) {
            await notify(this.db.manager, farmerId, `Coming up: ${a.title}`, `${crop.cropName}: starts on ${formatDate(a.start!)}.`, `/farmer/crops/plans/${crop.planId}`, `upcoming:${crop.versionId}:${a.id}`);
          }
          for (const a of crop.activities.filter((x) => x.overdue)) {
            const key = `overdue:${crop.versionId}:${a.id}`;
            await notify(this.db.manager, farmerId, `Overdue: ${a.title}`, `${crop.cropName}: this was due by ${formatDate(a.end!)}.`, `/farmer/crops/plans/${crop.planId}`, key);
            await notify(this.db.manager, supervisorId, `Overdue: ${a.title}`, `${farmer.name}, ${crop.cropName}: due by ${formatDate(a.end!)}.`, `/supervisor/crop-plans/${crop.planId}`, key);
          }
        }
      }
    } catch (error) {
      this.logger.warn(`Weather check failed: ${(error as Error).message}`);
    } finally {
      this.checking = false;
    }
  }
}
