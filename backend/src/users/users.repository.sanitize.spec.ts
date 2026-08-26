import { UsersRepository } from "./users.repository";
import { UserRole } from "../common/enums/role.enum";

describe("UsersRepository — sanitize", () => {
  const repository = new UsersRepository();

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  it("Test 1 — normal password is stripped from response", async () => {
    const user = await repository.create({
      firstName: "Test",
      lastName: "User1",
      email: `test1-${suffix}@example.com`,
      phone: `9000000${suffix.slice(0, 3)}`,
      password: "secret123",
      role: "Worker" as any,
    } as any);

    expect(user).not.toHaveProperty("password");
    expect(user).not.toHaveProperty("generatedPassword");
  });

  it("Test 2 — auto-generated password returned but not persisted", async () => {
    const user = await repository.create({
      firstName: "Test",
      lastName: "User2",
      email: `test2-${suffix}@example.com`,
      phone: `9000001${suffix.slice(0, 3)}`,
      role: "Worker" as any,
    } as any);

    expect(user).toHaveProperty("generatedPassword");
    expect(user).not.toHaveProperty("password");
  });

  it("Test 3 — external reads are sanitized", async () => {
    const created = await repository.create({
      firstName: "Test",
      lastName: "User3",
      email: `test3-${suffix}@example.com`,
      phone: `9000002${suffix.slice(0, 3)}`,
      password: "mypassword",
      role: "Farmer" as any,
    } as any);

    const byId = await repository.findById(created.id);
    expect(byId).not.toHaveProperty("password");
    expect(byId).not.toHaveProperty("generatedPassword");

    const all = await repository.findAll(undefined, UserRole.SUPERUSER);
    const found = all.find((u: any) => u.id === created.id);
    expect(found).toBeDefined();
    expect(found).not.toHaveProperty("password");
    expect(found).not.toHaveProperty("generatedPassword");

    const byRole = await repository.findByRole(
      "Farmer",
      undefined,
      UserRole.SUPERUSER,
    );
    const foundByRole = byRole.find((u: any) => u.id === created.id);
    expect(foundByRole).toBeDefined();
    expect(foundByRole).not.toHaveProperty("password");
    expect(foundByRole).not.toHaveProperty("generatedPassword");
  });

  it("Test 4 — findAllUnfiltered still exposes password for auth", async () => {
    await repository.create({
      firstName: "Test",
      lastName: "User4",
      email: `test4-${suffix}@example.com`,
      phone: `9000003${suffix.slice(0, 3)}`,
      password: "authpass123",
      role: "Worker" as any,
    } as any);

    const users = await repository.findAllUnfiltered();
    const withPassword = users.find(
      (u: any) => u.email === `test4-${suffix}@example.com`,
    );
    expect(withPassword).toBeDefined();
    expect(withPassword).toHaveProperty("password");
  });
});
