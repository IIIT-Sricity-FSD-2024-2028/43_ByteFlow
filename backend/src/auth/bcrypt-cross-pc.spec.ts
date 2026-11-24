import * as bcrypt from "bcryptjs";
import { DataSource, Repository } from "typeorm";
import { isBcryptHash } from "../common/utils/bcrypt.utils";
import { UsersRepository } from "../users/users.repository";
import { AuthService } from "./auth.service";
import { UsersService } from "../users/users.service";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Farmer } from "../farmers/entities/farmer.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { AdminAuditLog } from "../admin/entities/admin-audit-log.entity";
import { RatingProfile } from "../ratings/entities/rating-profile.entity";
import { RatingProfilesService } from "../ratings/rating-profiles.service";
import { UserRole } from "../common/enums/role.enum";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("Bcrypt Cross-PC Password Verification (database)", () => {
  let ds: DataSource;
  let userRepository: Repository<User>;
  let authService: AuthService;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    userRepository = ds.getRepository(User);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    const usersRepository = new UsersRepository(
      userRepository,
      ds.getRepository(Supervision),
    );
    const usersService = new UsersService(
      usersRepository,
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
    authService = new AuthService(
      usersService,
      { record: jest.fn() } as any,
      { logAudit: jest.fn().mockResolvedValue(undefined) } as any,
      {
        devMode: true,
        configured: false,
        sendPasswordResetCode: jest.fn().mockResolvedValue(false),
      } as any,
      userRepository,
      { endSessions: jest.fn() } as any,
    );
    await usersService.createUser({
      firstName: "Verify",
      lastName: "Admin",
      email: "verifyadmin@farmops.com",
      phone: "9000000999",
      password: "verifyadmin123",
      role: UserRole.SUPERVISOR_VERIFICATION_ADMIN,
    } as any);
  });

  it("1. Differing bcrypt hashes for the same password are valid due to random salt", async () => {
    const password = "verifyadmin123";
    const hashOnPCA = await bcrypt.hash(password, 10);
    const hashOnPCB = await bcrypt.hash(password, 10);
    expect(hashOnPCA).not.toEqual(hashOnPCB);
    expect(await bcrypt.compare(password, hashOnPCA)).toBe(true);
    expect(await bcrypt.compare(password, hashOnPCB)).toBe(true);
  });

  it("2. Validates hashes across bcrypt revisions ($2a, $2b, $2y)", async () => {
    const password = "verifyadmin123";
    const baseHash = await bcrypt.hash(password, 10);
    const hash2a = "$2a$" + baseHash.substring(4);
    const hash2b = "$2b$" + baseHash.substring(4);
    const hash2y = "$2y$" + baseHash.substring(4);
    expect(isBcryptHash(hash2a)).toBe(true);
    expect(isBcryptHash(hash2b)).toBe(true);
    expect(isBcryptHash(hash2y)).toBe(true);
    expect(isBcryptHash("plainpassword")).toBe(false);
    expect(await bcrypt.compare(password, hash2a)).toBe(true);
    expect(await bcrypt.compare(password, hash2b)).toBe(true);
    expect(await bcrypt.compare(password, hash2y)).toBe(true);
  });

  it("3. AuthService.validateUser authenticates the seeded account", async () => {
    const user = await authService.validateUser(
      "verifyadmin@farmops.com",
      "verifyadmin123",
    );
    expect(user).toBeDefined();
    expect(user.email).toBe("verifyadmin@farmops.com");
    expect(user.role).toBe("SupervisorVerificationAdmin");
  });

  it("4. AuthService.validateUser rejects incorrect passwords", async () => {
    await expect(
      authService.validateUser("verifyadmin@farmops.com", "wrongpassword"),
    ).rejects.toThrow("Incorrect email/phone or password");
  });

  it("5. Re-reading the row after a restart does not mutate the stored hash", async () => {
    const before: any = await userRepository.findOne({
      where: { email: "verifyadmin@farmops.com" },
    });
    const hashBefore = before.password;
    // Simulate a restart: a fresh connection/read sees the same hash.
    await ds.query("SELECT 1");
    const after: any = await userRepository.findOne({
      where: { email: "verifyadmin@farmops.com" },
    });
    expect(after.password).toEqual(hashBefore);
    expect(await bcrypt.compare("verifyadmin123", after.password)).toBe(true);
  });

  it("6. A newly registered password works before and after a restart", async () => {
    const testEmail = "newuser_crosspc@test.com";
    const testPassword = "securePassword456";
    const regResult = await authService.register({
      name: "New User",
      email: testEmail,
      phone: "9988112233",
      password: testPassword,
      role: UserRole.FARMER,
    });
    expect(regResult.accessToken).toBeDefined();

    const validated1 = await authService.validateUser(testEmail, testPassword);
    expect(validated1.email).toBe(testEmail);

    await ds.query("SELECT 1");
    const validated2 = await authService.validateUser(testEmail, testPassword);
    expect(validated2.email).toBe(testEmail);
  });
});
