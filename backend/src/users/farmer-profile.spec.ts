import { BadRequestException } from "@nestjs/common";
import { prepareFarmerProfileUpdate } from "./farmer-profile.utils";

describe("farmer profile: the land area is required", () => {
  it("keeps the registered landholding as given", () => {
    const { profile } = prepareFarmerProfileUpdate({}, { farmArea: 9, farmAreaUnit: "Acres" });
    expect(profile.farmArea).toBe(9);
    expect(profile.farmAreaUnit).toBe("Acres");
  });

  it("keeps a unit written into the value", () => {
    const { profile } = prepareFarmerProfileUpdate({}, { farmArea: "5 Acres", farmAreaUnit: "Hectares" });
    expect(profile.farmAreaUnit).toBe("Acres");
  });

  it("rejects a save with no land area at all", () => {
    expect(() => prepareFarmerProfileUpdate({}, { soilType: "Clay" })).toThrow(BadRequestException);
    expect(() => prepareFarmerProfileUpdate({}, { soilType: "Clay" })).toThrow(/total land area/);
  });

  it("rejects an area that is not a positive number", () => {
    expect(() => prepareFarmerProfileUpdate({}, { farmArea: 0 })).toThrow(/greater than 0/);
    expect(() => prepareFarmerProfileUpdate({}, { farmArea: "abc" })).toThrow(/greater than 0/);
  });

  it("rejects a unit that cannot be compared", () => {
    expect(() => prepareFarmerProfileUpdate({}, { farmArea: 2, farmAreaUnit: "Parsecs" })).toThrow(/area unit/);
  });

  it("lets a profile that already has land be edited without resending it", () => {
    const { profile } = prepareFarmerProfileUpdate({ farmArea: 9, farmAreaUnit: "Acres" }, { soilType: "Clay" });
    expect(profile).toMatchObject({ farmArea: 9, farmAreaUnit: "Acres", soilType: "Clay" });
  });

  it("does not overwrite the registered land with the crops grown on it", () => {
    // The crop list must not become the landholding: they are different numbers.
    const { profile } = prepareFarmerProfileUpdate(
      { farmArea: 9, farmAreaUnit: "Acres" },
      { crops: [{ cropName: "Rice", area: 4 }, { cropName: "Maize", area: 3 }] },
    );
    expect(profile.farmArea).toBe(9);
    expect(profile.crops).toHaveLength(2);
  });
});
