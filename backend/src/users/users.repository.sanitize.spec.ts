import { DataSource, Repository } from "typeorm";
import { UsersRepository } from "./users.repository";
import { User } from "./entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { UserRole } from "../common/enums/role.enum";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("UsersRepository — sanitize (database)", () => {
  let ds: DataSource;
  let repository: UsersRepository;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    repository = new UsersRepository(
      ds.getRepository(User),
      ds.getRepository(Supervision),
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  let counter = 0;
  const unique = () => `${Date.now()}-${++counter}`;

  it("Test 1 — normal password is stripped from the response", async () => {
    const suffix = unique();
    const user = await repository.create({
      firstName: "Test",
      lastName: "User1",
      email: `test1-${suffix}@example.com`,
      phone: `900${suffix}`.slice(0, 15),
      password: "secret123",
      role: "Worker" as any,
    } as any);

    expect(user).not.toHaveProperty("password");
    expect(user).not.toHaveProperty("generatedPassword");
  });

  it("Test 2 — auto-generated password is returned but not persisted", async () => {
    const suffix = unique();
    const user = await repository.create({
      firstName: "Test",
      lastName: "User2",
      email: `test2-${suffix}@example.com`,
      phone: `901${suffix}`.slice(0, 15),
      role: "Worker" as any,
    } as any);

    expect(user).toHaveProperty("generatedPassword");
    expect(user).not.toHaveProperty("password");
    const raw = await repository.findRawById(Number((user as any).id));
    expect((raw as any).password).toMatch(/^\$2[aby]\$/);
  });

  it("Test 3 — external reads are sanitized", async () => {
    const suffix = unique();
    const created = await repository.create({
      firstName: "Test",
      lastName: "User3",
      email: `test3-${suffix}@example.com`,
      phone: `902${suffix}`.slice(0, 15),
      password: "mypassword",
      role: "Farmer" as any,
    } as any);

    const byId = await repository.findById(Number((created as any).id));
    expect(byId).not.toHaveProperty("password");
    expect(byId).not.toHaveProperty("generatedPassword");

    const all = await repository.findAll(undefined, UserRole.SUPERUSER);
    const found = all.find((u: any) => u.id === (created as any).id);
    expect(found).toBeDefined();
    expect(found).not.toHaveProperty("password");
    expect(found).not.toHaveProperty("generatedPassword");

    const byRole = await repository.findByRole(
      "Farmer",
      undefined,
      UserRole.SUPERUSER,
    );
    const foundByRole = byRole.find((u: any) => u.id === (created as any).id);
    expect(foundByRole).toBeDefined();
    expect(foundByRole).not.toHaveProperty("password");
    expect(foundByRole).not.toHaveProperty("generatedPassword");
  });

  it("Test 4 — findAllUnfiltered still exposes the password for auth", async () => {
    const suffix = unique();
    const email = `test4-${suffix}@example.com`;
    await repository.create({
      firstName: "Test",
      lastName: "User4",
      email,
      phone: `903${suffix}`.slice(0, 15),
      password: "authpass123",
      role: "Worker" as any,
    } as any);

    const users = await repository.findAllUnfiltered();
    const withPassword = users.find((u: any) => u.email === email);
    expect(withPassword).toBeDefined();
    expect(withPassword).toHaveProperty("password");
    expect((withPassword as any).password).toMatch(/^\$2[aby]\$/);
  });
});
