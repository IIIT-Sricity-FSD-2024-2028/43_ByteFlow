import { LeavesService } from "./leaves.service";
import { ApplyLeaveDto } from "./leaves.repository";

describe("LeavesService", () => {
  const dto: ApplyLeaveDto = {
    userId: 7,
    leaveType: "Sick",
    startDate: "2025-01-02",
    endDate: "2025-01-02",
    reason: "Medical appointment",
  };
  let repository: { apply: jest.Mock };
  let broadcastGateway: { notifyRole: jest.Mock };
  let service: LeavesService;

  beforeEach(() => {
    repository = { apply: jest.fn().mockResolvedValue({ id: 1 }) };
    broadcastGateway = { notifyRole: jest.fn() };
    service = new LeavesService(
      repository as any,
      broadcastGateway as any,
      { today: () => "2025-01-01" } as any,
    );
  });

  it("accepts leave beginning tomorrow", async () => {
    await expect(service.apply(dto)).resolves.toEqual({ id: 1 });
    expect(repository.apply).toHaveBeenCalledWith(dto);
  });

  it("accepts a leave date exactly 60 days ahead", async () => {
    await expect(
      service.apply({ ...dto, startDate: "2025-03-02", endDate: "2025-03-02" }),
    ).resolves.toEqual({ id: 1 });
  });

  it.each([
    ["today", "2025-01-01"],
    ["61 days ahead", "2025-03-03"],
  ])("rejects a start date on %s", async (_label, startDate) => {
    await expect(
      service.apply({ ...dto, startDate, endDate: startDate }),
    ).rejects.toThrow("Leave dates must be from tomorrow through the next 60 days.");
    expect(repository.apply).not.toHaveBeenCalled();
  });
});
