import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { User } from "../users/entities/user.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Task } from "../tasks/entities/task.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { RatingProfile } from "./entities/rating-profile.entity";
import { RatingEvaluation } from "./entities/rating-evaluation.entity";
import { RatingTransaction } from "./entities/rating-transaction.entity";
import { RatingPenalty } from "./entities/rating-penalty.entity";
import { RatingConfiguration } from "./entities/rating-configuration.entity";
import { RatingEvaluationType } from "./entities/rating.enums";
import { RatingProfilesService } from "./rating-profiles.service";
import { RatingConfigService } from "./rating-config.service";
import { RatingEngineService } from "./rating-engine.service";
import { RatingsService } from "./ratings.service";
import { DEFAULT_RATING_PARAMETERS } from "./rating-parameters";
import { SubmitEvaluationDto } from "./dto/submit-evaluation.dto";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Reciprocal rating workflows (database)", () => {
  let ds: DataSource;
  let profilesService: RatingProfilesService;
  let configService: RatingConfigService;
  let ratings: RatingsService;

  let userRepo: any;
  let inspectionRepo: any;
  let inspectionRequestRepo: any;
  let taskRepo: any;
  let notificationRepo: any;
  let evaluationRepo: any;
  let profileRepo: any;
  let transactionRepo: any;
  let penaltyRepo: any;

  async function makeUser(role: string, email: string): Promise<User> {
    return userRepo.save(
      userRepo.create({
        name: `${role} ${email}`,
        firstName: role,
        email,
        role,
        status: "active",
      }),
    );
  }

  async function completedInspection(farmerId: number, supervisorId: number) {
    const request = await inspectionRequestRepo.save(
      inspectionRequestRepo.create({
        farmerId,
        farmerName: "Farmer",
        supervisorId,
        requestType: "inspection",
        status: "completed",
      }),
    );
    const inspection = await inspectionRepo.save(
      inspectionRepo.create({
        farmerId,
        status: "completed",
        inspectionRequestId: request.id,
        createdBy: supervisorId,
        inspectionDate: "2026-11-01",
      }),
    );
    return { request, inspection };
  }

  async function completedTask(farmerId: number, workerId: number) {
    const task = await taskRepo.save(
      taskRepo.create({ title: "Harvest", createdBy: farmerId, status: "completed" }),
    );
    await ds.query(`INSERT INTO task_workers (task_id, worker_id) VALUES ($1, $2)`, [
      task.id,
      workerId,
    ]);
    return task;
  }

  function scoresFor(type: RatingEvaluationType, score: number) {
    return Object.fromEntries(
      DEFAULT_RATING_PARAMETERS[type].map((definition) => [
        definition.key,
        score,
      ]),
    );
  }

  function dto(
    type: RatingEvaluationType,
    target: { inspectionId?: number; taskId?: number; evaluatedUserId?: number },
    score: number,
  ): SubmitEvaluationDto {
    return {
      evaluationType: type,
      ...target,
      scores: scoresFor(type, score),
    } as SubmitEvaluationDto;
  }

  function profileOf(userId: number): Promise<RatingProfile> {
    return profileRepo.findOne({ where: { userId } }) as Promise<RatingProfile>;
  }

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    userRepo = ds.getRepository(User);
    inspectionRepo = ds.getRepository(Inspection);
    inspectionRequestRepo = ds.getRepository(InspectionRequest);
    taskRepo = ds.getRepository(Task);
    notificationRepo = ds.getRepository(Notification);
    evaluationRepo = ds.getRepository(RatingEvaluation);
    profileRepo = ds.getRepository(RatingProfile);
    transactionRepo = ds.getRepository(RatingTransaction);
    penaltyRepo = ds.getRepository(RatingPenalty);
    const configRepo = ds.getRepository(RatingConfiguration);

    const notifications = new NotificationsService(notificationRepo, userRepo);
    const gateway: any = { notifyUser: jest.fn() };
    configService = new RatingConfigService(configRepo);
    const engine = new RatingEngineService(
      profileRepo,
      transactionRepo,
      penaltyRepo,
      ds,
      configService,
      notifications,
      gateway,
    );
    profilesService = new RatingProfilesService(profileRepo, userRepo);
    ratings = new RatingsService(
      evaluationRepo,
      profileRepo,
      transactionRepo,
      penaltyRepo,
      userRepo,
      ds,
      configService,
      engine,
      profilesService,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  it("starts every new rated user at 1,000", async () => {
    const farmer = await makeUser("Farmer", "wf.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "wf.sup@test.local");
    const worker = await makeUser("Worker", "wf.worker@test.local");
    for (const user of [farmer, supervisor, worker]) {
      const profile = await profilesService.ensureProfile(user.id, user.role);
      expect(Number(profile?.ratingScore)).toBe(1000);
      expect(Number(profile?.initialScore)).toBe(1000);
    }
  });

  it("farmer rates supervisor: high scores raise the rating and audit the change", async () => {
    const farmer = await makeUser("Farmer", "r1.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "r1.sup@test.local");
    const { inspection } = await completedInspection(farmer.id, supervisor.id);
    await profilesService.ensureProfile(supervisor.id, supervisor.role);

    const result = await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 10),
    );

    expect(result.rating.ratingScore).toBe(1150);
    expect(result.rating.change).toBe(150);
    const profile = await profileOf(supervisor.id);
    expect(Number(profile.ratingScore)).toBe(1150);
    expect(Number(profile.totalRatings)).toBe(1);
    expect(Number(profile.averageEvaluationScore)).toBe(10);
    expect(await transactionRepo.count()).toBe(1);
    const txn = await transactionRepo.find();
    expect(Number(txn[0].previousRating)).toBe(1000);
    expect(Number(txn[0].newRating)).toBe(1150);
  });

  it("farmer rates supervisor: low scores lower the rating", async () => {
    const farmer = await makeUser("Farmer", "r2.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "r2.sup@test.local");
    const { inspection } = await completedInspection(farmer.id, supervisor.id);
    await profilesService.ensureProfile(supervisor.id, supervisor.role);

    const result = await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 1),
    );
    expect(result.rating.ratingScore).toBe(880);
    expect(result.rating.change).toBeLessThan(0);
  });

  it("rejects a duplicate evaluation and an evaluator using the wrong role", async () => {
    const farmer = await makeUser("Farmer", "r3.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "r3.sup@test.local");
    const { inspection } = await completedInspection(farmer.id, supervisor.id);
    await profilesService.ensureProfile(supervisor.id, supervisor.role);

    const body = dto(
      RatingEvaluationType.FARMER_TO_SUPERVISOR,
      { inspectionId: inspection.id },
      8,
    );
    await ratings.submit(farmer.id, "Farmer", body);
    await expect(
      ratings.submit(farmer.id, "Farmer", body),
    ).rejects.toBeInstanceOf(ConflictException);

    // A supervisor cannot submit the farmer->supervisor evaluation.
    await expect(
      ratings.submit(supervisor.id, "Supervisor", body),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("refuses evaluation before the inspection is completed", async () => {
    const farmer = await makeUser("Farmer", "r4.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "r4.sup@test.local");
    const request = await inspectionRequestRepo.save(
      inspectionRequestRepo.create({
        farmerId: farmer.id,
        farmerName: "Farmer",
        supervisorId: supervisor.id,
        requestType: "inspection",
        status: "accepted",
      }),
    );
    const inspection = await inspectionRepo.save(
      inspectionRepo.create({
        farmerId: farmer.id,
        status: "draft",
        inspectionRequestId: request.id,
        createdBy: supervisor.id,
      }),
    );
    await profilesService.ensureProfile(supervisor.id, supervisor.role);

    await expect(
      ratings.submit(
        farmer.id,
        "Farmer",
        dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 9),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("supervisor rates farmer on the same completed inspection, independently", async () => {
    const farmer = await makeUser("Farmer", "r5.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "r5.sup@test.local");
    const { inspection } = await completedInspection(farmer.id, supervisor.id);
    await profilesService.ensureProfile(farmer.id, farmer.role);

    const result = await ratings.submit(
      supervisor.id,
      "Supervisor",
      dto(RatingEvaluationType.SUPERVISOR_TO_FARMER, { inspectionId: inspection.id }, 8),
    );
    expect(result.evaluation.evaluatedUserId).toBe(farmer.id);
    const farmerProfile = await profileOf(farmer.id);
    expect(Number(farmerProfile.ratingScore)).toBeGreaterThan(1000);

    // The farmer's own evaluation of the supervisor remains possible.
    await profilesService.ensureProfile(supervisor.id, supervisor.role);
    await expect(
      ratings.submit(
        farmer.id,
        "Farmer",
        dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 9),
      ),
    ).resolves.toBeTruthy();
    expect(await evaluationRepo.count()).toBe(2);
  });

  it("supports farmer<->worker task evaluations and blocks unassigned workers", async () => {
    const farmer = await makeUser("Farmer", "r6.farmer@test.local");
    const worker = await makeUser("Worker", "r6.worker@test.local");
    const outsider = await makeUser("Worker", "r6.out@test.local");
    const task = await completedTask(farmer.id, worker.id);
    await profilesService.ensureProfile(worker.id, worker.role);
    await profilesService.ensureProfile(farmer.id, farmer.role);

    await ratings.submit(
      farmer.id,
      "Farmer",
      dto(
        RatingEvaluationType.FARMER_TO_WORKER,
        { taskId: task.id, evaluatedUserId: worker.id },
        10,
      ),
    );
    await ratings.submit(
      worker.id,
      "Worker",
      dto(RatingEvaluationType.WORKER_TO_FARMER, { taskId: task.id }, 7),
    );

    expect(await evaluationRepo.count()).toBe(2);
    expect(Number((await profileOf(worker.id)).ratingScore)).toBe(1150);
    expect(Number((await profileOf(farmer.id)).ratingScore)).toBeGreaterThan(1000);

    await expect(
      ratings.submit(
        outsider.id,
        "Worker",
        dto(RatingEvaluationType.WORKER_TO_FARMER, { taskId: task.id }, 9),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("warns below 800, penalizes below 750 once, and re-arms after recovery", async () => {
    const farmer = await makeUser("Farmer", "r7.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "r7.sup@test.local");
    await profilesService.ensureProfile(supervisor.id, supervisor.role);

    // 1st low evaluation: 880 (still above the warning threshold).
    let { inspection } = await completedInspection(farmer.id, supervisor.id);
    await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 1),
    );
    let profile = await profileOf(supervisor.id);
    expect(Number(profile.ratingScore)).toBe(880);
    expect(profile.warningActive).toBe(false);

    // 2nd: 778 -> below 800 warning, no penalty yet.
    ({ inspection } = await completedInspection(farmer.id, supervisor.id));
    await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 1),
    );
    profile = await profileOf(supervisor.id);
    expect(Number(profile.ratingScore)).toBe(778);
    expect(profile.warningActive).toBe(true);
    expect(profile.severeWarningActive).toBe(false);
    expect(Number(profile.totalWarnings)).toBe(1);
    expect(await penaltyRepo.count()).toBe(0);

    // 3rd: below 750 -> severe warning + one penalty.
    ({ inspection } = await completedInspection(farmer.id, supervisor.id));
    await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 1),
    );
    profile = await profileOf(supervisor.id);
    expect(Number(profile.ratingScore)).toBeLessThan(750);
    expect(profile.severeWarningActive).toBe(true);
    expect(Number(profile.totalPenalties)).toBe(1);
    let penalties = await penaltyRepo.find();
    expect(penalties).toHaveLength(1);
    expect(Number(penalties[0].amount)).toBe(500);
    expect(penalties[0].status).toBe("assessed");
    expect(penalties[0].paymentStatus).toBe("unpaid");

    // 4th low evaluation: still severe, no duplicate penalty.
    ({ inspection } = await completedInspection(farmer.id, supervisor.id));
    await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 1),
    );
    expect(await penaltyRepo.count()).toBe(1);

    // Recovery above 800 clears both flags.
    ({ inspection } = await completedInspection(farmer.id, supervisor.id));
    await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 10),
    );
    profile = await profileOf(supervisor.id);
    expect(Number(profile.ratingScore)).toBeGreaterThan(800);
    expect(profile.warningActive).toBe(false);
    expect(profile.severeWarningActive).toBe(false);

    // Falling again crosses both thresholds again -> a second penalty.
    ({ inspection } = await completedInspection(farmer.id, supervisor.id));
    await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId: inspection.id }, 1),
    );
    profile = await profileOf(supervisor.id);
    expect(Number(profile.ratingScore)).toBeLessThan(750);
    expect(await penaltyRepo.count()).toBe(2);

    const severeNotifications = await notificationRepo.find({
      where: { userId: supervisor.id, type: "rating_penalty" },
    });
    expect(severeNotifications.length).toBe(2);
  });

  it("handles concurrent evaluations without lost updates or duplicate transactions", async () => {
    const farmer = await makeUser("Farmer", "r8.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "r8.sup@test.local");
    await profilesService.ensureProfile(supervisor.id, supervisor.role);

    const inspections: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const { inspection } = await completedInspection(farmer.id, supervisor.id);
      inspections.push(inspection.id);
    }

    await Promise.all(
      inspections.map((inspectionId) =>
        ratings.submit(
          farmer.id,
          "Farmer",
          dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, { inspectionId }, 10),
        ),
      ),
    );

    const profile = await profileOf(supervisor.id);
    expect(Number(profile.totalRatings)).toBe(5);
    expect(await transactionRepo.count()).toBe(5);
    expect(await evaluationRepo.count()).toBe(5);
    expect(Number(profile.ratingScore)).toBeGreaterThan(1000);
    // One transaction per evaluation; ids are unique.
    const txns = await transactionRepo.find();
    expect(new Set(txns.map((txn) => txn.evaluationId)).size).toBe(5);
  });
});
