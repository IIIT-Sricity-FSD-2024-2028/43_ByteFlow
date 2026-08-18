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
    const certifications = data.certifications || data.education?.certificationsList || [];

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

    // Update User status to PENDING_VERIFICATION and persist certifications
    await this.usersService.updateUser(userId, {
      status: "PENDING_VERIFICATION",
      certifications: certifications,
      verificationDocuments: data.documents || [],
    } as any);

    await saveStore();
    this.broadcastGateway.broadcastUserChange("updated", { id: userId, status: "PENDING_VERIFICATION" });

    return record;
  }

  async getMyVerification(userId: number): Promise<SupervisorVerificationRecord | null> {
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
      const user = await this.usersService.getUserById(record.userId).catch(() => null);
      if (user) {
        result.push({
          ...record,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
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
      const user = await this.usersService.getUserById(record.userId).catch(() => null);
      if (user) {
        result.push({
          ...record,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
            createdAt: user.createdAt,
          },
        });
      }
    }
    return result;
  }

  async approveVerification(id: number): Promise<SupervisorVerificationRecord> {
    const record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.id === id,
    );
    if (!record) {
      throw new NotFoundException(`Verification record #${id} not found`);
    }

    record.status = "VERIFIED";
    record.updatedAt = new Date();

    // Update user status to VERIFIED
    await this.usersService.updateUser(record.userId, { status: "VERIFIED" } as any);

    await saveStore();
    this.broadcastGateway.broadcastUserChange("updated", { id: record.userId, status: "VERIFIED" });

    return record;
  }

  async rejectVerification(
    id: number,
    rejectionReason?: string,
  ): Promise<SupervisorVerificationRecord> {
    const record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.id === id,
    );
    if (!record) {
      throw new NotFoundException(`Verification record #${id} not found`);
    }

    record.status = "REJECTED";
    record.rejectionReason = rejectionReason || "Your verification documents did not meet the required criteria.";
    record.updatedAt = new Date();

    // Update user status to REJECTED
    await this.usersService.updateUser(record.userId, { status: "REJECTED" } as any);

    await saveStore();
    this.broadcastGateway.broadcastUserChange("updated", { id: record.userId, status: "REJECTED" });

    return record;
  }
}
