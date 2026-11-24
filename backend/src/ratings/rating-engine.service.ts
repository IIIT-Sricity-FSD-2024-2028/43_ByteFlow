import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, Repository } from "typeorm";
import { RatingProfile } from "./entities/rating-profile.entity";
import { RatingEvaluation } from "./entities/rating-evaluation.entity";
import { RatingTransaction } from "./entities/rating-transaction.entity";
import { RatingPenalty } from "./entities/rating-penalty.entity";
import {
  PenaltyPaymentStatus,
  PenaltyStatus,
} from "./entities/rating.enums";
import { RatingConfigService } from "./rating-config.service";
import {
  DEFAULT_RATING_CONFIG,
  RatingConfigValues,
  penaltyAmountForRole,
  renderTemplate,
} from "./ratings.config";
import { NotificationsService } from "../notifications/notifications.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

interface RatingEventIntent {
  kind: "warning" | "severe";
  title: string;
  body: string;
}

export interface RatingApplicationResult {
  profile: RatingProfile;
  transaction: RatingTransaction | null;
  penalty: RatingPenalty | null;
  ratingChange: number;
  created: boolean;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * The single, central rating engine for every role.
 *
 * Algorithm (configurable, documented):
 *   performance = averageScore / 10
 *   target      = minRating + performance * (maxRating - minRating)
 *   newRating   = (1 - recentWeight) * currentRating + recentWeight * target
 *   newRating   = round2(clamp(newRating, minRating, maxRating))
 *
 * The exponential weighting means a single evaluation can never dominate, and
 * recent evaluations carry more weight. Every change is written to the audit
 * transaction table and is idempotent per evaluation id.
 */
@Injectable()
export class RatingEngineService {
  private readonly logger = new Logger(RatingEngineService.name);

  constructor(
    @InjectRepository(RatingProfile)
    private readonly profiles: Repository<RatingProfile>,
    @InjectRepository(RatingTransaction)
    private readonly transactions: Repository<RatingTransaction>,
    @InjectRepository(RatingPenalty)
    private readonly penalties: Repository<RatingPenalty>,
    private readonly dataSource: DataSource,
    private readonly configService: RatingConfigService,
    private readonly notifications: NotificationsService,
    private readonly gateway: BroadcastGateway,
  ) {}

  async applyEvaluation(
    evaluation: RatingEvaluation,
  ): Promise<RatingApplicationResult> {
    const config = await this.configService.get();
    const average = clamp(Number(evaluation.averageScore ?? 0), 1, 10);

    const outcome = await this.dataSource.transaction(async (manager) => {
      const profile = await manager.getRepository(RatingProfile).findOne({
        where: { userId: Number(evaluation.evaluatedUserId) },
        lock: { mode: "pessimistic_write" },
      });
      if (!profile) {
        throw new NotFoundException(
          `No rating profile for user #${evaluation.evaluatedUserId}`,
        );
      }

      const existing = await manager.getRepository(RatingTransaction).findOne({
        where: { evaluationId: Number(evaluation.id) },
      });
      if (existing) {
        return {
          profile,
          transaction: existing,
          penalty: null,
          ratingChange: 0,
          created: false,
          intents: [] as RatingEventIntent[],
        };
      }

      const previous = Number(profile.ratingScore);
      const target =
        Number(config.minRating) +
        (average / 10) * (Number(config.maxRating) - Number(config.minRating));
      const next = round2(
        clamp(
          previous + Number(config.recentWeight) * (target - previous),
          Number(config.minRating),
          Number(config.maxRating),
        ),
      );
      const change = round2(next - previous);

      const totalRatings = Number(profile.totalRatings || 0) + 1;
      const previousAverage = Number(profile.averageEvaluationScore ?? 0);
      const rollingAverage = round2(
        (previousAverage * (totalRatings - 1) + average) / totalRatings,
      );

      const wasWarning = Boolean(profile.warningActive);
      const wasSevere = Boolean(profile.severeWarningActive);
      const warningNow = next < Number(config.warningThreshold);
      const severeNow = next < Number(config.severeThreshold);

      profile.ratingScore = next;
      profile.totalRatings = totalRatings;
      profile.averageEvaluationScore = rollingAverage;
      profile.warningActive = warningNow;
      profile.severeWarningActive = severeNow;
      profile.lastRatingUpdate = new Date();

      let warningCrossed = false;
      if (warningNow && !wasWarning) {
        warningCrossed = true;
        profile.totalWarnings = Number(profile.totalWarnings || 0) + 1;
      }
      const severeCrossed = severeNow && !wasSevere;
      if (severeCrossed && config.penaltyEnabled) {
        profile.totalPenalties = Number(profile.totalPenalties || 0) + 1;
      }

      const savedProfile = await manager
        .getRepository(RatingProfile)
        .save(profile);

      const transaction = await manager.getRepository(RatingTransaction).save(
        manager.getRepository(RatingTransaction).create({
          userId: Number(profile.userId),
          previousRating: previous,
          ratingChange: change,
          newRating: next,
          reason: `evaluation:${evaluation.evaluationType}`,
          evaluationId: Number(evaluation.id),
        }),
      );

      const intents: RatingEventIntent[] = [];
      if (warningCrossed) {
        intents.push({
          kind: "warning",
          title: "Rating warning",
          body: this.renderNotification(
            config,
            "warning",
            profile.role,
            config.warningThreshold,
            0,
          ),
        });
      }

      let penalty: RatingPenalty | null = null;
      if (severeCrossed && config.penaltyEnabled) {
        const amount = penaltyAmountForRole(config, profile.role);
        const body = this.renderNotification(
          config,
          "severe",
          profile.role,
          config.severeThreshold,
          amount,
        );
        intents.push({ kind: "severe", title: "Severe rating warning", body });
        penalty = await manager.getRepository(RatingPenalty).save(
          manager.getRepository(RatingPenalty).create({
            userId: Number(profile.userId),
            amount,
            reason: body,
            ratingAtPenalty: next,
            status: PenaltyStatus.ASSESSED,
            paymentStatus: PenaltyPaymentStatus.UNPAID,
            thresholdEventKey: `severe:${profile.userId}:${transaction.id}`,
          }),
        );
      }

      return {
        profile: savedProfile,
        transaction,
        penalty,
        ratingChange: change,
        created: true,
        intents,
      };
    });

    if (outcome.created) {
      for (const intent of outcome.intents) {
        try {
          await this.notifications.create({
            userId: Number(outcome.profile.userId),
            type: intent.kind === "severe" ? "rating_penalty" : "rating_warning",
            title: intent.title,
            body: intent.body,
            link: this.ratingLink(outcome.profile.role),
            dedupeKey: `rating:${intent.kind}:${outcome.profile.userId}:${outcome.transaction?.id}`,
          });
        } catch (error) {
          this.logger.warn(
            `Failed to persist '${intent.kind}' rating notification: ${
              (error as Error)?.message ?? error
            }`,
          );
        }
      }
      try {
        this.gateway.notifyUser(Number(outcome.profile.userId), "ratings:change", {
          userId: Number(outcome.profile.userId),
          ratingScore: Number(outcome.profile.ratingScore),
          previousRating: Number(outcome.transaction?.previousRating ?? 0),
          change: outcome.ratingChange,
        });
      } catch (error) {
        this.logger.warn(
          `Failed to broadcast rating change: ${(error as Error)?.message ?? error}`,
        );
      }
    }

    return {
      profile: outcome.profile,
      transaction: outcome.transaction,
      penalty: outcome.penalty,
      ratingChange: outcome.ratingChange,
      created: outcome.created,
    };
  }

  /** Apply a rating change directly (admin/manual correction). Audited. */
  async applyManualChange(
    userId: number,
    delta: number,
    reason: string,
    dedupeKey?: string,
  ): Promise<RatingApplicationResult> {
    const config = await this.configService.get();
    const outcome = await this.dataSource.transaction(async (manager) =>
      this.applyDelta(manager, userId, delta, reason, config, dedupeKey),
    );

    if (outcome.created) {
      this.gateway.notifyUser(userId, "ratings:change", {
        userId,
        ratingScore: Number(outcome.profile.ratingScore),
        previousRating: Number(outcome.transaction?.previousRating ?? 0),
        change: outcome.ratingChange,
      });
    }
    return outcome;
  }

  private async applyDelta(
    manager: EntityManager,
    userId: number,
    delta: number,
    reason: string,
    config: RatingConfigValues,
    dedupeKey?: string,
  ): Promise<{
    profile: RatingProfile;
    transaction: RatingTransaction | null;
    penalty: null;
    ratingChange: number;
    created: boolean;
  }> {
    const profile = await manager.getRepository(RatingProfile).findOne({
      where: { userId: Number(userId) },
      lock: { mode: "pessimistic_write" },
    });
    if (!profile) throw new NotFoundException(`No rating profile for user #${userId}`);

    if (dedupeKey) {
      const existing = await manager.getRepository(RatingTransaction).findOne({
        where: { dedupeKey },
      });
      if (existing) {
        return {
          profile,
          transaction: existing,
          penalty: null,
          ratingChange: 0,
          created: false,
        };
      }
    }

    const previous = Number(profile.ratingScore);
    const next = round2(
      clamp(
        previous + Number(delta),
        Number(config.minRating),
        Number(config.maxRating),
      ),
    );
    profile.ratingScore = next;
    profile.lastRatingUpdate = new Date();
    const saved = await manager.getRepository(RatingProfile).save(profile);
    const transaction = await manager.getRepository(RatingTransaction).save(
      manager.getRepository(RatingTransaction).create({
        userId: Number(userId),
        previousRating: previous,
        ratingChange: round2(next - previous),
        newRating: next,
        reason,
        dedupeKey: dedupeKey || null,
      }),
    );
    return {
      profile: saved,
      transaction,
      penalty: null,
      ratingChange: round2(next - previous),
      created: true,
    };
  }

  private renderNotification(
    config: RatingConfigValues,
    level: "warning" | "severe",
    role: string,
    threshold: number,
    amount: number,
  ): string {
    const fallback = DEFAULT_RATING_CONFIG.notificationTemplates[level];
    const template =
      config.notificationTemplates?.[level]?.[role] || fallback[role];
    return renderTemplate(template, {
      threshold: Number(threshold),
      amount: Number(amount).toLocaleString("en-IN"),
    });
  }

  private ratingLink(role: string): string {
    if (role === "Farmer") return "/farmer/ratings";
    if (role === "Supervisor") return "/supervisor/ratings";
    if (role === "Worker") return "/worker/ratings";
    return "/";
  }
}
