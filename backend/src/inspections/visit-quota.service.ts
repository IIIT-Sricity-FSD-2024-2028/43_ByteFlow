import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { InspectionRequest, RequestStatus } from "./entities/inspection-request.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { getPlanVisitsPerMonth } from "../plans/system-plans";
import { todayIst } from "../crop-planning/logic/dates";

/**
 * Only these requests consume a monthly visit. Pending requests are not
 * counted (one visit can be arranged at a time) and a rejected request frees
 * the slot so the farmer can ask again in the same month.
 */
const CONSUMING_STATUSES = [RequestStatus.ACCEPTED, RequestStatus.COMPLETED];

const IST_OFFSET_MS = 330 * 60_000;

export interface MonthlyVisitQuota {
  /** The farmer's active plan code, or null without an accepted supervision. */
  planCode: string | null;
  planTitle: string | null;
  /** Farm visits the plan includes in one calendar month. */
  limit: number;
  /** Visits already accepted or completed in that month. */
  used: number;
  remaining: number;
  /** Calendar month the counts belong to, as YYYY-MM. */
  month: string;
  /** First day of the next month: the allowance resets then. */
  resetsOn: string;
}

/**
 * A farmer's farm visits are limited by the plan they subscribed to, per
 * Indian calendar month: the allowance resets on the 1st at 00:00 IST.
 */
@Injectable()
export class VisitQuotaService {
  constructor(
    @InjectRepository(InspectionRequest)
    private readonly requests: Repository<InspectionRequest>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
  ) {}

  /** `YYYY-MM` of the Indian calendar month containing `at`. */
  static monthOf(at: Date = new Date()): string {
    return todayIst(at).slice(0, 7);
  }

  /** Half-open [start, end) UTC bounds of an Indian calendar month. */
  static monthBounds(month: string): { start: Date; end: Date } {
    const [year, monthIndex] = month.split("-").map(Number);
    return {
      // IST is UTC+5:30 all year, so 00:00 IST is 18:30 UTC the day before.
      start: new Date(Date.UTC(year, monthIndex - 1, 1) - IST_OFFSET_MS),
      end: new Date(Date.UTC(year, monthIndex, 1) - IST_OFFSET_MS),
    };
  }

  /** The first day of the month after `month`, as the date Indian users see. */
  static resetDate(month: string): string {
    return todayIst(VisitQuotaService.monthBounds(month).end);
  }

  /** The plan the farmer is currently supervised under. */
  private async activePlan(farmerId: number, manager?: EntityManager) {
    const repo = manager
      ? manager.getRepository(Supervision)
      : this.supervisions;
    return repo.findOne({
      where: { farmerId, status: "accepted" as any },
      order: { createdAt: "DESC" },
    });
  }

  /** What the plan allows this month and how much of it is already used. */
  async getQuota(
    farmerId: number,
    at: Date = new Date(),
    manager?: EntityManager,
  ): Promise<MonthlyVisitQuota> {
    const month = VisitQuotaService.monthOf(at);
    const { start, end } = VisitQuotaService.monthBounds(month);
    const plan = await this.activePlan(farmerId, manager);
    const limit = plan
      ? getPlanVisitsPerMonth(plan.planCode, plan.planSnapshot?.frequency)
      : 0;

    const requestRepo = manager
      ? manager.getRepository(InspectionRequest)
      : this.requests;
    const used = await requestRepo
      .createQueryBuilder("r")
      .where("r.farmer_id = :farmerId", { farmerId })
      .andWhere("r.status IN (:...statuses)", { statuses: CONSUMING_STATUSES })
      .andWhere("r.created_at >= :start AND r.created_at < :end", { start, end })
      .getCount();

    return {
      planCode: plan?.planCode ?? null,
      planTitle: plan?.planSnapshot?.title ?? null,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      month,
      resetsOn: VisitQuotaService.resetDate(month),
    };
  }

  /**
   * A farmer may raise a request while the month's allowance is not used up.
   * A farmer whose plan cannot be resolved is not blocked: there is nothing to
   * measure against, and blocking would lock them out of visits entirely.
   */
  async assertCanRequest(farmerId: number, at: Date = new Date()): Promise<void> {
    await this.assertWithinQuota(farmerId, at);
  }

  /**
   * A supervisor may not accept a request the plan has no visit left for in
   * the month that request was raised. `at` is the request's own date, so a
   * request carried over from last month is measured against last month. The
   * caller passes its transaction so the count sees the same locked snapshot.
   */
  async assertCanAccept(
    farmerId: number,
    requestCreatedAt: Date,
    manager?: EntityManager,
  ): Promise<void> {
    await this.assertWithinQuota(farmerId, new Date(requestCreatedAt), manager);
  }

  private async assertWithinQuota(
    farmerId: number,
    at: Date,
    manager?: EntityManager,
  ): Promise<void> {
    const quota = await this.getQuota(farmerId, at, manager);
    // No resolvable plan means no allowance to enforce.
    if (!quota.planCode || quota.limit <= 0) return;
    if (quota.used >= quota.limit) throw new MonthlyVisitLimitError(quota);
  }
}

/**
 * Carries the numbers the farmer needs: the plan's monthly visits, how many
 * are already booked, and when the allowance comes back.
 */
export class MonthlyVisitLimitError extends Error {
  constructor(readonly quota: MonthlyVisitQuota) {
    super(
      `Your ${quota.planTitle || "plan"} includes ${quota.limit} farm visit${
        quota.limit === 1 ? "" : "s"
      } per month and ${quota.used} ${
        quota.used === 1 ? "is" : "are"
      } already booked for ${quota.month}. You can request another visit from ${quota.resetsOn}.`,
    );
    this.name = "MonthlyVisitLimitError";
  }
}
