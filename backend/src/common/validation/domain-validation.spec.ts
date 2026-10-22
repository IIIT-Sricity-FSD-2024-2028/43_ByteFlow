import {
  assertDateOrder,
  assertIsoDate,
  assertMoney,
  assertNumber,
  assertText,
  LIMITS,
} from "./domain-validation";

describe("Domain validation helpers (Feature 7)", () => {
  it("enforces text length limits", () => {
    expect(assertText("Wheat", "name", { required: true })).toBe("Wheat");
    expect(() => assertText("", "name", { required: true })).toThrow(/required/);
    expect(() => assertText("x".repeat(101), "name")).toThrow(/100 characters or fewer/);
    expect(() => assertText("ab", "title", { min: 3 })).toThrow(/at least 3/);
  });

  it("rejects negative, non-numeric and oversized amounts", () => {
    expect(assertMoney("1250.50", "amount")).toBe(1250.5);
    expect(() => assertMoney(-1, "amount")).toThrow(/at least 0/);
    expect(() => assertMoney("abc", "amount")).toThrow(/valid number/);
    expect(() => assertMoney(Infinity, "amount")).toThrow(/valid number/);
    expect(() => assertMoney(1_000_000_001, "amount")).toThrow(/at most/);
  });

  it("validates calendar dates and ordering", () => {
    expect(assertIsoDate("2026-02-28", "sowingDate")).toBe("2026-02-28");
    expect(() => assertIsoDate("2026-02-30", "sowingDate")).toThrow(/valid calendar date/);
    expect(() => assertIsoDate("28/02/2026", "sowingDate")).toThrow(/YYYY-MM-DD/);
    expect(() => assertDateOrder("2026-05-10", "sowing date", "2026-03-10", "harvest date")).toThrow(
      /cannot be before/,
    );
    expect(() => assertDateOrder("2026-01-10", "sowing date", "2026-03-10", "harvest date")).not.toThrow();
  });

  it("bounds quantities and rejects NaN/booleans", () => {
    expect(assertNumber("12.5", "fieldSize", { max: LIMITS.AREA_MAX })).toBe(12.5);
    expect(() => assertNumber(NaN, "quantity")).toThrow(/finite number/);
    expect(() => assertNumber(true, "quantity")).toThrow(/must be a number/);
    expect(() => assertNumber(-2, "quantity")).toThrow(/at least 0/);
    expect(() => assertNumber(999999, "quantity")).toThrow(/at most/);
  });
});
