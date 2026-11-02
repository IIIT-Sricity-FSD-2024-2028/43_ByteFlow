import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { SupportSettings } from "./entities/support-settings.entity";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SupportHistoryEvent, SUPPORT_TERMINAL_STATUSES } from "./support.enums";
import { SupportConfigService } from "./support-config.service";
import { SupportNotificationsService } from "./support-notifications.service";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";

export interface SlaSweepResult {
  firstResponseBreaches: number;
  resolutionBreaches: number;
  warnings: number;
}

/** PostgreSQL advisory lock id — one sweeper per cluster. */
export const SLA_SWEEP_LOCK_ID = 918273645;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * SLA due-date arithmetic + the periodic sweeper (contract §4.6).
 *
 * Business-minute arithmetic is done in the configured IANA timezone using
 * Intl (no new dependency): local wall-clock parts are read from the instant,
 * the day window is consumed, and the result is converted back to a UTC
 * instant with a two-pass offset calculation.
 */
@Injectable()
export class SupportSlaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SupportSlaService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    @Inject(SUPPORT_REPOS) private readonly repos: SupportRepos,
    private readonly config: SupportConfigService,
    private readonly notifications: SupportNotificationsService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      if (this.running) return;
      this.running = true;
      this.sweepWithLock()
        .catch((error: any) =>
          this.logger.warn(`SLA sweep failed: ${error?.message || error}`),
        )
        .finally(() => {
          this.running = false;
        });
    }, 60_000);
    // Do not hold the process open just for the sweeper.
    (this.timer as any).unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  async computeDue(priority: string, from: Date = new Date()) {
    const [policy, settings] = await Promise.all([
      this.config.getPolicy(priority),
      this.config.getSettings(),
    ]);
    return {
      firstResponseDueAt: policy.useBusinessHours
        ? this.addBusinessMinutes(from, policy.firstResponseMinutes, settings)
        : new Date(from.getTime() + policy.firstResponseMinutes * 60_000),
      slaDueAt: policy.useBusinessHours
        ? this.addBusinessMinutes(from, policy.resolutionMinutes, settings)
        : new Date(from.getTime() + policy.resolutionMinutes * 60_000),
      policy,
      settings,
    };
  }

  // --- business-hour arithmetic -------------------------------------------

  private zonedParts(date: Date, timeZone: string) {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value || 0);
    return {
      year: get("year"),
      month: get("month"),
      day: get("day"),
      hour: get("hour") % 24,
      minute: get("minute"),
      second: get("second"),
    };
  }

  private offsetMs(date: Date, timeZone: string): number {
    const parts = this.zonedParts(date, timeZone);
    const asUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    return asUtc - Math.floor(date.getTime() / 1000) * 1000;
  }

  /** Convert a local wall-clock time in `timeZone` to a UTC instant. */
  private zonedToUtc(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    timeZone: string,
  ): Date {
    const naive = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
    let timestamp = naive;
    for (let i = 0; i < 3; i += 1) {
      const offset = this.offsetMs(new Date(timestamp), timeZone);
      const next = naive - offset;
      if (next === timestamp) break;
      timestamp = next;
    }
    return new Date(timestamp);
  }

  private parseTime(value: string, fallbackMinutes: number): number {
    const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ""));
    if (!match) return fallbackMinutes;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  private businessWeekdays(settings: SupportSettings): Set<number> {
    const raw = String(settings.businessDays || "1,2,3,4,5,6");
    const days = new Set<number>();
    for (const piece of raw.split(",")) {
      const day = Number(piece.trim());
      if (day >= 1 && day <= 7) days.add(day);
    }
    if (!days.size) [1, 2, 3, 4, 5, 6].forEach((d) => days.add(d));
    return days;
  }

  /** ISO weekday (Mon=1 … Sun=7) for a UTC-midnight naive timestamp. */
  private isoWeekday(naiveUtcMs: number): number {
    const jsDay = new Date(naiveUtcMs).getUTCDay();
    return jsDay === 0 ? 7 : jsDay;
  }

  /**
   * Adds `minutes` of business time (skipping closed days and outside-window
   * hours). Exposed for the SLA spec.
   */
  addBusinessMinutes(
    start: Date,
    minutes: number,
    settings: SupportSettings,
  ): Date {
    const timeZone = settings.timezone || "Asia/Kolkata";
    const days = this.businessWeekdays(settings);
    const dayStart = this.parseTime(settings.businessDayStart, 9 * 60);
    const dayEnd = this.parseTime(settings.businessDayEnd, 18 * 60);
    const windowMinutes = dayEnd - dayStart;
    if (windowMinutes <= 0 || minutes <= 0) {
      return new Date(start.getTime() + Math.max(0, minutes) * 60_000);
    }

    const parts = this.zonedParts(start, timeZone);
    let cursor = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    let remaining = minutes;

    for (let guard = 0; guard < 800; guard += 1) {
      const dayStartMs =
        Math.floor(cursor / DAY_MS) * DAY_MS;
      const windowStart = dayStartMs + dayStart * 60_000;
      const windowEnd = dayStartMs + dayEnd * 60_000;

      if (!days.has(this.isoWeekday(dayStartMs))) {
        cursor = dayStartMs + DAY_MS;
        continue;
      }
      if (cursor < windowStart) cursor = windowStart;
      if (cursor >= windowEnd) {
        cursor = dayStartMs + DAY_MS;
        continue;
      }
      const available = Math.floor((windowEnd - cursor) / 60_000);
      if (remaining <= available) {
        cursor += remaining * 60_000;
        const result = new Date(cursor);
        return this.zonedToUtc(
          result.getUTCFullYear(),
          result.getUTCMonth() + 1,
          result.getUTCDate(),
          result.getUTCHours(),
          result.getUTCMinutes(),
          timeZone,
        );
      }
      remaining -= available;
      cursor = dayStartMs + DAY_MS;
    }
    // Unreachable for sane policies; degrade to calendar time.
    return new Date(start.getTime() + minutes * 60_000);
  }

  // --- sweeper -------------------------------------------------------------

  /** Runs one sweep while holding the advisory lock. Returns null if another instance holds it. */
  async sweepWithLock(now: Date = new Date()): Promise<SlaSweepResult | null> {
    const queryRunner = this.repos.dataSource.createQueryRunner();
    await queryRunner.connect();
    try {
      const rows = await queryRunner.query(
        `SELECT pg_try_advisory_lock($1) AS locked`,
        [SLA_SWEEP_LOCK_ID],
      );
      if (!rows?.[0]?.locked) return null;
      return await this.sweepOnce(now);
    } finally {
      try {
        await queryRunner.query(`SELECT pg_advisory_unlock($1)`, [
          SLA_SWEEP_LOCK_ID,
        ]);
      } catch {
        // The connection may already be gone; the lock is released with it.
      }
      await queryRunner.release();
    }
  }

  /**
   * Idempotent sweep: breached flags + a dedupe row per (ticket, field) mean a
   * second run performs zero writes and zero notifications.
   */
  async sweepOnce(now: Date = new Date()): Promise<SlaSweepResult> {
    const settings = await this.config.getSettings();
    const warningMs = Math.max(0, Number(settings.slaWarningMinutes) || 0) * 60_000;
    const result: SlaSweepResult = {
      firstResponseBreaches: 0,
      resolutionBreaches: 0,
      warnings: 0,
    };

    // 1. first-response breaches
    const frBreaches = await this.repos.tickets
      .createQueryBuilder("t")
      .where("t.status NOT IN (:...terminal)", { terminal: SUPPORT_TERMINAL_STATUSES })
      .andWhere("t.first_response_at IS NULL")
      .andWhere("t.first_response_due_at IS NOT NULL")
      .andWhere("t.first_response_due_at < :now", { now })
      .andWhere("t.first_response_breached = false")
      .orderBy("t.first_response_due_at", "ASC")
      .limit(200)
      .getMany();

    for (const ticket of frBreaches) {
      const update = await this.repos.tickets
        .createQueryBuilder()
        .update(SupportTicket)
        .set({ firstResponseBreached: true, lastActivityAt: now })
        .where("id = :id AND first_response_breached = false", { id: ticket.id })
        .execute();
      if (!update.affected) continue;
      await this.repos.history.save(
        this.repos.history.create({
          ticketId: ticket.id,
          eventType: SupportHistoryEvent.SLA_BREACHED,
          newValue: "first_response",
          description: "First response SLA breached",
        } as any),
      );
      const fresh = await this.repos.tickets.findOne({ where: { id: ticket.id } });
      if (fresh) await this.notifications.slaBreached(fresh, "first_response");
      result.firstResponseBreaches += 1;
    }

    // 2. resolution breaches → escalate
    const resBreaches = await this.repos.tickets
      .createQueryBuilder("t")
      .where("t.status NOT IN (:...terminal)", { terminal: SUPPORT_TERMINAL_STATUSES })
      .andWhere("t.sla_due_at IS NOT NULL")
      .andWhere("t.sla_due_at < :now", { now })
      .andWhere("t.resolution_breached = false")
      .orderBy("t.sla_due_at", "ASC")
      .limit(200)
      .getMany();

    for (const ticket of resBreaches) {
      const update = await this.repos.tickets
        .createQueryBuilder()
        .update(SupportTicket)
        .set({ resolutionBreached: true, escalatedAt: now, lastActivityAt: now })
        .where("id = :id AND resolution_breached = false", { id: ticket.id })
        .execute();
      if (!update.affected) continue;
      await this.repos.history.save(
        this.repos.history.create({
          ticketId: ticket.id,
          eventType: SupportHistoryEvent.ESCALATED,
          newValue: "resolution",
          description: "Resolution SLA breached — ticket escalated",
        } as any),
      );
      const fresh = await this.repos.tickets.findOne({ where: { id: ticket.id } });
      if (fresh) await this.notifications.escalated(fresh);
      result.resolutionBreaches += 1;
    }

    // 3. warnings (before due, after now) — deduped by a history row per field
    const warningFields: Array<{ field: string; dueColumn: string; extra: string }> = [
      {
        field: "first_response",
        dueColumn: "first_response_due_at",
        extra: "t.first_response_at IS NULL",
      },
      {
        field: "resolution",
        dueColumn: "sla_due_at",
        extra: "1 = 1",
      },
    ];

    if (warningMs > 0) {
      for (const { field, dueColumn, extra } of warningFields) {
        const candidates = await this.repos.tickets
          .createQueryBuilder("t")
          .where("t.status NOT IN (:...terminal)", {
            terminal: SUPPORT_TERMINAL_STATUSES,
          })
          .andWhere(`t.${dueColumn} IS NOT NULL`)
          .andWhere(`t.${dueColumn} > :now`, { now })
          .andWhere(`t.${dueColumn} <= :warnUntil`, {
            warnUntil: new Date(now.getTime() + warningMs),
          })
          .andWhere(extra)
          .andWhere(
            `NOT EXISTS (SELECT 1 FROM support_ticket_history h WHERE h.ticket_id = t.id AND h.event_type = 'SLA_WARNING' AND h.new_value = :field)`,
            { field },
          )
          .orderBy(`t.${dueColumn}`, "ASC")
          .limit(200)
          .getMany();

        for (const ticket of candidates) {
          const inserted = await this.repos.dataSource.query(
            `INSERT INTO support_ticket_history
               (ticket_id, actor_user_id, actor_role, event_type, new_value, description)
             SELECT $1, NULL, NULL, 'SLA_WARNING', $2, $3
             WHERE NOT EXISTS (
               SELECT 1 FROM support_ticket_history h
               WHERE h.ticket_id = $1 AND h.event_type = 'SLA_WARNING' AND h.new_value = $2
             )
             RETURNING id`,
            [
              ticket.id,
              field,
              field === "first_response"
                ? "First response due soon"
                : "Resolution due soon",
            ],
          );
          if (!Array.isArray(inserted) || !inserted.length) continue;
          const fresh = await this.repos.tickets.findOne({
            where: { id: ticket.id },
          });
          if (fresh) await this.notifications.slaWarning(fresh, field);
          result.warnings += 1;
        }
      }
    }

    await this.repos.settings.update({ id: settings.id || 1 }, {
      lastSlaSweepAt: now,
    } as any);

    return result;
  }
}
