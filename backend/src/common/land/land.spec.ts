import { DataSource } from "typeorm";
import { Crop } from "../../crops/entities/crop.entity";
import { LandService } from "./land.service";
import {
  AREA_UNITS,
  LIVE_CROP_STATUSES,
  LIVE_PLAN_STATUSES,
  convertArea,
  isAreaUnit,
  parseArea,
  registeredLand,
  toAcres,
} from "./land-area";
import { CropPlan, FarmPlot } from "../../crop-planning/entities/plan.entities";
import { User } from "../../users/entities/user.entity";
import { createTestDataSource, resetTestDatabase } from "../../testing/test-db";

describe("land area helpers", () => {
  it("converts between the supported units", () => {
    expect(convertArea(1, "Acres", "Acres")).toBe(1);
    expect(convertArea(1, "Hectares", "Acres")).toBeCloseTo(2.47105, 4);
    expect(convertArea(2.47105, "Acres", "Hectares")).toBeCloseTo(1, 4);
    expect(convertArea(40, "Gunta", "Acres")).toBeCloseTo(1, 4);
    expect(convertArea(100, "Cents", "Acres")).toBeCloseTo(1, 4);
    // A bigha differs by state, so it must never be guessed.
    expect(convertArea(1, "Bigha", "Acres")).toBeNull();
  });

  it("reads legacy values, including a unit written into them", () => {
    expect(parseArea("9")).toBe(9);
    expect(parseArea("9.5")).toBe(9.5);
    expect(parseArea("9 Acres")).toBe(9);
    expect(parseArea("2-5 Acres")).toBe(2);
    expect(parseArea("")).toBeNull();
    expect(parseArea("many")).toBeNull();
    expect(parseArea(0)).toBeNull();
  });

  it("takes the registered landholding and its unit from the profile", () => {
    expect(registeredLand({ farmArea: 9, farmAreaUnit: "Acres" })).toEqual({ area: 9, unit: "Acres" });
    expect(registeredLand({ farmArea: "9" })).toEqual({ area: 9, unit: "Acres" });
    // The unit written into the value wins over the unit field.
    expect(registeredLand({ farmArea: "9 Acres", farmAreaUnit: "Hectares" })).toEqual({ area: 9, unit: "Acres" });
    expect(registeredLand({ landDetails: { totalAcreage: 4 }, farmAreaUnit: "Hectares" })).toEqual({ area: 4, unit: "Hectares" });
    expect(registeredLand({})).toBeNull();
  });

  it("knows which units can be compared", () => {
    for (const unit of AREA_UNITS) expect(isAreaUnit(unit)).toBe(true);
    expect(isAreaUnit("Bigha")).toBe(true);
    expect(isAreaUnit("acres")).toBe(false);
    expect(isAreaUnit(undefined)).toBe(false);
    expect(toAcres(1, "Bigha")).toBeNull();
  });

  it("counts live plans and crops, and releases the land of finished ones", () => {
    expect(LIVE_PLAN_STATUSES).toEqual(expect.arrayContaining(["draft", "pending_supervisor", "active"]));
    expect(LIVE_PLAN_STATUSES).not.toContain("completed");
    expect(LIVE_PLAN_STATUSES).not.toContain("cancelled");
    expect(LIVE_CROP_STATUSES).not.toContain("harvested");
  });
});

describe("land accounting (database)", () => {
  let ds: DataSource;
  let land: LandService;
  let farmer: User;
  let other: User;

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    land = new LandService(ds.getRepository(User), ds.getRepository(CropPlan), ds.getRepository(Crop));
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    const add = (name: string, profile: any) =>
      ds.getRepository(User).save({
        name,
        role: "Farmer",
        email: `${name}@spec.local`,
        status: "active",
        farmerProfile: profile,
      } as any) as Promise<User>;
    farmer = await add("farmer", { farmArea: 9, farmAreaUnit: "Acres" });
    other = await add("other", { farmArea: 2, farmAreaUnit: "Hectares" });
    await ds.getRepository(FarmPlot).save({ farmerId: farmer.id, name: "Main farm", area: 9, areaUnit: "Acres", isDefault: true } as any);
  });

  const plan = (area: number, status: string, extra: any = {}) =>
    ds.getRepository(CropPlan).save({
      farmerId: farmer.id,
      plotId: 1,
      refCropId: "rice",
      cropName: "Rice",
      season: "Kharif",
      sowingDate: "2026-06-15",
      area,
      areaUnit: "Acres",
      budget: 1000,
      status,
      datasetVersion: "spec",
      ...extra,
    } as any);

  it("starts with the whole registered landholding free", async () => {
    const result = await land.allocation(farmer.id);
    expect(result).toMatchObject({ registered: { area: 9, unit: "Acres" }, allocated: 0, remaining: 9 });
  });

  it("sums every live crop and leaves finished ones out", async () => {
    await plan(4, "draft");
    await plan(3, "active");
    await plan(6, "completed");
    await plan(5, "cancelled");
    const result = await land.allocation(farmer.id);
    expect(result.allocated).toBe(7);
    expect(result.remaining).toBe(2);
    expect(result.crops).toHaveLength(2);
  });

  it("caps a new crop at what the other crops have left", async () => {
    await plan(4, "active");
    await plan(3, "pending_supervisor");
    // The example from the requirement: 9 acres, 4 + 3 allocated, 2 free.
    await expect(land.assertFits(farmer.id, 3, "Acres")).rejects.toThrow(/Your land is 9 Acres and only 2 Acres is still free \(7 Acres is already allocated/);
    await expect(land.assertFits(farmer.id, 2, "Acres")).resolves.toMatchObject({ remaining: 2 });
    await expect(land.assertFits(farmer.id, 2.01, "Acres")).rejects.toThrow(/Reduce this crop to 2 Acres or less/);
  });

  it("leaves the plan being edited out of its own check", async () => {
    const edited = await plan(4, "draft");
    await plan(3, "active");
    // Growing the draft from 4 to 6 still fits: 6 + 3 = 9.
    await expect(land.assertFits(farmer.id, 6, "Acres", { planId: edited.id })).resolves.toMatchObject({ allocated: 3 });
    await expect(land.assertFits(farmer.id, 7, "Acres", { planId: edited.id })).rejects.toThrow(/only 6 Acres/);
    // Without the exclusion the same area would be compared against 7 allocated.
    await expect(land.assertFits(farmer.id, 6, "Acres")).rejects.toThrow(/only 2 Acres/);
  });

  it("compares across units using the registered unit", async () => {
    // The farmer registered 2 hectares, which is about 4.94 acres.
    await expect(land.assertFits(other.id, 1, "Hectares")).resolves.toMatchObject({ remaining: 2 });
    await expect(land.assertFits(other.id, 4, "Acres")).resolves.toMatchObject({ remaining: 2 });
    await expect(land.assertFits(other.id, 10, "Acres")).rejects.toThrow(/only 2 Hectares/);
  });

  it("refuses to guess when the units cannot be reconciled", async () => {
    await ds.getRepository(CropPlan).save({
      farmerId: farmer.id,
      plotId: 1,
      refCropId: "rice",
      cropName: "Rice",
      season: "Kharif",
      sowingDate: "2026-06-15",
      area: 1,
      areaUnit: "Bigha",
      budget: 1000,
      status: "active",
      datasetVersion: "spec",
    } as any);
    await expect(land.assertFits(farmer.id, 1, "Acres")).rejects.toThrow(/cannot be compared|in Bigha/);
  });

  it("counts a legacy crop row once, and not when its plan already does", async () => {
    const accepted = await plan(2, "active");
    await ds.getRepository(Crop).save({
      name: "Rice",
      area: 2,
      status: "growing",
      createdBy: farmer.id,
      planId: accepted.id,
      estimatedBudget: 0,
      expectedYield: 0,
    } as any);
    await ds.getRepository(Crop).save({
      name: "Maize",
      area: 1,
      status: "growing",
      createdBy: farmer.id,
      estimatedBudget: 0,
      expectedYield: 0,
    } as any);
    const result = await land.allocation(farmer.id);
    // The plan (2) and the plain legacy crop (1); the plan's own crops row is not added again.
    expect(result.allocated).toBe(3);
  });

  it("asks for the land area when the profile has none", async () => {
    const blank = await ds.getRepository(User).save({
      name: "blank",
      role: "Farmer",
      email: "blank@spec.local",
      status: "active",
      farmerProfile: { location: { state: "Tamil Nadu" } },
    } as any) as User;
    await expect(land.assertFits(blank.id, 1, "Acres")).rejects.toThrow(/Add your total land area/);
    await expect(land.allocation(blank.id)).resolves.toMatchObject({ registered: null, remaining: null });
  });

  it("counts every live plan of the farmer and nothing of anyone else's", async () => {
    await plan(1, "draft");
    const otherPlot = await ds.getRepository(FarmPlot).save({
      farmerId: other.id,
      name: "Main farm",
      area: 2,
      areaUnit: "Hectares",
      isDefault: true,
    } as any);
    await ds.getRepository(CropPlan).save({
      farmerId: other.id,
      plotId: otherPlot.id,
      refCropId: "rice",
      cropName: "Rice",
      season: "Kharif",
      sowingDate: "2026-06-15",
      area: 50,
      areaUnit: "Acres",
      budget: 1000,
      status: "active",
      datasetVersion: "spec",
    } as any);
    const result = await land.allocation(farmer.id);
    expect(result.allocated).toBe(1);
    expect(result.remaining).toBe(8);
  });
});
