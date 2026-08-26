import { SupervisionsService } from "./supervisions.service";
import { inMemoryStore } from "../common/data-store";

describe("SupervisionsService", () => {
  let service: SupervisionsService;
  const mockPlansService: any = {
    getPlanById: jest.fn(),
  };
  const mockBroadcastGateway: any = {
    broadcastSupervisionChange: jest.fn(),
  };

  beforeEach(() => {
    service = new SupervisionsService(mockPlansService, mockBroadcastGateway);
    inMemoryStore.users = [];
    inMemoryStore.supervisions = [];
    inMemoryStore.payments = [];
  });

  it("returns no_supervisor status for newly registered farmer with completed profile", async () => {
    inMemoryStore.users = [
      { id: 10, name: "Ramesh", role: "Farmer", farmerProfileCompleted: true },
    ];

    const status = await service.getMySupervisionStatus(10);
    expect(status.state).toBe("no_supervisor");
    expect(status.locked).toBe(true);
    expect(status.showChooseBanner).toBe(true);
    expect(status.hasRequest).toBe(false);
    expect(status.assigned).toBeNull();
  });

  it("returns request_pending status after farmer sends allocation request", async () => {
    inMemoryStore.users = [
      { id: 10, name: "Ramesh", role: "Farmer", farmerProfileCompleted: true },
    ];
    inMemoryStore.supervisions = [
      {
        id: 1,
        farmerId: 10,
        supervisorId: 2,
        supervisorName: "Dr. Rao",
        status: "pending",
        planSnapshot: { title: "Standard Plan", price: 2999 },
      },
    ];

    const status = await service.getMySupervisionStatus(10);
    expect(status.state).toBe("request_pending");
    expect(status.locked).toBe(true);
    expect(status.showChooseBanner).toBe(false);
    expect(status.hasRequest).toBe(true);
  });

  it("returns payment_pending status after supervisor accepts request before payment", async () => {
    inMemoryStore.users = [
      {
        id: 10,
        name: "Ramesh",
        role: "Farmer",
        farmerProfileCompleted: true,
        paymentStatus: "unpaid",
      },
    ];
    inMemoryStore.supervisions = [
      {
        id: 1,
        farmerId: 10,
        supervisorId: 2,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Standard Plan", price: 2999 },
      },
    ];

    const status = await service.getMySupervisionStatus(10);
    expect(status.state).toBe("payment_pending");
    expect(status.locked).toBe(true);
    expect(status.paymentStatus).toBe("unpaid");
    expect(status.assigned).not.toBeNull();
    expect(status.assigned?.supervisorName).toBe("Dr. Rao");
  });

  it("returns unlocked status after payment is marked paid", async () => {
    inMemoryStore.users = [
      {
        id: 10,
        name: "Ramesh",
        role: "Farmer",
        farmerProfileCompleted: true,
        paymentStatus: "paid",
      },
    ];
    inMemoryStore.supervisions = [
      {
        id: 1,
        farmerId: 10,
        supervisorId: 2,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Standard Plan", price: 2999 },
      },
    ];

    const status = await service.getMySupervisionStatus(10);
    expect(status.state).toBe("unlocked");
    expect(status.locked).toBe(false);
    expect(status.paymentStatus).toBe("paid");
  });
});
