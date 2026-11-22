import { getFarmSize, pricePlan } from "./plan-pricing";

describe("Plan pricing", () => {
  it.each([
    [0.5, "Acres", 1], [2, "Acres", 1], [2.01, "Acres", 1.2], [5, "Acres", 1.2],
    [7, "Acres", 1.5], [10, "Acres", 1.5], [10.1, "Acres", 2], [50, "Acres", 2],
    [51, "Acres", 2.5], [80, "Gunta", 1], [81, "Gunta", 1.2], [3, "Hectares", 1.5],
    ["7", undefined, 1.5], ["2-5 Acres", undefined, 1.2], ["50+", "Acres", 2.5],
    ["6 Acres", "Hectares", 1.5],
  ])("prices %s %s at x%s", (farmArea, farmAreaUnit, multiplier) => {
    expect(getFarmSize({ farmArea, farmAreaUnit }).multiplier).toBe(multiplier);
  });

  it("prefers the land area over an out-of-date band", () => {
    expect(getFarmSize({ farmArea: 7, landSize: "1-2" }).multiplier).toBe(1.5);
  });

  it.each([null, {}, { farmArea: "" }, { farmArea: 0 }, { farmArea: -4 }, { farmArea: "lots" }])(
    "refuses to guess a band for %j",
    (profile) => {
      expect(() => getFarmSize(profile)).toThrow(/land area/);
    },
  );

  it("refuses to guess the size of a bigha", () => {
    expect(() => getFarmSize({ farmArea: 8, farmAreaUnit: "Bigha" })).toThrow(/differs by state/);
  });

  it.each([["monthly", 8250], ["yearly", 89100], ["5-years", 371250]])(
    "totals a %s cycle",
    (cycle, total) => {
      expect(pricePlan(5500, { farmArea: 6 }, cycle as string).totalPrice).toBe(total);
    },
  );

  it.each(["weekly", "constructor"])("rejects the %s cycle", (cycle) => {
    expect(() => pricePlan(5500, { farmArea: 6 }, cycle)).toThrow(/Billing cycle/);
  });
});
