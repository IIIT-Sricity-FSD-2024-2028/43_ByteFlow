import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  forwardRef,
} from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { randomBytes } from "crypto";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, In, IsNull, Not, Repository } from "typeorm";
import { UsersService } from "../users/users.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import {
  SUPERVISOR_STATUS,
  getSupervisorApprovalState,
} from "../common/supervisors/supervisor-approval";
import { SupervisorVerification } from "./entities/supervisor-verification.entity";
import { VerificationDocument } from "./entities/verification-document.entity";
import { VerificationSubmission } from "./entities/verification-submission.entity";
import { VerificationDocumentReview } from "./entities/verification-document-review.entity";
import { VerificationIdentityCheck } from "./entities/verification-identity-check.entity";
import { VerificationInfoRequest } from "./entities/verification-info-request.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { User } from "../users/entities/user.entity";
import { ReferenceService } from "../reference/reference.service";
import { VerificationAuditService } from "./verification-audit.service";
import { VERIFICATION_DOCS_DIR } from "./private-file.service";
import {
  CLAIM_TTL_MINUTES,
  CONSENT_STATEMENT,
  MAX_EXPERIENCE_YEARS,
  MIN_GRADUATION_YEAR,
  PRIVACY_NOTICE,
  PRIVACY_NOTICE_VERSION,
  REQUIRED_CERTIFICATION_TYPE,
  REQUIRED_DOCUMENT_TYPES,
  RESUBMIT_COOLDOWN_SECONDS,
  SUBMITTABLE_FROM,
  VERIFICATION_DOCUMENT_TYPE,
  VERIFICATION_STATUS,
  VERIFICATION_VALIDITY_MONTHS,
  VerificationStatus,
  governmentIdHmacSecret,
} from "./verification.constants";
import {
  RuleIssue,
  ageOn,
  canTransition,
  fingerprintGovernmentId,
  parseIsoDate,
  validateCertifications,
  validateDob,
  validateEducation,
  validateExperience,
  validateGovernmentId,
} from "./verification-rules";
import { SubmitVerificationDto } from "./dto/submit-verification.dto";
import {
  isValidCoordinates,
  parseCoordinate,
} from "../common/geo/distance";

/** Location summary for admin queues; exact coordinates stay in the detail view. */
function locationSummary(user: any) {
  const latitude = parseCoordinate(user?.workplaceLatitude);
  const longitude = parseCoordinate(user?.workplaceLongitude);
  return {
    locationComplete:
      Boolean(user?.workplaceConfirmed) &&
      isValidCoordinates(latitude, longitude),
    workplaceLocality: user?.workplaceLocality ?? null,
    workplaceCity: user?.workplaceCity ?? null,
    workplaceDistrict: user?.workplaceDistrict ?? null,
    workplaceState: user?.workplaceState ?? null,
    workplaceSource: user?.workplaceSource ?? null,
    workplaceSetAt: user?.workplaceSetAt ?? null,
    workplaceAccuracyM: parseCoordinate(user?.workplaceAccuracyM),
  };
}

function buildUserName(user: any): string {
  if (!user) return "";
  if (user.name) return user.name;
  const first = (user.firstName || "").trim();
  const last = (user.lastName || "").trim();
  if (first && last) return `${first} ${last}`;
  if (first) return first;
  if (user.email) return user.email;
  return "";
}

/** Thrown when the requested state transition is not permitted. */
function transitionError(from: string, to: string, action: string) {
  return new ConflictException(
    `${action} is not allowed while the application is ${from}.`,
  );
}

function issuesToException(issues: RuleIssue[]): BadRequestException {
  const messages = issues.map((i) => `${i.field}: ${i.message}`);
  return new BadRequestException({
    statusCode: 400,
    message: "The verification submission is not valid.",
    errors: messages,
    fieldErrors: issues.reduce<Record<string, string>>((acc, issue) => {
      if (!acc[issue.field]) acc[issue.field] = issue.message;
      return acc;
    }, {}),
  });
}

export interface DocumentMetadataView {
  id: number;
  docType: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  uploadedAt: Date;
  /** Authenticated retrieval path — never the storage filename or a public URL. */
  url: string;
  captureMeta: any;
}

@Injectable()
export class VerificationsService {
  constructor(
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    @InjectRepository(SupervisorVerification)
    private readonly repository: Repository<SupervisorVerification>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(VerificationDocument)
    private readonly documents: Repository<VerificationDocument>,
    @InjectRepository(VerificationSubmission)
    private readonly submissions: Repository<VerificationSubmission>,
    @InjectRepository(VerificationDocumentReview)
    private readonly documentReviews: Repository<VerificationDocumentReview>,
    @InjectRepository(VerificationIdentityCheck)
    private readonly identityChecks: Repository<VerificationIdentityCheck>,
    @InjectRepository(VerificationInfoRequest)
    private readonly infoRequests: Repository<VerificationInfoRequest>,
    @Optional()
    @Inject(forwardRef(() => ReferenceService))
    private readonly reference: ReferenceService | null,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly audit: VerificationAuditService,
  ) {}

  // ------------------------------------------------------------------
  // Submission
  // ------------------------------------------------------------------

  /**
   * Create a new immutable submission version.
   *
   * Authorization and state are checked inside a transaction, then the row is
   * locked so two concurrent submits cannot both pass the "submittable" gate.
   */
  async submitVerification(
    userId: number,
    dto: SubmitVerificationDto,
  ): Promise<any> {
    const user = await this.usersService.getUserById(userId);
    if (!user) throw new NotFoundException(`User #${userId} not found`);
    if (user.role !== ("Supervisor" as any)) {
      throw new ForbiddenException("Only supervisors can submit verification.");
    }

    // The current saved workplace is read here, never accepted from the client.
    const workplace = await this.usersService.getSupervisorWorkplace(userId);
    const workplaceSnapshot = {
      latitude: workplace.latitude,
      longitude: workplace.longitude,
      accuracyM: workplace.accuracyM,
      source: workplace.source,
      capturedAt: workplace.setAt,
      confirmed: workplace.confirmed,
      address: {
        address: workplace.address,
        locality: workplace.locality,
        city: workplace.city,
        district: workplace.district,
        state: workplace.state,
        pinCode: workplace.pinCode,
      },
    };

    const today = new Date();
    const issues: RuleIssue[] = [];

    // ---- farm / service location ----
    if (!workplace.locationComplete) {
      issues.push({
        field: "workplace",
        message:
          "Add and confirm your farm/service location before submitting your verification request.",
      });
    }

    // ---- consent ----
    if (!dto.consent?.accepted) {
      issues.push({
        field: "consent.accepted",
        message: "You must accept the declaration to submit.",
      });
    }

    // ---- personal / DOB ----
    const dobResult = validateDob(dto.personal?.dob, today);
    issues.push(...dobResult.issues);

    // ---- education ----
    issues.push(...validateEducation(dto.education, dobResult.dob, today));

    // ---- experience ----
    issues.push(
      ...validateExperience(
        dto.experience,
        dto.education?.graduationYear,
        today,
      ),
    );

    // ---- certifications ----
    issues.push(...validateCertifications(dto.certifications, today));

    // ---- government id ----
    const idResult = validateGovernmentId(
      dto.identity?.governmentIdType,
      dto.identity?.governmentIdNumber,
    );
    issues.push(...idResult.issues);

    // ---- documents: ownership, type and completeness ----
    const uploads = await this.documents.find({
      where: { id: In(dto.documentIds || []), ownerUserId: userId },
    });
    // Documents already bound to a version are excluded from the size check
    // below: on a replay/duplicate submit they are legitimately attached.
    const alreadySubmitted = uploads.filter((d) => d.submissionId !== null);
    if (uploads.length !== (dto.documentIds || []).length) {
      issues.push({
        field: "documentIds",
        message:
          "One or more documents are not available. Re-upload them and try again.",
      });
    }
    const presentTypes = new Set(uploads.map((d) => d.docType));
    for (const required of REQUIRED_DOCUMENT_TYPES) {
      if (!presentTypes.has(required)) {
        issues.push({
          field: `documentIds.${required}`,
          message: `Upload the required document: ${required.replace(/_/g, " ").toLowerCase()}.`,
        });
      }
    }
    // Only a request that would create a NEW version may not reuse attached
    // documents. The replay/duplicate path is decided by the state gate below,
    // which runs first inside the transaction.
    if (alreadySubmitted.length && !dto.idempotencyKey) {
      issues.push({
        field: "documentIds",
        message: "Some of these documents are already attached to a submission.",
      });
    }

    if (issues.length) throw issuesToException(issues);

    // ---- reference-data validation (degree must exist in the catalogue) ----
    if (this.reference) {
      const degree = await this.reference.findDegree(
        dto.education.degreeLevel,
        dto.education.program,
        dto.education.specialization,
      );
      if (!degree) {
        throw new BadRequestException({
          statusCode: 400,
          message: "The verification submission is not valid.",
          errors: [
            "education.program: Choose a programme from the supported list for the selected degree level.",
          ],
          fieldErrors: {
            "education.program":
              "Choose a programme from the supported list for the selected degree level.",
          },
        });
      }
      if (dto.education.institutionId) {
        const institution = await this.reference.getInstitution(
          dto.education.institutionId,
        );
        if (!institution) {
          throw new BadRequestException({
            statusCode: 400,
            message: "The verification submission is not valid.",
            errors: ["education.institutionId: Unknown institution."],
            fieldErrors: {
              "education.institutionId": "Unknown institution.",
            },
          });
        }
      }
    }

    const idHmac = fingerprintGovernmentId(
      governmentIdHmacSecret(),
      idResult.normalized,
    );

    const result = await this.dataSource.transaction(async (manager) => {
      const verifications = manager.getRepository(SupervisorVerification);
      const submissions = manager.getRepository(VerificationSubmission);
      const docs = manager.getRepository(VerificationDocument);

      // Serialize concurrent submissions for this user.
      let record = await verifications.findOne({
        where: { userId },
        lock: { mode: "pessimistic_write" },
      });

      const currentStatus = (record?.status ||
        "NONE") as VerificationStatus | "NONE";

      if (!SUBMITTABLE_FROM.includes(currentStatus)) {
        throw transitionError(currentStatus, "PENDING_VERIFICATION", "Submission");
      }

      // Cooldown: never let a scripted client hammer the review queue.
      if (
        record &&
        RESUBMIT_COOLDOWN_SECONDS > 0 &&
        (currentStatus === VERIFICATION_STATUS.REJECTED ||
          currentStatus === VERIFICATION_STATUS.INFO_REQUESTED)
      ) {
        const since = new Date(
          Date.now() - RESUBMIT_COOLDOWN_SECONDS * 1000,
        );
        if (record.updatedAt && new Date(record.updatedAt) > since) {
          throw new ConflictException(
            `Please wait ${RESUBMIT_COOLDOWN_SECONDS}s before resubmitting.`,
          );
        }
      }

      if (!record) {
        record = verifications.create({
          userId,
          status: VERIFICATION_STATUS.PENDING,
        } as any) as unknown as SupervisorVerification;
        record = await verifications.save(record);
      }

      // Idempotency: a retried POST with the same key returns the version it
      // already produced instead of creating a second one.
      if (dto.idempotencyKey) {
        const existing = await submissions.findOne({
          where: { verificationId: record.id, idempotencyKey: dto.idempotencyKey },
        });
        if (existing) {
          const docsForVersion = await docs.find({
            where: { submissionId: existing.id },
          });
          return { record, submission: existing, docs: docsForVersion, replayed: true };
        }
      }

      const lastVersion = await submissions
        .createQueryBuilder("s")
        .select("COALESCE(MAX(s.version), 0)", "max")
        .where("s.verification_id = :id", { id: record.id })
        .getRawOne<{ max: string }>();
      const nextVersion = Number(lastVersion?.max || 0) + 1;

      const duplicateFlags = await this.detectDuplicates(
        manager,
        userId,
        user,
        idHmac,
      );

      const submission = submissions.create({
        verificationId: record.id,
        version: nextVersion,
        status: VERIFICATION_STATUS.PENDING,
        personal: {
          dob: dto.personal.dob,
          gender: dto.personal.gender ?? null,
          name: buildUserName(user),
          email: user.email ?? null,
          phone: user.phone ?? null,
        },
        education: {
          degreeLevel: dto.education.degreeLevel,
          program: dto.education.program,
          specialization: dto.education.specialization ?? null,
          institutionId: dto.education.institutionId ?? null,
          institutionName: dto.education.institutionName ?? null,
          state: dto.education.state,
          graduationYear: dto.education.graduationYear,
          institutionListed: Boolean(dto.education.institutionId),
        },
        experience: {
          years: dto.experience?.years ?? 0,
          employer: dto.experience?.employer ?? null,
          startDate: dto.experience?.startDate ?? null,
          skills: dto.experience?.skills ?? null,
        },
        certifications: dto.certifications,
        identity: {
          governmentIdType: dto.identity.governmentIdType,
          governmentIdMasked: idResult.masked,
        },
        consent: {
          accepted: true,
          acceptedAt: new Date().toISOString(),
          version: dto.consent.version || PRIVACY_NOTICE_VERSION,
          statement: CONSENT_STATEMENT,
        },
        workplace: workplaceSnapshot,
        duplicateFlags,
        idempotencyKey: dto.idempotencyKey ?? null,
        legacy: false,
        submittedAt: new Date(),
      } as any) as unknown as VerificationSubmission;
      // The submission table is append-only; a save must therefore be an INSERT.
      // TypeORM's save() would try to UPDATE an entity with an id, so insert
      // explicitly and re-read the generated row.
      const inserted = await submissions
        .createQueryBuilder()
        .insert()
        .into(VerificationSubmission)
        .values(submission as any)
        .returning("*")
        .execute();
      const savedSubmission = inserted
        .generatedMaps[0] as unknown as VerificationSubmission;

      // Claim this version's documents. A draft is re-pointed once; a document
      // that already belongs to an earlier version is COPIED, because the
      // database freezes submitted evidence (a re-point raises "a submitted
      // verification document cannot be re-pointed"). Copying keeps the earlier
      // version readable for audit while the new version gets its own rows.
      const draftIds = uploads
        .filter((d) => d.submissionId === null || d.submissionId === undefined)
        .map((d) => d.id);
      if (draftIds.length) {
        await docs.update(
          { id: In(draftIds) },
          { verificationId: record.id, submissionId: savedSubmission.id },
        );
      }
      const carried = uploads.filter(
        (d) => d.submissionId !== null && d.submissionId !== undefined,
      );
      for (const source of carried) {
        // The stored file name is globally unique and the row it belongs to is
        // immutable, so carrying evidence into a new version copies the file
        // and inserts a new row. The previous version keeps its own file + row.
        const sourcePath = path.join(
          VERIFICATION_DOCS_DIR,
          path.basename(source.storedName),
        );
        if (!fs.existsSync(sourcePath)) {
          throw new BadRequestException(
            `The stored file for ${source.docType.replace(/_/g, " ").toLowerCase()} is missing — upload it again for this version.`,
          );
        }
        const copyName = `${Date.now()}-${randomBytes(8).toString("hex")}${path.extname(source.storedName)}`;
        fs.copyFileSync(sourcePath, path.join(VERIFICATION_DOCS_DIR, copyName));
        await docs.insert({
          verificationId: record.id,
          submissionId: savedSubmission.id,
          ownerUserId: source.ownerUserId,
          docType: source.docType,
          originalName: source.originalName,
          storedName: copyName,
          mimeType: source.mimeType,
          sizeBytes: source.sizeBytes,
          width: source.width ?? null,
          height: source.height ?? null,
          sha256: source.sha256,
          captureMeta: source.captureMeta ?? {},
        } as any);
      }
      // The reviewer judges the documents attached to THIS version.
      const versionDocs = await docs.find({
        where: { submissionId: savedSubmission.id },
        order: { id: "ASC" },
      });

      // ---- denormalise the latest application onto the parent row ----
      record.status = VERIFICATION_STATUS.PENDING;
      // A new version invalidates the previous review: the evidence changed, so
      // the application must be claimed again. Keeping the old claim left the
      // record PENDING while a reviewer "owned" it, and approval (which requires
      // UNDER_REVIEW) was refused.
      record.claimedBy = null;
      record.claimedAt = null;
      record.rejectionReason = null as any;
      record.infoRequestReason = null;
      record.dob = dto.personal.dob;
      record.degreeLevel = dto.education.degreeLevel;
      record.program = dto.education.program;
      record.specialization = dto.education.specialization ?? null;
      record.institutionId = dto.education.institutionId ?? null;
      record.institutionName = dto.education.institutionName ?? null;
      record.institutionState = dto.education.state;
      record.graduationYear = dto.education.graduationYear;
      record.experienceYears = dto.experience?.years ?? 0;
      record.experienceEmployer = dto.experience?.employer ?? null;
      record.experienceStartDate = dto.experience?.startDate ?? null;
      record.govIdType = dto.identity.governmentIdType;
      record.govIdMasked = idResult.masked;
      record.govIdHmac = idHmac;
      record.currentSubmissionVersion = nextVersion;
      record.duplicateFlags = duplicateFlags;
      record.consentAccepted = true;
      record.consentAcceptedAt = new Date();
      record.consentVersion = dto.consent.version || PRIVACY_NOTICE_VERSION;
      record.certifications = dto.certifications as any;
      // Metadata-only document list. File bytes never travel in list endpoints.
      record.documents = versionDocs.map((d) => ({
        id: d.id,
        name: d.originalName,
        type: d.docType,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
      })) as any;
      record.education = {
        degreeLevel: dto.education.degreeLevel,
        program: dto.education.program,
        specialization: dto.education.specialization ?? null,
        institution: dto.education.institutionName ?? null,
        institutionId: dto.education.institutionId ?? null,
        state: dto.education.state,
        graduationYear: dto.education.graduationYear,
      } as any;
      record.experience = {
        years: dto.experience?.years ?? 0,
        employer: dto.experience?.employer ?? null,
        startDate: dto.experience?.startDate ?? null,
        skills: dto.experience?.skills ?? null,
      } as any;
      record = await verifications.save(record);

      // Resolve any open information request against the version it targeted.
      await manager.getRepository(VerificationInfoRequest).update(
        { verificationId: record.id, resolvedAt: IsNull() },
        { resolvedAt: new Date(), resolvedBy: userId },
      );

      await this.audit.log(
        {
          verificationId: record.id,
          userId,
          action: nextVersion === 1 ? "SUBMITTED" : "RESUBMITTED",
          performedBy: userId,
          performedByRole: user.role,
          details: `Submission version ${nextVersion} created.`,
          submissionVersion: nextVersion,
        },
        manager,
      );

      return { record, submission: savedSubmission, docs: uploads, replayed: false };
    });

    // Side effects happen after commit so a notification failure can never
    // roll back a persisted submission.
    await this.usersService.updateUser(userId, {
      status: SUPERVISOR_STATUS.PENDING,
      isVerified: false,
      approvedByAdmin: false,
      rejectionReason: null,
    } as any);
    this.broadcastGateway.broadcastUserChange("updated", {
      id: userId,
      status: SUPERVISOR_STATUS.PENDING,
    });

    if (!result.replayed) {
      await this.notifications.createForRole("SupervisorVerificationAdmin", {
        type: "verification_submitted",
        title:
          result.submission.version > 1
            ? "Supervisor verification resubmitted"
            : "Supervisor verification submitted",
        body: `${buildUserName(user) || "A supervisor"} submitted verification version ${result.submission.version}.`,
        link: "/verification/dashboard",
        dedupeKey: `verification:${result.record.id}:v${result.submission.version}:submitted`,
      });
    }

    return this.buildStatusView(result.record, user, {
      includeDocuments: true,
    });
  }

  /**
   * Duplicate detection across supervisor accounts.
   *
   * A match never auto-rejects: it is recorded as a flag so the reviewer can
   * judge whether the same person legitimately registered twice.
   */
  private async detectDuplicates(
    manager: EntityManager,
    userId: number,
    user: any,
    idHmac: string,
  ): Promise<Array<{ type: string; detail: string }>> {
    const flags: Array<{ type: string; detail: string }> = [];
    const verifications = manager.getRepository(SupervisorVerification);

    if (idHmac) {
      const sameId = await verifications.find({
        where: { govIdHmac: idHmac, userId: Not(userId) },
      });
      if (sameId.length) {
        flags.push({
          type: "GOVERNMENT_ID",
          detail: `The same government ID fingerprint is used by ${sameId.length} other supervisor application(s).`,
        });
      }
    }

    if (user?.phone) {
      const normalised = String(user.phone).replace(/\D/g, "");
      if (normalised.length >= 8) {
        const samePhone = await manager.getRepository(User).find({
          where: { phone: user.phone, id: Not(userId) },
        });
        const supervisors = samePhone.filter(
          (u) => u.role === ("Supervisor" as any),
        );
        if (supervisors.length) {
          flags.push({
            type: "PHONE",
            detail: `The phone number is also used by ${supervisors.length} other supervisor account(s).`,
          });
        }
      }
    }

    if (user?.email) {
      const sameEmail = await manager.getRepository(User).find({
        where: { email: user.email, id: Not(userId) },
      });
      const supervisors = sameEmail.filter(
        (u) => u.role === ("Supervisor" as any),
      );
      if (supervisors.length) {
        flags.push({
          type: "EMAIL",
          detail: `The email address is also used by ${supervisors.length} other supervisor account(s).`,
        });
      }
    }

    return flags;
  }

  // ------------------------------------------------------------------
  // Documents
  // ------------------------------------------------------------------

  async registerDocument(
    userId: number,
    docType: string,
    file: any,
    meta: { storedName: string; originalName: string; mimeType: string; sizeBytes: number; width: number | null; height: number | null; sha256: string },
    captureMeta: any = {},
  ): Promise<DocumentMetadataView> {
    const user = await this.usersService.getUserById(userId);
    if (!user) throw new NotFoundException(`User #${userId} not found`);
    if (user.role !== ("Supervisor" as any)) {
      throw new ForbiddenException("Only supervisors can upload verification documents.");
    }

    const record = await this.repository.findOne({ where: { userId } });
    const currentStatus = (record?.status || "NONE") as VerificationStatus | "NONE";
    if (
      !record &&
      !SUBMITTABLE_FROM.includes("NONE")
    ) {
      throw new ConflictException("Verification is not open for submissions.");
    }
    if (record && !SUBMITTABLE_FROM.includes(currentStatus)) {
      throw transitionError(
        currentStatus,
        "PENDING_VERIFICATION",
        "Changing documents",
      );
    }

    // Enforce the per-submission cap on unsubmitted documents only.
    const open = await this.documents.count({
      where: { ownerUserId: userId, submissionId: IsNull() },
    });
    if (open >= 10) {
      throw new BadRequestException(
        "You already have 10 documents attached. Remove one before uploading another.",
      );
    }

    const saved = await this.documents.save(
      this.documents.create({
        ownerUserId: userId,
        verificationId: record?.id ?? null,
        docType,
        originalName: meta.originalName,
        storedName: meta.storedName,
        mimeType: meta.mimeType,
        sizeBytes: meta.sizeBytes,
        width: meta.width,
        height: meta.height,
        sha256: meta.sha256,
        captureMeta,
      }) as any,
    );

    await this.audit.log({
      verificationId: record?.id ?? null,
      userId,
      action: "DOCUMENT_UPLOADED",
      performedBy: userId,
      performedByRole: user.role,
      details: `${docType} uploaded (${meta.originalName}, ${meta.sizeBytes} bytes).`,
      submissionVersion: record?.currentSubmissionVersion ?? null,
    });

    return this.toDocumentView(saved);
  }

  async removeDraftDocument(userId: number, documentId: number): Promise<void> {
    const doc = await this.documents.findOne({
      where: { id: documentId, ownerUserId: userId },
    });
    if (!doc) throw new NotFoundException("Document not found.");
    if (doc.submissionId !== null) {
      throw new ConflictException(
        "A document that is part of a submitted application cannot be removed.",
      );
    }
    await this.documents.delete({ id: documentId });
  }

  async listMyDocuments(userId: number): Promise<DocumentMetadataView[]> {
    const docs = await this.documents.find({
      where: { ownerUserId: userId },
      order: { id: "DESC" },
    });
    return docs.map((d) => this.toDocumentView(d));
  }

  private toDocumentView(doc: VerificationDocument): DocumentMetadataView {
    return {
      id: doc.id,
      docType: doc.docType,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      width: doc.width ?? null,
      height: doc.height ?? null,
      uploadedAt: doc.uploadedAt,
      // Deliberately an API path, not a storage path: the file is only
      // reachable through the authenticated endpoint.
      url: `/verifications/${doc.verificationId ?? 0}/documents/${doc.id}`,
      captureMeta: doc.captureMeta,
    };
  }

  /**
   * Authorized document lookup. Returns the storage filename only to a caller
   * that is allowed to see this document:
   *   - the owning supervisor, for their own application
   *   - SupervisorVerificationAdmin / Superuser
   * Every other admin role is refused.
   */
  async getDocumentForDownload(
    verificationId: number,
    documentId: number,
    actor: { id: number; role: string },
  ): Promise<{ storedName: string; mimeType: string; originalName: string }> {
    const doc = await this.documents.findOne({ where: { id: documentId } });
    if (!doc) throw new NotFoundException("Document not found.");

    const isOwner = Number(doc.ownerUserId) === Number(actor.id);
    const isPrivileged =
      actor.role === "SupervisorVerificationAdmin" ||
      actor.role === "Superuser";

    if (!isOwner && !isPrivileged) {
      throw new ForbiddenException(
        "You are not allowed to read this verification document.",
      );
    }
    // A supervisor may only read documents belonging to their own record.
    if (isOwner && verificationId && doc.verificationId && Number(doc.verificationId) !== Number(verificationId)) {
      throw new NotFoundException("Document not found.");
    }

    await this.audit.log({
      verificationId: doc.verificationId ?? null,
      userId: doc.ownerUserId,
      action: "DOCUMENT_VIEWED",
      performedBy: actor.id,
      performedByRole: actor.role,
      details: `${doc.docType} document #${doc.id} opened.`,
      submissionVersion: null,
    });

    return {
      storedName: doc.storedName,
      mimeType: doc.mimeType,
      originalName: doc.originalName,
    };
  }

  // ------------------------------------------------------------------
  // Status views
  // ------------------------------------------------------------------

  async getMyVerification(userId: number): Promise<any> {
    const user = await this.usersService.getUserById(userId);
    if (!user) throw new NotFoundException(`User #${userId} not found`);
    const record = await this.repository.findOne({ where: { userId } });
    if (!record) return null;
    return this.buildStatusView(record, user, { includeDocuments: true });
  }

  /**
   * The supervisor-facing status payload. Document contents are never
   * included — only metadata plus an authenticated URL.
   */
  async buildStatusView(
    record: SupervisorVerification,
    user: any,
    options: { includeDocuments?: boolean } = {},
  ): Promise<any> {
    const docs = options.includeDocuments
      ? await this.documents.find({
          where: { verificationId: record.id },
          order: { id: "ASC" },
        })
      : [];

    const openInfo = await this.infoRequests.findOne({
      where: { verificationId: record.id, resolvedAt: IsNull() },
      order: { id: "DESC" },
    });

    const history = await this.submissions.find({
      where: { verificationId: record.id },
      order: { version: "DESC" },
    });

    // The supervisor's own saved location (their data; not another user's).
    const workplace = await this.usersService
      .getSupervisorWorkplace(record.userId)
      .catch(() => null);
    const editable =
      record.status === "REJECTED" || record.status === "INFO_REQUESTED";

    return {
      id: record.id,
      userId: record.userId,
      status: record.status,
      rejectionReason: record.rejectionReason ?? null,
      infoRequest: openInfo
        ? {
            reason: openInfo.reason,
            requestedAt: openInfo.createdAt,
            submissionVersion: openInfo.submissionVersion,
          }
        : null,
      infoRequestReason: record.infoRequestReason ?? null,
      claimed:
        record.claimedBy !== null && record.claimedAt !== null
          ? { claimedAt: record.claimedAt }
          : null,
      currentSubmissionVersion: record.currentSubmissionVersion ?? null,
      approvedSubmissionVersion: record.approvedSubmissionVersion ?? null,
      duplicateFlags: record.duplicateFlags || [],
      requiresManualReview:
        Array.isArray(record.duplicateFlags) && record.duplicateFlags.length > 0,
      consent: {
        accepted: record.consentAccepted,
        acceptedAt: record.consentAcceptedAt ?? null,
        version: record.consentVersion ?? null,
      },
      privacyNotice: {
        version: PRIVACY_NOTICE_VERSION,
        statement: CONSENT_STATEMENT,
        notice: PRIVACY_NOTICE,
      },
      legacyRecord: record.legacyRecord,
      expiresAt: record.expiresAt ?? null,
      personal: {
        dob: record.dob ?? null,
        gender: null,
        name: buildUserName(user),
        email: user?.email ?? null,
        phone: user?.phone ?? null,
      },
      education: {
        degreeLevel: record.degreeLevel ?? null,
        program: record.program ?? null,
        specialization: record.specialization ?? null,
        institutionId: record.institutionId ?? null,
        institution: record.institutionName ?? record.education?.institution ?? null,
        institutionState: record.institutionState ?? null,
        graduationYear: record.graduationYear ?? null,
        // A free-text institution is accepted but flagged for manual review.
        institutionListed: record.institutionId !== null && record.institutionId !== undefined,
      },
      experience: {
        years: record.experienceYears ?? 0,
        employer: record.experienceEmployer ?? null,
        startDate: record.experienceStartDate ?? null,
        skills: record.experience?.skills ?? null,
      },
      certifications: record.certifications || [],
      documents: docs.map((d) => this.toDocumentView(d)),
      workplace: workplace
        ? {
            latitude: workplace.latitude,
            longitude: workplace.longitude,
            accuracyM: workplace.accuracyM,
            address: workplace.address,
            locality: workplace.locality,
            city: workplace.city,
            district: workplace.district,
            state: workplace.state,
            pinCode: workplace.pinCode,
            source: workplace.source,
            confirmed: workplace.confirmed,
            setAt: workplace.setAt,
            locationComplete: workplace.locationComplete,
          }
        : null,
      workplaceRequired: editable,
      submissions: history.map((s) => ({
        id: s.id,
        version: s.version,
        status: s.status,
        submittedAt: s.submittedAt,
        legacy: s.legacy,
      })),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  // ------------------------------------------------------------------
  // Admin views
  // ------------------------------------------------------------------

  private async attachUser(record: SupervisorVerification) {
    const user = await this.usersService.getUserById(record.userId).catch(() => null);
    if (!user) return null;
    const displayName = buildUserName(user);
    return {
      ...record,
      name: displayName,
      email: user.email,
      phone: user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
      type: "supervisor",
      user: {
        id: user.id,
        name: displayName,
        email: user.email,
        phone: user.phone,
        firstName: user.firstName,
        lastName: user.lastName,
        createdAt: user.createdAt,
      },
    };
  }

  /**
   * Queue/list projection. `documents` here is metadata only — the old
   * implementation shipped full base64 blobs for every row.
   */
  private listProjection(record: SupervisorVerification): any {
    const docs = Array.isArray(record.documents) ? record.documents : [];
    return {
      id: record.id,
      userId: record.userId,
      status: record.status,
      name: null,
      email: null,
      phone: null,
      degreeLevel: record.degreeLevel ?? null,
      program: record.program ?? null,
      specialization: record.specialization ?? null,
      institutionName: record.institutionName ?? null,
      institutionState: record.institutionState ?? null,
      graduationYear: record.graduationYear ?? null,
      experienceYears: record.experienceYears ?? null,
      currentSubmissionVersion: record.currentSubmissionVersion ?? null,
      approvedSubmissionVersion: record.approvedSubmissionVersion ?? null,
      claimedBy: record.claimedBy ?? null,
      claimedAt: record.claimedAt ?? null,
      reviewedBy: record.reviewedBy ?? null,
      reviewedAt: record.reviewedAt ?? null,
      duplicateFlags: record.duplicateFlags || [],
      legacyRecord: record.legacyRecord,
      expiresAt: record.expiresAt ?? null,
      rejectionReason: record.rejectionReason ?? null,
      infoRequestReason: record.infoRequestReason ?? null,
      // Metadata only. Documents are fetched one at a time through the
      // authorized endpoint.
      documentCount: docs.length,
      documents: docs.map((d: any) => ({
        id: d.id ?? null,
        name: d.name ?? d.originalName ?? null,
        type: d.type ?? d.docType ?? null,
        mimeType: d.mimeType ?? null,
        sizeBytes: d.sizeBytes ?? null,
      })),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      ageDays: Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(record.createdAt).getTime()) / 86400000,
        ),
      ),
    };
  }

  async getPendingVerifications(): Promise<any[]> {
    const records = await this.repository.find({
      where: { status: VERIFICATION_STATUS.PENDING },
      order: { createdAt: "ASC" },
    });
    return this.enrichList(records);
  }

  private async enrichList(records: SupervisorVerification[]): Promise<any[]> {
    if (!records.length) return [];
    const ids = [...new Set(records.map((r) => Number(r.userId)))];
    const users = await this.users.find({ where: { id: In(ids) } });
    const byId = new Map(users.map((u) => [Number(u.id), u]));
    return records
      .map((record) => {
        const user: any = byId.get(Number(record.userId));
        if (!user) return null;
        const view = this.listProjection(record);
        Object.assign(view, locationSummary(user));
        const displayName = buildUserName(user);
        view.name = displayName;
        view.email = user.email ?? null;
        view.phone = user.phone ?? null;
        view.user = {
          id: user.id,
          name: displayName,
          email: user.email ?? null,
          phone: user.phone ?? null,
          firstName: user.firstName ?? null,
          lastName: user.lastName ?? null,
          createdAt: user.createdAt,
        };
        return view;
      })
      .filter(Boolean);
  }

  async getAllVerifications(): Promise<any[]> {
    const records = await this.repository.find({ order: { createdAt: "DESC" } });
    return this.enrichList(records);
  }

  async getVerificationsByStatus(status?: string): Promise<any[]> {
    if (!status || status === "all") return this.getAllVerifications();
    const records = await this.repository.find({
      where: { status: status as any },
      order: { createdAt: "DESC" },
    });
    return this.enrichList(records);
  }

  private toAdminSupervisorView(user: any, record: any) {
    const displayName = user.name || buildUserName(user);
    return {
      userId: user.id,
      verificationId: record?.id ?? null,
      approvalState: getSupervisorApprovalState(user, record),
      status: record?.status || user.status || null,
      documentsSubmitted: Boolean(record),
      registeredAt: user.createdAt || null,
      reviewedAt: record?.reviewedAt || record?.updatedAt || null,
      rejectionReason: record?.rejectionReason || null,
      degreeLevel: record?.degreeLevel ?? null,
      program: record?.program ?? null,
      institutionName: record?.institutionName ?? null,
      currentSubmissionVersion: record?.currentSubmissionVersion ?? null,
      legacyRecord: record?.legacyRecord ?? false,
      duplicateFlags: record?.duplicateFlags || [],
      documentCount: Array.isArray(record?.documents) ? record.documents.length : 0,
      documents: (record?.documents || []).map((d: any) => ({
        id: d.id ?? null,
        name: d.name ?? d.originalName ?? null,
        type: d.type ?? d.docType ?? null,
      })),
      certifications: record?.certifications || [],
      education: record?.education || null,
      experience: record?.experience || null,
      ...locationSummary(user),
      name: displayName,
      email: user.email || null,
      phone: user.phone || null,
      firstName: user.firstName || null,
      lastName: user.lastName || null,
      user: {
        id: user.id,
        name: displayName,
        email: user.email || null,
        phone: user.phone || null,
        firstName: user.firstName || null,
        lastName: user.lastName || null,
        createdAt: user.createdAt || null,
      },
    };
  }

  async getPendingSupervisors(): Promise<any[]> {
    const supervisors = await this.users.find({
      where: { role: "Supervisor" as any },
      order: { createdAt: "ASC" },
    });
    const records = await this.repository.find();
    const byUser = new Map(records.map((r) => [Number(r.userId), r]));
    return supervisors
      .filter(
        (u) => getSupervisorApprovalState(u, byUser.get(Number(u.id))) === "pending",
      )
      .map((u) => this.toAdminSupervisorView(u, byUser.get(Number(u.id))))
      .sort(
        (a, b) =>
          new Date(a.registeredAt || 0).getTime() -
          new Date(b.registeredAt || 0).getTime(),
      );
  }

  async getAllSupervisors(): Promise<any[]> {
    const supervisors = await this.users.find({
      where: { role: "Supervisor" as any },
    });
    const records = await this.repository.find();
    const byUser = new Map(records.map((r) => [Number(r.userId), r]));
    return supervisors.map((u) =>
      this.toAdminSupervisorView(u, byUser.get(Number(u.id))),
    );
  }

  // ------------------------------------------------------------------
  // Decision workflow
  // ------------------------------------------------------------------

  private assertTransition(
    from: string | null | undefined,
    to: VerificationStatus,
    action: string,
  ): void {
    if (!canTransition(from as any, to)) {
      throw transitionError(from || "NONE", to, action);
    }
  }

  /** Claim an application for review. Concurrency-safe via row lock. */
  async claimForReview(
    verificationId: number,
    actor: { id: number; role: string },
  ): Promise<any> {
    const result = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SupervisorVerification);
      const record = await repo.findOne({
        where: { id: verificationId },
        lock: { mode: "pessimistic_write" },
      });
      if (!record) {
        throw new NotFoundException(`Verification record #${verificationId} not found`);
      }

      const claimExpired =
        record.claimedAt &&
        Date.now() - new Date(record.claimedAt).getTime() >
          CLAIM_TTL_MINUTES * 60 * 1000;

      if (
        record.claimedBy &&
        Number(record.claimedBy) !== Number(actor.id) &&
        !claimExpired
      ) {
        throw new ConflictException(
          "Another reviewer has already claimed this application.",
        );
      }

      if (record.status === VERIFICATION_STATUS.PENDING) {
        this.assertTransition(record.status, VERIFICATION_STATUS.UNDER_REVIEW, "Claiming");
        record.status = VERIFICATION_STATUS.UNDER_REVIEW;
      } else if (record.status !== VERIFICATION_STATUS.UNDER_REVIEW) {
        throw transitionError(record.status, VERIFICATION_STATUS.UNDER_REVIEW, "Claiming");
      }

      record.claimedBy = actor.id;
      record.claimedAt = new Date();
      const saved = await repo.save(record);

      await this.audit.log(
        {
          verificationId: saved.id,
          userId: saved.userId,
          action: "REVIEW_CLAIMED",
          performedBy: actor.id,
          performedByRole: actor.role,
          details: `Claimed for review (${CLAIM_TTL_MINUTES} minute hold).`,
          submissionVersion: saved.currentSubmissionVersion ?? null,
        },
        manager,
      );
      return saved;
    });

    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(result.userId),
      status: result.status,
    });
    return this.getVerificationDetails(result.id);
  }

  async releaseClaim(
    verificationId: number,
    actor: { id: number; role: string },
  ): Promise<any> {
    const result = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SupervisorVerification);
      const record = await repo.findOne({
        where: { id: verificationId },
        lock: { mode: "pessimistic_write" },
      });
      if (!record) {
        throw new NotFoundException(`Verification record #${verificationId} not found`);
      }
      if (!record.claimedBy) return record;
      if (
        Number(record.claimedBy) !== Number(actor.id) &&
        actor.role !== "Superuser"
      ) {
        throw new ForbiddenException("You do not own this review claim.");
      }
      record.claimedBy = null;
      record.claimedAt = null;
      if (record.status === VERIFICATION_STATUS.UNDER_REVIEW) {
        this.assertTransition(record.status, VERIFICATION_STATUS.PENDING, "Releasing");
        record.status = VERIFICATION_STATUS.PENDING;
      }
      const saved = await repo.save(record);
      await this.audit.log(
        {
          verificationId: saved.id,
          userId: saved.userId,
          action: "REVIEW_RELEASED",
          performedBy: actor.id,
          performedByRole: actor.role,
          details: "Review claim released back to the queue.",
          submissionVersion: saved.currentSubmissionVersion ?? null,
        },
        manager,
      );
      return saved;
    });
    return this.getVerificationDetails(result.id);
  }

  async getVerificationDetails(id: number): Promise<any> {
    const record = await this.repository.findOne({ where: { id } });
    if (!record) throw new NotFoundException(`Verification record #${id} not found`);
    const user = await this.usersService.getUserById(record.userId).catch(() => null);

    const docs = await this.documents.find({
      where: { verificationId: record.id },
      order: { id: "ASC" },
    });
    const submissions = await this.submissions.find({
      where: { verificationId: record.id },
      order: { version: "DESC" },
    });
    const docReviews = await this.documentReviews.find({
      where: { verificationId: record.id },
      order: { id: "DESC" },
    });
    const identityChecks = await this.identityChecks.find({
      where: { verificationId: record.id },
      order: { id: "DESC" },
    });
    const infoRequests = await this.infoRequests.find({
      where: { verificationId: record.id },
      order: { id: "DESC" },
    });
    const auditEntries = await this.audit.listForVerification(record.id);

    // Current saved location plus the immutable snapshot the reviewer approved.
    const workplace = await this.usersService
      .getSupervisorWorkplace(record.userId)
      .catch(() => null);
    const currentSubmission = submissions.find(
      (s) => s.version === record.currentSubmissionVersion,
    );
    const submissionWorkplace = currentSubmission?.workplace ?? null;
    const workplaceChangedAfterSubmission = Boolean(
      workplace &&
        submissionWorkplace &&
        workplace.latitude !== null &&
        workplace.longitude !== null &&
        (Math.abs(Number(submissionWorkplace.latitude) - workplace.latitude) > 1e-4 ||
          Math.abs(Number(submissionWorkplace.longitude) - workplace.longitude) > 1e-4),
    );

    // Current-version documents are the ones the reviewer is judging.
    const currentVersionDocs = docs.filter(
      (d) =>
        record.currentSubmissionVersion !== null &&
        submissions.find(
          (s) => s.id === d.submissionId && s.version === record.currentSubmissionVersion,
        ),
    );
    const latestChecks = identityChecks.length ? identityChecks[0] : null;

    return {
      id: record.id,
      userId: record.userId,
      status: record.status,
      legacyRecord: record.legacyRecord,
      claimedBy: record.claimedBy ?? null,
      claimedAt: record.claimedAt ?? null,
      reviewedBy: record.reviewedBy ?? null,
      reviewedAt: record.reviewedAt ?? null,
      reviewerNotes: record.reviewerNotes ?? null,
      rejectionReason: record.rejectionReason ?? null,
      infoRequestReason: record.infoRequestReason ?? null,
      duplicateFlags: record.duplicateFlags || [],
      currentSubmissionVersion: record.currentSubmissionVersion ?? null,
      approvedSubmissionVersion: record.approvedSubmissionVersion ?? null,
      expiresAt: record.expiresAt ?? null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      name: user ? buildUserName(user) : null,
      email: user?.email ?? null,
      phone: user?.phone ?? null,
      firstName: user?.firstName ?? null,
      lastName: user?.lastName ?? null,
      user: user
        ? {
            id: user.id,
            name: buildUserName(user),
            email: user.email,
            phone: user.phone,
            firstName: user.firstName,
            lastName: user.lastName,
            createdAt: user.createdAt,
          }
        : null,
      personal: {
        dob: record.dob ?? null,
        name: user ? buildUserName(user) : null,
        email: user?.email ?? null,
        phone: user?.phone ?? null,
      },
      education: {
        degreeLevel: record.degreeLevel ?? null,
        program: record.program ?? null,
        specialization: record.specialization ?? null,
        institutionId: record.institutionId ?? null,
        institution: record.institutionName ?? record.education?.institution ?? null,
        state: record.institutionState ?? null,
        graduationYear: record.graduationYear ?? null,
        institutionListed:
          record.institutionId !== null && record.institutionId !== undefined,
        legacyValue: record.legacyRecord ? record.education : null,
      },
      experience: {
        years: record.experienceYears ?? 0,
        employer: record.experienceEmployer ?? null,
        startDate: record.experienceStartDate ?? null,
        skills: record.experience?.skills ?? null,
      },
      // Masked identity only: the full number is never stored or returned.
      identity: {
        governmentIdType: record.govIdType ?? null,
        governmentIdMasked: record.govIdMasked ?? null,
      },
      workplace: workplace
        ? {
            latitude: workplace.latitude,
            longitude: workplace.longitude,
            accuracyM: workplace.accuracyM,
            address: workplace.address,
            locality: workplace.locality,
            city: workplace.city,
            district: workplace.district,
            state: workplace.state,
            pinCode: workplace.pinCode,
            source: workplace.source,
            confirmed: workplace.confirmed,
            setAt: workplace.setAt,
            locationComplete: workplace.locationComplete,
          }
        : null,
      submissionWorkplace,
      workplaceChangedAfterSubmission,
      locationComplete: Boolean(workplace?.locationComplete),
      certifications: record.certifications || [],
      documents: docs.map((d) => ({
        ...this.toDocumentView(d),
        submissionId: d.submissionId ?? null,
        submissionVersion:
          submissions.find((s) => s.id === d.submissionId)?.version ?? null,
      })),
      currentVersionDocumentIds: currentVersionDocs.map((d) => d.id),
      submissions,
      documentReviews: docReviews,
      identityChecks,
      latestIdentityCheck: latestChecks,
      infoRequests,
      auditLog: auditEntries,
    };
  }

  // ------------------------------------------------------------------
  // Approval gating
  // ------------------------------------------------------------------

  /**
   * Every condition that must hold before a supervisor may become VERIFIED.
   * Returned as a list so the reviewer sees exactly what is missing instead of
   * a generic failure.
   */
  async getApprovalBlockers(record: SupervisorVerification): Promise<string[]> {
    const blockers: string[] = [];

    if (!record) {
      return ["There is no verification application for this supervisor."];
    }
    if (record.legacyRecord) {
      blockers.push(
        "This application predates structured verification and must be resubmitted before approval.",
      );
    }
    if (!record.currentSubmissionVersion) {
      blockers.push("No submission version exists.");
    } else {
      const submission = await this.submissions.findOne({
        where: {
          verificationId: record.id,
          version: record.currentSubmissionVersion,
        },
      });
      if (!submission) {
        blockers.push("The current submission version could not be loaded.");
      }
    }

    if (!record.degreeLevel || !record.program || !record.graduationYear) {
      blockers.push("Education details are incomplete.");
    }
    if (!record.dob) {
      blockers.push("Date of birth is missing.");
    }
    if (!record.consentAccepted) {
      blockers.push("The applicant has not accepted the declaration.");
    }

    // A supervisor cannot become VERIFIED without a confirmed service location.
    // Existing verified records are never re-evaluated here, so this cannot
    // downgrade them; it only stops a new approval.
    const workplace = await this.usersService
      .getSupervisorWorkplace(record.userId)
      .catch(() => null);
    if (!workplace || !workplace.locationComplete) {
      blockers.push(
        "The supervisor has not saved and confirmed a farm/service location. Ask them to add it before approving.",
      );
    }

    // Required document evidence on the CURRENT version.
    const docs = await this.documents.find({
      where: { verificationId: record.id },
    });
    const versionDocIds = new Set(
      (
        await this.submissions.find({
          where: { verificationId: record.id },
          select: ["id", "version"],
        })
      )
        .filter((s) => s.version === record.currentSubmissionVersion)
        .map((s) => s.id),
    );
    const currentDocs = docs.filter(
      (d) => d.submissionId !== null && versionDocIds.has(d.submissionId),
    );
    const presentTypes = new Set(currentDocs.map((d) => d.docType));
    for (const required of REQUIRED_DOCUMENT_TYPES) {
      if (!presentTypes.has(required)) {
        blockers.push(
          `Missing required document: ${required.replace(/_/g, " ").toLowerCase()}.`,
        );
      }
    }

    // CCA certification must exist and be in date.
    const certifications = Array.isArray(record.certifications)
      ? record.certifications
      : [];
    const cca = certifications.find(
      (c: any) => c?.type === REQUIRED_CERTIFICATION_TYPE,
    );
    if (!cca) {
      blockers.push("A Certified Crop Advisor (CCA) certification is required.");
    } else {
      const expiry = parseIsoDate(cca.expiryDate);
      if (cca.expiryDate && expiry && expiry.getTime() < Date.now()) {
        blockers.push("The CCA certification has expired.");
      }
      if (!parseIsoDate(cca.issueDate)) {
        blockers.push("The CCA certification has no valid issue date.");
      }
    }

    // Identity comparison must have been recorded for this version.
    if (record.currentSubmissionVersion) {
      const check = await this.identityChecks.findOne({
        where: {
          verificationId: record.id,
          submissionVersion: record.currentSubmissionVersion,
        },
        order: { id: "DESC" },
      });
      if (!check) {
        blockers.push("The identity comparison has not been completed.");
      } else if (check.photoMatchesId !== true) {
        blockers.push("The passport photograph does not match the government ID.");
      }

      const reviews = await this.documentReviews.find({
        where: {
          verificationId: record.id,
          submissionVersion: record.currentSubmissionVersion,
        },
      });
      const rejected = reviews.filter((r) => r.decision === "REJECTED");
      if (rejected.length) {
        blockers.push(
          `${rejected.length} document(s) were marked as not valid on this version.`,
        );
      }
    }

    if (Array.isArray(record.duplicateFlags) && record.duplicateFlags.length) {
      // A duplicate is a review note, never an automatic rejection. It only
      // blocks approval until the reviewer has explicitly acknowledged it in
      // their notes, which keeps a scripted approval from skipping the check.
      if (!String(record.reviewerNotes || "").trim()) {
        blockers.push(
          "Duplicate identity indicators are flagged; record reviewer notes confirming you checked them before approving.",
        );
      }
    }

    return blockers;
  }

  async approveVerification(
    verificationId: number,
    actor: { id: number; role: string },
    reviewerNotes?: string,
  ): Promise<any> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SupervisorVerification);
      const record = await repo.findOne({
        where: { id: verificationId },
        lock: { mode: "pessimistic_write" },
      });
      if (!record) {
        throw new NotFoundException(`Verification record #${verificationId} not found`);
      }

      this.assertTransition(record.status, VERIFICATION_STATUS.VERIFIED, "Approval");

      if (record.claimedBy && Number(record.claimedBy) !== Number(actor.id)) {
        throw new ConflictException(
          "Another reviewer has claimed this application.",
        );
      }

      const blockers = await this.getApprovalBlockers(record);
      if (blockers.length) {
        throw new BadRequestException({
          statusCode: 400,
          message: "This application cannot be approved yet.",
          errors: blockers,
          blockers,
        });
      }

      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + VERIFICATION_VALIDITY_MONTHS);

      // Snapshot the location in the audit trail: the reviewer confirmed this
      // exact point. The current row can be edited later; this entry cannot.
      const approvedWorkplace = await this.usersService
        .getSupervisorWorkplace(record.userId)
        .catch(() => null);

      record.status = VERIFICATION_STATUS.VERIFIED;
      record.reviewedBy = actor.id;
      record.reviewedAt = new Date();
      record.reviewerNotes = reviewerNotes ?? record.reviewerNotes ?? null;
      record.rejectionReason = null as any;
      record.infoRequestReason = null;
      record.approvedSubmissionVersion = record.currentSubmissionVersion;
      record.expiresAt = expiresAt;
      const savedRecord = await repo.save(record);

      await manager.getRepository(User).update(record.userId, {
        status: SUPERVISOR_STATUS.APPROVED as any,
        isVerified: true,
        approvedByAdmin: true,
        isActive: true,
        approvedAt: new Date(),
        rejectionReason: null as any,
      });

      await this.audit.log(
        {
          verificationId: savedRecord.id,
          userId: savedRecord.userId,
          action: "APPROVED",
          performedBy: actor.id,
          performedByRole: actor.role,
          details: `Submission version ${record.approvedSubmissionVersion} approved.${
            reviewerNotes ? ` Notes: ${reviewerNotes}` : ""
          }${
            approvedWorkplace?.latitude !== null &&
            approvedWorkplace?.longitude !== null
              ? ` Location: ${approvedWorkplace.latitude}, ${approvedWorkplace.longitude} (${approvedWorkplace.source || "UNKNOWN"}${
                  approvedWorkplace.accuracyM !== null
                    ? `, ±${approvedWorkplace.accuracyM} m`
                    : ""
                }).`
              : ""
          }`,
          submissionVersion: record.approvedSubmissionVersion,
        },
        manager,
      );

      return savedRecord;
    });

    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(saved.userId),
      status: SUPERVISOR_STATUS.APPROVED,
    });
    await this.notifications.createForUsers([Number(saved.userId)], {
      type: "verification_approved",
      title: "Verification approved",
      body: "Your supervisor account is verified. You can now accept farmer requests.",
      link: "/supervisor/verification",
      dedupeKey: `verification:${saved.id}:v${saved.approvedSubmissionVersion}:approved`,
    });
    return this.getVerificationDetails(saved.id);
  }

  async rejectVerification(
    verificationId: number,
    rejectionReason: string | undefined,
    actor: { id: number; role: string },
    reviewerNotes?: string,
  ): Promise<any> {
    if (!rejectionReason || !String(rejectionReason).trim()) {
      throw new BadRequestException(
        "A rejection reason is required so the supervisor knows what to correct.",
      );
    }
    const reason = String(rejectionReason).trim();

    const saved = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SupervisorVerification);
      const record = await repo.findOne({
        where: { id: verificationId },
        lock: { mode: "pessimistic_write" },
      });
      if (!record) {
        throw new NotFoundException(`Verification record #${verificationId} not found`);
      }
      this.assertTransition(record.status, VERIFICATION_STATUS.REJECTED, "Rejection");

      record.status = VERIFICATION_STATUS.REJECTED;
      record.rejectionReason = reason;
      record.reviewedBy = actor.id;
      record.reviewedAt = new Date();
      record.reviewerNotes = reviewerNotes ?? record.reviewerNotes ?? null;
      const savedRecord = await repo.save(record);

      await manager.getRepository(User).update(record.userId, {
        status: SUPERVISOR_STATUS.REJECTED as any,
        isVerified: false,
        approvedByAdmin: false,
        rejectionReason: reason,
      });

      await this.audit.log(
        {
          verificationId: savedRecord.id,
          userId: savedRecord.userId,
          action: "REJECTED",
          performedBy: actor.id,
          performedByRole: actor.role,
          details: reason,
          submissionVersion: record.currentSubmissionVersion ?? null,
        },
        manager,
      );
      return savedRecord;
    });

    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(saved.userId),
      status: SUPERVISOR_STATUS.REJECTED,
    });
    await this.notifications.createForUsers([Number(saved.userId)], {
      type: "verification_rejected",
      title: "Verification needs attention",
      body: reason,
      link: "/supervisor/verification",
      dedupeKey: `verification:${saved.id}:v${saved.currentSubmissionVersion}:rejected`,
    });
    return this.getVerificationDetails(saved.id);
  }

  /**
   * Request more information. This is a real state transition, not a status
   * reset: the reason is persisted against the submission version, the
   * supervisor is notified, and the reason is returned to their page.
   */
  async requestMoreInformation(
    verificationId: number,
    reason: string,
    actor: { id: number; role: string },
    reviewerNotes?: string,
  ): Promise<any> {
    if (!reason || !String(reason).trim()) {
      throw new BadRequestException(
        "Describe what additional information is required.",
      );
    }
    const trimmed = String(reason).trim();

    const saved = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SupervisorVerification);
      const record = await repo.findOne({
        where: { id: verificationId },
        lock: { mode: "pessimistic_write" },
      });
      if (!record) {
        throw new NotFoundException(`Verification record #${verificationId} not found`);
      }
      this.assertTransition(
        record.status,
        VERIFICATION_STATUS.INFO_REQUESTED,
        "Requesting more information",
      );

      const version = record.currentSubmissionVersion ?? 0;

      record.status = VERIFICATION_STATUS.INFO_REQUESTED;
      record.infoRequestReason = trimmed;
      record.reviewedBy = actor.id;
      record.reviewedAt = new Date();
      record.reviewerNotes = reviewerNotes ?? record.reviewerNotes ?? null;
      const savedRecord = await repo.save(record);

      await manager.getRepository(VerificationInfoRequest).save(
        manager.getRepository(VerificationInfoRequest).create({
          verificationId: record.id,
          submissionVersion: version,
          reason: trimmed,
          requestedBy: actor.id,
          requestedRole: actor.role,
        }) as any,
      );

      await manager.getRepository(User).update(record.userId, {
        status: SUPERVISOR_STATUS.PENDING as any,
        isVerified: false,
        approvedByAdmin: false,
      });

      await this.audit.log(
        {
          verificationId: savedRecord.id,
          userId: savedRecord.userId,
          action: "INFO_REQUESTED",
          performedBy: actor.id,
          performedByRole: actor.role,
          details: trimmed,
          submissionVersion: version,
        },
        manager,
      );
      return savedRecord;
    });

    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(saved.userId),
      status: SUPERVISOR_STATUS.PENDING,
    });
    await this.notifications.createForUsers([Number(saved.userId)], {
      type: "verification_info_requested",
      title: "More information required",
      body: trimmed,
      link: "/supervisor/verification",
      dedupeKey: `verification:${saved.id}:v${saved.currentSubmissionVersion}:info-requested`,
    });
    return this.getVerificationDetails(saved.id);
  }

  async suspendVerification(
    verificationId: number,
    reason: string,
    actor: { id: number; role: string },
  ): Promise<any> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(SupervisorVerification);
      const record = await repo.findOne({
        where: { id: verificationId },
        lock: { mode: "pessimistic_write" },
      });
      if (!record) {
        throw new NotFoundException(`Verification record #${verificationId} not found`);
      }
      this.assertTransition(record.status, VERIFICATION_STATUS.SUSPENDED, "Suspension");
      record.status = VERIFICATION_STATUS.SUSPENDED;
      record.suspendedReason = reason || "Suspended pending review.";
      const savedRecord = await repo.save(record);
      await manager.getRepository(User).update(record.userId, {
        status: "suspended" as any,
        isVerified: false,
        approvedByAdmin: false,
      });
      await this.audit.log(
        {
          verificationId: savedRecord.id,
          userId: savedRecord.userId,
          action: "SUSPENDED",
          performedBy: actor.id,
          performedByRole: actor.role,
          details: record.suspendedReason,
          submissionVersion: record.approvedSubmissionVersion ?? null,
        },
        manager,
      );
      return savedRecord;
    });

    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(saved.userId),
      status: "suspended",
    });
    await this.notifications.createForUsers([Number(saved.userId)], {
      type: "verification_suspended",
      title: "Verification suspended",
      body: saved.suspendedReason || "Your verification has been suspended.",
      link: "/supervisor/verification",
      dedupeKey: `verification:${saved.id}:suspended`,
    });
    return this.getVerificationDetails(saved.id);
  }

  // ------------------------------------------------------------------
  // Per-document and identity review
  // ------------------------------------------------------------------

  async reviewDocument(
    verificationId: number,
    documentId: number,
    decision: "VERIFIED" | "REJECTED",
    actor: { id: number; role: string },
    reason?: string,
  ): Promise<any> {
    const record = await this.repository.findOne({ where: { id: verificationId } });
    if (!record) throw new NotFoundException(`Verification record #${verificationId} not found`);
    const doc = await this.documents.findOne({
      where: { id: documentId, verificationId },
    });
    if (!doc) throw new NotFoundException("Document not found on this application.");

    await this.documentReviews.save(
      this.documentReviews.create({
        verificationId,
        submissionVersion: record.currentSubmissionVersion ?? 0,
        documentId,
        decision,
        reason: reason ?? null,
        reviewerId: actor.id,
        reviewerRole: actor.role,
      }) as any,
    );

    await this.audit.log({
      verificationId,
      userId: record.userId,
      action: decision === "VERIFIED" ? "DOCUMENT_VERIFIED" : "DOCUMENT_REJECTED",
      performedBy: actor.id,
      performedByRole: actor.role,
      details: `${doc.docType} document #${documentId}: ${decision}${reason ? ` — ${reason}` : ""}`,
      submissionVersion: record.currentSubmissionVersion ?? null,
    });

    return this.getVerificationDetails(verificationId);
  }

  async recordIdentityCheck(
    verificationId: number,
    photoMatchesId: boolean,
    actor: { id: number; role: string },
    notes?: string,
  ): Promise<any> {
    const record = await this.repository.findOne({ where: { id: verificationId } });
    if (!record) throw new NotFoundException(`Verification record #${verificationId} not found`);

    await this.identityChecks.save(
      this.identityChecks.create({
        verificationId,
        submissionVersion: record.currentSubmissionVersion ?? 0,
        photoMatchesId,
        notes: notes ?? null,
        reviewerId: actor.id,
        reviewerRole: actor.role,
      }) as any,
    );

    await this.audit.log({
      verificationId,
      userId: record.userId,
      action: "IDENTITY_COMPARED",
      performedBy: actor.id,
      performedByRole: actor.role,
      details: `Manual photo/ID comparison: ${photoMatchesId ? "match" : "no match"}.${notes ? ` ${notes}` : ""}`,
      submissionVersion: record.currentSubmissionVersion ?? null,
    });

    return this.getVerificationDetails(verificationId);
  }

  async setReviewerNotes(
    verificationId: number,
    notes: string,
    actor: { id: number; role: string },
  ): Promise<any> {
    const record = await this.repository.findOne({ where: { id: verificationId } });
    if (!record) throw new NotFoundException(`Verification record #${verificationId} not found`);
    record.reviewerNotes = notes ?? null;
    await this.repository.save(record);
    await this.audit.log({
      verificationId,
      userId: record.userId,
      action: "REVIEWER_NOTES",
      performedBy: actor.id,
      performedByRole: actor.role,
      details: notes,
      submissionVersion: record.currentSubmissionVersion ?? null,
    });
    return this.getVerificationDetails(verificationId);
  }

  // ------------------------------------------------------------------
  // Legacy supervisor endpoints (kept for API compatibility)
  // ------------------------------------------------------------------

  async approveSupervisor(
    userId: number,
    actor?: { id: number; role: string },
  ): Promise<any> {
    const record = await this.repository.findOne({ where: { userId } });
    if (!record) {
      throw new BadRequestException(
        "This supervisor has not submitted a verification application, so they cannot be approved.",
      );
    }
    const reviewer = actor || { id: record.userId, role: "Superuser" };
    return this.approveVerification(record.id, reviewer);
  }

  async rejectSupervisor(
    userId: number,
    rejectionReason?: string,
    actor?: { id: number; role: string },
  ): Promise<any> {
    const record = await this.repository.findOne({ where: { userId } });
    if (!record) {
      throw new BadRequestException(
        "This supervisor has not submitted a verification application.",
      );
    }
    const reviewer = actor || { id: record.userId, role: "Superuser" };
    return this.rejectVerification(
      record.id,
      rejectionReason ||
        "Your supervisor application did not meet the required criteria.",
      reviewer,
    );
  }

  // ------------------------------------------------------------------
  // Expiry / re-verification support (scheduler integration documented)
  // ------------------------------------------------------------------

  /**
   * Expire verifications whose validity has lapsed and warn the ones that are
   * approaching their renewal date. Safe to call repeatedly; returns a count so
   * a cron job or an admin action can report what it did.
   */
  async runExpirySweep(actor?: { id: number; role: string }): Promise<{
    expired: number;
    warnings: number;
  }> {
    const now = new Date();
    const expiring = await this.repository.find({
      where: {
        status: VERIFICATION_STATUS.VERIFIED,
        expiresAt: Not(IsNull()),
      },
    });

    let expired = 0;
    let warnings = 0;
    for (const record of expiring) {
      if (!record.expiresAt) continue;
      const expiresAt = new Date(record.expiresAt);
      if (expiresAt.getTime() <= now.getTime()) {
        this.assertTransition(record.status, VERIFICATION_STATUS.EXPIRED, "Expiry");
        record.status = VERIFICATION_STATUS.EXPIRED;
        await this.repository.save(record);
        await this.users.update(record.userId, {
          isVerified: false,
          approvedByAdmin: false,
          status: SUPERVISOR_STATUS.PENDING as any,
        });
        await this.audit.log({
          verificationId: record.id,
          userId: record.userId,
          action: "EXPIRED",
          performedBy: actor?.id ?? 0,
          performedByRole: actor?.role ?? "System",
          details: `Verification valid until ${expiresAt.toISOString()} has lapsed.`,
          submissionVersion: record.approvedSubmissionVersion ?? null,
        });
        await this.notifications.createForUsers([record.userId], {
          type: "verification_expired",
          title: "Verification expired",
          body: "Your supervisor verification has expired. Please submit a re-verification application.",
          link: "/supervisor/verification",
          dedupeKey: `verification:${record.id}:expired:${expiresAt.toISOString().slice(0, 10)}`,
        });
        expired += 1;
      } else if (
        expiresAt.getTime() - now.getTime() <=
        30 * 86400000
      ) {
        await this.notifications.createForUsers([record.userId], {
          type: "verification_renewal_due",
          title: "Verification renewal due",
          body: `Your supervisor verification expires on ${expiresAt.toISOString().slice(0, 10)}. Please plan your re-verification.`,
          link: "/supervisor/verification",
          dedupeKey: `verification:${record.id}:renewal:${expiresAt.toISOString().slice(0, 10)}`,
        });
        warnings += 1;
      }
    }
    return { expired, warnings };
  }
}
