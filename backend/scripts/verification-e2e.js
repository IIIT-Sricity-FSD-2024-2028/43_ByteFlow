#!/usr/bin/env node
/**
 * Supervisor verification production-readiness harness.
 *
 * Exercises the real HTTP API of an ISOLATED backend instance and then proves
 * the persisted state with direct SQL against that instance's database.
 *
 * Requirements:
 *   BASE_URL              e.g. http://localhost:8100/api
 *   VERIFICATION_TEST_DB  postgres URL for the isolated database
 *   TEST_DOCS_DIR         the private storage dir the backend writes to
 *
 * Usage:
 *   BASE_URL=http://localhost:8100/api \
 *   VERIFICATION_TEST_DB=postgres://... \
 *   TEST_DOCS_DIR=backend/data/verification-docs-vtest \
 *   node scripts/verification-e2e.js
 *
 * The script only ever touches accounts it creates itself, so it can run
 * alongside another session that uses the demo accounts.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const BASE_URL = process.env.BASE_URL || "http://localhost:8100/api";
const DB_URL = process.env.VERIFICATION_TEST_DB;
const DOCS_DIR = process.env.TEST_DOCS_DIR;

if (!DB_URL) {
  console.error("VERIFICATION_TEST_DB is required");
  process.exit(1);
}

// ---------------------------------------------------------------- reporting
const results = [];
let currentGroup = "General";

function group(name) {
  currentGroup = name;
  results.push({ type: "group", name });
}

function record(passed, title, detail) {
  results.push({ type: "check", group: currentGroup, passed, title, detail });
  const mark = passed ? "PASS" : "FAIL";
  console.log(`  [${mark}] ${title}${detail ? ` — ${detail}` : ""}`);
}

function check(passed, title, detail) {
  record(Boolean(passed), title, detail);
  return Boolean(passed);
}

function section(title) {
  console.log(`\n=== ${title} ===`);
  group(title);
}

// ---------------------------------------------------------------- utilities
function sql(query) {
  const out = execFileSync("psql", [DB_URL, "-t", "-A", "-F", "|", "-c", query], {
    encoding: "utf8",
  });
  return out.trim();
}

function sqlJson(query) {
  const raw = sql(query);
  if (!raw) return null;
  return JSON.parse(raw);
}

async function api(pathname, options = {}, asUser = null) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (asUser) {
    headers["x-user-id"] = String(asUser.id);
    headers["x-role"] = asUser.role;
    headers["Authorization"] = `Bearer ${asUser.token}`;
  }
  const response = await fetch(`${BASE_URL}${pathname}`, {
    ...options,
    headers,
    body:
      options.body instanceof FormData || options.body === undefined
        ? options.body
        : JSON.stringify(options.body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  // The API wraps successful payloads in { success, data, message }.
  const payload =
    json && typeof json === "object" && json.success === true && "data" in json
      ? json.data
      : json;
  return { status: response.status, body: payload, raw: json, headers: response.headers };
}

async function login(email, password) {
  const res = await api("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  if (res.status !== 200 && res.status !== 201) {
    throw new Error(
      `Login failed for ${email}: ${res.status} ${JSON.stringify(res.raw)}`,
    );
  }
  const token =
    res.body.accessToken || res.body.access_token || res.body.token || null;
  const user = res.body.user || res.body;
  if (!token) {
    throw new Error(`Login for ${email} returned no token: ${JSON.stringify(res.body)}`);
  }
  return {
    id: Number(user.id),
    role: user.role,
    token,
    name: user.name,
    email: user.email,
  };
}

// ------------------------------------------------------- synthetic documents
function pngOfSize(width, height) {
  // A real 1x1 PNG re-headed with the requested IHDR dimensions is enough for
  // the signature + dimension checks the backend performs. sharp re-encodes it
  // when available and the metadata stripper handles it otherwise.
  const base = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );
  const copy = Buffer.from(base);
  copy.writeUInt32BE(width, 16);
  copy.writeUInt32BE(height, 20);
  // Repair the IHDR CRC so decoders accept the modified header.
  const crcTable = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const crc = crc32(copy.subarray(12, 29));
  copy.writeUInt32BE(crc, 29);
  return copy;
}

function jpegBytes(width, height) {
  const parts = [Buffer.from([0xff, 0xd8])];
  const exif = Buffer.from("Exif\0\0GPS-LAT-1234", "latin1");
  const len = Buffer.alloc(2);
  len.writeUInt16BE(exif.length + 2, 0);
  parts.push(Buffer.from([0xff, 0xe1]), len, exif);
  const sof = Buffer.alloc(15);
  sof.writeUInt16BE(17, 0);
  sof[2] = 8;
  sof.writeUInt16BE(height, 3);
  sof.writeUInt16BE(width, 5);
  sof[7] = 3;
  parts.push(Buffer.from([0xff, 0xc0]), sof, Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}

function pdfBytes() {
  return Buffer.concat([
    Buffer.from("%PDF-1.4\n"),
    Buffer.from("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"),
    Buffer.from("trailer << /Root 1 0 R >>\n%%EOF\n"),
  ]);
}

async function uploadDocument(asUser, docType, bytes, filename, mimeType, extra = {}) {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: mimeType }), filename);
  form.append("docType", docType);
  for (const [key, value] of Object.entries(extra)) form.append(key, value);
  return api("/verifications/uploads", { method: "POST", body: form }, asUser);
}

// ------------------------------------------------------------------ fixtures
function todayIso() {
  return new Date().toISOString().slice(0, 10);
}
function yearsAgo(n) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
}

function baseSubmission(overrides = {}) {
  return {
    personal: { dob: "1992-05-10", gender: "Female" },
    education: {
      degreeLevel: "UG",
      program: "B.Sc. (Hons.) Agriculture",
      institutionId: null,
      institutionName: "Punjab Agricultural University",
      state: "Punjab",
      graduationYear: 2014,
    },
    experience: { years: 6, employer: "AgriCorp Pvt Ltd", startDate: "2015-06-01" },
    certifications: [
      {
        type: "CCA",
        issuer: "American Society of Agronomy",
        issueDate: "2018-03-15",
        expiryDate: "2032-03-14",
      },
    ],
    identity: { governmentIdType: "AADHAAR", governmentIdNumber: "2345 6789 0123" },
    consent: { accepted: true, version: "2026-11" },
    documentIds: [],
    ...overrides,
  };
}

// -------------------------------------------------------------------- runner
async function main() {
  console.log(`ByteFlow supervisor-verification harness → ${BASE_URL}`);
  const runId = crypto.randomBytes(3).toString("hex");
  const created = { users: [], verifications: [] };

  // ---- accounts -----------------------------------------------------------
  section("Account setup (isolated fixtures)");

  async function makeSupervisor(label) {
    const phone = `9${String(crypto.randomInt(100000000, 999999999))}`;
    const email = `vtest.${label}.${runId}@example.invalid`;
    const password = "Vtest!Passw0rd123";
    const res = await api("/auth/register", {
      method: "POST",
      body: {
        name: `Verify ${label} ${runId}`,
        email,
        phone,
        password,
        role: "Supervisor",
      },
    });
    if (res.status >= 400) {
      throw new Error(
        `register(${label}) failed: ${res.status} ${JSON.stringify(res.body)}`,
      );
    }
    const user = await login(email, password);
    created.users.push(user.id);
    // Verification now requires a confirmed farm/service location, so every
    // fixture saves one before it submits. The point is inside Andhra Pradesh
    // and carries no invented accuracy (manual selection).
    const location = await api("/users/me/workplace", {
      method: "PUT",
      as: user,
      body: {
        latitude: 15.8281,
        longitude: 78.0373,
        address: "Test service centre",
        locality: "Kurnool",
        district: "Kurnool",
        state: "Andhra Pradesh",
        pinCode: "518001",
        source: "MANUAL",
      },
    });
    if (location.status >= 300) {
      throw new Error(
        `workplace(${label}) failed: ${location.status} ${JSON.stringify(location.body)}`,
      );
    }
    return user;
  }

  const supervisor = await makeSupervisor("main");
  const resubmitUser = await makeSupervisor("resubmit");
  const foreign = await makeSupervisor("foreign");
  check(
    supervisor.id && supervisor.role === "Supervisor",
    "supervisor accounts register and authenticate",
    `id=${supervisor.id} role=${supervisor.role}`,
  );

  const verifyAdmin = await login("verifyadmin@farmops.com", "verifyadmin123");
  const superuser = await login("superadmin@farmops.com", "superadmin123");
  const techAdmin = await login("techadmin@farmops.com", "techadmin123");
  const opsAdmin = await login("opsadmin@farmops.com", "opsadmin123");
  const farmer = await login("farmer@farmops.com", "farmer123");
  check(
    verifyAdmin.role === "SupervisorVerificationAdmin" &&
      superuser.role === "Superuser" &&
      techAdmin.role === "TechnicalAdmin" &&
      opsAdmin.role === "OperationsAdmin",
    "admin roles authenticate",
    [verifyAdmin.role, superuser.role, techAdmin.role, opsAdmin.role].join(", "),
  );

  // ---- reference data -----------------------------------------------------
  section("Reference data API");

  const degrees = await api("/reference/degrees?level=UG", {}, supervisor);
  check(
    degrees.status === 200 && Array.isArray(degrees.body) && degrees.body.length > 0,
    "GET /reference/degrees?level=UG returns programmes",
    `${Array.isArray(degrees.body) ? degrees.body.length : 0} rows`,
  );
  const pg = await api("/reference/degrees?level=PG", {}, supervisor);
  const pgWithSpec = (pg.body || []).filter((d) => d.specialization);
  check(
    pgWithSpec.length > 0,
    "PG programmes carry specializations",
    `${pgWithSpec.length} specialized PG rows`,
  );
  const institutions = await api(
    "/reference/institutions?q=Punjab",
    {},
    supervisor,
  );
  const pau = (institutions.body || []).find((i) =>
    /Punjab Agricultural University/i.test(i.name),
  );
  check(
    institutions.status === 200 && Boolean(pau),
    "GET /reference/institutions?q=Punjab finds PAU",
    pau ? `id=${pau.id} state=${pau.state}` : "not found",
  );
  const states = await api("/reference/states", {}, supervisor);
  check(
    Array.isArray(states.body) && states.body.includes("Punjab"),
    "GET /reference/states returns Indian states",
    `${Array.isArray(states.body) ? states.body.length : 0} entries`,
  );

  // ---- document upload security ------------------------------------------
  section("Private document upload — validation");

  const txtAsPdf = await uploadDocument(
    supervisor,
    "GOVERNMENT_ID",
    Buffer.from("this is a plain text file pretending to be a PDF"),
    "aadhaar.pdf",
    "application/pdf",
  );
  check(
    txtAsPdf.status === 400,
    "TXT disguised as PDF is rejected",
    `status=${txtAsPdf.status} msg=${(txtAsPdf.body && txtAsPdf.body.message) || ""}`.slice(0, 160),
  );

  const badType = await uploadDocument(
    supervisor,
    "NOT_A_REAL_TYPE",
    pdfBytes(),
    "x.pdf",
    "application/pdf",
  );
  check(
    badType.status === 400,
    "Unknown document type is rejected",
    `status=${badType.status}`,
  );

  const smallPhoto = await uploadDocument(
    supervisor,
    "PASSPORT_PHOTO",
    pngOfSize(320, 320),
    "passport.png",
    "image/png",
  );
  check(
    smallPhoto.status === 400,
    "Passport photo below 600x600 is rejected",
    `status=${smallPhoto.status}`,
  );

  const pdfAsPhoto = await uploadDocument(
    supervisor,
    "PASSPORT_PHOTO",
    pdfBytes(),
    "passport.pdf",
    "application/pdf",
  );
  check(
    pdfAsPhoto.status === 400,
    "PDF supplied as a passport photo is rejected",
    `status=${pdfAsPhoto.status}`,
  );

  // ---- happy-path uploads -------------------------------------------------
  section("Private document upload — happy path");

  const uploads = {};
  const plan = [
    ["GOVERNMENT_ID", pdfBytes(), "aadhaar.pdf", "application/pdf"],
    ["DEGREE_CERTIFICATE", pdfBytes(), "degree.pdf", "application/pdf"],
    ["CCA_CERTIFICATE", pdfBytes(), "cca.pdf", "application/pdf"],
    ["PASSPORT_PHOTO", pngOfSize(700, 700), "passport.png", "image/png"],
    [
      "LIVE_SELFIE",
      jpegBytes(640, 480),
      "selfie.jpg",
      "image/jpeg",
      { captureSource: "live_camera", captureMeta: JSON.stringify({ frames: 3 }) },
    ],
  ];
  for (const [docType, bytes, name, mime, extra] of plan) {
    const res = await uploadDocument(supervisor, docType, bytes, name, mime, extra);
    if (res.status < 300) uploads[docType] = res.body;
    check(
      res.status < 300 && res.body && res.body.id,
      `upload ${docType}`,
      `id=${res.body && res.body.id} size=${res.body && res.body.sizeBytes}`,
    );
  }

  const storedOnDisk = fs.existsSync(DOCS_DIR)
    ? fs.readdirSync(DOCS_DIR).filter((f) => !f.startsWith("."))
    : [];
  check(
    storedOnDisk.length >= 5,
    "files are written to the private verification-docs directory",
    `${storedOnDisk.length} files in ${DOCS_DIR}`,
  );

  const noBase64 = sql(
    `SELECT count(*) FROM verification_documents WHERE length(stored_name) = 0`,
  );
  check(noBase64 === "0", "document rows reference stored files, not inline bytes");

  const listRes = await api("/verifications/uploads", {}, supervisor);
  const listed = Array.isArray(listRes.body) ? listRes.body : [];
  const hasBlob = JSON.stringify(listed).includes("data:application");
  check(
    listRes.status === 200 && !hasBlob,
    "GET /verifications/uploads returns metadata only (no base64 blobs)",
    `${listed.length} documents`,
  );

  // EXIF must be gone from the stored selfie.
  const selfieRow = uploads.LIVE_SELFIE
    ? sql(
        `SELECT stored_name FROM verification_documents WHERE id = ${Number(uploads.LIVE_SELFIE.id)}`,
      )
    : "";
  if (selfieRow && fs.existsSync(path.join(DOCS_DIR, selfieRow))) {
    const raw = fs.readFileSync(path.join(DOCS_DIR, selfieRow));
    check(
      !raw.includes(Buffer.from("GPS-LAT-1234")),
      "stored selfie has no EXIF metadata",
      `${raw.length} bytes`,
    );
  } else {
    check(false, "stored selfie file could be located for EXIF inspection");
  }

  // ---- submission validation ---------------------------------------------
  section("Submission validation (server-side)");

  const docIds = Object.values(uploads).map((u) => u.id);

  const noDocs = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: [] }) },
    supervisor,
  );
  check(noDocs.status === 400, "submission with no documents is rejected", `status=${noDocs.status}`);

  const futureDob = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        personal: { dob: "2099-01-01" },
      }),
    },
    supervisor,
  );
  check(futureDob.status === 400, "DOB in the future is rejected", `status=${futureDob.status}`);

  const underage = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        personal: { dob: yearsAgo(16) },
        education: { ...baseSubmission().education, graduationYear: 2014 },
      }),
    },
    supervisor,
  );
  check(underage.status === 400, "age below 18 is rejected", `status=${underage.status}`);

  const overage = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        personal: { dob: yearsAgo(75) },
      }),
    },
    supervisor,
  );
  check(overage.status === 400, "age above 70 is rejected", `status=${overage.status}`);

  const futureGrad = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        education: {
          ...baseSubmission().education,
          graduationYear: new Date().getFullYear() + 2,
        },
      }),
    },
    supervisor,
  );
  check(futureGrad.status === 400, "future graduation year is rejected", `status=${futureGrad.status}`);

  const badGradVsDob = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        personal: { dob: "2000-01-01" },
        education: { ...baseSubmission().education, graduationYear: 2012 },
      }),
    },
    supervisor,
  );
  check(
    badGradVsDob.status === 400,
    "UG graduation earlier than DOB+17 is rejected",
    `status=${badGradVsDob.status}`,
  );

  const badPhd = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        personal: { dob: "1992-05-10" },
        education: {
          degreeLevel: "PhD",
          program: "Ph.D. in Agriculture",
          specialization: "Agronomy",
          institutionName: "PAU",
          state: "Punjab",
          graduationYear: 2010,
        },
      }),
    },
    supervisor,
  );
  check(badPhd.status === 400, "PhD graduation earlier than DOB+22 is rejected", `status=${badPhd.status}`);

  const badExperience = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        experience: { years: "abc", employer: "X" },
      }),
    },
    supervisor,
  );
  check(badExperience.status === 400, "non-numeric experience is rejected", `status=${badExperience.status}`);

  const impossibleExperience = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        education: {
          ...baseSubmission().education,
          graduationYear: new Date().getFullYear() - 2,
        },
        experience: { years: 20, employer: "AgriCorp", startDate: yearsAgo(2) },
      }),
    },
    supervisor,
  );
  check(
    impossibleExperience.status === 400,
    "experience exceeding years since graduation is rejected",
    `status=${impossibleExperience.status}`,
  );

  const expiredCca = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        certifications: [
          {
            type: "CCA",
            issuer: "ASA",
            issueDate: "2015-01-01",
            expiryDate: "2019-01-01",
          },
        ],
      }),
    },
    supervisor,
  );
  check(expiredCca.status === 400, "expired CCA is rejected", `status=${expiredCca.status}`);

  const noCca = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        certifications: [
          { type: "ORGANIC_AGRICULTURE", issuer: "Board", issueDate: "2020-01-01" },
        ],
      }),
    },
    supervisor,
  );
  check(noCca.status === 400, "submission without a CCA is rejected", `status=${noCca.status}`);

  const emptyEducation = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        education: {
          degreeLevel: "UG",
          program: "",
          institutionName: "",
          state: "",
          graduationYear: 2014,
        },
      }),
    },
    supervisor,
  );
  check(emptyEducation.status === 400, "empty education fields are rejected", `status=${emptyEducation.status}`);

  const badDegree = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        education: {
          degreeLevel: "UG",
          program: "B.Sc. Made Up Degree",
          institutionName: "Somewhere",
          state: "Punjab",
          graduationYear: 2014,
        },
      }),
    },
    supervisor,
  );
  check(
    badDegree.status === 400,
    "a degree not in the reference catalogue is rejected",
    `status=${badDegree.status}`,
  );

  const noConsent = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        consent: { accepted: false, version: "2026-11" },
      }),
    },
    supervisor,
  );
  check(noConsent.status === 400, "submission without consent is rejected", `status=${noConsent.status}`);

  const badIdDoc = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({
        documentIds: docIds,
        identity: { governmentIdType: "AADHAAR", governmentIdNumber: "123" },
      }),
    },
    supervisor,
  );
  check(badIdDoc.status === 400, "malformed government ID is rejected", `status=${badIdDoc.status}`);

  const foreignDocs = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: docIds }) },
    foreign,
  );
  check(
    foreignDocs.status === 400,
    "submitting another supervisor's documents is rejected",
    `status=${foreignDocs.status}`,
  );

  // Nothing above must have persisted.
  const preSubmitRows = sql(
    `SELECT count(*) FROM verification_submissions vs
     JOIN supervisor_verifications sv ON sv.id = vs.verification_id
     WHERE sv.user_id = ${supervisor.id}`,
  );
  check(preSubmitRows === "0", "rejected submissions persisted no version", `rows=${preSubmitRows}`);

  // ---- successful submission ---------------------------------------------
  section("Successful submission and persistence");

  const submit = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({ documentIds: docIds, idempotencyKey: `idem-${runId}` }),
    },
    supervisor,
  );
  check(
    submit.status === 201 || submit.status === 200,
    "valid submission is accepted",
    `status=${submit.status}`,
  );
  const verificationId = submit.body && submit.body.id;
  if (verificationId) created.verifications.push(verificationId);
  check(
    submit.body && submit.body.status === "PENDING_VERIFICATION",
    "status becomes PENDING_VERIFICATION",
    `status=${submit.body && submit.body.status}`,
  );
  check(
    submit.body && submit.body.currentSubmissionVersion === 1,
    "submission version 1 is recorded",
    `version=${submit.body && submit.body.currentSubmissionVersion}`,
  );

  const dbVerification = sqlJson(
    `SELECT row_to_json(t) FROM (
       SELECT id, status, degree_level, program, graduation_year, dob,
              gov_id_masked, gov_id_hmac, current_submission_version,
              consent_accepted, legacy_record
       FROM supervisor_verifications WHERE user_id = ${supervisor.id}
     ) t`,
  );
  check(
    dbVerification && dbVerification.status === "PENDING_VERIFICATION",
    "PostgreSQL holds the verification record",
    dbVerification
      ? `id=${dbVerification.id} degree=${dbVerification.degree_level}`
      : "missing",
  );
  check(
    dbVerification && dbVerification.graduation_year === 2014,
    "structured graduation year is persisted as an integer",
    `value=${dbVerification && dbVerification.graduation_year}`,
  );
  check(
    dbVerification &&
      dbVerification.gov_id_masked &&
      !String(dbVerification.gov_id_masked).includes("2345"),
    "only the masked government ID is stored",
    `masked=${dbVerification && dbVerification.gov_id_masked}`,
  );
  check(
    dbVerification &&
      dbVerification.gov_id_hmac &&
      dbVerification.gov_id_hmac.length === 64,
    "a keyed HMAC fingerprint is stored for duplicate detection",
    `len=${dbVerification && String(dbVerification.gov_id_hmac).length}`,
  );
  check(
    dbVerification && dbVerification.consent_accepted === true,
    "consent is recorded on the record",
  );

  const fullRowJson = sql(
    `SELECT row_to_json(sv)::text FROM supervisor_verifications sv WHERE user_id = ${supervisor.id}`,
  );
  check(
    !fullRowJson.includes("data:application") &&
      !fullRowJson.includes("data:image"),
    "no base64 document content is stored in the verification jsonb",
  );

  const docRows = sql(
    `SELECT count(*) FROM verification_documents WHERE verification_id = ${dbVerification.id} AND submission_id IS NOT NULL`,
  );
  check(
    Number(docRows) === docIds.length,
    "every uploaded document is attached to the submission version",
    `${docRows}/${docIds.length}`,
  );

  const auditAfterSubmit = sql(
    `SELECT count(*) FROM verification_audit_log WHERE verification_id = ${dbVerification.id} AND action IN ('SUBMITTED','DOCUMENT_UPLOADED')`,
  );
  check(
    Number(auditAfterSubmit) > 0,
    "audit log records the submission",
    `${auditAfterSubmit} rows`,
  );

  // ---- duplicate submissions ---------------------------------------------
  section("Duplicate submission protection");

  const replay = await api(
    "/verifications/submit",
    {
      method: "POST",
      body: baseSubmission({ documentIds: docIds, idempotencyKey: `idem-${runId}` }),
    },
    supervisor,
  );
  check(
    [200, 201, 409].includes(replay.status),
    "a replay with the same idempotency key never doubles the submission",
    `status=${replay.status}`,
  );
  const versionCount = sql(
    `SELECT count(*) FROM verification_submissions WHERE verification_id = ${dbVerification.id}`,
  );
  check(versionCount === "1", "replay created no second submission version", `versions=${versionCount}`);

  const doubleSubmit = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: docIds }) },
    supervisor,
  );
  check(
    doubleSubmit.status === 409 || doubleSubmit.status === 400,
    "a second submission while PENDING is rejected",
    `status=${doubleSubmit.status}`,
  );

  // ---- document authorization --------------------------------------------
  section("Document authorization");

  const govDoc = uploads.GOVERNMENT_ID;
  const docPath = `/verifications/${dbVerification.id}/documents/${govDoc.id}`;

  const asOwner = await api(docPath, {}, supervisor);
  check(asOwner.status === 200, "owning supervisor can read their document", `status=${asOwner.status}`);
  const cacheControl = asOwner.headers.get("cache-control") || "";
  const nosniff = asOwner.headers.get("x-content-type-options") || "";
  check(
    /no-store/.test(cacheControl),
    "document response disables caching",
    cacheControl || "(none)",
  );
  check(nosniff === "nosniff", "document response sets X-Content-Type-Options", nosniff);

  const asOtherSupervisor = await api(docPath, {}, foreign);
  check(
    asOtherSupervisor.status === 403 || asOtherSupervisor.status === 404,
    "another supervisor cannot read the document",
    `status=${asOtherSupervisor.status}`,
  );

  const asVerifier = await api(docPath, {}, verifyAdmin);
  check(
    asVerifier.status === 200,
    "SupervisorVerificationAdmin can read identity documents",
    `status=${asVerifier.status}`,
  );

  const asSuperuser = await api(docPath, {}, superuser);
  check(asSuperuser.status === 200, "Superuser can read identity documents", `status=${asSuperuser.status}`);

  const asTech = await api(docPath, {}, techAdmin);
  check(
    asTech.status === 403,
    "TechnicalAdmin cannot read identity documents",
    `status=${asTech.status}`,
  );

  const asOps = await api(docPath, {}, opsAdmin);
  check(
    asOps.status === 403,
    "OperationsAdmin cannot read identity documents",
    `status=${asOps.status}`,
  );

  const asFarmer = await api(docPath, {}, farmer);
  check(asFarmer.status === 403, "unrelated roles cannot read identity documents", `status=${asFarmer.status}`);

  const anon = await api(docPath, {});
  check(
    [400, 401, 403].includes(anon.status),
    "anonymous access is refused",
    `status=${anon.status}`,
  );

  const traversal = await api(
    `/verifications/${dbVerification.id}/documents/..%2f..%2fetc%2fpasswd`,
    {},
    supervisor,
  );
  check(
    traversal.status === 400 || traversal.status === 404,
    "path traversal in the document id is refused",
    `status=${traversal.status}`,
  );

  // list endpoints must stay lean
  const allList = await api("/verifications/all", {}, verifyAdmin);
  const allBody = JSON.stringify(allList.body || []);
  check(
    allList.status === 200 && !allBody.includes("data:application") && !allBody.includes("data:image"),
    "GET /verifications/all returns metadata only",
    `${Array.isArray(allList.body) ? allList.body.length : 0} rows`,
  );

  // ---- admin queue and claim ---------------------------------------------
  section("Administrator queue and review assignment");

  const queue = await api("/verification-admin/queue?status=pending", {}, verifyAdmin);
  const queueRows = Array.isArray(queue.body) ? queue.body : [];
  const queued = queueRows.find((r) => Number(r.id) === Number(dbVerification.id));
  check(
    queue.status === 200 && Boolean(queued),
    "the application appears in the pending admin queue",
    `${queueRows.length} pending`,
  );
  check(
    queued && queued.currentSubmissionVersion === 1 && queued.documentCount >= 5,
    "queue row carries submission version and document count",
    queued ? `v=${queued.currentSubmissionVersion} docs=${queued.documentCount}` : "n/a",
  );

  const claim = await api(
    `/verification-admin/verification/${dbVerification.id}/claim`,
    { method: "PATCH" },
    verifyAdmin,
  );
  check(
    claim.status === 200 && claim.body.status === "UNDER_REVIEW",
    "claiming moves the application to UNDER_REVIEW",
    `status=${claim.body && claim.body.status}`,
  );

  const secondAdminClaim = await api(
    `/verification-admin/verification/${dbVerification.id}/claim`,
    { method: "PATCH" },
    superuser,
  );
  check(
    secondAdminClaim.status === 409,
    "a second administrator cannot claim the same application",
    `status=${secondAdminClaim.status}`,
  );

  const submitWhileUnderReview = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: docIds }) },
    supervisor,
  );
  check(
    [400, 409].includes(submitWhileUnderReview.status) &&
      !String(JSON.stringify(submitWhileUnderReview.body || {})).includes('"currentSubmissionVersion":2'),
    "submission while UNDER_REVIEW is blocked",
    `status=${submitWhileUnderReview.status}`,
  );

  // ---- approval gating ----------------------------------------------------
  section("Approval gating");

  const earlyApprove = await api(
    `/verifications/${dbVerification.id}/approve`,
    { method: "PATCH", body: {} },
    verifyAdmin,
  );
  check(
    earlyApprove.status === 400,
    "approval without identity comparison is refused",
    `status=${earlyApprove.status} blockers=${(earlyApprove.body && (earlyApprove.body.blockers || []).length) || 0}`,
  );

  const bypassApprove = await api(
    `/verifications/supervisors/${supervisor.id}/approve`,
    { method: "PATCH" },
    verifyAdmin,
  );
  check(
    bypassApprove.status === 400,
    "the supervisor-id approve shortcut cannot bypass the workflow",
    `status=${bypassApprove.status}`,
  );

  const stillPending = sql(
    `SELECT status FROM supervisor_verifications WHERE user_id = ${supervisor.id}`,
  );
  check(
    stillPending === "UNDER_REVIEW",
    "the record was not silently approved",
    `status=${stillPending}`,
  );

  // no-application approval
  const ghost = await api(
    `/verifications/supervisors/${foreign.id}/approve`,
    { method: "PATCH" },
    verifyAdmin,
  );
  check(
    ghost.status === 400,
    "approving a supervisor with no application is refused",
    `status=${ghost.status}`,
  );
  const ghostRow = sql(
    `SELECT count(*) FROM supervisor_verifications WHERE user_id = ${foreign.id}`,
  );
  check(ghostRow === "0", "no VERIFIED record was invented for that supervisor", `rows=${ghostRow}`);

  // ---- identity comparison and per-document review ------------------------
  section("Identity comparison and per-document review");

  const detail = await api(`/verification-admin/verification/${dbVerification.id}`, {}, verifyAdmin);
  check(
    detail.status === 200 && detail.body.documents.length >= 5,
    "admin can open the application with all documents",
    `${detail.body && detail.body.documents && detail.body.documents.length} documents`,
  );
  check(
    detail.body && detail.body.identity && detail.body.identity.governmentIdMasked,
    "admin view exposes the masked ID, not the full number",
    detail.body && detail.body.identity ? detail.body.identity.governmentIdMasked : "n/a",
  );

  const idCheck = await api(
    `/verifications/${dbVerification.id}/identity-check`,
    { method: "PATCH", body: { photoMatchesId: true, notes: "Manual match confirmed." } },
    verifyAdmin,
  );
  check(idCheck.status === 200, "identity comparison is recorded", `status=${idCheck.status}`);

  const idCheckRow = sql(
    `SELECT count(*) FROM verification_identity_checks WHERE verification_id = ${dbVerification.id} AND photo_matches_id = true`,
  );
  check(Number(idCheckRow) > 0, "identity check is persisted", `rows=${idCheckRow}`);

  for (const doc of detail.body.documents) {
    const review = await api(
      `/verifications/${dbVerification.id}/documents/${doc.id}/review`,
      { method: "PATCH", body: { decision: "VERIFIED" } },
      verifyAdmin,
    );
    if (review.status >= 300) {
      check(false, `per-document review for document ${doc.id}`, `status=${review.status}`);
    }
  }
  const reviewCount = sql(
    `SELECT count(*) FROM verification_document_reviews WHERE verification_id = ${dbVerification.id} AND decision = 'VERIFIED'`,
  );
  check(
    Number(reviewCount) >= 5,
    "each document has an independent review decision",
    `${reviewCount} reviews`,
  );

  // ---- approval -----------------------------------------------------------
  section("Approval");

  const approve = await api(
    `/verifications/${dbVerification.id}/approve`,
    { method: "PATCH", body: { reviewerNotes: "All checks complete." } },
    verifyAdmin,
  );
  check(
    approve.status === 200 || approve.status === 201,
    "approval succeeds once every gate is satisfied",
    `status=${approve.status}`,
  );
  check(
    approve.body && approve.body.status === "VERIFIED",
    "record becomes VERIFIED",
    `status=${approve.body && approve.body.status}`,
  );
  check(
    approve.body && approve.body.approvedSubmissionVersion === 1,
    "the approved submission version is recorded",
    `v=${approve.body && approve.body.approvedSubmissionVersion}`,
  );

  const userRow = sqlJson(
    `SELECT row_to_json(t) FROM (SELECT status, is_verified, approved_by_admin FROM users WHERE id = ${supervisor.id}) t`,
  );
  check(
    userRow && userRow.status === "VERIFIED" && userRow.is_verified === true,
    "the supervisor account is marked verified",
    JSON.stringify(userRow),
  );

  const expiresAt = sql(
    `SELECT expires_at IS NOT NULL FROM supervisor_verifications WHERE id = ${dbVerification.id}`,
  );
  check(expiresAt === "t", "an expiry date is set for annual re-verification");

  const statusAfterApprove = await api("/verifications/my-status", {}, supervisor);
  check(
    statusAfterApprove.body && statusAfterApprove.body.status === "VERIFIED",
    "the supervisor sees the VERIFIED status",
    `status=${statusAfterApprove.body && statusAfterApprove.body.status}`,
  );

  const submitAfterApproval = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: docIds }) },
    supervisor,
  );
  check(
    [400, 409].includes(submitAfterApproval.status),
    "resubmission after approval is blocked",
    `status=${submitAfterApproval.status}`,
  );

  // ---- information request loop ------------------------------------------
  section("Request more information + resubmission");

  const infoDocIds = [];
  for (const [docType, bytes, name, mime] of [
    ["GOVERNMENT_ID", pdfBytes(), "aadhaar2.pdf", "application/pdf"],
    ["DEGREE_CERTIFICATE", pdfBytes(), "degree2.pdf", "application/pdf"],
    ["CCA_CERTIFICATE", pdfBytes(), "cca2.pdf", "application/pdf"],
    ["PASSPORT_PHOTO", pngOfSize(700, 700), "passport2.png", "image/png"],
    ["LIVE_SELFIE", jpegBytes(640, 480), "selfie2.jpg", "image/jpeg"],
  ]) {
    const res = await uploadDocument(resubmitUser, docType, bytes, name, mime);
    if (res.status < 300) infoDocIds.push(res.body.id);
  }

  const secondSubmit = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: infoDocIds }) },
    resubmitUser,
  );
  const secondId = secondSubmit.body && secondSubmit.body.id;
  if (secondId) created.verifications.push(secondId);
  check(secondSubmit.status < 300, "second supervisor submits", `status=${secondSubmit.status}`);

  await api(
    `/verification-admin/verification/${secondId}/claim`,
    { method: "PATCH" },
    verifyAdmin,
  );

  const requestInfo = await api(
    `/verification-admin/verification/${secondId}/process`,
    {
      method: "PATCH",
      body: {
        action: "REQUEST_INFO",
        infoRequestReason: "Please upload a clearer degree certificate — the seal is unreadable.",
        reviewerNotes: "Degree scan illegible.",
      },
    },
    verifyAdmin,
  );
  check(
    requestInfo.status === 200 && requestInfo.body.status === "INFO_REQUESTED",
    "requesting more information sets INFO_REQUESTED",
    `status=${requestInfo.body && requestInfo.body.status}`,
  );

  const infoRow = sqlJson(
    `SELECT row_to_json(t) FROM (
       SELECT submission_version, reason, resolved_at FROM verification_info_requests
       WHERE verification_id = ${secondId} ORDER BY id DESC LIMIT 1
     ) t`,
  );
  check(
    infoRow && /degree certificate/i.test(infoRow.reason),
    "the reason is persisted against the submission version",
    infoRow ? `v=${infoRow.submission_version}` : "missing",
  );

  const supervisorSeesReason = await api("/verifications/my-status", {}, resubmitUser);
  check(
    supervisorSeesReason.body &&
      supervisorSeesReason.body.infoRequest &&
      /degree certificate/i.test(supervisorSeesReason.body.infoRequest.reason),
    "the supervisor receives the reviewer's reason",
    supervisorSeesReason.body && supervisorSeesReason.body.infoRequest
      ? supervisorSeesReason.body.infoRequest.reason.slice(0, 60)
      : "missing",
  );

  const notificationRow = sql(
    `SELECT count(*) FROM notifications WHERE user_id = ${resubmitUser.id} AND type = 'verification_info_requested'`,
  );
  check(
    Number(notificationRow) > 0,
    "an in-app notification is delivered",
    `${notificationRow} notifications`,
  );

  const submitWhileInfoRequested = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: [] }) },
    resubmitUser,
  );
  check(
    submitWhileInfoRequested.status === 400,
    "resubmission is still subject to full validation",
    `status=${submitWhileInfoRequested.status}`,
  );

  const resubmitDocIds = [];
  for (const [docType, bytes, name, mime] of [
    ["GOVERNMENT_ID", pdfBytes(), "aadhaar3.pdf", "application/pdf"],
    ["DEGREE_CERTIFICATE", pdfBytes(), "degree3.pdf", "application/pdf"],
    ["CCA_CERTIFICATE", pdfBytes(), "cca3.pdf", "application/pdf"],
    ["PASSPORT_PHOTO", pngOfSize(700, 700), "passport3.png", "image/png"],
    ["LIVE_SELFIE", jpegBytes(640, 480), "selfie3.jpg", "image/jpeg"],
  ]) {
    const res = await uploadDocument(resubmitUser, docType, bytes, name, mime);
    if (res.status < 300) resubmitDocIds.push(res.body.id);
  }

  const resubmit = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: resubmitDocIds }) },
    resubmitUser,
  );
  check(
    resubmit.status < 300 && resubmit.body.currentSubmissionVersion === 2,
    "resubmission creates submission version 2",
    `v=${resubmit.body && resubmit.body.currentSubmissionVersion}`,
  );

  const versionsKept = sql(
    `SELECT count(*) FROM verification_submissions WHERE verification_id = ${secondId}`,
  );
  check(versionsKept === "2", "both submission versions are retained", `versions=${versionsKept}`);

  const oldVersionDocs = sql(
    `SELECT count(*) FROM verification_documents d
     JOIN verification_submissions s ON s.id = d.submission_id
     WHERE s.verification_id = ${secondId} AND s.version = 1`,
  );
  check(
    Number(oldVersionDocs) >= 5,
    "version 1 documents remain available to reviewers",
    `${oldVersionDocs} documents on v1`,
  );

  const infoResolved = sql(
    `SELECT resolved_at IS NOT NULL FROM verification_info_requests WHERE verification_id = ${secondId} ORDER BY id DESC LIMIT 1`,
  );
  check(infoResolved === "t", "the information request is marked resolved on resubmission");

  // ---- rejection loop -----------------------------------------------------
  section("Rejection loop");

  const detail2 = await api(`/verification-admin/verification/${secondId}`, {}, verifyAdmin);
  await api(
    `/verification-admin/verification/${secondId}/claim`,
    { method: "PATCH" },
    verifyAdmin,
  );
  await api(
    `/verification-admin/verification/${secondId}/process`,
    {
      method: "PATCH",
      body: {
        action: "REJECTED",
        rejectionReason: "The CCA certificate could not be verified with the issuing authority.",
      },
    },
    verifyAdmin,
  );
  const rejectedStatus = sql(
    `SELECT status FROM supervisor_verifications WHERE id = ${secondId}`,
  );
  check(rejectedStatus === "REJECTED", "rejection sets REJECTED", `status=${rejectedStatus}`);

  const rejectionVisible = await api("/verifications/my-status", {}, resubmitUser);
  check(
    rejectionVisible.body &&
      /issuing authority/i.test(rejectionVisible.body.rejectionReason || ""),
    "the rejection reason is visible to the supervisor",
    rejectionVisible.body ? String(rejectionVisible.body.rejectionReason).slice(0, 60) : "missing",
  );

  const rejectWithoutReason = await api(
    `/verification-admin/verification/${secondId}/process`,
    { method: "PATCH", body: { action: "REJECTED" } },
    verifyAdmin,
  );
  check(
    rejectWithoutReason.status === 400,
    "rejection without a reason is refused",
    `status=${rejectWithoutReason.status}`,
  );

  // resubmit from REJECTED
  const finalDocIds = [];
  for (const [docType, bytes, name, mime] of [
    ["GOVERNMENT_ID", pdfBytes(), "aadhaar4.pdf", "application/pdf"],
    ["DEGREE_CERTIFICATE", pdfBytes(), "degree4.pdf", "application/pdf"],
    ["CCA_CERTIFICATE", pdfBytes(), "cca4.pdf", "application/pdf"],
    ["PASSPORT_PHOTO", pngOfSize(700, 700), "passport4.png", "image/png"],
    ["LIVE_SELFIE", jpegBytes(640, 480), "selfie4.jpg", "image/jpeg"],
  ]) {
    const res = await uploadDocument(resubmitUser, docType, bytes, name, mime);
    if (res.status < 300) finalDocIds.push(res.body.id);
  }
  const thirdSubmit = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: finalDocIds }) },
    resubmitUser,
  );
  check(
    thirdSubmit.status < 300 && thirdSubmit.body.currentSubmissionVersion === 3,
    "resubmission from REJECTED creates version 3",
    `v=${thirdSubmit.body && thirdSubmit.body.currentSubmissionVersion}`,
  );

  // ---- full lifecycle with audit trail -----------------------------------
  section("Audit trail completeness");

  const auditActions = sql(
    `SELECT string_agg(DISTINCT action, ',' ORDER BY action)
     FROM verification_audit_log WHERE verification_id = ${secondId}`,
  );
  for (const action of [
    "SUBMITTED",
    "REVIEW_CLAIMED",
    "INFO_REQUESTED",
    "REJECTED",
    "RESUBMITTED",
  ]) {
    check(
      auditActions.split(",").includes(action),
      `audit log contains ${action}`,
      auditActions,
    );
  }

  const auditWithVersion = sql(
    `SELECT count(*) FROM verification_audit_log WHERE verification_id = ${secondId} AND submission_version IS NOT NULL`,
  );
  check(
    Number(auditWithVersion) > 0,
    "audit rows carry the submission version",
    `${auditWithVersion} rows with a version`,
  );

  const auditWithActor = sql(
    `SELECT count(*) FROM verification_audit_log WHERE verification_id = ${secondId} AND performed_by IS NOT NULL AND performed_by_role IS NOT NULL`,
  );
  check(
    Number(auditWithActor) > 0,
    "audit rows carry the actor and role",
    `${auditWithActor} rows`,
  );

  // ---- duplicate detection -----------------------------------------------
  section("Duplicate detection");

  const dupUserReg = await api("/auth/register", {
    method: "POST",
    body: {
      name: `Dup ${runId}`,
      email: `vtest.dup.${runId}@example.invalid`,
      phone: `8${String(crypto.randomInt(100000000, 999999999))}`,
      password: "Vtest!Passw0rd123",
      role: "Supervisor",
    },
  });
  const dupUser = await login(`vtest.dup.${runId}@example.invalid`, "Vtest!Passw0rd123");
  created.users.push(dupUser.id);
  const dupDocIds = [];
  for (const [docType, bytes, name, mime] of [
    ["GOVERNMENT_ID", pdfBytes(), "aadhaar5.pdf", "application/pdf"],
    ["DEGREE_CERTIFICATE", pdfBytes(), "degree5.pdf", "application/pdf"],
    ["CCA_CERTIFICATE", pdfBytes(), "cca5.pdf", "application/pdf"],
    ["PASSPORT_PHOTO", pngOfSize(700, 700), "passport5.png", "image/png"],
    ["LIVE_SELFIE", jpegBytes(640, 480), "selfie5.jpg", "image/jpeg"],
  ]) {
    const res = await uploadDocument(dupUser, docType, bytes, name, mime);
    if (res.status < 300) dupDocIds.push(res.body.id);
  }
  // Same Aadhaar as the first supervisor.
  const dupSubmit = await api(
    "/verifications/submit",
    { method: "POST", body: baseSubmission({ documentIds: dupDocIds }) },
    dupUser,
  );
  if (dupSubmit.body && dupSubmit.body.id) created.verifications.push(dupSubmit.body.id);
  check(
    dupSubmit.status < 300 &&
      Array.isArray(dupSubmit.body.duplicateFlags) &&
      dupSubmit.body.duplicateFlags.some((f) => f.type === "GOVERNMENT_ID"),
    "a reused government ID is flagged for manual review",
    dupSubmit.body && dupSubmit.body.duplicateFlags
      ? dupSubmit.body.duplicateFlags.map((f) => f.type).join(",")
      : "no flags",
  );
  check(
    dupSubmit.body && dupSubmit.body.status === "PENDING_VERIFICATION",
    "a duplicate is flagged, not auto-rejected",
    `status=${dupSubmit.body && dupSubmit.body.status}`,
  );

  const dupApprove = await api(
    `/verifications/${dupSubmit.body.id}/approve`,
    { method: "PATCH", body: {} },
    verifyAdmin,
  );
  check(
    [400, 409].includes(dupApprove.status),
    "a flagged application cannot be approved straight from the queue",
    `status=${dupApprove.status}`,
  );

  // Claim it, complete the review checks, and prove the duplicate flag is a
  // review note rather than a hard block (it must never auto-reject).
  await api(
    `/verification-admin/verification/${dupSubmit.body.id}/claim`,
    { method: "PATCH" },
    verifyAdmin,
  );
  const dupDetail = await api(
    `/verification-admin/verification/${dupSubmit.body.id}`,
    {},
    verifyAdmin,
  );
  await api(
    `/verifications/${dupSubmit.body.id}/identity-check`,
    { method: "PATCH", body: { photoMatchesId: true, notes: "Same person, second account confirmed." } },
    verifyAdmin,
  );
  for (const doc of dupDetail.body.documents) {
    await api(
      `/verifications/${dupSubmit.body.id}/documents/${doc.id}/review`,
      { method: "PATCH", body: { decision: "VERIFIED" } },
      verifyAdmin,
    );
  }
  const dupBlockersBefore = await api(
    `/verification-admin/verification/${dupSubmit.body.id}/blockers`,
    {},
    verifyAdmin,
  );
  check(
    dupBlockersBefore.status === 200 &&
      (dupBlockersBefore.body.blockers || []).some((b) => /duplicate/i.test(b)),
    "the duplicate flag blocks a silent approval",
    `${(dupBlockersBefore.body && dupBlockersBefore.body.blockers || []).join("; ") || "no blockers"}`,
  );

  await api(
    `/verifications/${dupSubmit.body.id}/notes`,
    { method: "PATCH", body: { notes: "Existing supervisor account confirmed: same person, second registration approved by ops." } },
    verifyAdmin,
  );
  const dupBlockersAfter = await api(
    `/verification-admin/verification/${dupSubmit.body.id}/blockers`,
    {},
    verifyAdmin,
  );
  check(
    dupBlockersAfter.status === 200 &&
      (dupBlockersAfter.body.blockers || []).length === 0,
    "once the reviewer acknowledges it in notes, the duplicate stops blocking",
    `${(dupBlockersAfter.body && dupBlockersAfter.body.blockers || []).join("; ") || "no blockers"}`,
  );

  const dupIsApprovedToo = await api(
    `/verifications/${dupSubmit.body.id}/approve`,
    { method: "PATCH", body: { reviewerNotes: "Duplicate acknowledged in notes." } },
    verifyAdmin,
  );
  check(
    dupIsApprovedToo.status === 200 && dupIsApprovedToo.body.status === "VERIFIED",
    "a flagged but manually reviewed applicant can be approved",
    `status=${dupIsApprovedToo.status}`,
  );

  // ---- state machine enforcement -----------------------------------------
  section("State machine enforcement");

  const illegalApprove = await api(
    `/verifications/${secondId}/approve`,
    { method: "PATCH", body: {} },
    verifyAdmin,
  );
  check(
    illegalApprove.status === 409 || illegalApprove.status === 400,
    "approving a PENDING application directly is refused",
    `status=${illegalApprove.status}`,
  );

  const suspendPending = await api(
    `/verifications/${secondId}/suspend`,
    { method: "PATCH", body: { reason: "test" } },
    verifyAdmin,
  );
  check(
    suspendPending.status === 409 || suspendPending.status === 400,
    "suspending a non-verified application is refused",
    `status=${suspendPending.status}`,
  );

  const suspendVerified = await api(
    `/verifications/${dbVerification.id}/suspend`,
    { method: "PATCH", body: { reason: "Credentials under re-check." } },
    verifyAdmin,
  );
  check(
    suspendVerified.status === 200 && suspendVerified.body.status === "SUSPENDED",
    "a VERIFIED application can be suspended",
    `status=${suspendVerified.body && suspendVerified.body.status}`,
  );

  // ---- role gates on admin endpoints -------------------------------------
  section("Endpoint role gates");

  const supOnQueue = await api("/verification-admin/queue", {}, supervisor);
  check(supOnQueue.status === 403, "a supervisor cannot read the admin queue", `status=${supOnQueue.status}`);

  const techOnQueue = await api("/verification-admin/queue", {}, techAdmin);
  check(
    techOnQueue.status === 403,
    "TechnicalAdmin cannot read the verification queue",
    `status=${techOnQueue.status}`,
  );

  const opsOnQueue = await api("/verification-admin/queue", {}, opsAdmin);
  check(
    opsOnQueue.status === 403,
    "OperationsAdmin cannot read the verification queue",
    `status=${opsOnQueue.status}`,
  );

  const superOnQueue = await api("/verification-admin/queue", {}, superuser);
  check(superOnQueue.status === 200, "Superuser can read the verification queue", `status=${superOnQueue.status}`);

  // ---- summary ------------------------------------------------------------
  const checks = results.filter((r) => r.type === "check");
  const passed = checks.filter((r) => r.passed).length;
  const failed = checks.length - passed;

  const reportPath = path.join(
    process.env.REPORT_DIR || "/tmp",
    `verification-e2e-${runId}.json`,
  );
  fs.writeFileSync(
    reportPath,
    JSON.stringify(
      {
        baseUrl: BASE_URL,
        runId,
        generatedAt: new Date().toISOString(),
        totals: { checks: checks.length, passed, failed },
        groups: results,
        created,
      },
      null,
      2,
    ),
  );

  console.log(`\n================ RESULT ================`);
  console.log(`checks: ${checks.length}   passed: ${passed}   failed: ${failed}`);
  console.log(`report: ${reportPath}`);
  if (failed) {
    console.log(`\nFailures:`);
    for (const f of checks.filter((c) => !c.passed)) {
      console.log(`  - [${f.group}] ${f.title}${f.detail ? ` :: ${f.detail}` : ""}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error("\nHarness crashed:", error);
  process.exit(2);
});
