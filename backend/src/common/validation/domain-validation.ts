import { BadRequestException } from "@nestjs/common";

/**
 * Shared domain validation (Feature 7).
 * Frontend validation is a convenience; these checks protect the API from
 * tampered requests and keep stored data inside documented domain limits.
 */

export const LIMITS = {
  TEXT_SHORT: 100,
  TEXT_MEDIUM: 500,
  TEXT_LONG: 5000,
  MONEY_MAX: 1_000_000_000, // ₹1 billion
  AREA_MAX: 100_000, // acres/hectares depending on farm unit
  QUANTITY_MAX: 100_000,
};

export function assertText(
  value: unknown,
  field: string,
  { required = false, min = 0, max = LIMITS.TEXT_SHORT }: { required?: boolean; min?: number; max?: number } = {},
): string | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) throw new BadRequestException(`${field} is required`);
    return undefined;
  }
  const text = String(value).trim();
  if (text.length < min) {
    throw new BadRequestException(`${field} must be at least ${min} characters`);
  }
  if (text.length > max) {
    throw new BadRequestException(`${field} must be ${max} characters or fewer`);
  }
  return text;
}

export function assertMoney(value: unknown, field: string, { min = 0, max = LIMITS.MONEY_MAX, required = false } = {}): number | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) throw new BadRequestException(`${field} is required`);
    return undefined;
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    throw new BadRequestException(`${field} must be a valid number`);
  }
  if (amount < min) {
    throw new BadRequestException(`${field} must be at least ${min}`);
  }
  if (amount > max) {
    throw new BadRequestException(`${field} must be at most ${max}`);
  }
  return amount;
}

export function assertIsoDate(value: unknown, field: string, { required = false } = {}): string | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) throw new BadRequestException(`${field} is required`);
    return undefined;
  }
  const text = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new BadRequestException(`${field} must be a date in YYYY-MM-DD format`);
  }
  const parsed = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) {
    throw new BadRequestException(`${field} is not a valid calendar date`);
  }
  return text;
}

export function assertDateOrder(
  start: string | undefined,
  startLabel: string,
  end: string | undefined,
  endLabel: string,
): void {
  if (!start || !end) return;
  if (end < start) {
    throw new BadRequestException(`${endLabel} (${end}) cannot be before ${startLabel} (${start})`);
  }
}

/** Numeric field with explicit bounds (quantities, field sizes, stock). */
export function assertNumber(
  value: unknown,
  field: string,
  { min = 0, max = LIMITS.QUANTITY_MAX, required = false } = {},
): number | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) throw new BadRequestException(`${field} is required`);
    return undefined;
  }
  if (typeof value === "boolean") {
    throw new BadRequestException(`${field} must be a number`);
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    throw new BadRequestException(`${field} must be a finite number`);
  }
  if (amount < min) throw new BadRequestException(`${field} must be at least ${min}`);
  if (amount > max) throw new BadRequestException(`${field} must be at most ${max}`);
  return amount;
}
