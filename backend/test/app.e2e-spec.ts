import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { DataSource } from "typeorm";
import { AppModule } from "../src/app.module";
import { User } from "../src/users/entities/user.entity";
import * as bcrypt from "bcryptjs";
import { createTestDataSource, resetTestDatabase } from "../src/testing/test-db";

describe("ByteFlow API smoke (e2e, database)", () => {
  let app: INestApplication;
  let ds: DataSource;
  let token: string;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    await resetTestDatabase(ds);
    const users = ds.getRepository(User);
    await users.save(
      users.create({
        name: "E2E Admin",
        firstName: "E2E",
        email: "e2e.admin@byteflow.test",
        phone: "9000000001",
        password: await bcrypt.hash("E2ePassword123", 10),
        role: "Superuser" as any,
        status: "active",
      } as any) as unknown as User,
    );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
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
  });

  afterAll(async () => {
    await app?.close();
    await ds?.destroy();
  });

  it("logs in through the real auth pipeline", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: "e2e.admin@byteflow.test", password: "E2ePassword123" })
      .expect(201);
    expect(response.body.success).toBe(true);
    token = response.body.data.accessToken;
    expect(token).toBeTruthy();
    expect(response.body.data.user.role).toBe("Superuser");
  });

  it("serves an authenticated database-backed list", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/users")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.data)).toBe(true);
    expect(response.body.data.length).toBeGreaterThan(0);
    expect(response.body.data[0]).not.toHaveProperty("password");
  });

  it("reports database health", async () => {
    const response = await request(app.getHttpServer())
      .get("/api/technical-admin/health")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(response.body.data.database.status).toBe("healthy");
    expect(response.body.data.database.migrations).toBeGreaterThanOrEqual(3);
  });

  it("rejects a bad password without leaking internals", async () => {
    const response = await request(app.getHttpServer())
      .post("/api/auth/login")
      .send({ email: "e2e.admin@byteflow.test", password: "wrong-password" })
      .expect(401);
    expect(response.body.success).toBe(false);
  });
});
