# Supervisor Verification Page — Production Readiness Gap Analysis

Page: `/supervisor/verification` (FarmOps / ByteFlow)
Audited: 2026-11-25, against branch `postgresql-migration`, running backend on :8000
Method: code read + live API probe with a throwaway supervisor account (deleted after the probe)

## File map

| Concern | File |
|---|---|
| Supervisor-facing page | `frontend/src/pages/SupervisorVerification/SupervisorVerification.jsx` |
| Page styles | `frontend/src/pages/SupervisorVerification/SupervisorVerification.module.css` |
| Route registration | `frontend/src/routes/supervisor.routes.jsx:115` |
| Submit/status API | `backend/src/verifications/verifications.controller.ts` |
| Submit/status logic | `backend/src/verifications/verifications.service.ts` |
| DB entity | `backend/src/verifications/entities/supervisor-verification.entity.ts` |
| Admin review console | `frontend/src/pages/admin/VerificationAdminDashboard.jsx` |
| Admin review API | `backend/src/verification-admin/verification-admin.controller.ts` |
| Admin review logic | `backend/src/verification-admin/verification-admin.service.ts` |
| Audit log table | `verification_audit_log` (id, verification_id, user_id, action, performed_by, performed_by_role, details, timestamp) |
| Existing private upload pattern | `backend/src/upload/upload.controller.ts`, `backend/src/upload/upload.service.ts` |

## What already works

- Client requires a CCA certificate and at least one document; 15MB file-size check.
- Admin console has a document preview lightbox.
- Reject reason is surfaced back to the supervisor.
- Verification actions are written to `verification_audit_log`.
- In-app notifications fire on submit / approve / reject.

## P0 — Junk applications get through today

### 1. There is zero server-side validation

`backend/src/verifications/verifications.controller.ts:51` takes `body: any`; the service
(`verifications.service.ts:90-116`) only checks that a certification named "CCA" has a
`documentName` + `documentUrl`. The global `ValidationPipe` (`backend/src/main.ts:124`)
never engages because no DTO class exists.

Verified live against the running backend with a throwaway supervisor (deleted afterwards):
`POST /api/verifications/submit` returned **201** with:

- `graduationYear: "2099"`
- `institution: ""`, `fieldOfStudy: ""`
- `yearsOfExperience: "abc"`
- document `type: "passport_photo_typo"` with a `.txt` file declaring itself a PDF
- a second submit with `documents: []` also returned **201**

So: future graduation years, empty fields, non-numeric experience, fake files, and zero
documents all pass.

### 2. Graduation year / age / experience are never cross-checked

The only guard is HTML `min=1950 max=2030` on `graduationYear`
(`SupervisorVerification.jsx:424`), which still allows 2027–2030 and is bypassed entirely
by the API. Experience is a free-text string ("5 Years" and "abc" both valid). There is no
date-of-birth field at all, so "experience must match graduation year" cannot be computed.

DB evidence of the free-text problem: approved records contain `highestQualification`
values `"sdsdsd"`, `"B.Sc"`, `"B.Sc Agriculture"`, `"B.Sc in Agriculture"` — four spellings
of one degree, one of them junk.

### 3. No photo identity at all

No passport photo, no live selfie, no `getUserMedia` anywhere in `frontend/` (zero hits).
The admin reviews documents, a name and free text. A person can submit someone else's
degree scans and be approved. The backend `SupervisorCertification` type already has
`issueDate` / `issuer` fields that the UI never collects.

### 4. Approval can bypass the whole form

`PATCH /verifications/supervisors/:userId/approve` creates a `VERIFIED` record with empty
documents/certifications if none exists (`verifications.service.ts:320-331`). The DB has
`VERIFIED` records with no education and no documents. Meanwhile the submit path hard-blocks
without a CCA — inconsistent gates.

### 5. Every admin role can read identity documents

`RolesGuard` (`backend/src/common/guards/roles.guard.ts:80-103`) treats TechnicalAdmin,
OperationsAdmin, Admin1/2/3 and Superuser as "Admin". `VerificationsController` uses
`@Roles(UserRole.ADMIN)`, so all of them can pull every Aadhaar/PAN scan. Identity documents
should be restricted to SupervisorVerificationAdmin + Superuser.

## P1 — Workflow holes

### 6. "Request More Info" is a black hole

`backend/src/verification-admin/verification-admin.service.ts:175-178` only flips the record
back to `PENDING_VERIFICATION` and writes the reason to the audit log. No notification is
sent, the reason is never stored on the record, and the supervisor's page shows the generic
"submitted" banner. The admin then re-shows the same unchanged application.

### 7. Resubmission overwrites history

`submitVerification` replaces documents/certifications in place
(`verifications.service.ts:118-127`). No version/snapshot, so an admin can open a record and
the applicant can change the evidence mid-review. The API also allows
`POST /verifications/submit` while PENDING or even after approval, silently flipping a
`VERIFIED` supervisor back to `PENDING_VERIFICATION`.

### 8. Files are base64 inside a jsonb column, not files

The page reads files with `FileReader.readAsDataURL` and posts them in the JSON body. One
record in the DB is already 253KB; list endpoints (`/verifications/all`, the admin queue)
return full document blobs for every row. There is no server-side MIME/magic-number check,
no virus scan, no thumbnail, no retention policy.

Concrete bug: the UI advertises 15MB (`SupervisorVerification.jsx:13`) but Express caps JSON
at 10mb (`backend/src/main.ts:76`). Base64 inflates ~33%, so any file over ~7.5MB fails at
submit with 413 — the UI lies.

The repo already has a proper private-storage pattern to copy: `upload.controller.ts` /
`upload.service.ts` (multer diskStorage, 5MB, magic-number check, private dir + authenticated
GET for issue photos). The verification page just doesn't use it.

### 9. No identity trust before submission

Registration is instant (`POST /auth/register`, no OTP/email verification anywhere), there is
no duplicate detection (same phone/email/ID hash can create several supervisor accounts), no
rate limit beyond the global 100 req/min, and no submission cooldown.

## P2 — Production polish

- No inline field errors / `aria-invalid` / error summary; failures are blocking dialogs
  after submit. Native `required` only applies to the four education fields.
- No declaration/consent checkbox and no DPDP Act 2023 story (purpose, retention, deletion)
  for Aadhaar/PAN scans.
- Admin queue has no aging/SLA, no assignment lock (two admins can review the same record),
  no per-document approve/reject, no reviewer notes persisted with the decision beyond the
  audit row.
- No annual re-verification/expiry, no `SUSPENDED` / `REVOKED` state.
- Email/SMS notifications don't exist (in-app only), so a rejected supervisor who is not
  logged in never learns.
- Certification issue/expiry dates are not captured, so an expired CCA can be submitted.

## Degree / college reference data

### Is there an API?

No free, official API gives you degrees or the college list. What exists:

| Source | What it gives | Usable as an API? |
|---|---|---|
| ICAR — `icar.gov.in/en/list-agricultural-universities` | ~80 agricultural universities (69 State Ag Universities, 3 Central, 4 Deemed) | No — HTML page |
| ICAR — "Accredited Agricultural Universities, their Colleges and Degree programmes" PDF | University → constituent colleges → bachelor/master/PhD programmes | No — parse once |
| UGC consolidated university list (PDF, ~1,100–1,200 universities) | Recognition overlay | No |
| AISHE HEDirectory — `dashboard.aishe.gov.in/hedirectory` | ~43,000 colleges | No documented public API |
| data.gov.in OGD API — catalog "List of Colleges as per AISHE Survey" | Bulk CSV/JSON | Yes, but needs API key, bulk-shaped, rate-limited |
| AICTE institute list (PDF/dashboard) | B.Tech Agricultural Engineering colleges | No |
| NAD / DigiLocker (`nad.digilocker.gov.in`) | Consent-based academic-award verification | Yes — verifier onboarding required |
| Google Places / Mapbox autocomplete | Institution names, addresses | Yes, paid, no ICAR accreditation knowledge |
| Unofficial scraped APIs (e.g. colleges-api.onrender.com) | ~43k colleges | Not production-grade |

Recommendation: seed local `reference_degrees` and `reference_institutions` tables from the
ICAR/UGC/AISHE files (versioned, refreshed yearly), serve them from your own
`/api/reference/...`, and add a "my institution is not listed" free-text path that flags the
application for manual review. Do not add a runtime third-party dependency for this.

### Degrees to seed (ICAR / CUET-ICAR nomenclature)

UG:
- B.Sc. (Hons.) Agriculture
- B.Sc. (Hons.) Horticulture
- B.Sc. (Hons.) Forestry
- B.Sc. (Hons.) Sericulture
- B.F.Sc. / B.Sc. (Hons.) Fisheries
- B.Sc. (Hons.) Community Science
- B.Sc. (Hons.) Food Nutrition & Dietetics
- B.Sc. (Hons.) Agri-Business Management
- B.Tech. Agricultural Engineering
- B.Tech. Dairy Technology
- B.Tech. Food Technology
- B.Tech. Biotechnology
- B.V.Sc. & A.H.
- Diploma in Agriculture / Horticulture

PG:
- M.Sc. (Ag.) Agronomy
- M.Sc. (Ag.) Horticulture (Fruit Science / Vegetable Science / Floriculture)
- M.Sc. (Ag.) Plant Pathology
- M.Sc. (Ag.) Entomology
- M.Sc. (Ag.) Soil Science & Agricultural Chemistry
- M.Sc. (Ag.) Agricultural Economics
- M.Sc. (Ag.) Extension Education
- M.Sc. (Ag.) Genetics & Plant Breeding
- M.Sc. (Ag.) Plant Physiology
- M.Sc. (Ag.) Agricultural Statistics / Meteorology
- M.Sc. (Ag.) Agricultural Biotechnology
- M.Sc. (Ag.) Nematology
- M.V.Sc.
- M.Tech. (Agricultural Engineering / Dairy / Food Technology)
- MBA (Agri-Business)
- M.F.Sc.

PhD: Ph.D. in Agriculture / Horticulture / Veterinary & Animal Science / Agricultural
Engineering.

Store level (UG/PG/PhD/Diploma), program and specialization as separate fields. A single
free-text "Highest Qualification" box is why the DB has four spellings of B.Sc Agriculture.

Institution examples for the seed: PAU Ludhiana, TNAU Coimbatore, UAS Bangalore, KAU
Thrissur, GBPUAT Pantnagar, CCS HAU Hisar, MPKV Rahuri, PJTSAU Hyderabad, OUAT Bhubaneswar,
BCKV Mohanpur, AAU Anand, JNKVV Jabalpur, SKUAST-J / SKUAST Srinagar, CSAUAT Kanpur, IARI
New Delhi.

## Validation rules to implement

Frontend inline (on blur + on submit) and backend DTO (authoritative):

1. DOB (new, required): past date, age 18–70.
2. `graduationYear`: 1950..currentYear; >= DOB year + 17; PG >= DOB + 20; PhD >= DOB + 22.
3. `yearsOfExperience`: numeric 0..50; <= currentYear − graduationYear; if that is 0,
   experience must be 0. Employer required when years > 0; employment start >= graduation year.
4. Degree level / program / specialization: controlled selects; specialization required for
   PG/PhD and filtered by program.
5. Institution: combobox from reference list, 3+ chars, free-text fallback flagged for review;
   state select.
6. CCA: issuer + issue date (past) + optional expiry (future); block expired.
7. Documents: require Government ID (type + number, store masked last 4 only), Degree
   certificate, CCA, Passport photo, Live selfie; max 10 files, 5MB each, PNG/JPEG/PDF;
   server magic-number check.
8. Passport photo: JPEG/PNG, min 600×600, <= 2MB, re-encoded server-side (EXIF stripped).
9. Reject unknown document types and future dates server-side.
10. State machine: submit allowed only from (none)/REJECTED/INFO_REQUESTED; block resubmit
    while PENDING; version each submission instead of overwriting.
11. Duplicate check: same phone/email/ID hash on another supervisor account → manual review.
12. Idempotency key + disabled button to prevent double submit.
13. Consent checkbox: "true information + consent to verification/retention".

## Photo + live camera design

- Passport photo: normal file pick → upload endpoint, private dir `data/verification-docs`,
  store path not base64.
- Live selfie: `getUserMedia({video})` in the page, require a simple challenge (turn head /
  blink), capture 2–3 frames to canvas, upload as JPEG with timestamp + user agent. No
  file-picker fallback for the live shot.
- New authenticated `GET /api/verifications/:id/documents/:file` (owner or
  SupervisorVerificationAdmin/Superuser only). Do not put identity files under the public
  `/uploads` static route.
- Admin review modal: ID scan | passport photo | live selfie side by side, with per-document
  "verified/false" radio and a "photo matches ID" checkbox written to `verification_audit_log`.
- Face match (AWS Rekognition / Azure Face) is the production-grade upgrade; manual
  side-by-side is enough for now and costs nothing.
- After approval, keep the verified photo on file and add an annual re-verification reminder.

## Workflow states to add

```
(none)
  └─> PENDING_VERIFICATION
        └─> UNDER_REVIEW            (admin opens / claims)
              ├─> INFO_REQUESTED    (reason persisted + notified, editable by supervisor)
              │     └─> PENDING_VERIFICATION   (resubmitted, new version)
              ├─> VERIFIED
              └─> REJECTED              (editable, resubmit allowed)
VERIFIED ──> SUSPENDED / EXPIRED        (annual re-verification or credential change)
```

Every transition writes actor id, role, reason, timestamp and the submission version to
`verification_audit_log`.

## Suggested order

P0 (the "professor sees it" work):
- Backend `SubmitVerificationDto` with cross-field validation.
- Approve-gating (no approval without a submitted, document-backed record).
- Restrict document reads to SupervisorVerificationAdmin + Superuser.
- DOB / degree / institution structured fields with inline errors.
- Passport photo + live selfie + admin side-by-side comparison.
- Persist the Request-More-Info reason and notify the supervisor.

P1:
- Real private file storage replacing base64 (fixes the 15MB vs 10MB mismatch).
- Submission versioning; duplicate detection / OTP; reference-data tables seeded from ICAR/UGC.

P2:
- SLA/queue assignment, per-document review, DPDP consent/retention, email/SMS,
  NAD/DigiLocker integration.

Roughly one day of work for P0 in this repo; testable with the existing `t-e2e-wf-a` suite.
