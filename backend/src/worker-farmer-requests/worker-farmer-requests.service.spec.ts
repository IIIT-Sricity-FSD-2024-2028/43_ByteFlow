import { BadRequestException } from "@nestjs/common";
import { DataSource, Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { WorkerFarmerRequest } from "./entities/worker-farmer-request.entity";
import { WorkerFarmerRequestsService } from "./worker-farmer-requests.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("WorkerFarmerRequestsService multi-farmer links (database)", () => {
  let ds: DataSource;
  let users: Repository<User>;
  let requests: Repository<WorkerFarmerRequest>;
  let service: WorkerFarmerRequestsService;
  let farmerA: User;
  let farmerB: User;
  let worker: User;

  const makeUser = (role: string, email: string) =>
    users.save(
      users.create({
        name: `${role} ${email}`,
        email,
        role: role as any,
        status: "active",
      } as any) as unknown as User,
    );

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    requests = ds.getRepository(WorkerFarmerRequest);
    service = new WorkerFarmerRequestsService(
      {
        broadcastWorkerFarmerRequestChange: jest.fn(),
        broadcastUserChange: jest.fn(),
      } as any,
      requests,
      users,
      ds,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    farmerA = await makeUser("Farmer", "a@test.local");
    farmerB = await makeUser("Farmer", "b@test.local");
    worker = await makeUser("Worker", "w@test.local");
  });

  async function join(farmer: User) {
    const request = await service.workerRequestsToFarmer(worker.id, {
      farmerId: farmer.id,
    });
    return service.farmerRespondToRequest(request.id, farmer.id, {
      status: "accepted",
    } as any);
  }

  it("lets a worker join more than one farmer", async () => {
    await join(farmerA);
    await join(farmerB);

    const accepted = await requests.find({
      where: { workerId: worker.id, status: "accepted" },
    });
    expect(accepted).toHaveLength(2);

    const stored = await users.findOneByOrFail({ id: worker.id });
    // The first farmer stays the primary assignment.
    expect(Number(stored.assignedFarmerId)).toBe(farmerA.id);

    await expect(
      service.workerRequestsToFarmer(worker.id, { farmerId: farmerA.id }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("leaving one farmer keeps the other link and promotes it", async () => {
    await join(farmerA);
    await join(farmerB);

    await service.leaveFarmer(worker.id, farmerA.id);

    expect(await users.findOneByOrFail({ id: worker.id })).toMatchObject({
      assignedFarmerId: farmerB.id,
    });
    const ended = await requests.findOneByOrFail({
      workerId: worker.id,
      farmerId: farmerA.id,
    });
    expect(ended.status).toBe("ended");

    await service.leaveFarmer(worker.id, farmerB.id);
    expect(await users.findOneByOrFail({ id: worker.id })).toMatchObject({
      assignedFarmerId: null,
    });
    await expect(
      service.leaveFarmer(worker.id, farmerB.id),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
