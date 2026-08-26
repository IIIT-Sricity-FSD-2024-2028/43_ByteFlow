import { OnboardingService } from "./onboarding.service";
import { inMemoryStore } from "../common/data-store";

describe("OnboardingService State Machine", () => {
  let service: OnboardingService;
  const mockPlansService: any = {};

  beforeEach(() => {
    service = new OnboardingService(mockPlansService);
    // Reset data store for test
    inMemoryStore.users = [];
    inMemoryStore.supervisions = [];
    inMemoryStore.payments = [];
  });

  it("should return state profile_incomplete when profile is not completed", () => {
    inMemoryStore.users = [
      {
        id: 101,
        name: "Test Farmer",
        role: "Farmer",
        farmerProfileCompleted: false,
      },
    ];

    const onboarding = service.getFarmerOnboarding(101);
    expect(onboarding.state).toBe("profile_incomplete");
    expect(onboarding.locked).toBe(true);
    expect(onboarding.message).toBe(
      "Please complete your farmer profile first.",
    );
  });

  it("should return state no_supervisor when profile is completed but no supervisor requested", () => {
    inMemoryStore.users = [
      {
        id: 102,
        name: "Test Farmer",
        role: "Farmer",
        farmerProfileCompleted: true,
      },
    ];

    const onboarding = service.getFarmerOnboarding(102);
    expect(onboarding.state).toBe("no_supervisor");
    expect(onboarding.locked).toBe(true);
    expect(onboarding.message).toBe(
      "Please choose a supervisor first to access this feature.",
    );
  });

  it("should return state request_pending when supervisor request is sent but not yet accepted", () => {
    inMemoryStore.users = [
      {
        id: 103,
        name: "Test Farmer",
        role: "Farmer",
        farmerProfileCompleted: true,
      },
    ];
    inMemoryStore.supervisions = [
      {
        id: 1,
        farmerId: 103,
        supervisorId: 201,
        supervisorName: "Dr. Rao",
        status: "pending",
      },
    ];

    const onboarding = service.getFarmerOnboarding(103);
    expect(onboarding.state).toBe("request_pending");
    expect(onboarding.locked).toBe(true);
    expect(onboarding.message).toBe(
      "Your supervisor request is pending approval.",
    );
  });

  it("should return state payment_pending when supervisor accepts request but payment is unpaid", () => {
    inMemoryStore.users = [
      {
        id: 104,
        name: "Test Farmer",
        role: "Farmer",
        farmerProfileCompleted: true,
        paymentStatus: "unpaid",
      },
    ];
    inMemoryStore.supervisions = [
      {
        id: 2,
        farmerId: 104,
        supervisorId: 201,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Gold Plan", price: 4999 },
      },
    ];

    const onboarding = service.getFarmerOnboarding(104);
    expect(onboarding.state).toBe("payment_pending");
    expect(onboarding.locked).toBe(true);
    expect(onboarding.allocationAccepted).toBe(true);
    expect(onboarding.paymentStatus).toBe("unpaid");
    expect(onboarding.message).toBe(
      "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
    );
  });

  it("should return state unlocked when supervisor accepts request and payment is completed (paid)", () => {
    inMemoryStore.users = [
      {
        id: 105,
        name: "Test Farmer",
        role: "Farmer",
        farmerProfileCompleted: true,
        paymentStatus: "paid",
      },
    ];
    inMemoryStore.supervisions = [
      {
        id: 3,
        farmerId: 105,
        supervisorId: 201,
        supervisorName: "Dr. Rao",
        status: "accepted",
        planSnapshot: { title: "Gold Plan", price: 4999 },
      },
    ];

    const onboarding = service.getFarmerOnboarding(105);
    expect(onboarding.state).toBe("unlocked");
    expect(onboarding.locked).toBe(false);
    expect(onboarding.allocationAccepted).toBe(true);
    expect(onboarding.paymentStatus).toBe("paid");
    expect(onboarding.message).toBe("");
  });
});
