import { BadRequestException } from "@nestjs/common";

/** Server-side source of truth for what a supervision plan costs. */
const SIZE_BANDS = [
  { key: "1-2", maxAcres: 2, label: "1-2 acres", multiplier: 1 },
  { key: "2-5", maxAcres: 5, label: "2-5 acres", multiplier: 1.2 },
  { key: "5-10", maxAcres: 10, label: "5-10 acres", multiplier: 1.5 },
  { key: "10-50", maxAcres: 50, label: "10-50 acres", multiplier: 2 },
  { key: "50+", maxAcres: Infinity, label: "50+ acres", multiplier: 2.5 },
];

export const BILLING_CYCLES = {
  monthly: { label: "Monthly", months: 1, discount: 0 },
  yearly: { label: "Yearly", months: 12, discount: 0.1 },
  "5-years": { label: "5 Years", months: 60, discount: 0.25 },
};

const ACRES_PER_UNIT: Record<string, number> = {
  acres: 1,
  hectares: 2.47105,
  gunta: 1 / 40,
};

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * The price band for a farmer's land. There is no default band: guessing the
 * smallest is what used to undercharge larger farms.
 */
export function getFarmSize(profile: any) {
  const land = profile?.landDetails ?? profile?.farmDetails ?? {};
  let value = String(
    profile?.farmArea ?? land.totalAcreage ?? land.area ?? profile?.landSize ?? "",
  )
    .trim()
    .toLowerCase();
  let unit = String(profile?.farmAreaUnit || "Acres").toLowerCase();
  // Older profiles wrote the unit into the value, e.g. "2-5 Acres".
  if (/acres?$/.test(value)) {
    value = value.replace(/\s*acres?$/, "");
    unit = "acres";
  }

  if (unit === "acres") {
    const band = SIZE_BANDS.find((item) => item.key === value);
    if (band) return { label: band.label, multiplier: band.multiplier };
  }

  const area = Number(value);
  if (!value || !Number.isFinite(area) || area <= 0) {
    throw new BadRequestException(
      "Add your land area to your farm profile before choosing a plan.",
    );
  }
  if (!ACRES_PER_UNIT[unit]) {
    throw new BadRequestException(
      "The size of a bigha differs by state. Update your farm profile with the land area in acres, hectares or gunta.",
    );
  }
  // Four decimals so that 80 gunta is exactly 2 acres.
  const acres = Number((area * ACRES_PER_UNIT[unit]).toFixed(4));
  const band = SIZE_BANDS.find((item) => acres <= item.maxAcres)!;
  return { label: band.label, multiplier: band.multiplier };
}

export function pricePlan(basePrice: number, profile: any, billingCycle = "monthly") {
  if (!Object.prototype.hasOwnProperty.call(BILLING_CYCLES, billingCycle)) {
    throw new BadRequestException("Billing cycle must be monthly, yearly or 5-years.");
  }
  const cycle = BILLING_CYCLES[billingCycle as keyof typeof BILLING_CYCLES];
  const { label, multiplier } = getFarmSize(profile);
  const monthly = round2(Number(basePrice) * multiplier);
  return {
    billingCycle,
    farmSize: label,
    farmSizeMultiplier: multiplier,
    calculatedPrice: monthly,
    totalPrice: round2(monthly * (1 - cycle.discount) * cycle.months),
  };
}
