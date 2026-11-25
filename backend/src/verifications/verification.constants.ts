/**
 * Supervisor verification domain constants.
 *
 * Every state, document type and certification type the API accepts is
 * declared here. Services, DTOs and the UI all read from these lists so the
 * client and the server cannot drift apart.
 */

export const VERIFICATION_STATUS = {
  PENDING: "PENDING_VERIFICATION",
  UNDER_REVIEW: "UNDER_REVIEW",
  INFO_REQUESTED: "INFO_REQUESTED",
  VERIFIED: "VERIFIED",
  REJECTED: "REJECTED",
  SUSPENDED: "SUSPENDED",
  EXPIRED: "EXPIRED",
} as const;

export type VerificationStatus =
  (typeof VERIFICATION_STATUS)[keyof typeof VERIFICATION_STATUS];

export const VERIFICATION_STATUSES: VerificationStatus[] = [
  VERIFICATION_STATUS.PENDING,
  VERIFICATION_STATUS.UNDER_REVIEW,
  VERIFICATION_STATUS.INFO_REQUESTED,
  VERIFICATION_STATUS.VERIFIED,
  VERIFICATION_STATUS.REJECTED,
  VERIFICATION_STATUS.SUSPENDED,
  VERIFICATION_STATUS.EXPIRED,
];

/**
 * Allowed state transitions. A transition that is not listed here is rejected
 * by the service — there is no implicit "just save the status" path.
 */
export const VERIFICATION_TRANSITIONS: Record<
  VerificationStatus,
  VerificationStatus[]
> = {
  PENDING_VERIFICATION: [VERIFICATION_STATUS.UNDER_REVIEW],
  UNDER_REVIEW: [
    VERIFICATION_STATUS.INFO_REQUESTED,
    VERIFICATION_STATUS.VERIFIED,
    VERIFICATION_STATUS.REJECTED,
    // Releasing a claim returns the application to the queue.
    VERIFICATION_STATUS.PENDING,
  ],
  INFO_REQUESTED: [VERIFICATION_STATUS.PENDING],
  REJECTED: [VERIFICATION_STATUS.PENDING],
  VERIFIED: [VERIFICATION_STATUS.SUSPENDED, VERIFICATION_STATUS.EXPIRED],
  SUSPENDED: [VERIFICATION_STATUS.UNDER_REVIEW, VERIFICATION_STATUS.VERIFIED],
  EXPIRED: [VERIFICATION_STATUS.UNDER_REVIEW],
};

/** States from which a supervisor may create a new submission version. */
export const SUBMITTABLE_FROM: Array<VerificationStatus | "NONE"> = [
  "NONE",
  VERIFICATION_STATUS.REJECTED,
  VERIFICATION_STATUS.INFO_REQUESTED,
];

export const VERIFICATION_DOCUMENT_TYPE = {
  GOVERNMENT_ID: "GOVERNMENT_ID",
  DEGREE_CERTIFICATE: "DEGREE_CERTIFICATE",
  CCA_CERTIFICATE: "CCA_CERTIFICATE",
  PASSPORT_PHOTO: "PASSPORT_PHOTO",
  LIVE_SELFIE: "LIVE_SELFIE",
  EXPERIENCE_CERTIFICATE: "EXPERIENCE_CERTIFICATE",
  OTHER: "OTHER",
} as const;

export type VerificationDocumentType =
  (typeof VERIFICATION_DOCUMENT_TYPE)[keyof typeof VERIFICATION_DOCUMENT_TYPE];

export const VERIFICATION_DOCUMENT_TYPES: VerificationDocumentType[] = [
  VERIFICATION_DOCUMENT_TYPE.GOVERNMENT_ID,
  VERIFICATION_DOCUMENT_TYPE.DEGREE_CERTIFICATE,
  VERIFICATION_DOCUMENT_TYPE.CCA_CERTIFICATE,
  VERIFICATION_DOCUMENT_TYPE.PASSPORT_PHOTO,
  VERIFICATION_DOCUMENT_TYPE.LIVE_SELFIE,
  VERIFICATION_DOCUMENT_TYPE.EXPERIENCE_CERTIFICATE,
  VERIFICATION_DOCUMENT_TYPE.OTHER,
];

/** Document types that every application must contain. */
export const REQUIRED_DOCUMENT_TYPES: VerificationDocumentType[] = [
  VERIFICATION_DOCUMENT_TYPE.GOVERNMENT_ID,
  VERIFICATION_DOCUMENT_TYPE.DEGREE_CERTIFICATE,
  VERIFICATION_DOCUMENT_TYPE.CCA_CERTIFICATE,
  VERIFICATION_DOCUMENT_TYPE.PASSPORT_PHOTO,
  VERIFICATION_DOCUMENT_TYPE.LIVE_SELFIE,
];

export const CERTIFICATION_TYPE = {
  CCA: "CCA",
  ORGANIC_AGRICULTURE: "ORGANIC_AGRICULTURE",
  SOIL_SCIENCE: "SOIL_SCIENCE",
  AGRONOMY: "AGRONOMY",
  OTHER: "OTHER",
} as const;

export type CertificationType =
  (typeof CERTIFICATION_TYPE)[keyof typeof CERTIFICATION_TYPE];

export const CERTIFICATION_TYPES: CertificationType[] = [
  CERTIFICATION_TYPE.CCA,
  CERTIFICATION_TYPE.ORGANIC_AGRICULTURE,
  CERTIFICATION_TYPE.SOIL_SCIENCE,
  CERTIFICATION_TYPE.AGRONOMY,
  CERTIFICATION_TYPE.OTHER,
];

export const CERTIFICATION_LABELS: Record<CertificationType, string> = {
  CCA: "Certified Crop Advisor (CCA)",
  ORGANIC_AGRICULTURE: "Organic Agriculture Specialist",
  SOIL_SCIENCE: "Soil Science Specialist",
  AGRONOMY: "Agronomy Specialist",
  OTHER: "Other Professional Certification",
};

export const REQUIRED_CERTIFICATION_TYPE: CertificationType =
  CERTIFICATION_TYPE.CCA;

export const DEGREE_LEVEL = {
  UG: "UG",
  PG: "PG",
  PHD: "PhD",
  DIPLOMA: "Diploma",
} as const;

export type DegreeLevel = (typeof DEGREE_LEVEL)[keyof typeof DEGREE_LEVEL];

export const DEGREE_LEVELS: DegreeLevel[] = [
  DEGREE_LEVEL.UG,
  DEGREE_LEVEL.PG,
  DEGREE_LEVEL.PHD,
  DEGREE_LEVEL.DIPLOMA,
];

/** Minimum age (calendar years) at graduation, per level. */
export const MIN_GRADUATION_AGE: Record<DegreeLevel, number> = {
  UG: 17,
  Diploma: 17,
  PG: 20,
  PhD: 22,
};

export const AGE_MIN = 18;
export const AGE_MAX = 70;
export const MIN_GRADUATION_YEAR = 1950;
export const MAX_EXPERIENCE_YEARS = 50;

export const GOVERNMENT_ID_TYPE = {
  AADHAAR: "AADHAAR",
  PAN: "PAN",
  PASSPORT: "PASSPORT",
  DRIVING_LICENSE: "DRIVING_LICENSE",
  VOTER_ID: "VOTER_ID",
} as const;

export type GovernmentIdType =
  (typeof GOVERNMENT_ID_TYPE)[keyof typeof GOVERNMENT_ID_TYPE];

export const GOVERNMENT_ID_TYPES: GovernmentIdType[] = [
  GOVERNMENT_ID_TYPE.AADHAAR,
  GOVERNMENT_ID_TYPE.PAN,
  GOVERNMENT_ID_TYPE.PASSPORT,
  GOVERNMENT_ID_TYPE.DRIVING_LICENSE,
  GOVERNMENT_ID_TYPE.VOTER_ID,
];

export const GOVERNMENT_ID_LABELS: Record<GovernmentIdType, string> = {
  AADHAAR: "Aadhaar",
  PAN: "PAN card",
  PASSPORT: "Passport",
  DRIVING_LICENSE: "Driving licence",
  VOTER_ID: "Voter ID",
};

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

export const PRIVACY_NOTICE_VERSION = "2026-11";
export const CONSENT_STATEMENT =
  "I confirm that the information provided is accurate and that I consent to the verification and processing of the submitted documents for supervisor verification purposes.";

export const PRIVACY_NOTICE = [
  "Why: FarmOps verifies the identity and agricultural qualifications of supervisors before farmers can be matched with them.",
  "What: your name, date of birth, contact details, education, experience, certification metadata, a government ID (type + masked number), a passport photograph, a live selfie and the supporting documents you upload.",
  "Who can access it: the Verification Admin team and the Superuser account. Your own account can read its own documents. Other administrator roles cannot read identity documents.",
  "Retention: identity evidence is kept for the life of the supervisor account and for 12 months after closure, unless a longer period is required for a dispute or by law.",
  "Correction/deletion: contact support to correct your details or to request deletion after your account is closed. Some records must be retained to meet audit obligations.",
].join("\n");

export const CLAIM_TTL_MINUTES = 120;

/**
 * Secret used for the keyed HMAC of government ID numbers. A plain unsalted
 * hash of an Aadhaar/PAN number is trivially reversible by enumeration, so the
 * fingerprint must be keyed. Falls back to JWT_SECRET so a deployment that has
 * already configured a strong secret works without extra setup; the dedicated
 * variable exists so the key can be rotated independently.
 */
export function governmentIdHmacSecret(): string {
  const secret =
    process.env.VERIFICATION_ID_HMAC_SECRET || process.env.JWT_SECRET || "";
  if (!secret) {
    throw new Error(
      "VERIFICATION_ID_HMAC_SECRET (or JWT_SECRET) must be set to fingerprint government IDs.",
    );
  }
  return secret;
}

/** Submission cooldown so a rejected applicant cannot hammer the queue. */
export const RESUBMIT_COOLDOWN_SECONDS = Number(
  process.env.VERIFICATION_RESUBMIT_COOLDOWN_SECONDS || 30,
);

/** Days a supervisor has to submit requested information before it is stale. */
export const INFO_REQUEST_TTL_DAYS = 30;

/** Days before verification expiry that a re-verification reminder is sent. */
export const RENEWAL_REMINDER_DAYS = 30;

/** Default validity of an approved supervisor verification, in months. */
export const VERIFICATION_VALIDITY_MONTHS = 12;
