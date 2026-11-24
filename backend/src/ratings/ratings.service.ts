import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import { RatingEvaluation } from "./entities/rating-evaluation.entity";
import { RatingProfile } from "./entities/rating-profile.entity";
import { RatingTransaction } from "./entities/rating-transaction.entity";
import { RatingPenalty } from "./entities/rating-penalty.entity";
import { RatingEvaluationType, PenaltyStatus } from "./entities/rating.enums";
import {
  DEFAULT_RATING_PARAMETERS,
  EVALUATION_TYPE_ROLES,
  RatingParameterDefinition,
} from "./rating-parameters";
import { RatingConfigService } from "./rating-config.service";
import { RatingEngineService } from "./rating-engine.service";
import { RatingProfilesService } from "./rating-profiles.service";
import { User } from "../users/entities/user.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Task } from "../tasks/entities/task.entity";
import { SubmitEvaluationDto } from "./dto/submit-evaluation.dto";
import { ReviewPenaltyDto } from "./dto/review-penalty.dto";

interface ResolvedTarget {
  evaluatedUserId: number;
  inspectionId: number | null;
  taskId: number | null;
}

@Injectable()
export class RatingsService {
  constructor(
    @InjectRepository(RatingEvaluation)
    private readonly evaluations: Repository<RatingEvaluation>,
    @InjectRepository(RatingProfile)
    private readonly profiles: Repository<RatingProfile>,
    @InjectRepository(RatingTransaction)
    private readonly transactions: Repository<RatingTransaction>,
    @InjectRepository(RatingPenalty)
    private readonly penalties: Repository<RatingPenalty>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly configService: RatingConfigService,
    private readonly engine: RatingEngineService,
    private readonly profilesService: RatingProfilesService,
  ) {}

  async getConfig() {
    return this.configService.get();
  }

  async getMyRating(userId: number, role: string) {
    const profile = await this.profilesService.ensureProfile(userId, role);
    if (!profile) {
      throw new BadRequestException("This role does not have a rating profile");
    }
    return profile;
  }

  async submit(userId: number, role: string, dto: SubmitEvaluationDto) {
    const evaluatorId = Number(userId);
    if (!this.profilesService.isRatedRole(role)) {
      throw new ForbiddenException("Only farmers, supervisors and workers can rate");
    }
    const type = dto?.evaluationType;
    const meta = EVALUATION_TYPE_ROLES[type];
    if (!meta) throw new BadRequestException("Unknown evaluation type");
    if (meta.evaluator !== role) {
      throw new ForbiddenException(
        `Only a ${meta.evaluator} can submit this evaluation`,
      );
    }

    const config = await this.configService.get();
    const definitions: RatingParameterDefinition[] =
      config.parameterDefinitions?.[type]?.length
        ? config.parameterDefinitions[type]
        : DEFAULT_RATING_PARAMETERS[type];
    const { parameters, average, count } = this.validateScores(
      definitions,
      dto?.scores,
    );

    const target = await this.resolveTarget(evaluatorId, role, type, dto);
    if (Number(target.evaluatedUserId) === evaluatorId) {
      throw new BadRequestException("You cannot rate yourself");
    }

    const evaluatedUser = await this.users.findOne({
      where: { id: Number(target.evaluatedUserId) },
    });
    if (!evaluatedUser) {
      throw new BadRequestException("The user being evaluated does not exist");
    }
    if (String(evaluatedUser.role) !== meta.evaluated) {
      throw new BadRequestException(
        `Expected to evaluate a ${meta.evaluated}, found ${evaluatedUser.role}`,
      );
    }
    await this.profilesService.ensureProfile(
      Number(evaluatedUser.id),
      evaluatedUser.role,
    );

    const evaluation = this.evaluations.create({
      evaluatorId,
      evaluatedUserId: Number(evaluatedUser.id),
      evaluatorRole: role,
      evaluatedUserRole: String(evaluatedUser.role),
      evaluationType: type,
      inspectionId: target.inspectionId || null,
      taskId: target.taskId || null,
      parameters,
      parameterCount: count,
      averageScore: average,
      overallScore: average,
    });

    let saved: RatingEvaluation;
    try {
      saved = await this.evaluations.save(evaluation);
    } catch (error: any) {
      if (error?.driverError?.code === "23505" || error?.code === "23505") {
        throw new ConflictException(
          "You have already submitted this evaluation.",
        );
      }
      throw error;
    }

    const applied = await this.engine.applyEvaluation(saved);
    return {
      evaluation: saved,
      rating: {
        userId: applied.profile.userId,
        ratingScore: Number(applied.profile.ratingScore),
        change: applied.ratingChange,
      },
      penalty: applied.penalty,
    };
  }

  async getHistory(userId: number) {
    const received = await this.evaluations.find({
      where: { evaluatedUserId: Number(userId) },
      order: { createdAt: "DESC" },
      take: 100,
    });
    const transactions = await this.transactions.find({
      where: { userId: Number(userId) },
      order: { createdAt: "DESC" },
      take: 100,
    });
    return { evaluations: received, transactions };
  }

  async getPenalties(userId: number) {
    return this.penalties.find({
      where: { userId: Number(userId) },
      order: { createdAt: "DESC" },
    });
  }

  /** Batch lookup used by selection screens; unknown ids fall back to 1000. */
  async getScores(rawIds: string | number[]): Promise<Record<string, number>> {
    const ids = (Array.isArray(rawIds) ? rawIds : String(rawIds || "").split(","))
      .map((id) => Number(String(id).trim()))
      .filter((id) => Number.isFinite(id) && id > 0);
    const unique = Array.from(new Set(ids));
    const result: Record<string, number> = {};
    unique.forEach((id) => {
      result[String(id)] = 1000;
    });
    if (!unique.length) return result;
    const rows = await this.profiles.find({ where: { userId: In(unique) } });
    rows.forEach((row) => {
      result[String(row.userId)] = Number(row.ratingScore);
    });
    return result;
  }

  async listAllPenalties(userId?: number) {
    const where: any = {};
    if (userId) where.userId = Number(userId);
    return this.penalties.find({ where, order: { createdAt: "DESC" }, take: 500 });
  }

  async listRecentTransactions(limit = 200) {
    return this.transactions.find({
      order: { createdAt: "DESC" },
      take: Math.min(Math.max(Number(limit) || 200, 1), 500),
    });
  }

  async listRecentEvaluations(limit = 200) {
    return this.evaluations.find({
      order: { createdAt: "DESC" },
      take: Math.min(Math.max(Number(limit) || 200, 1), 500),
    });
  }

  async reviewPenalty(id: number, dto: ReviewPenaltyDto, adminId: number) {
    const penalty = await this.penalties.findOne({ where: { id: Number(id) } });
    if (!penalty) throw new NotFoundException(`Penalty #${id} not found`);
    if (dto.amount !== undefined) penalty.amount = Number(dto.amount);
    if (dto.status !== undefined) penalty.status = dto.status;
    if (dto.paymentStatus !== undefined) penalty.paymentStatus = dto.paymentStatus;
    if (dto.note) {
      penalty.notes = [
        ...(penalty.notes || []),
        { at: new Date().toISOString(), by: Number(adminId), note: dto.note },
      ];
    }
    if (
      dto.status === PenaltyStatus.RESOLVED ||
      dto.status === PenaltyStatus.WAIVED
    ) {
      penalty.resolvedAt = new Date();
      penalty.resolvedBy = Number(adminId);
    }
    return this.penalties.save(penalty);
  }

  async getAdminUserHistory(userId: number) {
    const profile = await this.profiles.findOne({
      where: { userId: Number(userId) },
    });
    if (!profile) throw new NotFoundException(`No rating profile for user #${userId}`);
    const [evaluations, transactions, penalties] = await Promise.all([
      this.evaluations.find({
        where: { evaluatedUserId: Number(userId) },
        order: { createdAt: "DESC" },
        take: 200,
      }),
      this.transactions.find({
        where: { userId: Number(userId) },
        order: { createdAt: "DESC" },
        take: 200,
      }),
      this.penalties.find({
        where: { userId: Number(userId) },
        order: { createdAt: "DESC" },
        take: 200,
      }),
    ]);
    return { profile, evaluations, transactions, penalties };
  }

  private validateScores(
    definitions: RatingParameterDefinition[],
    scores: Record<string, unknown> | undefined,
  ): {
    parameters: { key: string; label: string; score: number }[];
    average: number;
    count: number;
  } {
    if (!scores || typeof scores !== "object" || Array.isArray(scores)) {
      throw new BadRequestException("scores must be an object of parameter values");
    }
    const knownKeys = new Set(definitions.map((definition) => definition.key));
    const extra = Object.keys(scores).filter((key) => !knownKeys.has(key));
    if (extra.length) {
      throw new BadRequestException(
        `Unknown evaluation parameters: ${extra.join(", ")}`,
      );
    }

    let weightedTotal = 0;
    let weightSum = 0;
    const parameters = definitions.map((definition) => {
      const raw = scores[definition.key];
      if (raw === undefined || raw === null || raw === "") {
        throw new BadRequestException(
          `Score for "${definition.label}" is required`,
        );
      }
      const score = Number(raw);
      if (!Number.isInteger(score) || score < 1 || score > 10) {
        throw new BadRequestException(
          `Score for "${definition.label}" must be a whole number from 1 to 10`,
        );
      }
      const weight = Number(definition.weight) > 0 ? Number(definition.weight) : 1;
      weightedTotal += score * weight;
      weightSum += weight;
      return { key: definition.key, label: definition.label, score };
    });

    const average = Math.round((weightedTotal / weightSum) * 100) / 100;
    return { parameters, average, count: parameters.length };
  }

  private async resolveTarget(
    evaluatorId: number,
    role: string,
    type: RatingEvaluationType,
    dto: SubmitEvaluationDto,
  ): Promise<ResolvedTarget> {
    const meta = EVALUATION_TYPE_ROLES[type];

    if (meta.target === "inspection") {
      if (!dto.inspectionId) {
        throw new BadRequestException("inspectionId is required for this evaluation");
      }
      const inspection = await this.dataSource
        .getRepository(Inspection)
        .findOne({ where: { id: Number(dto.inspectionId) } });
      if (!inspection) throw new NotFoundException("Inspection not found");
      if (String(inspection.status) !== "completed") {
        throw new BadRequestException(
          "You can only evaluate after the inspection is completed",
        );
      }
      if (!inspection.inspectionRequestId) {
        throw new BadRequestException(
          "This inspection is not linked to a farmer request, so it cannot be rated",
        );
      }
      const request = await this.dataSource
        .getRepository(InspectionRequest)
        .findOne({ where: { id: Number(inspection.inspectionRequestId) } });
      if (!request || String(request.status) !== "completed") {
        throw new BadRequestException("The inspection request is not completed");
      }

      if (type === RatingEvaluationType.FARMER_TO_SUPERVISOR) {
        if (Number(request.farmerId) !== Number(evaluatorId)) {
          throw new ForbiddenException(
            "You can only rate the supervisor of your own inspection",
          );
        }
        const supervisorId = Number(request.supervisorId) || Number(inspection.createdBy);
        if (!supervisorId) {
          throw new BadRequestException("This inspection has no supervisor to rate");
        }
        return {
          evaluatedUserId: supervisorId,
          inspectionId: Number(inspection.id),
          taskId: null,
        };
      }

      // SUPERVISOR_TO_FARMER
      const assignedSupervisor = Number(request.supervisorId);
      if (
        assignedSupervisor !== Number(evaluatorId) &&
        Number(inspection.createdBy) !== Number(evaluatorId)
      ) {
        throw new ForbiddenException(
          "You can only rate the farmer of an inspection you completed",
        );
      }
      return {
        evaluatedUserId: Number(request.farmerId),
        inspectionId: Number(inspection.id),
        taskId: null,
      };
    }

    // Task-backed evaluations
    if (!dto.taskId) {
      throw new BadRequestException("taskId is required for this evaluation");
    }
    const task = await this.dataSource
      .getRepository(Task)
      .findOne({ where: { id: Number(dto.taskId) } });
    if (!task) throw new NotFoundException("Task not found");
    if (String(task.status) !== "completed") {
      throw new BadRequestException(
        "You can only evaluate after the task is completed",
      );
    }
    const rows: Array<{ worker_id: number }> = await this.dataSource.query(
      `SELECT worker_id FROM task_workers WHERE task_id = $1`,
      [Number(task.id)],
    );
    const workerIds = rows
      .map((row) => Number(row.worker_id))
      .filter((id) => Number.isFinite(id));
    const claimedBy = task.claimedBy ? Number(task.claimedBy) : null;
    const isWorkerOnTask = (id: number) =>
      workerIds.includes(Number(id)) || claimedBy === Number(id);

    if (type === RatingEvaluationType.FARMER_TO_WORKER) {
      if (Number(task.createdBy) !== Number(evaluatorId)) {
        throw new ForbiddenException(
          "Only the farmer who created this task can rate its worker",
        );
      }
      const evaluatedUserId = Number(
        dto.evaluatedUserId || workerIds[0] || claimedBy,
      );
      if (!evaluatedUserId || !isWorkerOnTask(evaluatedUserId)) {
        throw new BadRequestException(
          "The worker being evaluated is not assigned to this task",
        );
      }
      return { evaluatedUserId, inspectionId: null, taskId: Number(task.id) };
    }

    // WORKER_TO_FARMER
    if (!isWorkerOnTask(evaluatorId)) {
      throw new ForbiddenException(
        "Only a worker assigned to this task can rate the farmer",
      );
    }
    return {
      evaluatedUserId: Number(task.createdBy),
      inspectionId: null,
      taskId: Number(task.id),
    };
  }
}
