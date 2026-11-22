import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { NotificationsService } from "../notifications/notifications.service";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { HazardType } from "./farm-weather.types";
import { FarmWeatherService } from "./farm-weather.service";

const FIRST_RUN_MS = 30_000;
const INTERVAL_MS = 15 * 60_000;

/**
 * Alerts supervisors about weather at their farms. It never contacts a farmer:
 * a farmer only hears of an alert when a supervisor sends a warning.
 */
@Injectable()
export class WeatherMonitorService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WeatherMonitorService.name);
  private timers: NodeJS.Timeout[] = [];
  private running = false;

  constructor(
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly weather: FarmWeatherService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === "test" || process.env.WEATHER_MONITOR === "false") return;
    const run = () => void this.run();
    this.timers = [setTimeout(run, FIRST_RUN_MS), setInterval(run, INTERVAL_MS)];
    this.timers.forEach((timer) => timer.unref?.());
  }

  onModuleDestroy(): void {
    this.timers.forEach(clearInterval);
  }

  async run(now = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const active = await this.supervisions.find({ where: { status: "accepted" } });
      if (!active.length) return;
      const farmers = await this.users.find({ where: { id: In(active.map((row) => row.farmerId)) } });
      // One alert per farm, hazard and level each Indian calendar day: nowcasts
      // are re-issued every three hours under new ids.
      const day = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);

      for (const farmer of farmers) {
        if (farmer.deletedAt) continue;
        try {
          const { hazards } = await this.weather.assess(farmer);
          const supervisorIds = active
            .filter((row) => row.farmerId === farmer.id)
            .map((row) => row.supervisorId);
          const place = farmer.farmerProfile?.location;
          const where = [place?.villageTown, place?.district].filter(Boolean).join(", ");
          const seen = new Set<HazardType>();
          for (const hazard of hazards) {
            // Sorted worst first, so this keeps the top level of each hazard.
            if (seen.has(hazard.type)) continue;
            seen.add(hazard.type);
            await this.notifications.createForUsers(supervisorIds, {
              type: "weather_alert",
              title: `${hazard.level.toUpperCase()} alert: ${hazard.title}`,
              body: [
                `${farmer.name}'s farm${where ? ` (${where})` : ""}.`,
                hazard.description,
                "The farmer is not notified until you send a warning.",
              ]
                .filter(Boolean)
                .join(" "),
              link: `/supervisor/weather-alerts?level=${hazard.level}`,
              farmerId: farmer.id,
              farmerName: farmer.name,
              dedupeKey: `weather:${farmer.id}:${hazard.type}:${hazard.level}:${day}`,
            });
          }
        } catch (error: any) {
          this.logger.warn(`Weather check failed for farmer ${farmer.id}: ${error?.message}`);
        }
      }
    } catch (error: any) {
      this.logger.warn(`Weather monitor failed: ${error?.message}`);
    } finally {
      this.running = false;
    }
  }
}
