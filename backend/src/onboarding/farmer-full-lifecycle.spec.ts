import { Test, TestingModule } from "@nestjs/testing";
import { ForbiddenException, ExecutionContext } from "@nestjs/common";
import { OnboardingService } from "./onboarding.service";
import { FarmerOnboardingGuard } from "./farmer-onboarding.guard";
import { SupervisionsService } from "../supervisions/supervisions.service";
import { PlansService } from "../plans/plans.service";
import { PaymentsService } from "../payments/payments.service";
import { NotificationsService } from "../notifications/notifications.service";
import { UploadService } from "../upload/upload.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { inMemoryStore } from "../common/data-store";

describe("Farmer Full Lifecycle & Access Control E2E Flow", () => {
  let onboardingService: OnboardingService;
  let supervisionsService: SupervisionsService;
  let paymentsService: PaymentsService;
  let guard: FarmerOnboardingGuard;

  beforeAll(async () => {
    const mockBroadcast = {
      broadcastSupervisionChange: jest.fn(),
      broadcastPaymentChange: jest.fn(),
      broadcastUserChange: jest.fn(),
      broadcastMessage: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OnboardingService,
        PlansService,
        SupervisionsService,
        PaymentsService,
        FarmerOnboardingGuard,
        { provide: BroadcastGateway, useValue: mockBroadcast },
        {
          provide: NotificationsService,
          useValue: {
            create: jest.fn(async () => ({})),
            createForUsers: jest.fn(async () => []),
            createForRole: jest.fn(async () => []),
          },
        },
        {
          provide: UploadService,
          useValue: {
            storePaymentProof: jest.fn(),
            resolvePaymentProof: jest.fn(),
            storeIssueAttachment: jest.fn(),
            resolveIssueAttachment: jest.fn(),
          },
        },
      ],
    }).compile();

    onboardingService = module.get<OnboardingService>(OnboardingService);
    supervisionsService = module.get<SupervisionsService>(SupervisionsService);
    paymentsService = module.get<PaymentsService>(PaymentsService);
    guard = module.get<FarmerOnboardingGuard>(FarmerOnboardingGuard);
  });

  function createMockContext(
    userId: number,
    role: string = "Farmer",
  ): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {
            "x-user-id": userId.toString(),
            "x-role": role,
          },
          user: {
            id: userId,
            role: role,
          },
        }),
      }),
    } as unknown as ExecutionContext;
  }

  it("should enforce the complete lifecycle: Register -> Profile -> No Supervisor -> Request -> Accept -> Pay -> Unlock", async () => {
    const supervisorId = 101;
    const newFarmerId = 999;

    inMemoryStore.users = (inMemoryStore.users || []).filter(
      (u: any) => u.id !== newFarmerId && u.id !== supervisorId,
    );
    inMemoryStore.supervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) => s.farmerId !== newFarmerId,
    );
    inMemoryStore.payments = (inMemoryStore.payments || []).filter(
      (p: any) => p.farmerId !== newFarmerId,
    );

    // Setup an admin-approved supervisor in the system
    inMemoryStore.users.push({
      id: supervisorId,
      name: "Dr. Arvind Kumar",
      email: "arvind@farmops.com",
      role: "Supervisor",
      status: "VERIFIED",
      isVerified: true,
      qualification: "M.Sc. Agronomy",
      experience: "8 Years",
      expertise: "Wheat, Paddy, Soil Health",
      serviceArea: "Andhra Pradesh",
    });

    // 1. Register a fresh Farmer account
    inMemoryStore.users.push({
      id: newFarmerId,
      name: "Ramesh Farmer",
      email: "ramesh.test@example.com",
      role: "Farmer",
      status: "active",
      farmerProfileCompleted: false,
      paymentStatus: "unpaid",
    });

    // Step 1: Profile incomplete
    let status = await supervisionsService.getMySupervisionStatus(newFarmerId);
    expect(status.state).toBe("profile_incomplete");
    expect(status.locked).toBe(true);
    expect(() => guard.canActivate(createMockContext(newFarmerId))).toThrow(
      ForbiddenException,
    );

    // 2. Complete farmer profile
    const farmer = inMemoryStore.users.find((u: any) => u.id === newFarmerId);
    farmer.farmerProfileCompleted = true;
    farmer.farmDetails = {
      farmName: "Green Valley Farm",
      location: "Kurnool",
      totalAcreage: 12,
    };

    // Step 2: Profile complete, No Supervisor selected
    status = await supervisionsService.getMySupervisionStatus(newFarmerId);
    expect(status.state).toBe("no_supervisor");
    expect(status.locked).toBe(true);
    expect(status.showChooseBanner).toBe(true);
    expect(status.message).toBe(
      "Please choose a supervisor first to access this feature.",
    );

    // Verify backend guard strictly denies access to farm management
    expect(() => guard.canActivate(createMockContext(newFarmerId))).toThrow(
      "Please choose a supervisor first to access this feature.",
    );

    // 3. Discover available admin-approved supervisors
    const discovered = await supervisionsService.discoverSupervisors({});
    expect(discovered.length).toBeGreaterThan(0);
    const chosenSupervisor = discovered.find(
      (s: any) => s.id === supervisorId,
    )!;
    expect(chosenSupervisor.plans.length).toBeGreaterThan(0);
    const chosenPlan = chosenSupervisor.plans[0];

    // 4. Send allocation request
    const requestResult = await supervisionsService.requestSupervision(
      newFarmerId,
      {
        supervisorId: chosenSupervisor.id,
        planCode: chosenPlan.code,
      },
    );
    expect(requestResult.id).toBeDefined();
    expect(requestResult.status).toBe("pending");
    const supervisionId = requestResult.id;

    // Step 3: Request pending
    status = await supervisionsService.getMySupervisionStatus(newFarmerId);
    expect(status.state).toBe("request_pending");
    expect(status.locked).toBe(true);
    expect(status.message).toBe("Your supervisor request is pending approval.");

    // Verify backend guard denies access with pending message
    expect(() => guard.canActivate(createMockContext(newFarmerId))).toThrow(
      "Your supervisor request is pending approval.",
    );

    // 5. Supervisor accepts allocation request
    const respondResult = await supervisionsService.respondSupervisionRequest(
      supervisionId,
      chosenSupervisor.id,
      { status: "accepted" },
    );
    expect(respondResult.status).toBe("accepted");

    // Step 4: Supervisor Accepted, Payment Pending (Must NOT unlock automatically)
    status = await supervisionsService.getMySupervisionStatus(newFarmerId);
    expect(status.state).toBe("payment_pending");
    expect(status.locked).toBe(true);
    expect(status.paymentStatus).toBe("unpaid");
    expect(status.assigned).toBeDefined();
    expect(status.message).toBe(
      "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
    );

    // Verify backend guard STILL strictly blocks access before payment!
    expect(() => guard.canActivate(createMockContext(newFarmerId))).toThrow(
      "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
    );

    // 6. Farmer initiates dummy payment
    const paymentInit = await paymentsService.initiate(newFarmerId);
    expect(paymentInit.id).toBeDefined();
    expect(paymentInit.status).toBe("pending");
    expect(paymentInit.upiId).toBe("farmops@demo");

    // 7. Farmer confirms dummy payment
    const paymentConfirm = await paymentsService.confirm(
      paymentInit.id,
      newFarmerId,
    );
    expect(paymentConfirm.status).toBe("paid");
    expect(farmer.paymentStatus).toBe("paid");

    // Step 5: Unlocked / Full access
    status = await supervisionsService.getMySupervisionStatus(newFarmerId);
    expect(status.state).toBe("unlocked");
    expect(status.locked).toBe(false);
    expect(status.paymentStatus).toBe("paid");
    expect(status.assignedSupervisor).toBeDefined();

    // Verify backend guard allows full access across all farm features!
    const canAccess = guard.canActivate(createMockContext(newFarmerId));
    expect(canAccess).toBe(true);
  });
});
