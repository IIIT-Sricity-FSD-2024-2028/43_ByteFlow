import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import {
  VerificationsService,
  SupervisorVerificationRecord,
} from "../verifications/verifications.service";
import { UsersService } from "../users/users.service";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { User } from "../users/entities/user.entity";
import { VerificationAuditLog } from "./entities/verification-audit-log.entity";

export interface VerificationAuditEntry {
  id: number;
  verificationId: number;
  userId: number;
  action: string;
  performedBy: number;
  performedByRole?: string;
  details?: string;
  timestamp: Date;
}

export interface ProcessVerificationOptions {
  rejectionReason?: string;
  infoRequestReason?: string;
}

@Injectable()
export class VerificationAdminService {
  constructor(
    private readonly verificationsService: VerificationsService,
    private readonly usersService: UsersService,
    @InjectRepository(SupervisorVerification)
    private readonly verifications: Repository<SupervisorVerification>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(VerificationAuditLog)
    private readonly auditLog: Repository<VerificationAuditLog>,
  ) {}

  async getStats(): Promise<{
    pending: number;
    approvedToday: number;
    rejectedToday: number;
    totalApproved: number;
    totalRejected: number;
    totalVerifications: number;
    todayTotal: number;
    byType: Record<string, number>;
  }> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 86400000 - 1);
    const all = await this.verifications.find();

    const pending = all.filter((v) => v.status === "PENDING_VERIFICATION").length;
    const totalApproved = all.filter((v) => v.status === "VERIFIED").length;
    const totalRejected = all.filter((v) => v.status === "REJECTED").length;
    const withinToday = (d: Date) => {
      const t = new Date(d);
      return t >= todayStart && t <= todayEnd;
    };
    const approvedToday = all.filter(
      (v) => v.status === "VERIFIED" && withinToday(v.updatedAt),
    ).length;
    const rejectedToday = all.filter(
      (v) => v.status === "REJECTED" && withinToday(v.updatedAt),
    ).length;
    const todayTotal = all.filter((v) => withinToday(v.createdAt)).length;

    return {
      pending,
      approvedToday,
      rejectedToday,
      totalApproved,
      totalRejected,
      totalVerifications: all.length,
      todayTotal,
      byType: {
        PENDING_VERIFICATION: pending,
        APPROVED: totalApproved,
        REJECTED: totalRejected,
      },
    };
  }

  async getQueue(): Promise<any[]> {
    return this.verificationsService.getAllVerifications();
  }

  async getQueueByStatus(status?: string): Promise<any[]> {
    const all = await this.verificationsService.getAllVerifications();
    if (!status || status === "all") return all;
    const statusMap: Record<string, string> = {
      pending: "PENDING_VERIFICATION",
      approved: "VERIFIED",
      rejected: "REJECTED",
    };
    const targetStatus = statusMap[status.toLowerCase()] || status;
    return all.filter((v: any) => v.status === targetStatus);
  }

  async getAllSupervisorsWithStatus(): Promise<any[]> {
    return this.verificationsService.getAllSupervisors();
  }

  async getSupervisorsByStatus(status?: string): Promise<any[]> {
    const all = await this.verificationsService.getAllSupervisors();
    if (!status || status === "all") return all;
    const statusMap: Record<string, string> = {
      pending: "pending",
      approved: "approved",
      rejected: "rejected",
    };
    const targetStatus = statusMap[status.toLowerCase()] || status;
    return all.filter((s: any) => (s.approvalState || "pending") === targetStatus);
  }

  async getVerificationDetails(id: number): Promise<any> {
    const record = await this.verifications.findOne({ where: { id } });
    if (!record) throw new Error(`Verification record #${id} not found`);

    const user = await this.usersService.getUserById(record.userId).catch(() => null);
    const displayName = user
      ? user.name ||
        `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
        user.email ||
        `User #${user.id}`
      : null;

    return {
      id: record.id,
      userId: record.userId,
      status: record.status,
      rejectionReason: record.rejectionReason,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      name: displayName,
      email: user?.email || null,
      phone: user?.phone || null,
      firstName: user?.firstName || null,
      lastName: user?.lastName || null,
      user: user
        ? {
            id: user.id,
            name: displayName,
            email: user.email,
            phone: user.phone,
            firstName: user.firstName,
            lastName: user.lastName,
            createdAt: user.createdAt,
          }
        : null,
      documents: record.documents || [],
      certifications: record.certifications || [],
      education: record.education || null,
      experience: record.experience || null,
    };
  }

  async processVerification(
    id: number,
    action: "APPROVED" | "REJECTED" | "REQUEST_INFO",
    options: ProcessVerificationOptions,
    performedBy: number,
  ): Promise<any> {
    const record = await this.verifications.findOne({ where: { id } });
    if (!record) throw new Error(`Verification record #${id} not found`);

    if (action === "APPROVED") {
      await this.verificationsService.approveVerification(id);
    } else if (action === "REJECTED") {
      await this.verificationsService.rejectVerification(id, options.rejectionReason);
    } else if (action === "REQUEST_INFO") {
      record.status = "PENDING_VERIFICATION";
      await this.verifications.save(record);
    }

    await this.logAudit({
      verificationId: id,
      userId: record.userId,
      action,
      performedBy,
      details:
        action === "REJECTED"
          ? options.rejectionReason
          : options.infoRequestReason,
    });

    return this.getVerificationDetails(id);
  }

  private async enrichWithUsers(records: SupervisorVerification[]) {
    const userIds = [...new Set(records.map((r) => Number(r.userId)))];
    const users = userIds.length
      ? await this.users.find({ where: { id: In(userIds) } })
      : [];
    const byId = new Map(users.map((u) => [Number(u.id), u]));
    return records.map((v) => {
      const user: any = byId.get(Number(v.userId));
      const displayName = user
        ? user.name ||
          `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
          user.email ||
          `User #${user.id}`
        : null;
      return {
        ...v,
        name: displayName,
        user: user
          ? {
              id: user.id,
              name: displayName,
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName,
            }
          : null,
      };
    });
  }

  async getCertificationQueue(): Promise<any[]> {
    const all = await this.verifications.find();
    return this.enrichWithUsers(
      all.filter((v) => Array.isArray(v.certifications) && v.certifications.length > 0),
    );
  }

  async getDocumentReviewQueue(): Promise<any[]> {
    const all = await this.verifications.find();
    return this.enrichWithUsers(
      all.filter((v) => Array.isArray(v.documents) && v.documents.length > 0),
    );
  }

  async getHistory(filters: {
    userId?: number;
    action?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ entries: any[]; total: number }> {
    const qb = this.auditLog.createQueryBuilder("a");
    if (filters.userId) qb.andWhere("a.user_id = :userId", { userId: filters.userId });
    if (filters.action) qb.andWhere("a.action = :action", { action: filters.action });
    if (filters.from) qb.andWhere("a.timestamp >= :from", { from: new Date(filters.from) });
    if (filters.to) qb.andWhere("a.timestamp <= :to", { to: new Date(filters.to) });

    const total = await qb.getCount();
    const entries = await qb
      .orderBy("a.timestamp", "DESC")
      .skip(filters.offset || 0)
      .take(filters.limit || 100)
      .getMany();

    const userIds = [
      ...new Set(
        entries.flatMap((e) => [Number(e.userId), Number(e.performedBy)]),
      ),
    ].filter((n) => Number.isFinite(n));
    const users = userIds.length
      ? await this.users.find({ where: { id: In(userIds) } })
      : [];
    const byId = new Map(users.map((u) => [Number(u.id), u]));

    return {
      entries: entries.map((entry: any) => {
        const user: any = byId.get(Number(entry.userId));
        const performedByUser: any = byId.get(Number(entry.performedBy));
        return {
          id: entry.id,
          verificationId: entry.verificationId,
          userId: entry.userId,
          action: entry.action,
          performedBy: entry.performedBy,
          performedByName:
            performedByUser?.name || performedByUser?.email || "System",
          performedByRole:
            performedByUser?.role || entry.performedByRole || "System",
          details: entry.details,
          timestamp: entry.timestamp,
          userName:
            user?.name ||
            (user?.firstName && user?.lastName
              ? `${user.firstName} ${user.lastName}`.trim()
              : null) ||
            user?.email ||
            `User #${entry.userId}`,
          userEmail: user?.email || "",
          userPhone: user?.phone || "",
        };
      }),
      total,
    };
  }

  async getPendingSupervisors(): Promise<any[]> {
    return this.verificationsService.getPendingSupervisors();
  }

  async approveSupervisor(userId: number, performedBy: number): Promise<any> {
    await this.logAudit({
      verificationId: 0,
      userId,
      action: "SUPERVISOR_APPROVED",
      performedBy,
    });
    return this.verificationsService.approveSupervisor(userId);
  }

  async rejectSupervisor(
    userId: number,
    rejectionReason: string | undefined,
    performedBy: number,
  ): Promise<any> {
    await this.logAudit({
      verificationId: 0,
      userId,
      action: "SUPERVISOR_REJECTED",
      performedBy,
      details: rejectionReason,
    });
    return this.verificationsService.rejectSupervisor(userId, rejectionReason);
  }

  private async logAudit(
    entry: Omit<VerificationAuditEntry, "id" | "timestamp">,
  ): Promise<void> {
    await this.auditLog.insert({
      verificationId: entry.verificationId || null,
      userId: entry.userId,
      action: entry.action,
      performedBy: entry.performedBy,
      performedByRole: entry.performedByRole,
      details: entry.details,
      timestamp: new Date(),
    });
  }
}
