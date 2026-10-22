import { BadRequestException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";

jest.mock("../common/data-store", () => {
  const store: any = { users: [], idCounters: {} };
  return {
    inMemoryStore: store,
    saveStore: jest.fn(async () => undefined),
  };
});

import { inMemoryStore, saveStore } from "../common/data-store";
import { AuthService } from "./auth.service";

describe("AuthService — password reset & change (Features 1 & 2)", () => {
  const oldHash = bcrypt.hashSync("oldpassword1", 4);
  let service: AuthService;
  let mail: any;

  const makeUser = () => ({
    id: 501,
    name: "Test Farmer",
    email: "reset.farmer@example.test",
    phone: "9000000501",
    role: "Farmer",
    password: oldHash,
    tokenVersion: 1,
  });

  const stored = () => (inMemoryStore as any).users[0];

  beforeEach(() => {
    (inMemoryStore as any).users = [makeUser()];
    (saveStore as jest.Mock).mockClear();
    mail = {
      devMode: true,
      configured: false,
      sendPasswordResetCode: jest.fn(async () => false),
    };
    const usersService = {
      getAllUsers: jest.fn(async () => (inMemoryStore as any).users),
      getUserById: jest.fn(async (id: number) =>
        (inMemoryStore as any).users.find((u: any) => Number(u.id) === Number(id)),
      ),
    };
    service = new AuthService(
      usersService as any,
      { record: jest.fn() } as any,
      { logAudit: jest.fn() } as any,
      mail as any,
    );
  });

  describe("forgotPassword", () => {
    it("stores only a hash of a 6-digit CSPRNG code and returns a dev code when SMTP is unavailable", async () => {
      const result = await service.forgotPassword("reset.farmer@example.test");

      expect(result.message).toMatch(/If an account exists/);
      expect(result.delivery).toBe("dev-mode");
      expect(result.devCode).toMatch(/^[0-9]{6}$/);

      expect(stored().resetTokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(stored().resetTokenHash).not.toContain(result.devCode);
      expect(stored().resetToken).toBeNull();
      expect(new Date(stored().resetExpiry).getTime()).toBeGreaterThan(Date.now());
      expect(stored().resetAttempts).toBe(0);
    });

    it("in dev mode, tells an unknown account apart instead of showing a code that can never work", async () => {
      const unknown = await service.forgotPassword("nobody@example.test", "Worker");

      expect(unknown.delivery).toBe("not-found");
      expect(unknown.devCode).toBeUndefined();
      expect(unknown.message).toContain("No Worker account");
      expect((inMemoryStore as any).users).toHaveLength(1);
    });

    it("outside dev mode, is enumeration-safe: unknown accounts get the same message and response shape", async () => {
      mail.devMode = false;
      const known = await service.forgotPassword("reset.farmer@example.test");
      const unknown = await service.forgotPassword("nobody@example.test");

      expect(unknown.message).toBe(known.message);
      expect(unknown.delivery).toBe(known.delivery);
      expect(unknown.devCode).toBeUndefined();
      expect((inMemoryStore as any).users).toHaveLength(1);
    });

    it("reports email delivery and hides the code when SMTP accepted the message", async () => {
      mail.sendPasswordResetCode.mockResolvedValueOnce(true);
      const result = await service.forgotPassword("9000000501");

      expect(result.delivery).toBe("email");
      expect(result.devCode).toBeUndefined();
    });

    it("throttles rapid repeat requests for the same account", async () => {
      await service.forgotPassword("reset.farmer@example.test");
      const second = await service.forgotPassword("reset.farmer@example.test");
      expect(second.delivery).toBe("throttled");
    });
  });

  describe("resetPassword", () => {
    const requestCode = async () =>
      (await service.forgotPassword("reset.farmer@example.test")).devCode;

    it("resets the password, clears the code and bumps tokenVersion", async () => {
      const code = await requestCode();
      const result = await service.resetPassword(
        "reset.farmer@example.test",
        code,
        "brandnew123",
      );

      expect(result.message).toMatch(/reset successfully/i);
      expect(await bcrypt.compare("brandnew123", stored().password)).toBe(true);
      expect(await bcrypt.compare("oldpassword1", stored().password)).toBe(false);
      expect(stored().resetTokenHash).toBeNull();
      expect(stored().resetExpiry).toBeNull();
      expect(stored().tokenVersion).toBe(2);
    });

    it("rejects a reused code", async () => {
      const code = await requestCode();
      await service.resetPassword("reset.farmer@example.test", code, "brandnew123");
      await expect(
        service.resetPassword("reset.farmer@example.test", code, "another123"),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it("rejects a wrong code, counts the attempt, and locks after five", async () => {
      await requestCode();
      await expect(
        service.resetPassword("reset.farmer@example.test", "000000", "brandnew123"),
      ).rejects.toThrow(/Invalid or expired reset code/);
      expect(stored().resetAttempts).toBe(1);

      stored().resetAttempts = 5;
      await expect(
        service.resetPassword("reset.farmer@example.test", "000000", "brandnew123"),
      ).rejects.toThrow(/Too many incorrect attempts/);
    });

    it("rejects an expired code", async () => {
      const code = await requestCode();
      stored().resetExpiry = new Date(Date.now() - 1000).toISOString();
      await expect(
        service.resetPassword("reset.farmer@example.test", code, "brandnew123"),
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
        service.resetPassword("reset.farmer@example.test", code, "short"),
      ).rejects.toThrow(/at least 8 characters/);
      await expect(
        service.resetPassword("reset.farmer@example.test", code, "onlyletters"),
      ).rejects.toThrow(/letter and one number/);
      expect(stored().password).toBe(oldHash);
      expect(stored().resetTokenHash).toBeTruthy();
    });
  });

  describe("changePassword", () => {
    it("changes the password for the signed-in user and revokes old tokens", async () => {
      const result = await service.changePassword(501, "oldpassword1", "changed123");
      expect(result.message).toMatch(/updated/i);
      expect(await bcrypt.compare("changed123", stored().password)).toBe(true);
      expect(stored().tokenVersion).toBe(2);
    });

    it("rejects a wrong current password without changing anything", async () => {
      await expect(
        service.changePassword(501, "wrongpassword1", "changed123"),
      ).rejects.toThrow(/Current password is incorrect/);
      expect(stored().password).toBe(oldHash);
    });

    it("rejects reusing the same password and weak passwords", async () => {
      await expect(
        service.changePassword(501, "oldpassword1", "oldpassword1"),
      ).rejects.toThrow(/different/);
      await expect(
        service.changePassword(501, "oldpassword1", "weakpass"),
      ).rejects.toThrow(/at least 8 characters|letter and one number/);
    });

    it("rejects unknown users", async () => {
      await expect(
        service.changePassword(9999, "oldpassword1", "changed123"),
      ).rejects.toThrow(/User not found/);
    });
  });
});
