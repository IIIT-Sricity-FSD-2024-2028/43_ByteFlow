import {
  ageOn,
  canTransition,
  fingerprintGovernmentId,
  maskGovernmentId,
  parseIsoDate,
  validateCertifications,
  validateDob,
  validateEducation,
  validateExperience,
  validateGovernmentId,
} from "./verification-rules";
import { VERIFICATION_STATUS } from "./verification.constants";

const TODAY = new Date(Date.UTC(2026, 10, 25, 12)); // 2026-11-25

describe("parseIsoDate", () => {
  it("accepts a strict ISO date", () => {
    expect(parseIsoDate("2020-02-29")).not.toBeNull();
  });
  it("rejects a non-leap 29 February", () => {
    expect(parseIsoDate("2021-02-29")).toBeNull();
  });
  it("rejects a slashed date and a datetime", () => {
    expect(parseIsoDate("01/02/2020")).toBeNull();
    expect(parseIsoDate("2020-02-01T10:00:00Z")).toBeNull();
  });
  it("rejects an out-of-range month or day", () => {
    expect(parseIsoDate("2020-13-01")).toBeNull();
    expect(parseIsoDate("2020-04-31")).toBeNull();
  });
});

describe("ageOn", () => {
  const dob = parseIsoDate("2000-06-15")!;
  it("counts whole years on the birthday", () => {
    expect(ageOn(dob, parseIsoDate("2026-06-15")!)).toBe(26);
  });
  it("does not count the year before the birthday", () => {
    expect(ageOn(dob, parseIsoDate("2026-06-14")!)).toBe(25);
  });
});

describe("validateDob", () => {
  it("accepts an adult date of birth", () => {
    const { issues, age } = validateDob("1990-04-18", TODAY);
    expect(issues).toHaveLength(0);
    expect(age).toBe(36);
  });
  it("rejects a future date of birth", () => {
    const { issues } = validateDob("2027-01-01", TODAY);
    expect(issues.some((i) => i.message.includes("future"))).toBe(true);
  });
  it("rejects an applicant below 18", () => {
    const { issues } = validateDob("2009-01-01", TODAY);
    expect(issues.some((i) => i.message.includes("18"))).toBe(true);
  });
  it("rejects an applicant above 70", () => {
    const { issues } = validateDob("1950-01-01", TODAY);
    expect(issues.some((i) => i.message.includes("70"))).toBe(true);
  });
  it("rejects a missing date of birth", () => {
    expect(validateDob(undefined, TODAY).issues).toHaveLength(1);
  });
  it("accepts exactly 18 on the birthday", () => {
    const dob = parseIsoDate("2008-11-25")!;
    expect(validateDob("2008-11-25", TODAY).issues).toHaveLength(0);
    expect(ageOn(dob, TODAY)).toBe(18);
  });
});

describe("validateEducation", () => {
  const dob = parseIsoDate("1992-05-10")!;

  it("accepts a coherent UG application", () => {
    const issues = validateEducation(
      {
        degreeLevel: "UG",
        program: "B.Sc. (Hons.) Agriculture",
        institutionId: 4,
        institutionName: null,
        state: "Punjab",
        graduationYear: 2014,
      },
      dob,
      TODAY,
    );
    expect(issues).toHaveLength(0);
  });

  it("rejects an unknown degree level", () => {
    const issues = validateEducation(
      {
        degreeLevel: "BTech" as any,
        program: "Something",
        institutionName: "Somewhere",
        state: "Punjab",
        graduationYear: 2014,
      },
      dob,
      TODAY,
    );
    expect(issues.some((i) => i.field === "education.degreeLevel")).toBe(true);
  });

  it("rejects a graduation year before 1950", () => {
    const issues = validateEducation(
      {
        degreeLevel: "UG",
        program: "B.Sc. (Hons.) Agriculture",
        institutionName: "PAU",
        state: "Punjab",
        graduationYear: 1949,
      },
      dob,
      TODAY,
    );
    expect(issues.some((i) => i.field === "education.graduationYear")).toBe(true);
  });

  it("rejects a graduation year above the current year", () => {
    const issues = validateEducation(
      {
        degreeLevel: "UG",
        program: "B.Sc. (Hons.) Agriculture",
        institutionName: "PAU",
        state: "Punjab",
        graduationYear: 2027,
      },
      dob,
      TODAY,
    );
    expect(issues.some((i) => i.field === "education.graduationYear")).toBe(true);
  });

  it("enforces UG graduation >= DOB year + 17", () => {
    const issues = validateEducation(
      {
        degreeLevel: "UG",
        program: "B.Sc. (Hons.) Agriculture",
        institutionName: "PAU",
        state: "Punjab",
        graduationYear: 2005, // DOB 1992 -> earliest 2009
      },
      dob,
      TODAY,
    );
    expect(issues.some((i) => i.field === "education.graduationYear")).toBe(true);
  });

  it("enforces PG graduation >= DOB year + 20", () => {
    const issues = validateEducation(
      {
        degreeLevel: "PG",
        program: "M.Sc. (Agriculture)",
        specialization: "Agronomy",
        institutionName: "PAU",
        state: "Punjab",
        graduationYear: 2010, // DOB 1992 -> earliest 2012
      },
      dob,
      TODAY,
    );
    expect(issues.some((i) => i.field === "education.graduationYear")).toBe(true);
  });

  it("enforces PhD graduation >= DOB year + 22", () => {
    const issues = validateEducation(
      {
        degreeLevel: "PhD",
        program: "Ph.D. in Agriculture",
        specialization: "Agronomy",
        institutionName: "PAU",
        state: "Punjab",
        graduationYear: 2012, // DOB 1992 -> earliest 2014
      },
      dob,
      TODAY,
    );
    expect(issues.some((i) => i.field === "education.graduationYear")).toBe(true);
  });

  it("requires a specialization for PG and PhD only", () => {
    const pg = validateEducation(
      {
        degreeLevel: "PG",
        program: "M.Sc. (Agriculture)",
        institutionName: "PAU",
        state: "Punjab",
        graduationYear: 2016,
      },
      dob,
      TODAY,
    );
    expect(pg.some((i) => i.field === "education.specialization")).toBe(true);

    const ug = validateEducation(
      {
        degreeLevel: "UG",
        program: "B.Sc. (Hons.) Agriculture",
        institutionName: "PAU",
        state: "Punjab",
        graduationYear: 2014,
      },
      dob,
      TODAY,
    );
    expect(ug.some((i) => i.field === "education.specialization")).toBe(false);
  });

  it("requires an institution reference or a name", () => {
    const issues = validateEducation(
      {
        degreeLevel: "UG",
        program: "B.Sc. (Hons.) Agriculture",
        institutionName: "ab",
        state: "Punjab",
        graduationYear: 2014,
      },
      dob,
      TODAY,
    );
    expect(issues.some((i) => i.field === "education.institutionName")).toBe(true);
  });
});

describe("validateExperience", () => {
  it("accepts zero experience with no employer", () => {
    expect(
      validateExperience({ years: 0 }, 2020, TODAY),
    ).toHaveLength(0);
  });

  it("rejects a negative or fractional value", () => {
    expect(
      validateExperience({ years: -1 }, 2020, TODAY).some((i) =>
        i.field.includes("years"),
      ),
    ).toBe(true);
    expect(
      validateExperience({ years: 2.5 }, 2020, TODAY).some((i) =>
        i.field.includes("years"),
      ),
    ).toBe(true);
  });

  it("rejects experience above 50 years", () => {
    expect(
      validateExperience({ years: 51, employer: "X", startDate: "1990-01-01" }, 1990, TODAY)
        .some((i) => i.field === "experience.years"),
    ).toBe(true);
  });

  it("rejects experience greater than the years since graduation", () => {
    const issues = validateExperience(
      { years: 10, employer: "AgriCorp", startDate: "2016-01-01" },
      2020,
      TODAY,
    );
    expect(issues.some((i) => i.field === "experience.years")).toBe(true);
  });

  it("forces zero experience when graduation is this year", () => {
    const issues = validateExperience(
      { years: 1, employer: "AgriCorp", startDate: "2026-01-01" },
      2026,
      TODAY,
    );
    expect(issues.some((i) => i.field === "experience.years")).toBe(true);
  });

  it("requires an employer when experience is above zero", () => {
    const issues = validateExperience({ years: 3 }, 2015, TODAY);
    expect(issues.some((i) => i.field === "experience.employer")).toBe(true);
  });

  it("rejects an employment start before graduation", () => {
    const issues = validateExperience(
      { years: 3, employer: "AgriCorp", startDate: "2014-01-01" },
      2015,
      TODAY,
    );
    expect(issues.some((i) => i.field === "experience.startDate")).toBe(true);
  });

  it("rejects a future employment start", () => {
    const issues = validateExperience(
      { years: 1, employer: "AgriCorp", startDate: "2027-01-01" },
      2020,
      TODAY,
    );
    expect(issues.some((i) => i.field === "experience.startDate")).toBe(true);
  });
});

describe("validateCertifications", () => {
  const valid = {
    type: "CCA" as const,
    issuer: "American Society of Agronomy",
    issueDate: "2020-01-01",
    expiryDate: "2030-01-01",
  };

  it("accepts a valid CCA", () => {
    expect(validateCertifications([valid], TODAY)).toHaveLength(0);
  });

  it("requires a certification list", () => {
    expect(validateCertifications([], TODAY).length).toBeGreaterThan(0);
  });

  it("requires the CCA specifically", () => {
    const issues = validateCertifications(
      [{ ...valid, type: "ORGANIC_AGRICULTURE" }],
      TODAY,
    );
    expect(issues.some((i) => i.field === "certifications.cca")).toBe(true);
  });

  it("rejects an unknown certification type", () => {
    const issues = validateCertifications(
      [{ ...valid, type: "BOGUS" as any }],
      TODAY,
    );
    expect(issues.some((i) => i.field.includes(".type"))).toBe(true);
  });

  it("rejects a future issue date", () => {
    const issues = validateCertifications(
      [{ ...valid, issueDate: "2027-01-01" }],
      TODAY,
    );
    expect(issues.some((i) => i.field.includes("issueDate"))).toBe(true);
  });

  it("rejects an expiry before the issue date", () => {
    const issues = validateCertifications(
      [{ ...valid, expiryDate: "2019-01-01" }],
      TODAY,
    );
    expect(issues.some((i) => i.field.includes("expiryDate"))).toBe(true);
  });

  it("rejects an already expired certification", () => {
    const issues = validateCertifications(
      [{ ...valid, issueDate: "2018-01-01", expiryDate: "2019-01-01" }],
      TODAY,
    );
    expect(issues.some((i) => i.field.includes("expiryDate"))).toBe(true);
  });

  it("rejects a missing issuing authority", () => {
    const issues = validateCertifications([{ ...valid, issuer: "" }], TODAY);
    expect(issues.some((i) => i.field.includes("issuer"))).toBe(true);
  });
});

describe("government ID handling", () => {
  it("accepts a valid Aadhaar and masks all but the last four", () => {
    const result = validateGovernmentId("AADHAAR", "2345 6789 0123");
    expect(result.issues).toHaveLength(0);
    expect(result.masked).toBe("XXXX XXXX 0123");
    expect(result.masked).not.toContain("2345");
  });

  it("rejects an Aadhaar starting with 0 or 1", () => {
    expect(validateGovernmentId("AADHAAR", "123456789012").issues.length).toBeGreaterThan(0);
    expect(validateGovernmentId("AADHAAR", "023456789012").issues.length).toBeGreaterThan(0);
  });

  it("accepts a PAN and rejects a malformed one", () => {
    expect(validateGovernmentId("PAN", "ABCDE1234F").issues).toHaveLength(0);
    expect(validateGovernmentId("PAN", "ABCD1234F").issues.length).toBeGreaterThan(0);
  });

  it("rejects an unsupported ID type", () => {
    expect(
      validateGovernmentId("RATION_CARD" as any, "123456789012").issues.length,
    ).toBeGreaterThan(0);
  });

  it("masks generically for non-Aadhaar documents", () => {
    // PAN ABCDE1234F (10 chars) -> 6 masked + last 4 preserved.
    expect(maskGovernmentId("PAN", "ABCDE1234F")).toBe("XXXXXX234F");
  });

  it("produces a keyed fingerprint that changes with the secret", () => {
    const a = fingerprintGovernmentId("secret-one", "234567890123");
    const b = fingerprintGovernmentId("secret-two", "234567890123");
    expect(a).not.toBe(b);
    expect(a).toHaveLength(64);
    // Same secret + input is stable.
    expect(fingerprintGovernmentId("secret-one", "234567890123")).toBe(a);
  });
});

describe("state machine", () => {
  it("allows the documented happy path", () => {
    expect(canTransition(null, VERIFICATION_STATUS.PENDING)).toBe(true);
    expect(canTransition(VERIFICATION_STATUS.PENDING, VERIFICATION_STATUS.UNDER_REVIEW)).toBe(true);
    expect(canTransition(VERIFICATION_STATUS.UNDER_REVIEW, VERIFICATION_STATUS.VERIFIED)).toBe(true);
  });

  it("allows the information-request loop", () => {
    expect(canTransition(VERIFICATION_STATUS.UNDER_REVIEW, VERIFICATION_STATUS.INFO_REQUESTED)).toBe(true);
    expect(canTransition(VERIFICATION_STATUS.INFO_REQUESTED, VERIFICATION_STATUS.PENDING)).toBe(true);
  });

  it("allows the rejection loop", () => {
    expect(canTransition(VERIFICATION_STATUS.UNDER_REVIEW, VERIFICATION_STATUS.REJECTED)).toBe(true);
    expect(canTransition(VERIFICATION_STATUS.REJECTED, VERIFICATION_STATUS.PENDING)).toBe(true);
  });

  it("allows suspension and expiry from VERIFIED", () => {
    expect(canTransition(VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.SUSPENDED)).toBe(true);
    expect(canTransition(VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.EXPIRED)).toBe(true);
  });

  it("blocks verifying a rejected application directly", () => {
    expect(canTransition(VERIFICATION_STATUS.REJECTED, VERIFICATION_STATUS.VERIFIED)).toBe(false);
  });

  it("blocks re-opening a verified application for review", () => {
    expect(canTransition(VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.UNDER_REVIEW)).toBe(false);
  });

  it("blocks going straight from pending to verified", () => {
    expect(canTransition(VERIFICATION_STATUS.PENDING, VERIFICATION_STATUS.VERIFIED)).toBe(false);
  });

  it("blocks an unknown starting state", () => {
    expect(canTransition("BOGUS" as any, VERIFICATION_STATUS.PENDING)).toBe(false);
  });
});
