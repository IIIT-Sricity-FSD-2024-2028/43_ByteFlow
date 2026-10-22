import * as bcrypt from "bcryptjs";
import { isBcryptHash } from "../common/utils/bcrypt.utils";
import { inMemoryStore, initStore, getSeedData } from "../common/data-store";
import { UsersRepository } from "../users/users.repository";
import { AuthService } from "./auth.service";
import { UsersService } from "../users/users.service";
import { UserRole } from "../common/enums/role.enum";

describe("Bcrypt Cross-PC Password Verification & Hash Inconsistency", () => {
  let authService: AuthService;
  let usersService: UsersService;
  let usersRepository: UsersRepository;

  beforeAll(async () => {
    await initStore();
    usersRepository = new UsersRepository();
    const mockBroadcast: any = { broadcastUserChange: jest.fn() };
    const mockCrops: any = {};
    const mockTasks: any = {};
    const mockIssues: any = {};
    const mockInspections: any = {};
    usersService = new UsersService(
      usersRepository,
      mockBroadcast,
      mockCrops,
      mockTasks,
      mockIssues,
      mockInspections,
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
    );
  });

  it("1. Differing bcrypt hashes for the same password are valid and normal due to random salt", async () => {
    const password = "verifyadmin123";
    // Simulate hash generated on PC A
    const hashOnPCA = await bcrypt.hash(password, 10);
    // Simulate hash generated on PC B
    const hashOnPCB = await bcrypt.hash(password, 10);

    // Hashes MUST be different because of random salt
    expect(hashOnPCA).not.toEqual(hashOnPCB);

    // Both hashes MUST independently validate the same plaintext password
    expect(await bcrypt.compare(password, hashOnPCA)).toBe(true);
    expect(await bcrypt.compare(password, hashOnPCB)).toBe(true);
  });

  it("2. Validates hashes across different bcrypt revisions ($2a, $2b, $2y)", async () => {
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

  it("3. AuthService.validateUser successfully authenticates with demo password verifyadmin123", async () => {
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

  it("5. Restart/initStore does not mutate or re-hash existing password hashes", async () => {
    const userBefore = inMemoryStore.users.find(
      (u: any) => u.email === "verifyadmin@farmops.com",
    );
    expect(userBefore).toBeDefined();
    const hashBefore = userBefore.password;

    // Simulate backend restart / store re-init
    await initStore();

    const userAfter = inMemoryStore.users.find(
      (u: any) => u.email === "verifyadmin@farmops.com",
    );
    expect(userAfter.password).toEqual(hashBefore);
    expect(await bcrypt.compare("verifyadmin123", userAfter.password)).toBe(
      true,
    );
  });

  it("6. Newly registered user password works before and after backend restart", async () => {
    const testEmail = "newuser_crosspc@test.com";
    const testPassword = "securePassword456";

    const testPhone = "9988112233";
    // Clean up if already exists
    inMemoryStore.users = inMemoryStore.users.filter(
      (u: any) => u.email !== testEmail && u.phone !== testPhone,
    );

    const regResult = await authService.register({
      name: "New User",
      email: testEmail,
      phone: testPhone,
      password: testPassword,
      role: UserRole.FARMER,
    });
    expect(regResult.accessToken).toBeDefined();

    // Verify login right after registration
    const validated1 = await authService.validateUser(testEmail, testPassword);
    expect(validated1.email).toBe(testEmail);

    // Simulate restart
    await initStore();

    // Verify login after restart
    const validated2 = await authService.validateUser(testEmail, testPassword);
    expect(validated2.email).toBe(testEmail);
  });
});
