// Eligibility rules carried over from the original verification module. Pure: no database.
import { STATES } from '../farmer/options';
import { verhoeffValid } from './verhoeff';

export const STATUS = {
  Draft: 'DRAFT', Pending: 'PENDING_VERIFICATION', UnderReview: 'UNDER_REVIEW', InfoRequested: 'INFO_REQUESTED',
  Verified: 'VERIFIED', Rejected: 'REJECTED', Suspended: 'SUSPENDED', Expired: 'EXPIRED',
} as const;
// The applicant may change and (re)submit only in these. Expired is added so a lapsed supervisor can renew.
export const EDITABLE: string[] = [STATUS.Draft, STATUS.InfoRequested, STATUS.Rejected, STATUS.Expired];

// CERTIFICATE belongs to a certification entry; the CCA entry must have one.
export const REQUIRED_DOCUMENTS = ['GOVERNMENT_ID', 'DEGREE_CERTIFICATE', 'PASSPORT_PHOTO', 'LIVE_SELFIE'];
export const DOCUMENT_TYPES = [...REQUIRED_DOCUMENTS, 'CERTIFICATE', 'EXPERIENCE_CERTIFICATE', 'OTHER'];
export const IMAGE_ONLY = ['PASSPORT_PHOTO', 'LIVE_SELFIE'];
export const MAX_DOCUMENTS = 10;
export const CERTIFICATION_TYPES = ['CCA', 'ORGANIC_AGRICULTURE', 'SOIL_SCIENCE', 'AGRONOMY', 'OTHER'];
export const DEGREE_LEVELS = ['UG', 'PG', 'PhD', 'Diploma'];
export const ID_TYPES = ['AADHAAR', 'PAN', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID'];
export const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];
export const CONSENT_VERSION = '2026-11';
export const CLAIM_MINUTES = 120;
export const VALIDITY_MONTHS = 12;

export interface Issue { field: string; message: string }
export interface Draft {
  personal?: { dob: string; gender?: string };
  education?: { degreeLevel: string; program: string; specialization?: string; institutionName: string; state: string; graduationYear: number };
  experience?: { years: number; employer?: string; startDate?: string; skills?: string };
  certifications?: { id: string; type: string; name?: string; issuer: string; issueDate: string; expiryDate?: string; description?: string }[];
  identity?: { governmentIdType: string; masked: string };
  consent?: { version: string; acceptedAt: string };
}

export function parseDate(value?: string): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + 'T12:00:00Z');
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export function validateDraft(draft: Draft, today = new Date()): Issue[] {
  const issues: Issue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });
  const year = today.getUTCFullYear();
  const { personal, education, experience, certifications } = draft;

  const dob = parseDate(personal?.dob);
  if (personal) {
    if (!dob) add('personal.dob', 'Date of birth is required.');
    else {
      const age = Math.floor((today.getTime() - dob.getTime()) / (365.2425 * 86_400_000));
      if (age < 18) add('personal.dob', 'You must be at least 18 years old.');
      if (age > 70) add('personal.dob', 'Age above 70 years is not eligible.');
    }
  }
  if (education) {
    const { degreeLevel, specialization, state, graduationYear } = education;
    if ((degreeLevel === 'PG' || degreeLevel === 'PhD') && !specialization) add('education.specialization', `Specialization is required for ${degreeLevel} qualifications.`);
    if (!STATES.includes(state)) add('education.state', 'Select a valid Indian state or union territory.');
    if (graduationYear < 1950 || graduationYear > year) add('education.graduationYear', `Graduation year must be between 1950 and ${year}.`);
    const minimumAge = { UG: 17, Diploma: 17, PG: 20, PhD: 22 }[degreeLevel] ?? 17;
    if (dob && graduationYear < dob.getUTCFullYear() + minimumAge) add('education.graduationYear', `A ${degreeLevel} graduate born in ${dob.getUTCFullYear()} cannot have graduated before ${dob.getUTCFullYear() + minimumAge}.`);
  }
  if (experience) {
    const graduated = education?.graduationYear;
    if (graduated && experience.years > Math.max(0, year - graduated)) add('experience.years', `Experience cannot exceed ${Math.max(0, year - graduated)} year(s) since graduation.`);
    const start = parseDate(experience.startDate);
    if (experience.startDate && !start) add('experience.startDate', 'Enter a valid employment start date.');
    if (start && start > today) add('experience.startDate', 'Employment start date cannot be in the future.');
    if (start && graduated && start.getUTCFullYear() < graduated) add('experience.startDate', 'Employment cannot start before your graduation year.');
    if (experience.years > 0) {
      if (!experience.employer) add('experience.employer', 'Employer is required when you have experience.');
      if (!experience.startDate) add('experience.startDate', 'Employment start date is required when you have experience.');
    }
  }
  if (certifications) {
    if (!certifications.some((c) => c.type === 'CCA')) add('certifications', 'The Certified Crop Advisor (CCA) certification is required.');
    certifications.forEach((cert, index) => {
      const at = `certifications.${index}`;
      const issued = parseDate(cert.issueDate);
      if (!issued) add(`${at}.issueDate`, 'Issue date is required.');
      else if (issued > today) add(`${at}.issueDate`, 'Issue date cannot be in the future.');
      if (cert.expiryDate) {
        const expiry = parseDate(cert.expiryDate);
        if (!expiry) add(`${at}.expiryDate`, 'Expiry date is invalid.');
        else if (issued && expiry <= issued) add(`${at}.expiryDate`, 'Expiry must be after the issue date.');
        else if (expiry < today) add(`${at}.expiryDate`, 'This certification has expired.');
      }
    });
  }
  return issues;
}

const ID_RULES: Record<string, [RegExp, string]> = {
  AADHAAR: [/^[2-9][0-9]{11}$/, 'Aadhaar must be 12 digits and cannot start with 0 or 1.'],
  PAN: [/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN must look like ABCDE1234F.'],
  PASSPORT: [/^[A-Z][0-9]{7}$/, 'Passport number must be one letter followed by 7 digits.'],
  DRIVING_LICENSE: [/^[A-Z]{2}[0-9]{11,13}$/, 'Driving licence must be 2 letters followed by 11-13 digits.'],
  VOTER_ID: [/^[A-Z]{3}[0-9]{7}$/, 'Voter ID must be 3 letters followed by 7 digits.'],
};

export function checkGovernmentId(type: string, raw: string) {
  // Spaces and hyphens are separators; anything else is a mistake, not something to drop.
  const normalized = raw.toUpperCase().replace(/[\s-]/g, '');
  const [pattern, message] = ID_RULES[type];
  const tail = normalized.slice(-4);
  const masked = type === 'AADHAAR' ? `XXXX XXXX ${tail}` : 'X'.repeat(Math.max(0, normalized.length - 4)) + tail;
  const problem = !pattern.test(normalized) ? message
    : type === 'AADHAAR' && !verhoeffValid(normalized) ? 'This is not a valid Aadhaar number. Check the digits.' : null;
  return { normalized, masked, problem };
}
