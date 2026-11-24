import { DataSource } from "typeorm";
import { InspectionsService } from "../inspections/inspections.service";
import { InspectionsRepository } from "../inspections/inspections.repository";
import { Inspection } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { User } from "../users/entities/user.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";

/**
 * End-to-end: a real InspectionsService writes real notification rows via the
 * real NotificationsService. Proves the rating requests are actually persisted
 * and appear in each party's notification feed (not just invoked on a mock).
 */
describe("Rating request notifications are persisted end to end (database)", () => {
  let ds: DataSource;
  let service: InspectionsService;
  let notifications: NotificationsService;
  let users: any;
  let farmer: User;
  let supervisor: User;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    users = ds.getRepository(User);
    const notificationRepo = ds.getRepository(Notification);
    notifications = new NotificationsService(notificationRepo, users);
    service = new InspectionsService(
      new InspectionsRepository(ds.getRepository(Inspection)),
      { notifyRole: jest.fn(), broadcastTaskChange: jest.fn(), notifyUser: jest.fn() } as any,
      notifications,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    farmer = (await users.save(
      users.create({
        name: "Notify Farmer",
        firstName: "Notify",
        email: "notify.farmer@test.local",
        role: "Farmer" as any,
        status: "active",
      } as any),
    )) as unknown as User;
    supervisor = (await users.save(
      users.create({
        name: "Notify Supervisor",
        firstName: "Notify",
        email: "notify.sup@test.local",
        role: "Supervisor" as any,
        status: "VERIFIED",
        isVerified: true,
      } as any),
    )) as unknown as User;
  });

  it("persists one rating request per party, visible in their feeds", async () => {
    const requests = ds.getRepository(InspectionRequest);
    // Burn a couple of ids so the inspection id and the request id differ: the
    // whole point of this test is that the link carries the right one.
    await requests.query("SELECT nextval(pg_get_serial_sequence('inspection_requests','id'))");
    await requests.query("SELECT nextval(pg_get_serial_sequence('inspection_requests','id'))");
    await ds
      .getRepository(Inspection)
      .query("SELECT nextval(pg_get_serial_sequence('inspections','id'))");
    const request = (await requests.save(
      requests.create({
        farmerId: farmer.id,
        farmerName: farmer.name,
        supervisorId: supervisor.id,
        requestType: "inspection",
        status: "accepted",
      } as any),
    )) as unknown as InspectionRequest;

    await service.create(
      {
        inspectionRequestId: request.id,
        farmName: "Notify Farm",
        inspectionDate: "2026-11-05",
        inspectorName: "Notify Supervisor",
        score: 85,
        status: "completed" as any,
      } as any,
      supervisor.id,
    );

    const farmerFeed = await notifications.list(farmer.id);
    const supervisorFeed = await notifications.list(supervisor.id);

    const farmerRequest = farmerFeed.find((n) => n.type === "rating_request");
    const supervisorRequest = supervisorFeed.find((n) => n.type === "rating_request");

    expect(farmerRequest).toBeDefined();
    expect(farmerRequest?.title).toBe("Rate your supervisor");
    // The link must carry the inspection id the rating API accepts, not the request id.
    const createdInspection = await ds
      .getRepository(Inspection)
      .findOne({ where: { inspectionRequestId: request.id } });
    expect(createdInspection).not.toBeNull();
    expect(createdInspection!.id).not.toBe(request.id);
    expect(farmerRequest?.link).toContain(
      `/farmer/ratings?inspection=${createdInspection!.id}&type=farmer_to_supervisor`,
    );
    expect(farmerRequest?.link).not.toContain(`inspection=${request.id}&`);
    expect(farmerRequest?.read).toBe(false);

    expect(supervisorRequest).toBeDefined();
    expect(supervisorRequest?.title).toBe("Rate the farmer");
    expect(supervisorRequest?.link).toContain(
      `/supervisor/ratings?inspection=${createdInspection!.id}&type=supervisor_to_farmer`,
    );

    // The pre-existing "inspection completed" notification is still produced.
    expect(farmerFeed.some((n) => n.type === "inspection_completed")).toBe(true);

    // Each request is generated exactly once (dedupe on the stable key).
    expect(farmerFeed.filter((n) => n.type === "rating_request")).toHaveLength(1);
    expect(supervisorFeed.filter((n) => n.type === "rating_request")).toHaveLength(1);
  });

  it("marks a rating request read like any other notification", async () => {
    const requests = ds.getRepository(InspectionRequest);
    const request = (await requests.save(
      requests.create({
        farmerId: farmer.id,
        farmerName: farmer.name,
        supervisorId: supervisor.id,
        requestType: "inspection",
        status: "accepted",
      } as any),
    )) as unknown as InspectionRequest;
    await service.create(
      {
        inspectionRequestId: request.id,
        farmName: "Notify Farm",
        inspectionDate: "2026-11-06",
        inspectorName: "Notify Supervisor",
        score: 90,
        status: "completed" as any,
      } as any,
      supervisor.id,
    );

    const before = await notifications.unreadCount(farmer.id);
    const row = (await notifications.list(farmer.id)).find((n) => n.type === "rating_request");
    await notifications.markRead(row!.id, farmer.id);
    const after = await notifications.unreadCount(farmer.id);
    expect(after).toBe(before - 1);
  });
});
