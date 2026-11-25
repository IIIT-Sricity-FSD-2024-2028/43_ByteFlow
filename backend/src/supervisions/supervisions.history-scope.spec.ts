import { SupervisionsService } from "./supervisions.service";

/**
 * Regression: `GET /supervisions/farmer/:farmerId` used to return every
 * supervisor's request for that farmer to any supervisor. The history carries
 * the plan, its price and the farmer's soil/irrigation profile, so the read is
 * now scoped to the caller's own relationship.
 */
describe("SupervisionsService — farmer history scoping", () => {
  const repository: any = { find: jest.fn() };
  const users: any = { findOne: jest.fn(), find: jest.fn() };
  const verifications: any = { findOne: jest.fn() };
  const plans: any = { resolvePlan: jest.fn(), getSupervisorCapacity: jest.fn() };
  const farmLocations: any = { getCoordinates: jest.fn() };
  let service: SupervisionsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SupervisionsService(
      repository,
      users,
      verifications,
      plans,
      farmLocations,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  it("scopes the query to the calling supervisor", async () => {
    repository.find.mockResolvedValue([]);

    await service.getFarmerSupervisions(42, 9);

    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { farmerId: 42, supervisorId: 9 } }),
    );
  });

  it("keeps the unscoped read for farmers and administrators", async () => {
    repository.find.mockResolvedValue([]);

    await service.getFarmerSupervisions(42);

    expect(repository.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { farmerId: 42 } }),
    );
  });
});
