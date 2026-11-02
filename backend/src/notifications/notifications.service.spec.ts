import { DataSource, Repository } from "typeorm";
import { NotificationsService } from "./notifications.service";
import { Notification } from "./entities/notification.entity";
import { User } from "../users/entities/user.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("NotificationsService (database)", () => {
  let ds: DataSource;
  let notifications: Repository<Notification>;
  let users: Repository<User>;
  let service: NotificationsService;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    notifications = ds.getRepository(Notification);
    users = ds.getRepository(User);
    service = new NotificationsService(notifications, users);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
  });

  async function seedUser(role = "Farmer") {
    return users.save(
      users.create({
        name: role,
        firstName: role,
        email: `${role.toLowerCase()}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}@spec.local`,
        role: role as any,
        status: "active",
      } as any) as unknown as User,
    );
  }

  it("deduplicates retries by recipient and dedupe key", async () => {
    const user = await seedUser();
    const first = await service.create({
      userId: user.id,
      type: "task_assigned",
      title: "New task",
      dedupeKey: "task:1:assigned",
    });
    const second = await service.create({
      userId: user.id,
      type: "task_assigned",
      title: "New task",
      dedupeKey: "task:1:assigned",
    });

    expect(second.id).toBe(first.id);
    expect(await notifications.count()).toBe(1);
  });

  it("keeps the same event separate for different recipients", async () => {
    const a = await seedUser("Farmer");
    const b = await seedUser("Worker");
    await service.createForUsers([a.id, b.id], {
      type: "supervision_requested",
      title: "Request",
      dedupeKey: "supervision:99:requested",
    });
    await service.createForUsers([a.id, b.id], {
      type: "supervision_requested",
      title: "Request",
      dedupeKey: "supervision:99:requested",
    });

    expect(await notifications.count()).toBe(2);
    expect(await service.unreadCount(a.id)).toBe(1);
    expect(await service.unreadCount(b.id)).toBe(1);
  });

  it("scopes reads to the owning user", async () => {
    const owner = await seedUser("Farmer");
    const other = await seedUser("Worker");
    const row = await service.create({
      userId: owner.id,
      type: "info",
      title: "Private",
    });

    await expect(service.markRead(row.id, other.id)).rejects.toThrow(
      /not found/i,
    );
    expect(await service.unreadCount(other.id)).toBe(0);

    const read = await service.markRead(row.id, owner.id);
    expect(read.read).toBe(true);
    expect(await service.unreadCount(owner.id)).toBe(0);
  });

  it("marks all of a user's notifications read without touching others", async () => {
    const a = await seedUser("Farmer");
    const b = await seedUser("Worker");
    await service.create({ userId: a.id, type: "info", title: "One" });
    await service.create({ userId: a.id, type: "info", title: "Two" });
    await service.create({ userId: b.id, type: "info", title: "Other" });

    const result = await service.markAllRead(a.id);
    expect(result.updated).toBe(2);
    expect(await service.unreadCount(a.id)).toBe(0);
    expect(await service.unreadCount(b.id)).toBe(1);
  });
});
