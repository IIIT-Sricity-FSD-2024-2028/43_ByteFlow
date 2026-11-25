import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcryptjs";
import request from "supertest";
import { DataSource } from "typeorm";
import { AppModule } from "../src/app.module";
import { ReferenceService } from "../src/crop-planning/reference.service";
import { User } from "../src/users/entities/user.entity";
import { Supervision } from "../src/supervisions/entities/supervision.entity";
import { createTestDataSource, resetTestDatabase } from "../src/testing/test-db";

const PASSWORD = "E2ePassword123";

/** The next date on or after tomorrow with this month and day. */
function nextMonthDay(md: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const year = Number(today.slice(0, 4));
  const candidate = `${year}-${md}`;
  return candidate > today ? candidate : `${year + 1}-${md}`;
}

/** Responses are wrapped as { success, message, data }. */
const body = (response: request.Response) => response.body?.data ?? response.body;

describe("Crop land area API (e2e)", () => {
  let app: INestApplication;
  let ds: DataSource;
  let farmer: User;
  let supervisor: User;
  let token: string;

  const auth = () => ({ Authorization: `Bearer ${token}` });
  const rice = () => ({
    cropId: "rice",
    area: 4,
    budget: 40000,
    sowingDate: nextMonthDay("06-15"),
  });

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    await resetTestDatabase(ds);

    const users = ds.getRepository(User);
    const hash = await bcrypt.hash(PASSWORD, 10);
    farmer = (await users.save(
      users.create({
        name: "Land Farmer",
        firstName: "Land",
        email: "land.farmer@test.local",
        phone: "9000000101",
        password: hash,
        role: "Farmer",
        status: "active",
        // The farmer registered 9 acres: the example from the requirement.
        farmerProfile: {
          location: { villageTown: "Village", district: "Thanjavur", state: "Tamil Nadu", pinCode: "613001" },
          farmArea: 9,
          farmAreaUnit: "Acres",
          soilType: "Clay",
          irrigationSource: "Canal",
        },
        farmerProfileCompleted: true,
        paymentStatus: "paid",
      } as any),
    )) as unknown as User;
    supervisor = (await users.save(
      users.create({
        name: "Land Supervisor",
        firstName: "Land",
        email: "land.sup@test.local",
        password: hash,
        role: "Supervisor",
        status: "active",
      } as any),
    )) as unknown as User;
    await ds.getRepository(Supervision).save({
      farmerId: farmer.id,
      supervisorId: supervisor.id,
      status: "accepted",
    } as any);

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
    // The reference dataset is not loaded on start in the test environment.
    await app.get(ReferenceService).ensureLoaded({ crops: [], calendars: [], costs: [] });

    const login = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: "land.farmer@test.local", password: PASSWORD })
      .expect(201);
    token = login.body.data.accessToken;
  });

  afterAll(async () => {
    await app?.close();
    await ds?.destroy();
  });

  it("reports the whole landholding as free before any crop", async () => {
    const response = await request(app.getHttpServer()).get("/api/crop-planning/land").set(auth()).expect(200);
    expect(body(response)).toMatchObject({ registered: { area: 9, unit: "Acres" }, allocated: 0, remaining: 9 });
  });

  it("answers in the unit the form works in", async () => {
    // 9 acres is about 3.64 hectares; the form for a hectare plot asks in hectares.
    const response = await request(app.getHttpServer()).get("/api/crop-planning/land?unit=Hectares").set(auth()).expect(200);
    expect(body(response).registered.unit).toBe("Hectares");
    expect(body(response).registered.area).toBeCloseTo(3.64, 2);
    expect(body(response).remaining).toBeCloseTo(3.64, 2);
  });

  it("allows crops up to the landholding and rejects the one that does not fit", async () => {
    await request(app.getHttpServer()).post("/api/crop-planning/plans").set(auth()).send(rice()).expect(201);
    await request(app.getHttpServer())
      .post("/api/crop-planning/plans")
      .set(auth())
      .send({ ...rice(), area: 3, sowingDate: nextMonthDay("03-10") })
      .expect(201);

    const land = await request(app.getHttpServer()).get("/api/crop-planning/land").set(auth()).expect(200);
    expect(body(land)).toMatchObject({ allocated: 7, remaining: 2 });

    const tooMuch = await request(app.getHttpServer())
      .post("/api/crop-planning/plans")
      .set(auth())
      .send({ ...rice(), area: 3 })
      .expect(400);
    expect(tooMuch.body.message).toMatch(/Your land is 9 Acres and only 2 Acres is still free/);
    expect(tooMuch.body.message).toMatch(/Reduce this crop to 2 Acres or less/);

    const fits = await request(app.getHttpServer())
      .post("/api/crop-planning/plans")
      .set(auth())
      .send({ ...rice(), area: 2 })
      .expect(201);
    expect(Number(body(fits).area)).toBe(2);
  });

  it("blocks every new crop once the landholding is fully allocated", async () => {
    // 4 + 3 + 2 acres are now allocated, so nothing is left.
    const before = await request(app.getHttpServer()).get("/api/crop-planning/land").set(auth()).expect(200);
    expect(body(before)).toMatchObject({ registered: { area: 9 }, allocated: 9, remaining: 0 });

    const blocked = await request(app.getHttpServer())
      .post("/api/crop-planning/assess")
      .set(auth())
      .send({ cropId: "rice", area: 0.5, budget: 1000 })
      .expect(400);
    expect(blocked.body.message).toMatch(/Your land is 9 Acres and only 0 Acres is still free/);
  });

  it("frees the land and the assessment reports it again when a plan is cancelled", async () => {
    const plans = await request(app.getHttpServer()).get("/api/crop-planning/plans").set(auth()).expect(200);
    const last = body(plans).at(-1);
    await request(app.getHttpServer())
      .post(`/api/crop-planning/plans/${last.id}/cancel`)
      .set(auth())
      .send({ reason: "Rotating this field to a different crop" })
      .expect(201);

    const after = await request(app.getHttpServer()).get("/api/crop-planning/land").set(auth()).expect(200);
    expect(body(after).remaining).toBe(Number(last.area));

    const assessment = await request(app.getHttpServer())
      .post("/api/crop-planning/assess")
      .set(auth())
      .send({ cropId: "rice", area: Number(last.area), budget: 1000 })
      .expect(201);
    expect(body(assessment).land).toMatchObject({ total: 9, remaining: Number(last.area) });
  });

  it("lets the plan being edited reuse its own land", async () => {
    const plans = await request(app.getHttpServer()).get("/api/crop-planning/plans").set(auth()).expect(200);
    const draft = body(plans).find((p: any) => p.status === "draft");
    const others = body(plans).filter((p: any) => p.status === "draft" && p.id !== draft.id);
    const otherArea = others.reduce((sum: number, p: any) => sum + Number(p.area), 0);
    const freeForDraft = 9 - otherArea;

    // Reading the land for this plan leaves its own area out, so the draft can reuse its land.
    const land = await request(app.getHttpServer())
      .get(`/api/crop-planning/land?planId=${draft.id}`)
      .set(auth())
      .expect(200);
    expect(body(land).remaining).toBe(freeForDraft);

    // Growing it to exactly what is free for it is allowed.
    const edited = await request(app.getHttpServer())
      .put(`/api/crop-planning/plans/${draft.id}`)
      .set(auth())
      .send({ area: freeForDraft })
      .expect(200);
    expect(Number(body(edited).area)).toBe(freeForDraft);

    // One acre past it is not.
    await request(app.getHttpServer())
      .put(`/api/crop-planning/plans/${draft.id}`)
      .set(auth())
      .send({ area: freeForDraft + 1 })
      .expect(400);
  });

  it("keeps the registered landholding when the profile is saved", async () => {
    // Saving the farm profile with a crops list must not rewrite the total land.
    const saved = await request(app.getHttpServer())
      .put(`/api/users/${farmer.id}/farmer-profile`)
      .set(auth())
      .send({ farmArea: 9, farmAreaUnit: "Acres", crops: [{ cropName: "Rice", area: 4 }] })
      .expect(200);
    const profile = body(saved).farmerProfile;
    expect(Number(profile.farmArea)).toBe(9);
    expect(profile.farmAreaUnit).toBe("Acres");
  });

  it("refuses a profile save that would drop the total land area", async () => {
    await ds.getRepository(User).update(farmer.id, { farmerProfile: { location: { state: "Tamil Nadu" } } } as any);
    const response = await request(app.getHttpServer())
      .put(`/api/users/${farmer.id}/farmer-profile`)
      .set(auth())
      .send({ soilType: "Red" });
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/total land area/);
  });
});
