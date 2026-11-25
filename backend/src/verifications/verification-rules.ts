/**
 * Pure verification rules.
 *
 * All date/age/experience maths lives here so the API, the UI and the tests
 * share exactly one implementation. Nothing in this file touches a database.
 */
import { createHmac } from "crypto";
import {
  AGE_MAX,
  AGE_MIN,
  CERTIFICATION_TYPES,
  CertificationType,
  DEGREE_LEVELS,
  DegreeLevel,
  GOVERNMENT_ID_TYPE,
  GovernmentIdType,
  MAX_EXPERIENCE_YEARS,
  MIN_GRADUATION_AGE,
  MIN_GRADUATION_YEAR,
  VERIFICATION_STATUS,
  VERIFICATION_TRANSITIONS,
  VerificationStatus,
} from "./verification.constants";

export interface RuleIssue {
  field: string;
  message: string;
}

export interface EducationInput {
  degreeLevel: DegreeLevel;
  program: string;
  specialization?: string | null;
  institutionId?: number | null;
  institutionName?: string | null;
  state: string;
  graduationYear: number;
}

export interface ExperienceInput {
  years: number;
  employer?: string | null;
  startDate?: string | null;
  skills?: string | null;
}

export interface CertificationInput {
  type: CertificationType;
  name?: string | null;
  issuer: string;
  issueDate: string;
  expiryDate?: string | null;
  description?: string | null;
}

/** Parse a strict YYYY-MM-DD date at UTC noon (immune to TZ drift). */
export function parseIsoDate(value?: string | null): Date | null {
  if (!value || typeof value !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return null;
  const [y, m, d] = value.trim().split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

export function toIsoDate(date: Date): string {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

export function startOfToday(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12));
}

/** Calendar-accurate age in whole years. */
export function ageOn(dob: Date, on: Date): number {
  let age = on.getUTCFullYear() - dob.getUTCFullYear();
  const monthDelta = on.getUTCMonth() - dob.getUTCMonth();
  if (monthDelta < 0 || (monthDelta === 0 && on.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export function validateDob(
  dobValue: string | null | undefined,
  today: Date = startOfToday(),
): { issues: RuleIssue[]; dob: Date | null; age: number | null } {
  const issues: RuleIssue[] = [];
  const dob = parseIsoDate(dobValue);
  if (!dob) {
    issues.push({ field: "personal.dob", message: "Date of birth is required (YYYY-MM-DD)." });
    return { issues, dob: null, age: null };
  }
  if (dob.getTime() > today.getTime()) {
    issues.push({ field: "personal.dob", message: "Date of birth cannot be in the future." });
    return { issues, dob, age: null };
  }
  const age = ageOn(dob, today);
  if (age < AGE_MIN) {
    issues.push({ field: "personal.dob", message: `You must be at least ${AGE_MIN} years old.` });
  }
  if (age > AGE_MAX) {
    issues.push({ field: "personal.dob", message: `Age above ${AGE_MAX} years is not eligible.` });
  }
  return { issues, dob, age };
}

export function validateEducation(
  education: EducationInput,
  dob: Date | null,
  today: Date = startOfToday(),
): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const level = education?.degreeLevel;
  if (!level || !DEGREE_LEVELS.includes(level)) {
    issues.push({ field: "education.degreeLevel", message: "Select a valid degree level." });
  }
  if (!education?.program || education.program.trim().length < 2) {
    issues.push({ field: "education.program", message: "Select your degree programme." });
  }
  const needsSpecialization = level === "PG" || level === "PhD";
  if (needsSpecialization && !education?.specialization?.trim()) {
    issues.push({
      field: "education.specialization",
      message: `Specialization is required for ${level} qualifications.`,
    });
  }
  const hasReference = Number.isFinite(Number(education?.institutionId)) && Number(education?.institutionId) > 0;
  if (!hasReference && (!education?.institutionName || education.institutionName.trim().length < 3)) {
    issues.push({
      field: "education.institutionName",
      message: "Enter your institution (at least 3 characters) or pick it from the list.",
    });
  }
  if (!education?.state?.trim()) {
    issues.push({ field: "education.state", message: "State is required." });
  }

  const currentYear = today.getUTCFullYear();
  const year = Number(education?.graduationYear);
  if (!Number.isInteger(year)) {
    issues.push({ field: "education.graduationYear", message: "Graduation year is required." });
  } else {
    if (year < MIN_GRADUATION_YEAR || year > currentYear) {
      issues.push({
        field: "education.graduationYear",
        message: `Graduation year must be between ${MIN_GRADUATION_YEAR} and ${currentYear}.`,
      });
    }
    if (dob && level && DEGREE_LEVELS.includes(level)) {
      const earliest = dob.getUTCFullYear() + MIN_GRADUATION_AGE[level];
      if (year < earliest) {
        issues.push({
          field: "education.graduationYear",
          message: `A ${level} graduate born in ${dob.getUTCFullYear()} cannot have graduated before ${earliest}.`,
        });
      }
    }
  }
  return issues;
}

export function validateExperience(
  experience: ExperienceInput | null | undefined,
  graduationYear: number | null | undefined,
  today: Date = startOfToday(),
): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const years = Number(experience?.years ?? 0);
  if (!Number.isInteger(years) || years < 0 || years > MAX_EXPERIENCE_YEARS) {
    issues.push({
      field: "experience.years",
      message: `Experience must be a whole number between 0 and ${MAX_EXPERIENCE_YEARS}.`,
    });
    return issues;
  }
  const currentYear = today.getUTCFullYear();
  const gradYear = Number(graduationYear);
  if (Number.isInteger(gradYear)) {
    const maxPossible = currentYear - gradYear;
    if (years > maxPossible) {
      issues.push({
        field: "experience.years",
        message:
          maxPossible <= 0
            ? "You graduated this year, so professional experience must be 0."
            : `Experience cannot exceed ${maxPossible} year(s) since your ${gradYear} graduation.`,
      });
    }
  }

  const start = experience?.startDate ? parseIsoDate(experience.startDate) : null;
  if (experience?.startDate && !start) {
    issues.push({ field: "experience.startDate", message: "Enter a valid employment start date." });
  }
  if (start) {
    if (start.getTime() > today.getTime()) {
      issues.push({ field: "experience.startDate", message: "Employment start date cannot be in the future." });
    }
    if (Number.isInteger(gradYear) && start.getUTCFullYear() < gradYear) {
      issues.push({
        field: "experience.startDate",
        message: "Employment cannot start before your graduation year.",
      });
    }
  }
  if (years > 0) {
    if (!experience?.employer || experience.employer.trim().length < 2) {
      issues.push({ field: "experience.employer", message: "Employer is required when you have experience." });
    }
    if (!experience?.startDate) {
      issues.push({ field: "experience.startDate", message: "Employment start date is required when you have experience." });
    }
  }
  return issues;
}

export function validateCertifications(
  certifications: CertificationInput[] | null | undefined,
  today: Date = startOfToday(),
): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const list = Array.isArray(certifications) ? certifications : [];
  if (!list.length) {
    issues.push({ field: "certifications", message: "Add your Certified Crop Advisor (CCA) certification." });
    return issues;
  }
  const types = list.map((c) => c?.type).filter(Boolean) as CertificationType[];
  if (!types.includes("CCA")) {
    issues.push({ field: "certifications.cca", message: "The Certified Crop Advisor (CCA) certification is required." });
  }
  list.forEach((cert, index) => {
    const prefix = `certifications.${index}`;
    if (!cert?.type || !CERTIFICATION_TYPES.includes(cert.type)) {
      issues.push({ field: `${prefix}.type`, message: `Certification #${index + 1}: choose a supported certification type.` });
      return;
    }
    if (!cert.issuer || cert.issuer.trim().length < 2) {
      issues.push({ field: `${prefix}.issuer`, message: `Certification #${index + 1}: issuing authority is required.` });
    }
    const issueDate = parseIsoDate(cert.issueDate);
    if (!issueDate) {
      issues.push({ field: `${prefix}.issueDate`, message: `Certification #${index + 1}: issue date is required.` });
    } else if (issueDate.getTime() > today.getTime()) {
      issues.push({ field: `${prefix}.issueDate`, message: `Certification #${index + 1}: issue date cannot be in the future.` });
    }
    if (cert.expiryDate) {
      const expiry = parseIsoDate(cert.expiryDate);
      if (!expiry) {
        issues.push({ field: `${prefix}.expiryDate`, message: `Certification #${index + 1}: expiry date is invalid.` });
      } else if (issueDate && expiry.getTime() <= issueDate.getTime()) {
        issues.push({ field: `${prefix}.expiryDate`, message: `Certification #${index + 1}: expiry must be after the issue date.` });
      } else if (expiry.getTime() < today.getTime()) {
        issues.push({ field: `${prefix}.expiryDate`, message: `Certification #${index + 1}: this certification has expired.` });
      }
    }
  });
  return issues;
}

export interface GovernmentIdResult {
  issues: RuleIssue[];
  normalized: string;
  masked: string;
}

export function normalizeGovernmentId(type: GovernmentIdType, raw: string): string {
  const value = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return value;
}

export function validateGovernmentId(
  type: GovernmentIdType,
  raw: string,
): GovernmentIdResult {
  const issues: RuleIssue[] = [];
  const normalized = normalizeGovernmentId(type, raw);
  const patterns: Record<GovernmentIdType, RegExp> = {
    AADHAAR: /^[2-9][0-9]{11}$/,
    PAN: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
    PASSPORT: /^[A-Z][0-9]{7}$/,
    DRIVING_LICENSE: /^[A-Z]{2}[0-9]{11,13}$/,
    VOTER_ID: /^[A-Z]{3}[0-9]{7}$/,
  };
  if (!GOVERNMENT_ID_TYPES_INCLUDES(type)) {
    issues.push({ field: "identity.governmentIdType", message: "Choose a supported government ID type." });
  } else if (!patterns[type].test(normalized)) {
    const hints: Record<GovernmentIdType, string> = {
      AADHAAR: "Aadhaar must be 12 digits and cannot start with 0 or 1.",
      PAN: "PAN must look like ABCDE1234F.",
      PASSPORT: "Passport number must be one letter followed by 7 digits.",
      DRIVING_LICENSE: "Driving licence must be 2 letters followed by 11-13 digits.",
      VOTER_ID: "Voter ID must be 3 letters followed by 7 digits.",
    };
    issues.push({ field: "identity.governmentIdNumber", message: hints[type] });
  }
  return { issues, normalized, masked: maskGovernmentId(type, normalized) };
}

function GOVERNMENT_ID_TYPES_INCLUDES(type: any): type is GovernmentIdType {
  return Object.values(GOVERNMENT_ID_TYPE).includes(type);
}

export function maskGovernmentId(type: GovernmentIdType, normalized: string): string {
  const tail = normalized.slice(-4);
  if (type === "AADHAAR") return `XXXX XXXX ${tail}`;
  return `${"X".repeat(Math.max(0, normalized.length - 4))}${tail}`;
}

export function fingerprintGovernmentId(secret: string, normalized: string): string {
  return createHmac("sha256", secret).update(normalized).digest("hex");
}

export function canTransition(
  from: VerificationStatus | null | undefined,
  to: VerificationStatus,
): boolean {
  if (!from) return to === VERIFICATION_STATUS.PENDING;
  const allowed = VERIFICATION_TRANSITIONS[from as VerificationStatus];
  return Array.isArray(allowed) && allowed.includes(to);
}

export function assertTransition(
  from: VerificationStatus | null | undefined,
  to: VerificationStatus,
  action = "Change status",
): void {
  if (!canTransition(from, to)) {
    throw new Error(
      `${action} is not allowed from ${from || "NONE"} to ${to}.`,
    );
  }
}

/** Numeric year difference used by reference validation and UI hints. */
export function yearsSince(year: number, today: Date = startOfToday()): number {
  return Math.max(0, today.getUTCFullYear() - year);
}

export function isDegreeLevel(value: any): value is DegreeLevel {
  return DEGREE_LEVELS.includes(value);
}
