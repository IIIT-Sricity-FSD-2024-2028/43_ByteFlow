import { CropsService } from "./crops.service";

describe("CropsService lifecycle protections", () => {
  const cropsRepository = {
    findById: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const land = {};
  const broadcaster = { broadcastCropChange: jest.fn() };
  const messages = {};
  const users = { count: jest.fn() };
  const service = new CropsService(cropsRepository as any, land as any, broadcaster as any, messages as any, users as any);
  const cropInput = {
    name: "Rice",
    area: 1,
    sowingDate: "2026-06-01",
    harvestDate: "2026-10-01",
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects direct edits to a plan-backed crop", async () => {
    cropsRepository.findById.mockResolvedValue({ id: 1, createdBy: 7, planId: 12, status: "growing" });

    await expect(service.updateCrop(1, cropInput as any, 7, "Farmer" as any)).rejects.toThrow(/crop-plan workflow/);
    expect(cropsRepository.update).not.toHaveBeenCalled();
  });

  it("rejects edits to completed legacy crops", async () => {
    cropsRepository.findById.mockResolvedValue({ id: 1, createdBy: 7, status: "harvested" });

    await expect(service.updateCrop(1, cropInput as any, 7, "Farmer" as any)).rejects.toThrow(/Completed or cancelled/);
    expect(cropsRepository.update).not.toHaveBeenCalled();
  });

  it.each(["sown", "growing", "ready", "harvested"])("protects legacy %s crops from permanent deletion", async (status) => {
    cropsRepository.findById.mockResolvedValue({ id: 1, createdBy: 7, status });

    await expect(service.deleteCrop(1, 7, "Farmer" as any)).rejects.toThrow(/cannot be permanently deleted/);
    expect(cropsRepository.delete).not.toHaveBeenCalled();
  });

  it("protects a planned legacy crop that already has a completed activity", async () => {
    cropsRepository.findById.mockResolvedValue({
      id: 1,
      createdBy: 7,
      status: "planned",
      timeline: [{ id: "soil-test", status: "completed" }],
    });

    await expect(service.deleteCrop(1, 7, "Farmer" as any)).rejects.toThrow(/cannot be permanently deleted/);
    expect(cropsRepository.delete).not.toHaveBeenCalled();
  });

  it.each([
    ["in-progress", { id: "land-prep", status: "in-progress" }],
    ["started", { id: "land-prep", status: "started" }],
    ["actual expense", { id: "land-prep", status: "pending", actualCost: 250 }],
  ])("protects a planned legacy crop with %s activity progress", async (_label, activity) => {
    cropsRepository.findById.mockResolvedValue({
      id: 1,
      createdBy: 7,
      status: "planned",
      timeline: [activity],
    });

    await expect(service.deleteCrop(1, 7, "Farmer" as any)).rejects.toThrow(/cannot be permanently deleted/);
    expect(cropsRepository.delete).not.toHaveBeenCalled();
  });

  it("still permits deleting an untouched planned legacy crop", async () => {
    cropsRepository.findById.mockResolvedValue({ id: 1, createdBy: 7, status: "planned", timeline: [] });
    cropsRepository.delete.mockResolvedValue(true);

    await expect(service.deleteCrop(1, 7, "Farmer" as any)).resolves.toBe(true);
    expect(cropsRepository.delete).toHaveBeenCalledWith(1);
  });
});
