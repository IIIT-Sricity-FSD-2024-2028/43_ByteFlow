import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcryptjs";
import request from "supertest";
import { DataSource } from "typeorm";
import { AppModule } from "../src/app.module";
import { User } from "../src/users/entities/user.entity";
import { Inspection } from "../src/inspections/entities/inspection.entity";
import { InspectionRequest } from "../src/inspections/entities/inspection-request.entity";
import { RatingProfile } from "../src/ratings/entities/rating-profile.entity";
import { DEFAULT_RATING_PARAMETERS } from "../src/ratings/rating-parameters";
import { RatingEvaluationType } from "../src/ratings/entities/rating.enums";
import { createTestDataSource, resetTestDatabase } from "../src/testing/test-db";

const PASSWORD = "E2ePassword123";

function perfectScores(type: RatingEvaluationType, score = 8) {
  return Object.fromEntries(
    DEFAULT_RATING_PARAMETERS[type].map((definition) => [definition.key, score]),
  );
}

describe("Ratings API (e2e)", () => {
  let app: INestApplication;
  let ds: DataSource;
  let farmer: User;
  let otherFarmer: User;
  let supervisor: User;
  let superuser: User;
  let inspection: Inspection;
  let farmerToken: string;
  let otherFarmerToken: string;
  let supervisorToken: string;
  let superuserToken: string;

  async function login(email: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email, password: PASSWORD })
      .expect(201);
    return response.body.data.accessToken;
  }

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    await resetTestDatabase(ds);

    const users = ds.getRepository(User);
    const hash = await bcrypt.hash(PASSWORD, 10);
    const make = async (name: string, email: string, role: string) =>
      (await users.save(
        users.create({
          name,
          firstName: name,
          email,
          password: hash,
          role,
          status: "active",
        } as any),
      )) as unknown as User;
    farmer = await make("E2E Farmer", "e2e.farmer@test.local", "Farmer");
    otherFarmer = await make("E2E Other Farmer", "e2e.other@test.local", "Farmer");
    supervisor = await make("E2E Supervisor", "e2e.sup@test.local", "Supervisor");
    superuser = await make("E2E Superuser", "e2e.admin@test.local", "Superuser");

    const profiles = ds.getRepository(RatingProfile);
    await profiles.save(
      profiles.create({
        userId: supervisor.id,
        role: "Supervisor",
        ratingScore: 1000,
        initialScore: 1000,
      } as any),
    );

    const requests = ds.getRepository(InspectionRequest);
    const inspectionRequest = (await requests.save(
      requests.create({
        farmerId: farmer.id,
        farmerName: farmer.name,
        supervisorId: supervisor.id,
        requestType: "inspection",
        status: "completed",
      } as any),
    )) as unknown as InspectionRequest;
    const inspections = ds.getRepository(Inspection);
    inspection = (await inspections.save(
      inspections.create({
        farmerId: farmer.id,
        status: "completed",
        inspectionRequestId: inspectionRequest.id,
        createdBy: supervisor.id,
        inspectionDate: "2026-11-01",
      } as any),
    )) as unknown as Inspection;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    farmerToken = await login(farmer.email as string);
    otherFarmerToken = await login(otherFarmer.email as string);
    supervisorToken = await login(supervisor.email as string);
    superuserToken = await login(superuser.email as string);
  });

  afterAll(async () => {
    await app?.close();
    await ds?.destroy();
  });

  it("rejects unauthenticated submission", async () => {
    await request(app.getHttpServer())
      .post("/api/ratings/evaluations")
      .send({
        evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
        inspectionId: inspection.id,
        scores: perfectScores(RatingEvaluationType.FARMER_TO_SUPERVISOR),
      })
      .expect(401);
  });

  it("accepts a valid evaluation, updates the rating, then rejects the duplicate", async () => {
    const body = {
      evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
      inspectionId: inspection.id,
      scores: perfectScores(RatingEvaluationType.FARMER_TO_SUPERVISOR, 10),
    };
    const response = await request(app.getHttpServer())
      .post("/api/ratings/evaluations")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send(body)
      .expect(201);

    expect(response.body.data.rating.ratingScore).toBe(1150);
    const profile = await ds
      .getRepository(RatingProfile)
      .findOne({ where: { userId: supervisor.id } });
    expect(Number(profile?.ratingScore)).toBe(1150);

    await request(app.getHttpServer())
      .post("/api/ratings/evaluations")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send(body)
      .expect(409);
  });

  it("rejects wrong-role, non-owner and out-of-range submissions", async () => {
    const body = {
      evaluationType: RatingEvaluationType.FARMER_TO_SUPERVISOR,
      inspectionId: inspection.id,
      scores: perfectScores(RatingEvaluationType.FARMER_TO_SUPERVISOR, 9),
    };
    // Supervisor cannot submit a farmer->supervisor evaluation.
    await request(app.getHttpServer())
      .post("/api/ratings/evaluations")
      .set("Authorization", `Bearer ${supervisorToken}`)
      .send(body)
      .expect(403);

    // A different farmer does not own this inspection.
    await request(app.getHttpServer())
      .post("/api/ratings/evaluations")
      .set("Authorization", `Bearer ${otherFarmerToken}`)
      .send(body)
      .expect(403);

    // Scores must be 1..10.
    await request(app.getHttpServer())
      .post("/api/ratings/evaluations")
      .set("Authorization", `Bearer ${farmerToken}`)
      .send({
        ...body,
        inspectionId: undefined,
        scores: {
          ...perfectScores(RatingEvaluationType.FARMER_TO_SUPERVISOR, 9),
          overallExperience: 11,
        },
      })
      .expect(400);
  });

  it("exposes batch scores to signed-in users", async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/ratings/scores?ids=${supervisor.id},999999`)
      .set("Authorization", `Bearer ${farmerToken}`)
      .expect(200);
    expect(response.body.data[String(supervisor.id)]).toBe(1150);
    expect(response.body.data["999999"]).toBe(1000);
  });

  it("restricts configuration changes to authorized administrators", async () => {
    await request(app.getHttpServer())
      .get("/api/admin/ratings/config")
      .set("Authorization", `Bearer ${farmerToken}`)
      .expect(403);

    const read = await request(app.getHttpServer())
      .get("/api/admin/ratings/config")
      .set("Authorization", `Bearer ${superuserToken}`)
      .expect(200);
    expect(read.body.data.warningThreshold).toBe(800);

    await request(app.getHttpServer())
      .put("/api/admin/ratings/config")
      .set("Authorization", `Bearer ${superuserToken}`)
      .send({ minRating: 1500, maxRating: 1000 })
      .expect(400);

    const updated = await request(app.getHttpServer())
      .put("/api/admin/ratings/config")
      .set("Authorization", `Bearer ${superuserToken}`)
      .send({ warningThreshold: 850, supervisorPenaltyAmount: 600 })
      .expect(200);
    expect(updated.body.data.warningThreshold).toBe(850);
    expect(updated.body.data.supervisorPenaltyAmount).toBe(600);
  });
});
