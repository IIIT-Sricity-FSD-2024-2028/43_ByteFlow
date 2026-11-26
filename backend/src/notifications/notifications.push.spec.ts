// The notification socket push: emitted once per new row, never on a
// deduplicated retry, and never able to fail the write that produced it.
import { DataSource, Repository } from "typeorm";
import { NotificationsService } from "./notifications.service";
import { Notification } from "./entities/notification.entity";
import { User } from "../users/entities/user.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

describe("NotificationsService socket push", () => {
  let ds: DataSource;
  let notifications: Repository<Notification>;
  let users: Repository<User>;
  let service: NotificationsService;
  let gateway: { notifyUser: jest.Mock };

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    notifications = ds.getRepository(Notification);
    users = ds.getRepository(User);
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    gateway = { notifyUser: jest.fn() };
    service = new NotificationsService(notifications, users, gateway as any);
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

  it("pushes the saved row to its recipient", async () => {
    const user = await seedUser();
    const row = await service.create({
      userId: user.id,
      type: "task_assigned",
      title: "New task",
      link: "/worker/schedule",
    });

    expect(gateway.notifyUser).toHaveBeenCalledTimes(1);
    const [userId, event, payload] = gateway.notifyUser.mock.calls[0];
    expect(userId).toBe(Number(user.id));
    expect(event).toBe("notifications:change");
    expect(payload).toMatchObject({ id: row.id, title: "New task", read: false });
  });

  it("does not push a deduplicated retry a second time", async () => {
    const user = await seedUser();
    const input = {
      userId: user.id,
      type: "task_assigned",
      title: "New task",
      dedupeKey: "task:7:assigned",
    };
    const first = await service.create(input);
    const second = await service.create(input);

    expect(second.id).toBe(first.id);
    expect(await notifications.count()).toBe(1);
    // The recipient must not see the same event twice in the bell.
    expect(gateway.notifyUser).toHaveBeenCalledTimes(1);
  });

  it("pushes one event per recipient on a fan-out", async () => {
    const a = await seedUser("Farmer");
    const b = await seedUser("Worker");
    await service.createForUsers([a.id, b.id], {
      type: "supervision_requested",
      title: "Request",
      dedupeKey: "supervision:12:requested",
    });

    const recipients = gateway.notifyUser.mock.calls.map((call) => call[0]);
    expect(recipients.sort()).toEqual([a.id, b.id].map(Number).sort());
  });

  it("still persists the row when the socket push throws", async () => {
    gateway.notifyUser.mockImplementation(() => {
      throw new Error("socket closed");
    });
    const user = await seedUser();

    const row = await service.create({ userId: user.id, type: "info", title: "Still saved" });

    expect(row.id).toBeDefined();
    expect(await notifications.count()).toBe(1);
  });

  it("works without a gateway at all (unit-test and non-socket deployments)", async () => {
    const bare = new NotificationsService(notifications, users);
    const user = await seedUser();
    const row = await bare.create({ userId: user.id, type: "info", title: "No socket" });
    expect(row.id).toBeDefined();
  });
});
