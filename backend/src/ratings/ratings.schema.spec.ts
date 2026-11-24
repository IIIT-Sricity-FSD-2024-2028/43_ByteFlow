import { DataSource, Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { Task } from "../tasks/entities/task.entity";
import { RatingProfile } from "./entities/rating-profile.entity";
import { RatingEvaluation } from "./entities/rating-evaluation.entity";
import { RatingTransaction } from "./entities/rating-transaction.entity";
import { RatingPenalty } from "./entities/rating-penalty.entity";
import {
  PenaltyPaymentStatus,
  PenaltyStatus,
  RatingEvaluationType,
} from "./entities/rating.enums";
import { RatingProfilesService } from "./rating-profiles.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Reciprocal rating schema (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let profiles: Repository<RatingProfile>;
  let evaluations: Repository<RatingEvaluation>;
  let transactions: Repository<RatingTransaction>;
  let penalties: Repository<RatingPenalty>;
  let inspections: Repository<Inspection>;
  let tasks: Repository<Task>;
  let service: RatingProfilesService;

  async function makeUser(role: string, email: string): Promise<User> {
    return users.save(
      users.create({
        name: `${role} ${email}`,
        firstName: role,
        email,
        role: role as any,
        status: "active",
      } as any) as unknown as User,
    );
  }

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    profiles = ds.getRepository(RatingProfile);
    evaluations = ds.getRepository(RatingEvaluation);
    transactions = ds.getRepository(RatingTransaction);
    penalties = ds.getRepository(RatingPenalty);
    inspections = ds.getRepository(Inspection);
    tasks = ds.getRepository(Task);
    service = new RatingProfilesService(profiles, users);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  it("creates the four rating tables, indexes and foreign keys", async () => {
    const tables = await ds.query(
      `SELECT tablename FROM pg_tables WHERE schemaname='public'`,
    );
    expect(tables.map((row: any) => row.tablename)).toEqual(
      expect.arrayContaining([
        "user_rating_profiles",
        "rating_evaluations",
        "rating_transactions",
        "rating_penalties",
      ]),
    );

    const indexes = await ds.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname='public'`,
    );
    expect(indexes.map((row: any) => row.indexname)).toEqual(
      expect.arrayContaining([
        "UQ_rating_profiles_user",
        "UQ_rating_eval_inspection",
        "UQ_rating_eval_task",
        "UQ_rating_txn_evaluation",
        "UQ_rating_penalty_event",
      ]),
    );

    const constraints = await ds.query(
      `SELECT conname FROM pg_constraint WHERE contype IN ('f','c')`,
    );
    expect(constraints.map((row: any) => row.conname)).toEqual(
      expect.arrayContaining([
        "FK_rating_profiles_user",
        "FK_rating_eval_evaluator",
        "FK_rating_eval_evaluated",
        "FK_rating_eval_inspection",
        "FK_rating_eval_task",
        "FK_rating_txn_user",
        "FK_rating_txn_evaluation",
        "FK_rating_penalty_user",
        "CHK_rating_eval_not_self",
        "CHK_rating_eval_target",
        "CHK_rating_eval_score",
      ]),
    );
  });

  it("provisions an independent 1,000-point profile for each rated role", async () => {
    const farmer = await makeUser("Farmer", "rate.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "rate.sup@test.local");
    const worker = await makeUser("Worker", "rate.worker@test.local");

    const farmerProfile = await service.ensureProfile(farmer.id, farmer.role);
    const supervisorProfile = await service.ensureProfile(
      supervisor.id,
      supervisor.role,
    );
    const workerProfile = await service.ensureProfile(worker.id, worker.role);

    expect([farmerProfile?.role, supervisorProfile?.role, workerProfile?.role])
      .toEqual(["Farmer", "Supervisor", "Worker"]);
    expect([
      farmerProfile?.ratingScore,
      supervisorProfile?.ratingScore,
      workerProfile?.ratingScore,
    ]).toEqual([1000, 1000, 1000]);

    // Idempotent: a second call returns the same row, no duplicate insert.
    const again = await service.ensureProfile(farmer.id, farmer.role);
    expect(again?.id).toBe(farmerProfile?.id);
    expect(await profiles.count()).toBe(3);
  });

  it("never provisions a profile for admin roles", async () => {
    const admin = await makeUser("Superuser", "rate.admin@test.local");
    const profile = await service.ensureProfile(admin.id, admin.role);
    expect(profile).toBeNull();
    expect(await profiles.count()).toBe(0);
  });

  it("rejects a user rating themselves", async () => {
    const farmer = await makeUser("Farmer", "self.farmer@test.local");
    const inspection = (await inspections.save(
      inspections.create({} as any),
    )) as unknown as Inspection;
    await expect(
      evaluations.save(
        evaluations.create({
          evaluatorId: farmer.id,
          evaluatedUserId: farmer.id,
          evaluatorRole: "Farmer",
          evaluatedUserRole: "Farmer",
          evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
          inspectionId: inspection.id,
          parameters: [],
          parameterCount: 0,
          averageScore: 8,
        } as any),
      ),
    ).rejects.toMatchObject({ driverError: { code: "23514" } });
  });

  it("prevents duplicate inspection evaluations per evaluator/type", async () => {
    const farmer = await makeUser("Farmer", "dup.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "dup.sup@test.local");
    const inspection = (await inspections.save(
      inspections.create({} as any),
    )) as unknown as Inspection;
    const row = {
      evaluatorId: farmer.id,
      evaluatedUserId: supervisor.id,
      evaluatorRole: "Farmer",
      evaluatedUserRole: "Supervisor",
      evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
      inspectionId: inspection.id,
      parameters: [],
      parameterCount: 0,
      averageScore: 8,
    };
    await evaluations.save(evaluations.create(row as any));
    await expect(
      evaluations.save(evaluations.create(row as any)),
    ).rejects.toMatchObject({ driverError: { code: "23505" } });
  });

  it("prevents duplicate task evaluations but allows both directions on one work item", async () => {
    const farmer = await makeUser("Farmer", "task.farmer@test.local");
    const worker = await makeUser("Worker", "task.worker@test.local");
    const task = (await tasks.save(
      tasks.create({ title: "Harvest" } as any),
    )) as unknown as Task;

    await evaluations.save(
      evaluations.create({
        evaluatorId: farmer.id,
        evaluatedUserId: worker.id,
        evaluatorRole: "Farmer",
        evaluatedUserRole: "Worker",
        evaluationType: RatingEvaluationType.FARMER_TO_WORKER,
        taskId: task.id,
        parameters: [],
        parameterCount: 0,
        averageScore: 9,
      } as any),
    );

    // The worker may still rate the farmer for the same task (independent).
    await expect(
      evaluations.save(
        evaluations.create({
          evaluatorId: worker.id,
          evaluatedUserId: farmer.id,
          evaluatorRole: "Worker",
          evaluatedUserRole: "Farmer",
          evaluationType: RatingEvaluationType.WORKER_TO_FARMER,
          taskId: task.id,
          parameters: [],
          parameterCount: 0,
          averageScore: 7,
        } as any),
      ),
    ).resolves.toBeTruthy();

    // A repeat of the farmer's task evaluation is rejected.
    await expect(
      evaluations.save(
        evaluations.create({
          evaluatorId: farmer.id,
          evaluatedUserId: worker.id,
          evaluatorRole: "Farmer",
          evaluatedUserRole: "Worker",
          evaluationType: RatingEvaluationType.FARMER_TO_WORKER,
          taskId: task.id,
          parameters: [],
          parameterCount: 0,
          averageScore: 9,
        } as any),
      ),
    ).rejects.toMatchObject({ driverError: { code: "23505" } });
  });

  it("allows both parties to evaluate each other for the same inspection", async () => {
    const farmer = await makeUser("Farmer", "both.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "both.sup@test.local");
    const inspection = (await inspections.save(
      inspections.create({} as any),
    )) as unknown as Inspection;

    await evaluations.save(
      evaluations.create({
        evaluatorId: farmer.id,
        evaluatedUserId: supervisor.id,
        evaluatorRole: "Farmer",
        evaluatedUserRole: "Supervisor",
        evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
        inspectionId: inspection.id,
        parameters: [],
        parameterCount: 0,
        averageScore: 8,
      } as any),
    );
    await expect(
      evaluations.save(
        evaluations.create({
          evaluatorId: supervisor.id,
          evaluatedUserId: farmer.id,
          evaluatorRole: "Supervisor",
          evaluatedUserRole: "Farmer",
          evaluationType: RatingEvaluationType.SUPERVISOR_TO_FARMER,
          inspectionId: inspection.id,
          parameters: [],
          parameterCount: 0,
          averageScore: 9,
        } as any),
      ),
    ).resolves.toBeTruthy();
  });

  it("rejects evaluations that reference a non-existent user", async () => {
    const farmer = await makeUser("Farmer", "orphan.farmer@test.local");
    const inspection = (await inspections.save(
      inspections.create({} as any),
    )) as unknown as Inspection;
    await expect(
      evaluations.save(
        evaluations.create({
          evaluatorId: farmer.id,
          evaluatedUserId: 999999,
          evaluatorRole: "Farmer",
          evaluatedUserRole: "Supervisor",
          evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
          inspectionId: inspection.id,
          parameters: [],
          parameterCount: 0,
          averageScore: 8,
        } as any),
      ),
    ).rejects.toMatchObject({ driverError: { code: "23503" } });
  });

  it("rejects a second rating transaction for the same evaluation", async () => {
    const farmer = await makeUser("Farmer", "txn.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "txn.sup@test.local");
    const inspection = (await inspections.save(
      inspections.create({} as any),
    )) as unknown as Inspection;
    const evaluation = (await evaluations.save(
      evaluations.create({
        evaluatorId: farmer.id,
        evaluatedUserId: supervisor.id,
        evaluatorRole: "Farmer",
        evaluatedUserRole: "Supervisor",
        evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
        inspectionId: inspection.id,
        parameters: [],
        parameterCount: 0,
        averageScore: 8,
      } as any),
    )) as unknown as RatingEvaluation;

    await transactions.save(
      transactions.create({
        userId: supervisor.id,
        previousRating: 1000,
        ratingChange: 12,
        newRating: 1012,
        reason: "evaluation",
        evaluationId: evaluation.id,
      } as any),
    );
    await expect(
      transactions.save(
        transactions.create({
          userId: supervisor.id,
          previousRating: 1012,
          ratingChange: 12,
          newRating: 1024,
          reason: "evaluation",
          evaluationId: evaluation.id,
        } as any),
      ),
    ).rejects.toMatchObject({ driverError: { code: "23505" } });
  });

  it("rejects a duplicate penalty for the same threshold event", async () => {
    const worker = await makeUser("Worker", "penalty.worker@test.local");
    const row = {
      userId: worker.id,
      amount: 200,
      reason: "Rating below 750",
      ratingAtPenalty: 740,
      status: PenaltyStatus.ASSESSED,
      paymentStatus: PenaltyPaymentStatus.UNPAID,
      thresholdEventKey: `severe:${worker.id}:1`,
    };
    await penalties.save(penalties.create(row as any));
    await expect(
      penalties.save(penalties.create(row as any)),
    ).rejects.toMatchObject({ driverError: { code: "23505" } });
  });
});
