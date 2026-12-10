import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Not } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Role } from '../rbac/roles';
import { AccountStatus, User } from '../users/user.entity';
import { documentGaps, documentView, effectiveStatus } from './application.service';
import { DocumentReviewDto, IdentityCheckDto } from './dto';
import { CLAIM_MINUTES, parseDate, STATUS, VALIDITY_MONTHS } from './rules';
import { Application, ApplicationEvent, Submission, SupervisorDocument, Workplace } from './supervisor.entity';

const claimLive = (a: Application) => Boolean(a.claimedBy && a.claimedAt && Date.now() - a.claimedAt.getTime() < CLAIM_MINUTES * 60_000);

// The reviewer's side. Decisions need a live claim and run under a row lock.
@Injectable()
export class ReviewService {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly audit: AuditService) {}

  async list() {
    const applications = await this.db.manager.find(Application, {
      where: { status: Not(STATUS.Draft) }, relations: { user: true }, order: { submittedAt: 'ASC' },
    });
    const ids = applications.flatMap((a) => (claimLive(a) ? [a.claimedBy!] : []));
    const reviewers = ids.length ? await this.db.manager.findBy(User, { id: In(ids) }) : [];
    return applications.map((a) => ({
      id: a.id, name: a.user!.name, email: a.user!.email, status: effectiveStatus(a), version: a.currentVersion,
      submittedAt: a.submittedAt, claimedBy: claimLive(a) ? reviewers.find((r) => r.id === a.claimedBy)?.name ?? null : null,
    }));
  }

  async detail(id: number, actor: User, manager: EntityManager = this.db.manager) {
    const application = await manager.findOneBy(Application, { id });
    if (!application || application.status === STATUS.Draft) throw new NotFoundException('Application not found');
    const submission = await manager.findOneByOrFail(Submission, { applicationId: id, version: application.currentVersion });
    const documents = await manager.findBy(SupervisorDocument, { id: In(submission.documentIds) });
    const history = await manager.find(ApplicationEvent, { where: { applicationId: id }, order: { id: 'DESC' } });
    const duplicates = await this.duplicates(application, manager);
    const claimedBy = claimLive(application) ? await manager.findOneBy(User, { id: application.claimedBy! }) : null;
    return {
      id, status: effectiveStatus(application), version: application.currentVersion, submittedAt: application.submittedAt,
      expiresAt: application.expiresAt, reason: application.decisionReason, notes: application.reviewerNotes,
      claim: claimedBy ? { name: claimedBy.name, mine: claimedBy.id === actor.id } : null,
      data: submission.data,
      documents: documents.map((d) => ({ ...documentView(d), review: submission.reviews[d.id] ?? null })),
      identityCheck: submission.identityCheck,
      duplicates,
      blockers: await this.blockers(application, submission, documents, duplicates, manager),
      history: history.map(({ id, action, version, actorName, detail, createdAt }) => ({ id, action, version, actorName, detail, createdAt })),
    };
  }

  private async duplicates(application: Application, manager: EntityManager) {
    if (!application.idFingerprint) return [];
    const same = await manager.count(Application, { where: { idFingerprint: application.idFingerprint, id: Not(application.id) } });
    return same ? ['The same government ID number appears on another supervisor account.'] : [];
  }

  private async blockers(application: Application, submission: Submission, documents: SupervisorDocument[], duplicates: string[], manager: EntityManager) {
    const blockers: string[] = [];
    if (!(await manager.existsBy(Workplace, { supervisorId: application.userId }))) blockers.push('The applicant has no confirmed workplace location.');
    for (const gap of Object.values(documentGaps(submission.data, documents)).flat()) {
      blockers.push(`Missing required document: ${gap.message.replace('Upload ', '')}.`);
    }
    const cca = submission.data.certifications?.find((c) => c.type === 'CCA');
    if (!cca) blockers.push('A Certified Crop Advisor (CCA) certification is required.');
    else if (cca.expiryDate && parseDate(cca.expiryDate)! < new Date()) blockers.push('The CCA certification has expired.');
    if (!submission.identityCheck) blockers.push('The identity comparison has not been recorded.');
    else if (!submission.identityCheck.photoMatchesId) blockers.push('The passport photograph does not match the government ID.');
    const rejected = Object.values(submission.reviews).filter((r) => r.decision === 'REJECTED').length;
    if (rejected) blockers.push(`${rejected} document(s) were marked as not valid.`);
    if (duplicates.length && !application.reviewerNotes) blockers.push('Record reviewer notes confirming you checked the duplicate ID before approving.');
    return blockers;
  }

  claim(id: number, actor: User, ip?: string) {
    return this.act(id, actor, 'CLAIMED', ip, async (manager, application) => {
      if (claimLive(application) && application.claimedBy !== actor.id) throw new ConflictException('Another reviewer has already claimed this application.');
      this.expect(application, STATUS.Pending, STATUS.UnderReview);
      await manager.update(Application, { id }, { status: STATUS.UnderReview, claimedBy: actor.id, claimedAt: new Date() });
    });
  }

  release(id: number, actor: User, ip?: string) {
    return this.act(id, actor, 'RELEASED', ip, async (manager, application) => {
      this.expect(application, STATUS.UnderReview);
      if (application.claimedBy !== actor.id && actor.role !== Role.SuperAdmin) throw new ForbiddenException('You do not hold this review.');
      await manager.update(Application, { id }, { status: STATUS.Pending, claimedBy: null, claimedAt: null });
    });
  }

  reviewDocument(id: number, documentId: number, actor: User, { decision, reason }: DocumentReviewDto, ip?: string) {
    if (decision === 'REJECTED' && !reason) throw new BadRequestException('Say why this document is not valid.');
    return this.act(id, actor, 'DOCUMENT_REVIEWED', ip, async (manager, application, submission) => {
      this.mine(application, actor);
      if (!submission.documentIds.includes(documentId)) throw new NotFoundException('Document not found');
      submission.reviews[documentId] = { decision, reason: reason ?? null, by: actor.id };
      await manager.update(Submission, { id: submission.id }, { reviews: submission.reviews } as object);
      return `Document ${documentId}: ${decision}${reason ? ` (${reason})` : ''}`;
    });
  }

  identityCheck(id: number, actor: User, { photoMatchesId, notes }: IdentityCheckDto, ip?: string) {
    return this.act(id, actor, 'IDENTITY_CHECKED', ip, async (manager, application, submission) => {
      this.mine(application, actor);
      await manager.update(Submission, { id: submission.id }, { identityCheck: { photoMatchesId, notes: notes ?? null, by: actor.id } } as object);
      return photoMatchesId ? 'Photograph matches the ID' : 'Photograph does not match the ID';
    });
  }

  notes(id: number, actor: User, notes: string | undefined, ip?: string) {
    return this.act(id, actor, 'NOTES_SAVED', ip, async (manager, application) => {
      this.mine(application, actor);
      await manager.update(Application, { id }, { reviewerNotes: notes ?? null });
    });
  }

  approve(id: number, actor: User, ip?: string) {
    return this.act(id, actor, 'APPROVED', ip, async (manager, application, submission) => {
      this.mine(application, actor);
      const documents = await manager.findBy(SupervisorDocument, { id: In(submission.documentIds) });
      const blockers = await this.blockers(application, submission, documents, await this.duplicates(application, manager), manager);
      if (blockers.length) throw new BadRequestException({ message: 'This application cannot be approved yet.', errors: blockers.map((message) => ({ field: 'application', message })) });
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + VALIDITY_MONTHS);
      await this.decide(manager, application, STATUS.Verified, null, expiresAt);
    });
  }

  reject(id: number, actor: User, reason: string, ip?: string) {
    return this.act(id, actor, 'REJECTED', ip, async (manager, application) => {
      this.mine(application, actor);
      await this.decide(manager, application, STATUS.Rejected, reason, null);
      return reason;
    });
  }

  requestInfo(id: number, actor: User, reason: string, ip?: string) {
    return this.act(id, actor, 'INFO_REQUESTED', ip, async (manager, application) => {
      this.mine(application, actor);
      await this.decide(manager, application, STATUS.InfoRequested, reason, null);
      return reason;
    });
  }

  suspend(id: number, actor: User, reason: string, ip?: string) {
    return this.act(id, actor, 'SUSPENDED', ip, async (manager, application) => {
      this.expect(application, STATUS.Verified);
      // The expiry date is kept so reinstating cannot extend it.
      await this.decide(manager, application, STATUS.Suspended, reason, application.expiresAt);
      return reason;
    });
  }

  reinstate(id: number, actor: User, ip?: string) {
    return this.act(id, actor, 'REINSTATED', ip, async (manager, application) => {
      this.expect(application, STATUS.Suspended);
      if (!application.expiresAt || application.expiresAt < new Date()) throw new ConflictException('The verification has expired.');
      await this.decide(manager, application, STATUS.Verified, null, application.expiresAt);
    });
  }

  // The account is usable only while verified.
  private async decide(manager: EntityManager, application: Application, status: string, reason: string | null, expiresAt: Date | null) {
    await manager.update(Application, { id: application.id }, {
      status, decisionReason: reason, expiresAt, reviewedAt: new Date(), claimedBy: null, claimedAt: null,
    });
    const verified = status === STATUS.Verified;
    await manager.update(User, { id: application.userId, status: Not(AccountStatus.Blocked) }, {
      status: verified ? AccountStatus.Active : AccountStatus.PendingVerification,
      verifiedUntil: verified ? expiresAt : null,
    });
  }

  private expect(application: Application, ...allowed: string[]) {
    if (!allowed.includes(effectiveStatus(application))) {
      throw new ConflictException(`This is not allowed while the application is ${effectiveStatus(application).replace(/_/g, ' ').toLowerCase()}.`);
    }
  }

  private mine(application: Application, actor: User) {
    this.expect(application, STATUS.UnderReview);
    if (!claimLive(application) || application.claimedBy !== actor.id) throw new ConflictException('Claim this application before reviewing it.');
  }

  // One transaction for the change, its history entry and the audit record.
  private act(
    id: number, actor: User, action: string, ip: string | undefined,
    apply: (manager: EntityManager, application: Application, submission: Submission) => Promise<string | void>,
  ) {
    return this.db.transaction(async (manager) => {
      const application = await manager.findOne(Application, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!application || application.status === STATUS.Draft) throw new NotFoundException('Application not found');
      const submission = await manager.findOneByOrFail(Submission, { applicationId: id, version: application.currentVersion });
      const detail = (await apply(manager, application, submission)) || null;
      await manager.insert(ApplicationEvent, { applicationId: id, version: application.currentVersion, action, actorId: actor.id, actorName: actor.name, detail });
      await this.audit.record({
        action: `verification.${action.toLowerCase()}`, actor, target: { type: 'application', id },
        details: { applicant: application.userId, version: application.currentVersion }, ip,
      }, manager);
      return this.detail(id, actor, manager);
    });
  }

  async document(id: number, documentId: number, actor: User, ip?: string) {
    const application = await this.db.manager.findOneBy(Application, { id });
    const submitted = application && (await this.db.manager.findBy(Submission, { applicationId: id }));
    const document = submitted?.some((s) => s.documentIds.includes(documentId))
      ? await this.db.manager.findOneBy(SupervisorDocument, { id: documentId, applicationId: id })
      : null;
    if (!document) throw new NotFoundException('Document not found');
    await this.audit.record({ action: 'verification.document_viewed', actor, target: { type: 'application', id }, details: { document: documentId }, ip });
    return document;
  }
}
