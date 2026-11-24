import { BadRequestException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { DataSource, Repository } from "typeorm";
import { AuthService } from "./auth.service";
import { UsersService } from "../users/users.service";
import { UsersRepository } from "../users/users.repository";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Farmer } from "../farmers/entities/farmer.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { AdminAuditLog } from "../admin/entities/admin-audit-log.entity";
import { RatingProfile } from "../ratings/entities/rating-profile.entity";
import { RatingProfilesService } from "../ratings/rating-profiles.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("AuthService — password reset & change (Features 1 & 2, database)", () => {
  let ds: DataSource;
  let usersRepo: UsersRepository;
  let userRepository: Repository<User>;
  let service: AuthService;
  let mail: any;
  let userId: number;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    userRepository = ds.getRepository(User);
    usersRepo = new UsersRepository(
      userRepository,
      ds.getRepository(Supervision),
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    mail = {
      devMode: true,
      configured: false,
      sendPasswordResetCode: jest.fn(async () => false),
      printCodeInTerminal: jest.fn(),
    };
    const usersService = new UsersService(
      usersRepo,
      { broadcastUserChange: jest.fn() } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      ds.getRepository(Farmer),
      ds.getRepository(Supervision),
      ds.getRepository(WorkerFarmerRequest),
      ds.getRepository(AdminAuditLog),
      ds,
      { createForUsers: jest.fn(async () => []) } as any,
      new RatingProfilesService(
        ds.getRepository(RatingProfile),
        userRepository,
      ),
    );
    service = new AuthService(
      usersService,
      { record: jest.fn() } as any,
      { logAudit: jest.fn().mockResolvedValue(undefined) } as any,
      mail as any,
      userRepository,
      { endSessions: jest.fn() } as any,
    );
    const created = await usersRepo.create({
      firstName: "Test",
      lastName: "Farmer",
      email: "reset.farmer@example.test",
      phone: "9000000501",
      password: "oldpassword1",
      role: "Farmer" as any,
    } as any);
    userId = Number((created as any).id);
  });

  const stored = async () => usersRepo.findRawById(userId);

  describe("forgotPassword", () => {
    it("stores only a hash of a 6-digit CSPRNG code and prints it only in the server terminal without SMTP", async () => {
      const result = await service.forgotPassword("reset.farmer@example.test");
      expect(result.message).toMatch(/If an account exists/);
      expect(result.delivery).toBe("console");
      const code = mail.printCodeInTerminal.mock.calls[0][1];
      expect(code).toMatch(/^[0-9]{6}$/);
      expect(JSON.stringify(result)).not.toContain(code);

      const row: any = await stored();
      expect(row.resetTokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(row.resetTokenHash).not.toContain(code);
      expect(row.resetToken).toBeNull();
      expect(new Date(row.resetExpiry).getTime()).toBeGreaterThan(Date.now());
      expect(row.resetAttempts).toBe(0);
    });

    it.each([true, false])("gives known and unknown accounts the same response (dev=%s)", async (dev) => {
      mail.devMode = dev;
      const known = await service.forgotPassword("reset.farmer@example.test");
      const unknown = await service.forgotPassword("nobody@example.test");
      expect(unknown).toEqual(known);
      expect(await userRepository.count()).toBe(1);
    });

    it("reports email delivery and hides the code when SMTP accepted the message", async () => {
      mail.sendPasswordResetCode.mockResolvedValueOnce(true);
      mail.configured = true;
      const result = await service.forgotPassword("+9000 000-501");
      expect(result.delivery).toBe("email");
      expect(mail.printCodeInTerminal).not.toHaveBeenCalled();
    });

    it("throttles rapid repeat requests for the same account", async () => {
      await service.forgotPassword("reset.farmer@example.test");
      await service.forgotPassword("reset.farmer@example.test");
      expect(mail.sendPasswordResetCode).toHaveBeenCalledTimes(1);
    });

    it("does not let parallel guesses pass the five-attempt limit", async () => {
      await service.forgotPassword("reset.farmer@example.test");
      const real = mail.printCodeInTerminal.mock.calls[0][1];
      const wrong = real === "111111" ? "222222" : "111111";
      const results = await Promise.allSettled(
        Array.from({ length: 12 }, () =>
          service.resetPassword("reset.farmer@example.test", wrong, "brandnew123"),
        ),
      );
      const compared = results.filter((r: any) => /Invalid/.test(r.reason?.message));
      expect(compared).toHaveLength(5);
    });
  });

  describe("resetPassword", () => {
    const requestCode = async (): Promise<string> => {
      await service.forgotPassword("reset.farmer@example.test");
      return mail.printCodeInTerminal.mock.calls.at(-1)[1];
    };

    it("resets the password, clears the code and bumps tokenVersion", async () => {
      const code = await requestCode();
      const result = await service.resetPassword(
        "reset.farmer@example.test",
        code!,
        "brandnew123",
      );
      expect(result.message).toMatch(/reset successfully/i);
      const row: any = await stored();
      expect(await bcrypt.compare("brandnew123", row.password)).toBe(true);
      expect(await bcrypt.compare("oldpassword1", row.password)).toBe(false);
      expect(row.resetTokenHash).toBeNull();
      expect(row.resetExpiry).toBeNull();
      expect(row.tokenVersion).toBe(2);
    });

    it("rejects a reused code", async () => {
      const code = await requestCode();
      await service.resetPassword("reset.farmer@example.test", code!, "brandnew123");
      await expect(
        service.resetPassword("reset.farmer@example.test", code!, "another123"),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("rejects a wrong code, counts the attempt, and locks after five", async () => {
      await requestCode();
      await expect(
        service.resetPassword("reset.farmer@example.test", "000000", "brandnew123"),
      ).rejects.toThrow(/Invalid or expired reset code/);
      let row: any = await stored();
      expect(row.resetAttempts).toBe(1);

      row.resetAttempts = 5;
      await userRepository.save(row);
      await expect(
        service.resetPassword("reset.farmer@example.test", "000000", "brandnew123"),
      ).rejects.toThrow(/Too many incorrect attempts/);
    });

    it("rejects an expired code", async () => {
      const code = await requestCode();
      const row: any = await stored();
      row.resetExpiry = new Date(Date.now() - 1000);
      await userRepository.save(row);
      await expect(
        service.resetPassword("reset.farmer@example.test", code!, "brandnew123"),
      ).rejects.toThrow(/expired/i);
    });

    it("returns one generic error for unknown accounts (no enumeration)", async () => {
      await expect(
        service.resetPassword("ghost@example.test", "123456", "brandnew123"),
      ).rejects.toThrow(/Invalid or expired reset code/);
    });

    it("enforces the password policy before touching the account", async () => {
      const code = await requestCode();
      await expect(
        service.resetPassword("reset.farmer@example.test", code!, "short"),
      ).rejects.toThrow(/at least 8 characters/);
      await expect(
        service.resetPassword("reset.farmer@example.test", code!, "onlyletters"),
      ).rejects.toThrow(/letter and one number/);
      const row: any = await stored();
      expect(await bcrypt.compare("oldpassword1", row.password)).toBe(true);
      expect(row.resetTokenHash).toBeTruthy();
    });
  });

  describe("changePassword", () => {
    it("changes the password for the signed-in user and revokes old tokens", async () => {
      const result = await service.changePassword(userId, "oldpassword1", "changed123");
      expect(result.message).toMatch(/updated/i);
      const row: any = await stored();
      expect(await bcrypt.compare("changed123", row.password)).toBe(true);
      expect(row.tokenVersion).toBe(2);
    });

    it("rejects a wrong current password without changing anything", async () => {
      await expect(
        service.changePassword(userId, "wrongpassword1", "changed123"),
      ).rejects.toThrow(/Current password is incorrect/);
      const row: any = await stored();
      expect(await bcrypt.compare("oldpassword1", row.password)).toBe(true);
    });

    it("rejects reusing the same password and weak passwords", async () => {
      await expect(
        service.changePassword(userId, "oldpassword1", "oldpassword1"),
      ).rejects.toThrow(/different/);
      await expect(
        service.changePassword(userId, "oldpassword1", "weakpass"),
      ).rejects.toThrow(/at least 8 characters|letter and one number/);
    });

    it("rejects unknown users", async () => {
      await expect(
        service.changePassword(9999, "oldpassword1", "changed123"),
      ).rejects.toThrow(/User not found/);
    });
  });
});
