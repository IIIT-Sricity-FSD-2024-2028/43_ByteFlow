import { ForbiddenException } from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { InspectionsService } from "./inspections.service";
import { InspectionsRepository } from "./inspections.repository";
import { Inspection } from "./entities/inspection.entity";
import { InspectionRequest } from "./entities/inspection-request.entity";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("InspectionsService visibility & attachments (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let repository: InspectionsRepository;
  let service: InspectionsService;
  const notifications = { createForUsers: jest.fn(async () => []) };
  let farmerA: User;
  let farmerB: User;
  let supervisor: User;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    repository = new InspectionsRepository(ds.getRepository(Inspection));
    service = new InspectionsService(repository, {
      notifyRole: jest.fn(),
    } as any, notifications as any);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    notifications.createForUsers.mockClear();
    farmerA = await users.save(
      users.create({
        name: "Farmer A",
        firstName: "A",
        email: "a@inspect.test",
        role: "Farmer" as any,
        status: "active",
      } as any) as unknown as User,
    );
    farmerB = await users.save(
      users.create({
        name: "Farmer B",
        firstName: "B",
        email: "b@inspect.test",
        role: "Farmer" as any,
        status: "active",
      } as any) as unknown as User,
    );
    supervisor = await users.save(
      users.create({
        name: "Supervisor",
        firstName: "Sup",
        email: "sup@inspect.test",
        role: "Supervisor" as any,
        status: "VERIFIED",
        isVerified: true,
      } as any) as unknown as User,
    );
  });

  it("lets the owning farmer list and read the report, and hides it from another farmer", async () => {
    const inspection = await service.create(
      {
        farmName: "Farm A",
        farmId: String(farmerA.id),
        inspectionDate: "2026-10-21",
        inspectorName: "Supervisor",
        score: 90,
        status: "completed" as any,
        complianceItems: ["water"],
        observations: "Healthy",
        recommendations: "Keep going",
        attachments: [
          {
            url: "/uploads/evidence.png",
            originalName: "evidence.png",
            mimetype: "image/png",
            size: 100,
            uploadedBy: supervisor.id,
            uploadedAt: new Date().toISOString(),
          },
        ],
      } as any,
      supervisor.id,
    );
    expect(inspection.farmerId).toBe(farmerA.id);
    expect(inspection.attachments?.length).toBe(1);

    const listA = await service.getAll(farmerA.id, UserRole.FARMER);
    expect(listA.map((i) => i.id)).toContain(inspection.id);

    const listB = await service.getAll(farmerB.id, UserRole.FARMER);
    expect(listB.map((i) => i.id)).not.toContain(inspection.id);

    await expect(
      service.getById(inspection.id, farmerB.id, UserRole.FARMER),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const own = await service.getById(
      inspection.id,
      farmerA.id,
      UserRole.FARMER,
    );
    expect(own.id).toBe(inspection.id);
    expect(own.score).toBe(90);
  });

  it("asks both the farmer and the supervisor to rate after a requested inspection completes", async () => {
    const requests = ds.getRepository(InspectionRequest);
    const request = await requests.save(
      requests.create({
        farmerId: farmerA.id,
        farmerName: "Farmer A",
        supervisorId: supervisor.id,
        requestType: "inspection",
        status: "accepted",
      } as any) as unknown as InspectionRequest,
    );

    const inspection = await service.create(
      {
        inspectionRequestId: request.id,
        farmName: "Farm A",
        inspectionDate: "2026-11-02",
        inspectorName: "Supervisor",
        score: 88,
        status: "completed" as any,
      } as any,
      supervisor.id,
    );

    expect(inspection.inspectionRequestId).toBe(request.id);
    const payloads = notifications.createForUsers.mock.calls.map(
      (call: any[]) => call[1],
    );
    expect(
      payloads.some(
        (payload: any) =>
          payload?.type === "rating_request" &&
          String(payload.link).startsWith("/farmer/ratings") &&
          String(payload.link).includes(`inspection=${request.id}`),
      ),
    ).toBe(true);
    expect(
      payloads.some(
        (payload: any) =>
          payload?.type === "rating_request" &&
          String(payload.link).startsWith("/supervisor/ratings") &&
          String(payload.link).includes(`inspection=${request.id}`),
      ),
    ).toBe(true);
  });
});
