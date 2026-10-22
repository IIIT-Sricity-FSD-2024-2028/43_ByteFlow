import { Test, TestingModule } from "@nestjs/testing";
import { PaymentsService } from "./payments.service";
import { NotificationsService } from "../notifications/notifications.service";
import { UploadService } from "../upload/upload.service";
import { SupervisionsService } from "../supervisions/supervisions.service";
import { PlansService } from "../plans/plans.service";
import { OnboardingService } from "../onboarding/onboarding.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { inMemoryStore } from "../common/data-store";

describe("Payment Distribution & Transaction Tracking Flow", () => {
  let paymentsService: PaymentsService;
  let supervisionsService: SupervisionsService;

  beforeAll(async () => {
    const mockBroadcast = {
      broadcastSupervisionChange: jest.fn(),
      broadcastPaymentChange: jest.fn(),
      broadcastUserChange: jest.fn(),
      broadcastMessage: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        SupervisionsService,
        PlansService,
        OnboardingService,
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

    paymentsService = module.get<PaymentsService>(PaymentsService);
    supervisionsService = module.get<SupervisionsService>(SupervisionsService);
  });

  it("should calculate 10% organization deduction and 90% supervisor credit throughout payment initiation, confirmation, and admin tracking", async () => {
    const supervisorId = 201;
    const farmerId = 301;

    // Clean test records
    inMemoryStore.users = (inMemoryStore.users || []).filter(
      (u: any) => u.id !== farmerId && u.id !== supervisorId,
    );
    inMemoryStore.supervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) => s.farmerId !== farmerId,
    );
    inMemoryStore.payments = (inMemoryStore.payments || []).filter(
      (p: any) => p.farmerId !== farmerId,
    );

    // 1. Seed supervisor & farmer
    inMemoryStore.users.push({
      id: supervisorId,
      name: "Supervisor Sharma",
      email: "sharma@farmops.com",
      role: "Supervisor",
      status: "VERIFIED",
      isVerified: true,
    });

    inMemoryStore.users.push({
      id: farmerId,
      name: "Kiran Farmer",
      email: "kiran@example.com",
      phone: "9988776655",
      role: "Farmer",
      status: "active",
      farmerProfileCompleted: true,
      paymentStatus: "unpaid",
    });

    // 2. Request supervision plan (Standard Plan: price 2500)
    const request = await supervisionsService.requestSupervision(farmerId, {
      supervisorId,
      planCode: "standard",
      billingCycle: "monthly",
    });
    expect(request.id).toBeDefined();

    // 3. Supervisor accepts request
    await supervisionsService.respondSupervisionRequest(
      request.id,
      supervisorId,
      { status: "accepted" },
    );

    // 4. Farmer initiates payment
    const payment = await paymentsService.initiate(farmerId);
    expect(payment.id).toBeDefined();
    expect(payment.status).toBe("pending");
    expect(payment.amount).toBe(2500);
    expect(payment.grossAmount).toBe(2500);

    // 10% Organization share = 250
    expect(payment.organizationAmount).toBe(250);
    expect(payment.organizationDeduction).toBe(250);

    // 90% Supervisor share = 2250
    expect(payment.supervisorAmount).toBe(2250);

    expect(payment.txnId).toMatch(/^FARMOPS-/);

    // 5. Farmer confirms payment
    const confirmed = await paymentsService.confirm(payment.id, farmerId);
    expect(confirmed.status).toBe("paid");
    expect(confirmed.paidAt).toBeDefined();
    expect(confirmed.grossAmount).toBe(2500);
    expect(confirmed.organizationAmount).toBe(250);
    expect(confirmed.supervisorAmount).toBe(2250);

    // 6. Supervisor views connected farmers
    const supervisorFarmers =
      await paymentsService.getSupervisorConnectedFarmers(supervisorId);
    expect(supervisorFarmers.length).toBeGreaterThan(0);
    const connectedFarmer = supervisorFarmers.find(
      (f: any) => f.farmerId === farmerId,
    );
    expect(connectedFarmer).toBeDefined();
    expect(connectedFarmer.farmerName).toBe("Kiran Farmer");
    expect(connectedFarmer.paymentStatus).toBe("paid");
    expect(connectedFarmer.grossAmount).toBe(2500);
    expect(connectedFarmer.supervisorAmount).toBe(2250);
    expect(connectedFarmer.organizationAmount).toBe(250);
    expect(connectedFarmer.txnId).toBe(payment.txnId);

    // 7. Super Admin views all transactions
    const allTransactions = await paymentsService.getAllTransactions();
    const adminTxn = allTransactions.find(
      (t: any) => t.txnId === payment.txnId,
    );
    expect(adminTxn).toBeDefined();
    expect(adminTxn.farmerName).toBe("Kiran Farmer");
    expect(adminTxn.supervisorName).toBe("Supervisor Sharma");
    expect(adminTxn.grossAmount).toBe(2500);
    expect(adminTxn.organizationAmount).toBe(250);
    expect(adminTxn.supervisorAmount).toBe(2250);
    expect(adminTxn.status).toBe("paid");

    // 8. Super Admin fetches single transaction details by txnId
    const txnDetails = await paymentsService.getTransactionById(payment.txnId);
    expect(txnDetails.id).toBe(payment.id);
    expect(txnDetails.txnId).toBe(payment.txnId);
    expect(txnDetails.grossAmount).toBe(2500);
    expect(txnDetails.organizationAmount).toBe(250);
    expect(txnDetails.supervisorAmount).toBe(2250);
  });
});
