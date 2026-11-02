import { ForbiddenException } from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { InspectionsService } from "./inspections.service";
import { InspectionsRepository } from "./inspections.repository";
import { Inspection } from "./entities/inspection.entity";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("InspectionsService visibility & attachments (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let repository: InspectionsRepository;
  let service: InspectionsService;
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
    } as any, {
      createForUsers: jest.fn(async () => []),
    } as any);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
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
});
