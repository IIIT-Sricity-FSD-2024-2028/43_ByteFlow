import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { createHmac } from 'crypto';
import { DataSource, EntityManager, Not } from 'typeorm';
import { BasicDto, LocationDto } from '../farmer/farmer.dto';
import { User } from '../users/user.entity';
import { CertificationsDto, IdentityDto, QualificationsDto, SubmitDto, UploadDto } from './dto';
import { FileStore, Upload } from './files';
import { checkGovernmentId, Draft, EDITABLE, ID_TYPES, MAX_DOCUMENTS, STATUS, validateDraft } from './rules';
import { Application, ApplicationEvent, Submission, SupervisorDocument, Workplace } from './supervisor.entity';

export const effectiveStatus = ({ status, expiresAt }: Application) =>
  status === STATUS.Verified && expiresAt && expiresAt < new Date() ? STATUS.Expired : status;
export const documentView = ({ id, docType, entryKey, originalName, mime, size, captureSource, uploadedAt }: SupervisorDocument) =>
  ({ id, docType, entryKey, originalName, mime, size, captureSource, uploadedAt });
const label = (docType: string) => docType.replace(/_/g, ' ').toLowerCase();

// The documents a section cannot be saved without. A refused file does not count.
export function documentGaps(draft: Draft, documents: SupervisorDocument[], refused: number[] = []) {
  const has = (docType: string, entryKey?: string) =>
    documents.some((d) => d.docType === docType && (entryKey === undefined || d.entryKey === entryKey) && !refused.includes(d.id));
  const idType = draft.identity?.governmentIdType;
  return {
    qualifications: has('DEGREE_CERTIFICATE') ? [] : [{ field: 'DEGREE_CERTIFICATE', message: 'Upload your degree certificate' }],
    certifications: (draft.certifications ?? [])
      .filter((c) => c.type === 'CCA' && !has('CERTIFICATE', c.id))
      .map((c) => ({ field: `certificate.${c.id}`, message: 'Upload your CCA certificate' })),
    identity: has('GOVERNMENT_ID', idType) ? [] : [{ field: 'GOVERNMENT_ID', message: 'Upload the government ID you entered' }],
    documents: [['PASSPORT_PHOTO', 'passport photograph'], ['LIVE_SELFIE', 'live selfie']]
      .filter(([type]) => !has(type)).map(([type, name]) => ({ field: type, message: `Upload your ${name}` })),
  };
}

// The applicant's side. Every method takes the signed-in supervisor's id.
@Injectable()
export class ApplicationService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly files: FileStore,
    private readonly config: ConfigService,
  ) {}

  async get(userId: number, manager: EntityManager = this.db.manager) {
    await manager.createQueryBuilder().insert().into(Application).values({ userId, status: STATUS.Draft }).orIgnore().execute();
    const application = await manager.findOneByOrFail(Application, { userId });
    const user = await manager.findOneByOrFail(User, { id: userId });
    const workplace = await manager.findOneBy(Workplace, { supervisorId: userId });
    const documents = await manager.find(SupervisorDocument, { where: { applicationId: application.id, superseded: false }, order: { id: 'ASC' } });
    const last = await manager.findOneBy(Submission, { applicationId: application.id, version: application.currentVersion });
    const history = await manager.find(ApplicationEvent, { where: { applicationId: application.id }, order: { id: 'DESC' } });
    const status = effectiveStatus(application);
    const editable = EDITABLE.includes(status);
    // Documents the reviewer refused that are still attached.
    const corrections = documents
      .filter((d) => last?.reviews[d.id]?.decision === 'REJECTED')
      .map((d) => ({ docType: d.docType, reason: last!.reviews[d.id].reason }));
    const refused = documents.filter((d) => last?.reviews[d.id]?.decision === 'REJECTED').map((d) => d.id);
    const gaps = documentGaps(application.draft, documents, refused);
    const draft = application.draft;
    const valid = (...sections: string[]) => !validateDraft(draft).some((issue) => sections.includes(issue.field.split('.')[0]));
    return {
      status,
      editable,
      refused,
      steps: {
        about: Boolean(user.phone),
        qualifications: Boolean(draft.education) && valid('personal', 'education', 'experience') && !gaps.qualifications.length,
        certifications: Boolean(draft.certifications) && valid('certifications') && !gaps.certifications.length,
        identity: Boolean(draft.identity) && !gaps.identity.length,
        workplace: Boolean(workplace),
        documents: !gaps.documents.length && !documents.some((d) => d.docType === 'OTHER' && refused.includes(d.id)),
      },
      version: application.currentVersion,
      reason: application.decisionReason,
      submittedAt: application.submittedAt,
      expiresAt: application.expiresAt,
      account: { name: user.name, email: user.email, phone: user.phone },
      draft: application.draft,
      workplace,
      documents: documents.map(documentView),
      corrections,
      missing: this.missing(application.draft, workplace, gaps, corrections),
      history: history
        .filter((e) => ['SUBMITTED', 'RESUBMITTED', 'INFO_REQUESTED', 'APPROVED', 'REJECTED', 'SUSPENDED', 'REINSTATED'].includes(e.action))
        .map(({ id, action, version, detail, createdAt }) => ({ id, action, version, detail: action === 'APPROVED' ? null : detail, createdAt })),
    };
  }

  private missing(draft: Draft, workplace: Workplace | null, gaps: ReturnType<typeof documentGaps>, corrections: { docType: string }[]) {
    const missing: string[] = [];
    if (!draft.personal || !draft.education || !draft.experience) missing.push('Personal details and education');
    if (!draft.certifications) missing.push('Certifications, including your CCA');
    if (!draft.identity) missing.push('Government ID number');
    if (!workplace) missing.push('Confirmed workplace location');
    // A refused file is listed once, under the replacements below.
    const replacing = corrections.map((c) => c.docType);
    for (const gap of Object.values(gaps).flat()) {
      if (!replacing.includes(gap.field.startsWith('certificate.') ? 'CERTIFICATE' : gap.field)) missing.push(gap.message);
    }
    for (const { docType } of corrections) missing.push(`Replace the refused document: ${label(docType)}`);
    return [...missing, ...validateDraft(draft).map((issue) => issue.message)];
  }

  async saveAbout(userId: number, { name, phone }: BasicDto) {
    return this.edit(userId, async (manager) => {
      if (await manager.existsBy(User, { phone, id: Not(userId) })) throw new ConflictException('Phone number already registered');
      await manager.update(User, { id: userId }, { name, phone });
    });
  }

  saveQualifications(userId: number, dto: QualificationsDto) {
    return this.save(userId, JSON.parse(JSON.stringify(dto)) as Draft, 'qualifications');
  }

  saveCertifications(userId: number, dto: CertificationsDto) {
    return this.save(userId, JSON.parse(JSON.stringify(dto)) as Draft, 'certifications');
  }

  saveIdentity(userId: number, { governmentIdType, governmentIdNumber }: IdentityDto) {
    const { normalized, masked, problem } = checkGovernmentId(governmentIdType, governmentIdNumber);
    if (problem) throw new BadRequestException({ message: 'Validation failed', errors: [{ field: 'governmentIdNumber', message: problem }] });
    const idFingerprint = createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET')).update(normalized).digest('hex');
    return this.save(userId, { identity: { governmentIdType, masked } }, 'identity', { idFingerprint });
  }

  // The workplace may be moved at any time; a submission keeps the position it was reviewed with.
  async saveWorkplace(userId: number, location: LocationDto) {
    await this.db.getRepository(Workplace).upsert({ ...location, supervisorId: userId, confirmedAt: new Date() }, ['supervisorId']);
    return this.get(userId);
  }

  private async save(userId: number, section: Draft, part: 'qualifications' | 'certifications' | 'identity', extra: Partial<Application> = {}) {
    const removed: string[] = [];
    const saved = await this.edit(userId, async (manager, application) => {
      const draft = { ...application.draft, ...section };
      const fields = Object.keys(section);
      const issues = validateDraft(draft).filter((issue) => fields.includes(issue.field.split('.')[0]));
      const view = await this.get(userId, manager);
      const documents = await manager.findBy(SupervisorDocument, { applicationId: application.id, superseded: false });
      issues.push(...documentGaps(draft, documents, view.refused)[part]);
      if (issues.length) throw new BadRequestException({ message: 'Validation failed', errors: issues });
      if (part === 'certifications') {
        // Certificates of entries that were removed go with them.
        const kept = draft.certifications!.map((c) => c.id);
        for (const document of documents) {
          if (document.docType === 'CERTIFICATE' && !kept.includes(document.entryKey!)) removed.push(...(await this.discard(manager, document)));
        }
      }
      await manager.update(Application, { id: application.id }, { draft: draft as object, ...extra } as object);
    });
    await Promise.all(removed.map((name) => this.files.remove(name)));
    return saved;
  }

  async upload(userId: number, { docType, captureSource = 'file_upload', entryKey }: UploadDto, file?: Upload) {
    const keyed = docType === 'CERTIFICATE' || docType === 'GOVERNMENT_ID';
    if (docType === 'CERTIFICATE' && !entryKey) throw new BadRequestException('Say which certification this certificate belongs to.');
    if (docType === 'GOVERNMENT_ID' && !ID_TYPES.includes(entryKey!)) throw new BadRequestException('Choose the ID type first.');
    const stored = await this.files.save(file, docType);
    const replaced: string[] = [];
    try {
      const view = await this.edit(userId, async (manager, application) => {
        const current = await manager.findBy(SupervisorDocument, { applicationId: application.id, superseded: false });
        // One file per type; "other" may hold several.
        const old = docType === 'OTHER' ? [] : current.filter((d) => d.docType === docType && (docType !== 'CERTIFICATE' || d.entryKey === entryKey));
        if (current.length - old.length >= MAX_DOCUMENTS) throw new BadRequestException(`Attach at most ${MAX_DOCUMENTS} documents.`);
        for (const document of old) replaced.push(...(await this.discard(manager, document)));
        await manager.insert(SupervisorDocument, { ...stored, applicationId: application.id, docType, captureSource, entryKey: keyed ? entryKey! : null });
      });
      await Promise.all(replaced.map((name) => this.files.remove(name)));
      return view;
    } catch (error) {
      await this.files.remove(stored.storedName);
      throw error;
    }
  }

  async removeDocument(userId: number, documentId: number) {
    const removed: string[] = [];
    const view = await this.edit(userId, async (manager, application) => {
      const document = await manager.findOneBy(SupervisorDocument, { id: documentId, applicationId: application.id, superseded: false });
      if (!document) throw new NotFoundException('Document not found');
      removed.push(...(await this.discard(manager, document)));
    });
    await Promise.all(removed.map((name) => this.files.remove(name)));
    return view;
  }

  // A file that was ever submitted is evidence and is only hidden. Returns files to delete.
  private async discard(manager: EntityManager, document: SupervisorDocument): Promise<string[]> {
    const submitted = await manager.createQueryBuilder(Submission, 's')
      .where('s.application_id = :application AND :id = ANY(s.document_ids)', { application: document.applicationId, id: document.id })
      .getExists();
    if (submitted) {
      await manager.update(SupervisorDocument, { id: document.id }, { superseded: true });
      return [];
    }
    await manager.delete(SupervisorDocument, { id: document.id });
    return [document.storedName];
  }

  async ownDocument(userId: number, documentId: number) {
    const application = await this.db.manager.findOneBy(Application, { userId });
    const document = application && (await this.db.manager.findOneBy(SupervisorDocument, { id: documentId, applicationId: application.id }));
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }

  submit(user: User, { version }: SubmitDto) {
    return this.edit(user.id, async (manager, application) => {
      const view = await this.get(user.id, manager);
      if (view.missing.length) {
        throw new BadRequestException({ message: 'Your application is not complete yet.', errors: view.missing.map((message) => ({ field: 'application', message })) });
      }
      const cooldown = Number(this.config.get('VERIFICATION_RESUBMIT_COOLDOWN_SECONDS') ?? 30) * 1000;
      if (application.reviewedAt && Date.now() - application.reviewedAt.getTime() < cooldown) {
        throw new ConflictException('Please wait a few seconds before resubmitting.');
      }
      const next = application.currentVersion + 1;
      const draft: Draft = { ...application.draft, consent: { version, acceptedAt: new Date().toISOString() } };
      await manager.insert(Submission, {
        applicationId: application.id, version: next,
        data: { ...draft, account: view.account, workplace: view.workplace! },
        documentIds: view.documents.map((d) => d.id),
      } as object);
      await manager.update(Application, { id: application.id }, {
        status: STATUS.Pending, currentVersion: next, submittedAt: new Date(), claimedBy: null, claimedAt: null,
        decisionReason: null, reviewerNotes: null, expiresAt: null,
      });
      await manager.insert(ApplicationEvent, {
        applicationId: application.id, version: next, action: next === 1 ? 'SUBMITTED' : 'RESUBMITTED', actorId: user.id, actorName: user.name,
      });
    });
  }

  // Locks the application so edits cannot race a submission or a review.
  private edit(userId: number, apply: (manager: EntityManager, application: Application) => Promise<void>) {
    return this.get(userId).then(() => this.db.transaction(async (manager) => {
      const application = await manager.findOneOrFail(Application, { where: { userId }, lock: { mode: 'pessimistic_write' } });
      if (!EDITABLE.includes(effectiveStatus(application))) {
        throw new ConflictException('Your application cannot be changed while it is being verified or after approval.');
      }
      await apply(manager, application);
      return this.get(userId, manager);
    }));
  }
}
