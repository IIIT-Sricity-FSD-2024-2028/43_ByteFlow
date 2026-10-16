import { ForbiddenException, ExecutionContext } from "@nestjs/common";
import { SupervisorApprovalGuard } from "./supervisor-approval.guard";
import { inMemoryStore } from "../data-store";

function context(headers: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe("SupervisorApprovalGuard", () => {
  let guard: SupervisorApprovalGuard;

  beforeEach(() => {
    guard = new SupervisorApprovalGuard();
    inMemoryStore.users = [];
    inMemoryStore.supervisorVerifications = [];
  });

  it("always allows non-supervisor callers", () => {
    inMemoryStore.users = [
      { id: 1, role: "Farmer", status: "active" },
      { id: 2, role: "Admin", status: "active" },
      { id: 3, role: "Worker", status: "active" },
    ];
    expect(
      guard.canActivate(context({ "x-role": "Farmer", "x-user-id": "1" })),
    ).toBe(true);
    expect(
      guard.canActivate(context({ "x-role": "Admin", "x-user-id": "2" })),
    ).toBe(true);
    expect(
      guard.canActivate(context({ "x-role": "Worker", "x-user-id": "3" })),
    ).toBe(true);
  });

  it("blocks a supervisor whose application is still pending", () => {
    inMemoryStore.users = [
      { id: 9, role: "Supervisor", status: "PENDING_VERIFICATION" },
    ];
    expect(() =>
      guard.canActivate(context({ "x-role": "Supervisor", "x-user-id": "9" })),
    ).toThrow(ForbiddenException);
  });

  it("blocks a rejected supervisor", () => {
    inMemoryStore.users = [{ id: 10, role: "Supervisor", status: "REJECTED" }];
    inMemoryStore.supervisorVerifications = [
      { id: 1, userId: 10, status: "REJECTED", documents: [], education: null },
    ];
    expect(() =>
      guard.canActivate(context({ "x-role": "Supervisor", "x-user-id": "10" })),
    ).toThrow(ForbiddenException);
  });

  it("blocks a suspended supervisor", () => {
    inMemoryStore.users = [
      {
        id: 11,
        role: "Supervisor",
        status: "VERIFIED",
        isVerified: true,
        approvedByAdmin: true,
        isActive: false,
      },
    ];
    expect(() =>
      guard.canActivate(context({ "x-role": "Supervisor", "x-user-id": "11" })),
    ).toThrow(ForbiddenException);
  });

  it("allows an admin-approved, active supervisor", () => {
    inMemoryStore.users = [
      {
        id: 12,
        role: "Supervisor",
        status: "VERIFIED",
        isVerified: true,
        approvedByAdmin: true,
        isActive: true,
      },
    ];
    expect(
      guard.canActivate(context({ "x-role": "Supervisor", "x-user-id": "12" })),
    ).toBe(true);
  });

  it("ignores requests without a usable user id (handled by RolesGuard)", () => {
    expect(guard.canActivate(context({ "x-role": "Supervisor" }))).toBe(true);
  });
});
