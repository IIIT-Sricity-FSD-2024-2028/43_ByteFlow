import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";

/**
 * Regression cover for two data-exposure defects found in the supervisor
 * dashboard queries:
 *
 *  1. GET /users/farmers/overview with no ?supervisorId fell through to
 *     findByRole(FARMER) — every farmer in the system, with their crop, task
 *     and issue statistics.
 *  2. Both /users/farmers/overview?supervisorId=X and
 *     /users/supervisor/:id/farmers accepted any id, so any authenticated
 *     supervisor could read another supervisor's farmer list (names, emails,
 *     phones, farm details).
 *
 * The controller is constructed with a stubbed UsersService: what is under
 * test is the authorization decision, not the query.
 */
describe("UsersController — farmer list authorization", () => {
  const usersService = {
    getFarmersOverviewForSupervisor: jest.fn(),
    getFarmersBySupervisor: jest.fn(),
  };
  const moduleRef = {} as any;
  let controller: UsersController;

  const asSupervisor = (id: number) => ({ user: { id, role: "Supervisor" } });

  beforeEach(() => {
    jest.clearAllMocks();
    usersService.getFarmersOverviewForSupervisor.mockResolvedValue({
      farmers: [],
      totalFarmers: 0,
    });
    usersService.getFarmersBySupervisor.mockResolvedValue([]);
    controller = new UsersController(
      usersService as unknown as UsersService,
      moduleRef,
    );
  });

  describe("GET /users/farmers/overview", () => {
    it("defaults to the caller's own id when no supervisorId is given", async () => {
      await controller.getFarmersOverview(asSupervisor(42), undefined as any);
      expect(
        usersService.getFarmersOverviewForSupervisor,
      ).toHaveBeenCalledWith(42);
    });

    it("accepts an explicit id that matches the caller", async () => {
      await controller.getFarmersOverview(asSupervisor(42), "42");
      expect(
        usersService.getFarmersOverviewForSupervisor,
      ).toHaveBeenCalledWith(42);
    });

    it("refuses another supervisor's id", async () => {
      await expect(
        controller.getFarmersOverview(asSupervisor(42), "7"),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        usersService.getFarmersOverviewForSupervisor,
      ).not.toHaveBeenCalled();
    });

    it("never reaches the service with an undefined id", async () => {
      await controller.getFarmersOverview(asSupervisor(42), undefined as any);
      const [arg] = usersService.getFarmersOverviewForSupervisor.mock.calls[0];
      expect(arg).toBe(42);
    });

    it("rejects a non-numeric id", async () => {
      await expect(
        controller.getFarmersOverview(asSupervisor(42), "abc"),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe("GET /users/supervisor/:id/farmers", () => {
    it("returns the caller's own farmers", async () => {
      await controller.getFarmersBySupervisor(asSupervisor(42), "42");
      expect(usersService.getFarmersBySupervisor).toHaveBeenCalledWith(42);
    });

    it("refuses another supervisor's farmer list", async () => {
      await expect(
        controller.getFarmersBySupervisor(asSupervisor(42), "7"),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(usersService.getFarmersBySupervisor).not.toHaveBeenCalled();
    });

    it("rejects an invalid id rather than coercing it", async () => {
      await expect(
        controller.getFarmersBySupervisor(asSupervisor(42), "0"),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        controller.getFarmersBySupervisor(asSupervisor(42), "-3"),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        controller.getFarmersBySupervisor(asSupervisor(42), "nope"),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(usersService.getFarmersBySupervisor).not.toHaveBeenCalled();
    });
  });
});

describe("UsersService.getFarmersOverviewForSupervisor — no global fallback", () => {
  it("throws when called without a supervisor id", async () => {
    // A bare object is enough: the guard runs before any repository access.
    const { UsersService: Service } = require("./users.service");
    const service: any = Object.create(Service.prototype);
    service.usersRepository = {
      findBySupervisor: jest.fn(),
      findByRole: jest.fn(),
    };

    await expect(
      service.getFarmersOverviewForSupervisor(undefined),
    ).rejects.toBeInstanceOf(BadRequestException);
    // Critically: it must not fall back to listing every farmer.
    expect(service.usersRepository.findByRole).not.toHaveBeenCalled();
  });
});
