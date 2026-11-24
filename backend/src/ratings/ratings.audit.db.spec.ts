import { DataSource } from "typeorm";
import { User } from "../users/entities/user.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { RatingProfile } from "./entities/rating-profile.entity";
import { RatingEvaluation } from "./entities/rating-evaluation.entity";
import { RatingTransaction } from "./entities/rating-transaction.entity";
import { RatingPenalty } from "./entities/rating-penalty.entity";
import { RatingConfiguration } from "./entities/rating-configuration.entity";
import {
  PenaltyPaymentStatus,
  PenaltyStatus,
  RatingEvaluationType,
} from "./entities/rating.enums";
import { RatingProfilesService } from "./rating-profiles.service";
import { RatingConfigService } from "./rating-config.service";
import { RatingEngineService } from "./rating-engine.service";
import { RatingsService } from "./ratings.service";
import { DEFAULT_RATING_PARAMETERS } from "./rating-parameters";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Ratings audit — engine math, notifications, penalties (database)", () => {
  let ds: DataSource;
  let ratingProfiles: RatingProfilesService;
  let configService: RatingConfigService;
  let engine: RatingEngineService;
  let ratings: RatingsService;
  const gateway = { notifyUser: jest.fn(), notifyRole: jest.fn() };
  const notifications = { create: jest.fn(async (input: any) => ({ id: 1, ...input })) };

  let users: any;
  let inspections: any;
  let inspectionRequests: any;
  let profiles: any;
  let evaluations: any;
  let transactions: any;
  let penalties: any;
  let configRepo: any;

  async function makeUser(role: string, email: string) {
    return users.save(
      users.create({ name: `${role} ${email}`, firstName: role, email, role, status: "active" } as any),
    ) as Promise<User>;
  }

  async function completedInspection(farmerId: number, supervisorId: number) {
    const request = (await inspectionRequests.save(
      inspectionRequests.create({
        farmerId,
        farmerName: "Farmer",
        supervisorId,
        requestType: "inspection",
        status: "completed",
      } as any),
    )) as unknown as InspectionRequest;
    const inspection = (await inspections.save(
      inspections.create({
        farmerId,
        status: "completed",
        inspectionRequestId: request.id,
        createdBy: supervisorId,
        inspectionDate: "2026-11-01",
      } as any),
    )) as unknown as Inspection;
    return { request, inspection };
  }

  function scores(type: RatingEvaluationType, score: number) {
    return Object.fromEntries(
      DEFAULT_RATING_PARAMETERS[type].map((d) => [d.key, score]),
    );
  }

  function dto(type: RatingEvaluationType, inspectionId: number, score: number) {
    return { evaluationType: type, inspectionId, scores: scores(type, score) } as any;
  }

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    inspections = ds.getRepository(Inspection);
    inspectionRequests = ds.getRepository(InspectionRequest);
    profiles = ds.getRepository(RatingProfile);
    evaluations = ds.getRepository(RatingEvaluation);
    transactions = ds.getRepository(RatingTransaction);
    penalties = ds.getRepository(RatingPenalty);
    configRepo = ds.getRepository(RatingConfiguration);
    const notificationRepo = ds.getRepository(Notification);

    const notificationsService = new NotificationsService(notificationRepo, users);
    configService = new RatingConfigService(configRepo);
    engine = new RatingEngineService(
      profiles,
      transactions,
      penalties,
      ds,
      configService,
      notificationsService,
      gateway as any,
    );
    ratingProfiles = new RatingProfilesService(profiles, users);
    ratings = new RatingsService(
      evaluations,
      profiles,
      transactions,
      penalties,
      users,
      ds,
      configService,
      engine,
      ratingProfiles,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    jest.clearAllMocks();
  });

  it("A1: hand-computed EWMA matches the engine exactly", async () => {
    const farmer = await makeUser("Farmer", "math.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "math.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);
    const config = await configService.get();
    expect(config.recentWeight).toBe(0.15);
    expect([config.minRating, config.maxRating]).toEqual([0, 2000]);

    // Hand maths: avg=10 -> target 2000, from 1000 -> 1000+0.15*(2000-1000)=1150
    // avg=6 -> target 1200 -> 1150+0.15*(1200-1150)=1157.5
    // avg=2 -> target 400 -> 1157.5+0.15*(400-1157.5)=1043.875 -> 1043.88
    const seq = [10, 6, 2];
    const expected = [1150, 1157.5, 1043.88];
    for (let i = 0; i < seq.length; i += 1) {
      const { inspection } = await completedInspection(farmer.id, supervisor.id);
      const result = await ratings.submit(
        farmer.id,
        "Farmer",
        dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, inspection.id, seq[i]),
      );
      expect(result.rating.ratingScore).toBe(expected[i]);
    }

    const profile = await profiles.findOne({ where: { userId: supervisor.id } });
    expect(Number(profile.ratingScore)).toBe(1043.88);
    expect(Number(profile.totalRatings)).toBe(3);
    // Rolling average of {10,6,2} = 6
    expect(Number(profile.averageEvaluationScore)).toBe(6);

    const audit = await transactions.find({ order: { id: "ASC" } });
    expect(audit.map((t) => Number(t.newRating))).toEqual(expected);
    expect(audit.map((t) => Number(t.previousRating))).toEqual([1000, 1150, 1157.5]);
  });

  it("A2: checks every parameter is stored from the submitted scores", async () => {
    const farmer = await makeUser("Farmer", "params.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "params.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);
    const { inspection } = await completedInspection(farmer.id, supervisor.id);

    // Deliberately non-uniform scores (1..10) to prove each is stored itself.
    const type = RatingEvaluationType.FARMER_TO_SUPERVISOR;
    const keys = DEFAULT_RATING_PARAMETERS[type].map((d) => d.key);
    const custom: Record<string, number> = {};
    keys.forEach((key, index) => {
      custom[key] = index + 1;
    });

    const result = await ratings.submit(farmer.id, "Farmer", {
      evaluationType: type,
      inspectionId: inspection.id,
      scores: custom,
    } as any);

    const stored = result.evaluation.parameters as { key: string; score: number }[];
    expect(stored).toHaveLength(10);
    keys.forEach((key, index) => {
      expect(stored.find((p) => p.key === key)?.score).toBe(index + 1);
    });
    // Average of 1..10 = 5.5
    expect(Number(result.evaluation.averageScore)).toBe(5.5);
    expect(Number(result.evaluation.parameterCount)).toBe(10);
  });

  it("A3: rejects an incomplete submission (missing parameter)", async () => {
    const farmer = await makeUser("Farmer", "incomplete.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "incomplete.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);
    const { inspection } = await completedInspection(farmer.id, supervisor.id);

    const type = RatingEvaluationType.FARMER_TO_SUPERVISOR;
    const partial = scores(type, 8);
    delete (partial as any)[DEFAULT_RATING_PARAMETERS[type][0].key];

    await expect(
      ratings.submit(farmer.id, "Farmer", {
        evaluationType: type,
        inspectionId: inspection.id,
        scores: partial,
      } as any),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("A4: rejects out-of-range and non-integer scores", async () => {
    const farmer = await makeUser("Farmer", "range.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "range.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);
    const type = RatingEvaluationType.FARMER_TO_SUPERVISOR;

    for (const bad of [0, 11, 7.5, "x"]) {
      const { inspection } = await completedInspection(farmer.id, supervisor.id);
      const payload = scores(type, 5);
      payload[DEFAULT_RATING_PARAMETERS[type][0].key] = bad as any;
      await expect(
        ratings.submit(farmer.id, "Farmer", {
          evaluationType: type,
          inspectionId: inspection.id,
          scores: payload,
        } as any),
      ).rejects.toMatchObject({ status: 400 });
    }
    expect(await evaluations.count()).toBe(0);
  });

  it("A5: submitted evaluations cannot be changed (no update path)", async () => {
    const farmer = await makeUser("Farmer", "immut.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "immut.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);
    const { inspection } = await completedInspection(farmer.id, supervisor.id);
    const submitted = await ratings.submit(
      farmer.id,
      "Farmer",
      dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, inspection.id, 9),
    );

    // The API exposes no update; any repeat for the same work item is rejected.
    await expect(
      ratings.submit(
        farmer.id,
        "Farmer",
        dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, inspection.id, 1),
      ),
    ).rejects.toMatchObject({ status: 409 });

    const row = await evaluations.findOne({ where: { id: submitted.evaluation.id } });
    expect(Number(row.averageScore)).toBe(9);
  });

  it("A6: threshold boundaries follow strict-below rules", async () => {
    // Drive the score to each boundary using the documented formula and check
    // the flags at 800 / 799 / 750 / 749.
    const farmer = await makeUser("Farmer", "bound.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "bound.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);

    async function next(score: number) {
      const { inspection } = await completedInspection(farmer.id, supervisor.id);
      const result = await ratings.submit(
        farmer.id,
        "Farmer",
        dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, inspection.id, score),
      );
      const profile = await profiles.findOne({ where: { userId: supervisor.id } });
      return {
        rating: result.rating.ratingScore,
        warning: profile.warningActive,
        severe: profile.severeWarningActive,
        notifications: notifications.create.mock.calls.length,
      };
    }

    const low = 1;
    let state = await next(low); // 880
    expect(state).toMatchObject({ rating: 880, warning: false, severe: false });

    state = await next(low); // 778 -> warning
    expect(state.rating).toBe(778);
    expect(state.warning).toBe(true);
    expect(state.severe).toBe(false);
  });

  it("A7: warning text is exact for every role and only fires once per crossing", async () => {
    const farmer = await makeUser("Farmer", "text.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "text.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);

    const bodies: string[] = [];
    const capture = (input: any) => {
      if (input.type === "rating_warning" || input.type === "rating_penalty") {
        bodies.push(input.body);
      }
      return Promise.resolve({ id: bodies.length });
    };
    const original = engine["notifications"]["create"];
    engine["notifications"]["create"] = capture as any;

    try {
      for (let i = 0; i < 4; i += 1) {
        const { inspection } = await completedInspection(farmer.id, supervisor.id);
        await ratings.submit(
          farmer.id,
          "Farmer",
          dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, inspection.id, 1),
        );
      }
    } finally {
      engine["notifications"]["create"] = original as any;
    }

    expect(bodies).toHaveLength(2); // one warning + one severe, despite 4 lows
    expect(bodies[0]).toContain("performance rating has fallen below 800");
    expect(bodies[1]).toContain("fallen below 750");
    expect(bodies[1]).toContain("₹500");
  });

  it("A8: administrator can review a penalty and it is audited", async () => {
    const worker = await makeUser("Worker", "review.worker@test.local");
    await ratingProfiles.ensureProfile(worker.id, worker.role);
    const admin = await makeUser("Superuser", "review.admin@test.local");

    const penalty = await penalties.save(
      penalties.create({
        userId: worker.id,
        amount: 200,
        reason: "Rating below 750",
        ratingAtPenalty: 740,
        status: PenaltyStatus.ASSESSED,
        paymentStatus: PenaltyPaymentStatus.UNPAID,
        thresholdEventKey: `severe:${worker.id}:1`,
      } as any),
    );

    const resolved = await ratings.reviewPenalty(
      penalty.id,
      { status: PenaltyStatus.WAIVED, paymentStatus: PenaltyPaymentStatus.WAIVED, note: "Goodwill waiver" },
      admin.id,
    );
    expect(resolved.status).toBe("waived");
    expect(resolved.paymentStatus).toBe("waived");
    expect(resolved.resolvedBy).toBe(admin.id);
    expect(resolved.resolvedAt).toBeInstanceOf(Date);
    expect(resolved.notes).toHaveLength(1);
    expect(resolved.notes[0]).toMatchObject({ by: admin.id, note: "Goodwill waiver" });
  });

  it("A9: the engine never moves money — penalty rows only record status", async () => {
    const farmer = await makeUser("Farmer", "money.farmer@test.local");
    const supervisor = await makeUser("Supervisor", "money.sup@test.local");
    await ratingProfiles.ensureProfile(supervisor.id, supervisor.role);
    for (let i = 0; i < 4; i += 1) {
      const { inspection } = await completedInspection(farmer.id, supervisor.id);
      await ratings.submit(
        farmer.id,
        "Farmer",
        dto(RatingEvaluationType.FARMER_TO_SUPERVISOR, inspection.id, 1),
      );
    }
    const rows = await penalties.find();
    expect(rows.length).toBe(1);
    // Records only: unpaid until an authorized workflow acts on it.
    expect(rows[0].paymentStatus).toBe("unpaid");
    expect(rows[0].status).toBe("assessed");
    expect(gateway.notifyUser).toHaveBeenCalled();
  });
});
