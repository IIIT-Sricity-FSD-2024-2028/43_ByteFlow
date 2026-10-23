import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UsersService } from "../users/users.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import {
  SUPERVISOR_STATUS,
  getPendingSupervisors,
  getSupervisorApprovalState,
  getVerificationRecordForUser,
} from "../common/supervisors/supervisor-approval";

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

export interface VerificationDocument {
  name: string;
  type: string; // e.g. 'gov_id', 'education', 'experience', 'other'
  url: string;
}

export interface SupervisorCertification {
  id?: string | number;
  name: string;
  description: string;
  documentName?: string;
  documentUrl?: string; // Base64 data or downloadable URL
  issueDate?: string;
  issuer?: string;
}

export interface EducationalQualification {
  highestQualification: string;
  institution: string;
  fieldOfStudy: string;
  graduationYear: string;
  certifications?: string;
  certificationsList?: SupervisorCertification[];
}

export interface ProfessionalExperience {
  previousEmployers?: string;
  yearsOfExperience?: string;
  skills?: string;
}

export interface SupervisorVerificationRecord {
  id: number;
  userId: number;
  status: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED";
  documents: VerificationDocument[];
  certifications?: SupervisorCertification[];
  education: EducationalQualification;
  experience?: ProfessionalExperience;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class VerificationsService {
  constructor(
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async submitVerification(
    userId: number,
    data: {
      documents: VerificationDocument[];
      certifications?: SupervisorCertification[];
      education: EducationalQualification;
      experience?: ProfessionalExperience;
    },
  ): Promise<SupervisorVerificationRecord> {
    const user = await this.usersService.getUserById(userId);
    if (!user) {
      throw new NotFoundException(`User #${userId} not found`);
    }

    let record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.userId === userId,
    );

    const now = new Date();
    const certifications =
      data.certifications || data.education?.certificationsList || [];
    const hasCcaCertificate =
      Array.isArray(certifications) &&
      certifications.some(
        (cert) =>
          /certified crop advisor|\bcca\b/i.test(cert?.name || "") &&
          Boolean(cert.documentName?.trim() && cert.documentUrl?.trim()),
      );
    if (!hasCcaCertificate) {
      throw new BadRequestException(
        "Upload the Certified Crop Advisor (CCA) certificate before submitting your verification request.",
      );
    }

    if (record) {
      record.documents = data.documents || record.documents;
      record.certifications = certifications;
      record.education = data.education || record.education;
      if (record.education) {
        record.education.certificationsList = certifications;
      }
      record.experience = data.experience || record.experience;
      record.status = "PENDING_VERIFICATION";
      record.rejectionReason = undefined;
      record.updatedAt = now;
    } else {
      record = {
        id: getNextId("supervisorVerifications"),
        userId,
        status: "PENDING_VERIFICATION",
        documents: data.documents || [],
        certifications: certifications,
        education: {
          ...data.education,
          certificationsList: certifications,
        },
        experience: data.experience,
        createdAt: now,
        updatedAt: now,
      };
      inMemoryStore.supervisorVerifications.push(record);
    }

    // Re-submitting always returns the supervisor to the pending queue and
    // removes any previously granted approval until an admin re-approves.
    await this.usersService.updateUser(userId, {
      status: SUPERVISOR_STATUS.PENDING,
      isVerified: false,
      approvedByAdmin: false,
      rejectionReason: null,
      certifications: certifications,
      verificationDocuments: data.documents || [],
    } as any);

    await saveStore();
    this.broadcastGateway.broadcastUserChange("updated", {
      id: userId,
      status: SUPERVISOR_STATUS.PENDING,
    });

    return record;
  }

  async getMyVerification(
    userId: number,
  ): Promise<SupervisorVerificationRecord | null> {
    const record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.userId === userId,
    );
    return record || null;
  }

  async getPendingVerifications(): Promise<any[]> {
    const pendingRecords = inMemoryStore.supervisorVerifications.filter(
      (v: SupervisorVerificationRecord) => v.status === "PENDING_VERIFICATION",
    );

    const result = [];
    for (const record of pendingRecords) {
      const user = await this.usersService
        .getUserById(record.userId)
        .catch(() => null);
      if (user) {
        const displayName = buildUserName(user);
        result.push({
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
        });
      }
    }
    return result;
  }

  async getAllVerifications(): Promise<any[]> {
    const records = inMemoryStore.supervisorVerifications;
    const result = [];
    for (const record of records) {
      const user = await this.usersService
        .getUserById(record.userId)
        .catch(() => null);
      if (user) {
        const displayName = buildUserName(user);
        result.push({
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
        });
      }
    }
    return result;
  }

  async approveVerification(id: number): Promise<any> {
    const record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.id === id,
    );
    if (!record) {
      throw new NotFoundException(`Verification record #${id} not found`);
    }
    return this.approveSupervisor(record.userId);
  }

  async rejectVerification(id: number, rejectionReason?: string): Promise<any> {
    const record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.id === id,
    );
    if (!record) {
      throw new NotFoundException(`Verification record #${id} not found`);
    }
    return this.rejectSupervisor(record.userId, rejectionReason);
  }

  // ==========================================================
  // Admin supervisor approval workflow
  // ----------------------------------------------------------
  // Registration -> Admin approval -> Visible to farmers.
  //
  // These methods operate on the SUPERVISOR (userId) rather than on a
  // verification record id, so that supervisors who registered but never
  // uploaded documents can still be reviewed, approved or rejected.
  // ==========================================================

  /** Shape a supervisor + optional verification record for admin screens. */
  private toAdminSupervisorView(user: any) {
    const record = getVerificationRecordForUser(user.id);
    const displayName = user.name || buildUserName(user);

    return {
      userId: user.id,
      verificationId: record?.id ?? null,
      approvalState: getSupervisorApprovalState(user),
      status: user.status || null,
      documentsSubmitted: Boolean(record),
      registeredAt: user.createdAt || null,
      reviewedAt: record?.updatedAt || null,
      rejectionReason: record?.rejectionReason || null,
      documents: record?.documents || [],
      certifications: record?.certifications || [],
      education: record?.education || null,
      experience: record?.experience || null,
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

  /** All supervisors awaiting an admin decision. */
  async getPendingSupervisors(): Promise<any[]> {
    return getPendingSupervisors()
      .map((user: any) => this.toAdminSupervisorView(user))
      .sort(
        (a, b) =>
          new Date(a.registeredAt || 0).getTime() -
          new Date(b.registeredAt || 0).getTime(),
      );
  }

  /** Every supervisor in the system with their approval state. */
  async getAllSupervisors(): Promise<any[]> {
    return (inMemoryStore.users || [])
      .filter((u: any) => u.role === "Supervisor")
      .map((u: any) => this.toAdminSupervisorView(u));
  }

  private async findSupervisorOrFail(userId: number): Promise<any> {
    const user = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(userId),
    );
    if (!user) {
      throw new NotFoundException(`User #${userId} not found`);
    }
    if (user.role !== "Supervisor") {
      throw new BadRequestException(`User #${userId} is not a supervisor`);
    }
    return user;
  }

  /**
   * Approve a supervisor. Once approved the supervisor becomes visible to
   * farmers and automatically offers the three predefined FarmOps plans.
   */
  async approveSupervisor(userId: number): Promise<any> {
    const user = await this.findSupervisorOrFail(userId);
    const now = new Date();

    let record = getVerificationRecordForUser(userId);
    if (record) {
      record.status = SUPERVISOR_STATUS.APPROVED;
      record.rejectionReason = undefined;
      record.updatedAt = now;
    } else {
      // Supervisor registered but never submitted documents - record the decision.
      record = {
        id: getNextId("supervisorVerifications"),
        userId: Number(userId),
        status: SUPERVISOR_STATUS.APPROVED,
        documents: [],
        certifications: [],
        education: null as any,
        createdAt: now,
        updatedAt: now,
      } as SupervisorVerificationRecord;
      inMemoryStore.supervisorVerifications.push(record);
    }

    await this.usersService.updateUser(userId, {
      status: SUPERVISOR_STATUS.APPROVED,
      isVerified: true,
      approvedByAdmin: true,
      isActive: true,
      approvedAt: now.toISOString(),
      rejectionReason: null,
    } as any);

    await saveStore();
    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(userId),
      status: SUPERVISOR_STATUS.APPROVED,
    });

    return this.toAdminSupervisorView(
      (inMemoryStore.users || []).find(
        (u: any) => Number(u.id) === Number(userId),
      ),
    );
  }

  /** Reject a supervisor. Rejected supervisors are never shown to farmers. */
  async rejectSupervisor(
    userId: number,
    rejectionReason?: string,
  ): Promise<any> {
    const user = await this.findSupervisorOrFail(userId);
    const now = new Date();
    const reason =
      rejectionReason ||
      "Your supervisor application did not meet the required criteria.";

    let record = getVerificationRecordForUser(userId);
    if (record) {
      record.status = SUPERVISOR_STATUS.REJECTED;
      record.rejectionReason = reason;
      record.updatedAt = now;
    } else {
      record = {
        id: getNextId("supervisorVerifications"),
        userId: Number(userId),
        status: SUPERVISOR_STATUS.REJECTED,
        documents: [],
        certifications: [],
        education: null as any,
        rejectionReason: reason,
        createdAt: now,
        updatedAt: now,
      } as SupervisorVerificationRecord;
      inMemoryStore.supervisorVerifications.push(record);
    }

    await this.usersService.updateUser(userId, {
      status: SUPERVISOR_STATUS.REJECTED,
      isVerified: false,
      approvedByAdmin: false,
      rejectionReason: reason,
    } as any);

    await saveStore();
    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(userId),
      status: SUPERVISOR_STATUS.REJECTED,
    });

    return this.toAdminSupervisorView(
      (inMemoryStore.users || []).find(
        (u: any) => Number(u.id) === Number(userId),
      ),
    );
  }
}
