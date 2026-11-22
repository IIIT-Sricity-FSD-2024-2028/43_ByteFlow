import { ForbiddenException, ExecutionContext } from "@nestjs/common";
import { FarmerOnboardingGuard } from "./farmer-onboarding.guard";
import { OnboardingService } from "./onboarding.service";

describe("FarmerOnboardingGuard", () => {
  let guard: FarmerOnboardingGuard;
  let onboardingService: OnboardingService;

  beforeEach(() => {
    onboardingService = {
      isFarmerLocked: jest.fn(),
      getFarmerLockInfo: jest.fn(),
    } as any;
    guard = new FarmerOnboardingGuard(onboardingService);
  });

  function createMockExecutionContext(user: {
    id: number;
    role: string;
  }): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          headers: {
            "x-role": user.role,
            "x-user-id": String(user.id),
          },
        }),
      }),
    } as any;
  }

  it("allows non-farmer roles without checks", async () => {
    const context = createMockExecutionContext({ id: 1, role: "Supervisor" });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it("uses the authenticated farmer identity instead of spoofed headers", async () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockResolvedValue(true);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockResolvedValue({
      message: "Complete onboarding.",
    });
    const request = {
      user: { id: 12, role: "Farmer" },
      headers: { "x-role": "Admin", "x-user-id": "99" },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
    } as any;

    await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    expect(onboardingService.isFarmerLocked).toHaveBeenCalledWith(12);
  });

  it("rejects a farmer principal without an ID instead of trusting the header", async () => {
    const context = {
      switchToHttp: () => ({
        getRequest: () => ({
          user: { role: "Farmer" },
          headers: { "x-user-id": "99" },
        }),
      }),
    } as any;

    await expect(guard.canActivate(context)).rejects.toThrow(
      "Authenticated farmer identity is missing.",
    );
    expect(onboardingService.isFarmerLocked).not.toHaveBeenCalled();
  });

  it("throws ForbiddenException with state message when farmer is locked (no supervisor)", async () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(true);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: true,
      state: "no_supervisor",
      message: "Please choose a supervisor first to access this feature.",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    await expect(guard.canActivate(context)).rejects.toThrow(
      new ForbiddenException(
        "Please choose a supervisor first to access this feature.",
      ),
    );
  });

  it("throws ForbiddenException with state message when farmer request is pending", async () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(true);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: true,
      state: "request_pending",
      message: "Your supervisor request is pending approval.",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    await expect(guard.canActivate(context)).rejects.toThrow(
      new ForbiddenException("Your supervisor request is pending approval."),
    );
  });

  it("throws ForbiddenException with state message when farmer payment is pending", async () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(true);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: true,
      state: "payment_pending",
      message:
        "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    await expect(guard.canActivate(context)).rejects.toThrow(
      new ForbiddenException(
        "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
      ),
    );
  });

  it("allows farmer access when state is unlocked", async () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(false);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: false,
      state: "unlocked",
      message: "",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });
});
