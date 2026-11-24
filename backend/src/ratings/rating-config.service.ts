import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { RatingConfiguration } from "./entities/rating-configuration.entity";
import {
  DEFAULT_RATING_CONFIG,
  RatingConfigValues,
  RatingNotificationTemplates,
} from "./ratings.config";
import {
  DEFAULT_RATING_PARAMETERS,
  RatingParameterMap,
} from "./rating-parameters";

type ConfigPatch = Partial<RatingConfigValues>;

/**
 * Reads and updates the singleton rating configuration. Missing values fall
 * back to the documented defaults, so the system works before an admin ever
 * opens the configuration screen.
 */
@Injectable()
export class RatingConfigService {
  constructor(
    @InjectRepository(RatingConfiguration)
    private readonly repository: Repository<RatingConfiguration>,
  ) {}

  async get(): Promise<RatingConfigValues> {
    const row = await this.getOrCreateRow();
    return row.toValues();
  }

  async getOrCreateRow(): Promise<RatingConfiguration> {
    let row = await this.repository.findOne({ where: { id: 1 } });
    if (!row) {
      // numericTransformer maps undefined -> null, which would override the
      // database defaults, so a new row is seeded with explicit values.
      row = await this.repository.save(
        this.repository.create({
          id: 1,
          initialRating: DEFAULT_RATING_CONFIG.initialRating,
          minRating: DEFAULT_RATING_CONFIG.minRating,
          maxRating: DEFAULT_RATING_CONFIG.maxRating,
          warningThreshold: DEFAULT_RATING_CONFIG.warningThreshold,
          severeThreshold: DEFAULT_RATING_CONFIG.severeThreshold,
          supervisorPenaltyAmount: DEFAULT_RATING_CONFIG.supervisorPenaltyAmount,
          farmerPenaltyAmount: DEFAULT_RATING_CONFIG.farmerPenaltyAmount,
          workerPenaltyAmount: DEFAULT_RATING_CONFIG.workerPenaltyAmount,
          penaltyEnabled: DEFAULT_RATING_CONFIG.penaltyEnabled,
          recentWeight: DEFAULT_RATING_CONFIG.recentWeight,
          notificationTemplates: DEFAULT_RATING_CONFIG.notificationTemplates,
          parameterDefinitions: DEFAULT_RATING_PARAMETERS,
        }),
      );
      return row;
    }

    let changed = false;
    if (!row.notificationTemplates || !Object.keys(row.notificationTemplates).length) {
      row.notificationTemplates = DEFAULT_RATING_CONFIG.notificationTemplates;
      changed = true;
    }
    if (
      !row.parameterDefinitions ||
      !Object.keys(row.parameterDefinitions).length
    ) {
      row.parameterDefinitions = DEFAULT_RATING_PARAMETERS;
      changed = true;
    }
    if (changed) {
      try {
        row = await this.repository.save(row);
      } catch (error: any) {
        // Concurrent first-read: another request inserted row 1 first.
        if (error?.driverError?.code === "23505" || error?.code === "23505") {
          const existing = await this.repository.findOne({ where: { id: 1 } });
          if (existing) return existing;
        }
        throw error;
      }
    }
    return row;
  }

  async update(patch: ConfigPatch, updatedBy?: number): Promise<RatingConfigValues> {
    const row = await this.getOrCreateRow();
    const merged: RatingConfigValues = {
      ...row.toValues(),
      ...this.pickNumbers(patch),
      ...(patch.penaltyEnabled !== undefined
        ? { penaltyEnabled: Boolean(patch.penaltyEnabled) }
        : {}),
      ...(patch.notificationTemplates
        ? {
            notificationTemplates:
              this.mergeTemplates(
                row.toValues().notificationTemplates,
                patch.notificationTemplates,
              ),
          }
        : {}),
      ...(patch.parameterDefinitions
        ? {
            parameterDefinitions: this.normalizeParameterDefinitions(
              patch.parameterDefinitions,
              row.toValues().parameterDefinitions,
            ),
          }
        : {}),
    };

    this.assertValid(merged);

    row.initialRating = merged.initialRating;
    row.minRating = merged.minRating;
    row.maxRating = merged.maxRating;
    row.warningThreshold = merged.warningThreshold;
    row.severeThreshold = merged.severeThreshold;
    row.supervisorPenaltyAmount = merged.supervisorPenaltyAmount;
    row.farmerPenaltyAmount = merged.farmerPenaltyAmount;
    row.workerPenaltyAmount = merged.workerPenaltyAmount;
    row.penaltyEnabled = merged.penaltyEnabled;
    row.recentWeight = merged.recentWeight;
    row.notificationTemplates = merged.notificationTemplates;
    row.parameterDefinitions = merged.parameterDefinitions;
    row.updatedBy = updatedBy ?? null;

    const saved = await this.repository.save(row);
    return saved.toValues();
  }

  private pickNumbers(patch: ConfigPatch): Partial<RatingConfigValues> {
    const out: Partial<RatingConfigValues> = {};
    const keys: (keyof RatingConfigValues)[] = [
      "initialRating",
      "minRating",
      "maxRating",
      "warningThreshold",
      "severeThreshold",
      "supervisorPenaltyAmount",
      "farmerPenaltyAmount",
      "workerPenaltyAmount",
      "recentWeight",
    ];
    for (const key of keys) {
      const value = patch[key];
      if (value === undefined || value === null) continue;
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) {
        throw new BadRequestException(`${key} must be a number`);
      }
      (out as any)[key] = numeric;
    }
    return out;
  }

  private mergeTemplates(
    current: RatingNotificationTemplates,
    patch: RatingNotificationTemplates,
  ): RatingNotificationTemplates {
    return {
      warning: { ...(current?.warning || {}), ...(patch?.warning || {}) },
      severe: { ...(current?.severe || {}), ...(patch?.severe || {}) },
    };
  }

  private normalizeParameterDefinitions(
    patch: RatingParameterMap,
    current: RatingParameterMap,
  ): RatingParameterMap {
    if (!patch || typeof patch !== "object") {
      throw new BadRequestException("parameterDefinitions must be an object");
    }
    const merged = { ...DEFAULT_RATING_PARAMETERS, ...(current || {}) } as RatingParameterMap;
    for (const [type, definitions] of Object.entries(patch)) {
      if (!Array.isArray(definitions)) {
        throw new BadRequestException(
          `parameterDefinitions.${type} must be an array`,
        );
      }
      merged[type as keyof RatingParameterMap] = definitions.map((entry) => {
        if (!entry?.key || typeof entry.key !== "string") {
          throw new BadRequestException("Each parameter needs a string key");
        }
        const weight = entry.weight === undefined ? 1 : Number(entry.weight);
        if (!Number.isFinite(weight) || weight <= 0) {
          throw new BadRequestException(
            `Parameter ${entry.key} weight must be a positive number`,
          );
        }
        return {
          key: entry.key,
          label: entry.label || entry.key,
          weight,
        };
      });
    }
    return merged;
  }

  private assertValid(config: RatingConfigValues): void {
    if (!(config.minRating < config.maxRating)) {
      throw new BadRequestException("minRating must be less than maxRating");
    }
    if (
      config.initialRating < config.minRating ||
      config.initialRating > config.maxRating
    ) {
      throw new BadRequestException(
        "initialRating must be between minRating and maxRating",
      );
    }
    if (!(config.severeThreshold < config.warningThreshold)) {
      throw new BadRequestException(
        "severeThreshold must be lower than warningThreshold",
      );
    }
    if (
      config.warningThreshold > config.maxRating ||
      config.severeThreshold < config.minRating
    ) {
      throw new BadRequestException(
        "Thresholds must be within the minRating/maxRating range",
      );
    }
    if (!(config.recentWeight > 0 && config.recentWeight <= 1)) {
      throw new BadRequestException("recentWeight must be greater than 0 and at most 1");
    }
    for (const [key, value] of Object.entries({
      supervisorPenaltyAmount: config.supervisorPenaltyAmount,
      farmerPenaltyAmount: config.farmerPenaltyAmount,
      workerPenaltyAmount: config.workerPenaltyAmount,
    })) {
      if (!Number.isFinite(value) || value < 0) {
        throw new BadRequestException(`${key} must be a non-negative number`);
      }
    }
  }
}
