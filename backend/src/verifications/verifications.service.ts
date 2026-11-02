import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { UsersService } from "../users/users.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import {
  SUPERVISOR_STATUS,
  getSupervisorApprovalState,
} from "../common/supervisors/supervisor-approval";
import { SupervisorVerification } from "./entities/supervisor-verification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { User } from "../users/entities/user.entity";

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
  type: string;
  url: string;
}

export interface SupervisorCertification {
  id?: string | number;
  name: string;
  description: string;
  documentName?: string;
  documentUrl?: string;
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
    @InjectRepository(SupervisorVerification)
    private readonly repository: Repository<SupervisorVerification>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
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
    if (!user) throw new NotFoundException(`User #${userId} not found`);

    let record = await this.repository.findOne({ where: { userId } });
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
      record.documents = (data.documents || record.documents) as any;
      record.certifications = certifications as any;
      record.education = {
        ...(data.education || record.education || {}),
        certificationsList: certifications,
      } as any;
      record.experience = (data.experience || record.experience) as any;
      record.status = "PENDING_VERIFICATION";
      record.rejectionReason = null;
    } else {
      record = this.repository.create({
        userId,
        status: "PENDING_VERIFICATION",
        documents: data.documents || [],
        certifications,
        education: {
          ...data.education,
          certificationsList: certifications,
        },
        experience: data.experience,
      } as any) as unknown as SupervisorVerification;
    }
    const saved = await this.repository.save(record);

    // Re-submitting always returns the supervisor to the pending queue.
    await this.usersService.updateUser(userId, {
      status: SUPERVISOR_STATUS.PENDING,
      isVerified: false,
      approvedByAdmin: false,
      rejectionReason: null,
      certifications,
      verificationDocuments: data.documents || [],
    } as any);

    this.broadcastGateway.broadcastUserChange("updated", {
      id: userId,
      status: SUPERVISOR_STATUS.PENDING,
    });

    await this.notifications.createForRole("SupervisorVerificationAdmin", {
      type: "verification_submitted",
      title: "Supervisor verification submitted",
      body: `${user.name || "A supervisor"} submitted verification documents.`,
      link: "/verification/dashboard",
      dedupeKey: `verification:${saved.id}:submitted`,
    });
    return saved as any;
  }

  async getMyVerification(
    userId: number,
  ): Promise<SupervisorVerificationRecord | null> {
    return (await this.repository.findOne({ where: { userId } })) as any;
  }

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

  async getPendingVerifications(): Promise<any[]> {
    const records = await this.repository.find({
      where: { status: "PENDING_VERIFICATION" },
      order: { createdAt: "ASC" },
    });
    const result = [];
    for (const record of records) {
      const view = await this.attachUser(record);
      if (view) result.push(view);
    }
    return result;
  }

  async getAllVerifications(): Promise<any[]> {
    const records = await this.repository.find({ order: { createdAt: "DESC" } });
    const result = [];
    for (const record of records) {
      const view = await this.attachUser(record);
      if (view) result.push(view);
    }
    return result;
  }

  async approveVerification(id: number): Promise<any> {
    const record = await this.repository.findOne({ where: { id } });
    if (!record) {
      throw new NotFoundException(`Verification record #${id} not found`);
    }
    return this.approveSupervisor(record.userId);
  }

  async rejectVerification(id: number, rejectionReason?: string): Promise<any> {
    const record = await this.repository.findOne({ where: { id } });
    if (!record) {
      throw new NotFoundException(`Verification record #${id} not found`);
    }
    return this.rejectSupervisor(record.userId, rejectionReason);
  }

  private toAdminSupervisorView(user: any, record: any) {
    const displayName = user.name || buildUserName(user);
    return {
      userId: user.id,
      verificationId: record?.id ?? null,
      approvalState: getSupervisorApprovalState(user, record),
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

  async getPendingSupervisors(): Promise<any[]> {
    const supervisors = await this.users.find({
      where: { role: "Supervisor" as any },
      order: { createdAt: "ASC" },
    });
    const records = await this.repository.find();
    const byUser = new Map(records.map((r) => [Number(r.userId), r]));
    return supervisors
      .filter(
        (u) =>
          getSupervisorApprovalState(u, byUser.get(Number(u.id))) === "pending",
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

  private async findSupervisorOrFail(userId: number): Promise<User> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException(`User #${userId} not found`);
    if (user.role !== ("Supervisor" as any)) {
      throw new BadRequestException(`User #${userId} is not a supervisor`);
    }
    return user;
  }

  async approveSupervisor(userId: number): Promise<any> {
    const now = new Date();
    const { user, record } = await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const verifications = manager.getRepository(SupervisorVerification);
      const user = await users.findOne({ where: { id: userId } });
      if (!user) throw new NotFoundException(`User #${userId} not found`);
      if (user.role !== ("Supervisor" as any)) {
        throw new BadRequestException(`User #${userId} is not a supervisor`);
      }

      let record = await verifications.findOne({ where: { userId } });
      if (record) {
        record.status = SUPERVISOR_STATUS.APPROVED as any;
        record.rejectionReason = null;
      } else {
        record = verifications.create({
          userId: Number(userId),
          status: SUPERVISOR_STATUS.APPROVED as any,
          documents: [],
          certifications: [],
        } as any) as unknown as SupervisorVerification;
      }
      record = await verifications.save(record);

      user.status = SUPERVISOR_STATUS.APPROVED;
      user.isVerified = true;
      user.approvedByAdmin = true;
      user.isActive = true;
      user.approvedAt = now;
      user.rejectionReason = null;
      await users.save(user);
      return { user, record };
    });

    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(userId),
      status: SUPERVISOR_STATUS.APPROVED,
    });
    await this.notifications.createForUsers([Number(userId)], {
      type: "verification_approved",
      title: "Verification approved",
      body: "Your supervisor account is verified. You can now accept farmer requests.",
      link: "/supervisor/verification",
      dedupeKey: `verification:${record.id}:approved`,
    });
    return this.toAdminSupervisorView(user, record);
  }

  async rejectSupervisor(
    userId: number,
    rejectionReason?: string,
  ): Promise<any> {
    const reason =
      rejectionReason ||
      "Your supervisor application did not meet the required criteria.";
    const { user, record } = await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const verifications = manager.getRepository(SupervisorVerification);
      const user = await users.findOne({ where: { id: userId } });
      if (!user) throw new NotFoundException(`User #${userId} not found`);
      if (user.role !== ("Supervisor" as any)) {
        throw new BadRequestException(`User #${userId} is not a supervisor`);
      }

      let record = await verifications.findOne({ where: { userId } });
      if (record) {
        record.status = SUPERVISOR_STATUS.REJECTED as any;
        record.rejectionReason = reason;
      } else {
        record = verifications.create({
          userId: Number(userId),
          status: SUPERVISOR_STATUS.REJECTED as any,
          documents: [],
          certifications: [],
          rejectionReason: reason,
        } as any) as unknown as SupervisorVerification;
      }
      record = await verifications.save(record);

      user.status = SUPERVISOR_STATUS.REJECTED;
      user.isVerified = false;
      user.approvedByAdmin = false;
      user.rejectionReason = reason;
      await users.save(user);
      return { user, record };
    });

    this.broadcastGateway.broadcastUserChange("updated", {
      id: Number(userId),
      status: SUPERVISOR_STATUS.REJECTED,
    });
    await this.notifications.createForUsers([Number(userId)], {
      type: "verification_rejected",
      title: "Verification needs attention",
      body: reason,
      link: "/supervisor/verification",
      dedupeKey: `verification:${record.id}:rejected`,
    });
    return this.toAdminSupervisorView(user, record);
  }
}
