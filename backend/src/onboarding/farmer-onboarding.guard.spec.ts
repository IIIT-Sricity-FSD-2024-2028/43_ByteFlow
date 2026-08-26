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

  it("allows non-farmer roles without checks", () => {
    const context = createMockExecutionContext({ id: 1, role: "Supervisor" });
    const result = guard.canActivate(context);
    expect(result).toBe(true);
  });

  it("throws ForbiddenException with state message when farmer is locked (no supervisor)", () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(true);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: true,
      state: "no_supervisor",
      message: "Please choose a supervisor first to access this feature.",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    expect(() => guard.canActivate(context)).toThrow(
      new ForbiddenException(
        "Please choose a supervisor first to access this feature.",
      ),
    );
  });

  it("throws ForbiddenException with state message when farmer request is pending", () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(true);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: true,
      state: "request_pending",
      message: "Your supervisor request is pending approval.",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    expect(() => guard.canActivate(context)).toThrow(
      new ForbiddenException("Your supervisor request is pending approval."),
    );
  });

  it("throws ForbiddenException with state message when farmer payment is pending", () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(true);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: true,
      state: "payment_pending",
      message:
        "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    expect(() => guard.canActivate(context)).toThrow(
      new ForbiddenException(
        "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.",
      ),
    );
  });

  it("allows farmer access when state is unlocked", () => {
    (onboardingService.isFarmerLocked as jest.Mock).mockReturnValue(false);
    (onboardingService.getFarmerLockInfo as jest.Mock).mockReturnValue({
      locked: false,
      state: "unlocked",
      message: "",
    });

    const context = createMockExecutionContext({ id: 10, role: "Farmer" });
    const result = guard.canActivate(context);
    expect(result).toBe(true);
  });
});
