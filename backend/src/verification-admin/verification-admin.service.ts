import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { VerificationsService } from "../verifications/verifications.service";
import { UsersService } from "../users/users.service";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { VerificationSubmission } from "../verifications/entities/verification-submission.entity";
import { User } from "../users/entities/user.entity";
import { VerificationAuditLog } from "./entities/verification-audit-log.entity";
import {
  VERIFICATION_STATUS,
  VerificationStatus,
} from "../verifications/verification.constants";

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
  reviewerNotes?: string;
}

export interface Actor {
  id: number;
  role: string;
}

/** Queue buckets the admin console exposes. */
const QUEUE_BUCKETS: Record<string, VerificationStatus[]> = {
  pending: [VERIFICATION_STATUS.PENDING],
  under_review: [VERIFICATION_STATUS.UNDER_REVIEW],
  info_requested: [VERIFICATION_STATUS.INFO_REQUESTED],
  rejected: [VERIFICATION_STATUS.REJECTED],
  verified: [VERIFICATION_STATUS.VERIFIED],
  suspended: [VERIFICATION_STATUS.SUSPENDED],
  expired: [VERIFICATION_STATUS.EXPIRED],
};

@Injectable()
export class VerificationAdminService {
  constructor(
    private readonly verificationsService: VerificationsService,
    private readonly usersService: UsersService,
    @InjectRepository(SupervisorVerification)
    private readonly verifications: Repository<SupervisorVerification>,
    @InjectRepository(VerificationSubmission)
    private readonly submissions: Repository<VerificationSubmission>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(VerificationAuditLog)
    private readonly auditLog: Repository<VerificationAuditLog>,
  ) {}

  async getStats(): Promise<{
    pending: number;
    underReview: number;
    infoRequested: number;
    approvedToday: number;
    rejectedToday: number;
    totalApproved: number;
    totalRejected: number;
    totalSuspended: number;
    totalExpired: number;
    totalVerifications: number;
    todayTotal: number;
    duplicateFlagged: number;
    byType: Record<string, number>;
  }> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 86400000 - 1);
    const all = await this.verifications.find();

    const count = (status: string) =>
      all.filter((v) => v.status === status).length;
    const withinToday = (d: Date) => {
      const t = new Date(d);
      return t >= todayStart && t <= todayEnd;
    };

    const pending = count(VERIFICATION_STATUS.PENDING);
    const underReview = count(VERIFICATION_STATUS.UNDER_REVIEW);
    const infoRequested = count(VERIFICATION_STATUS.INFO_REQUESTED);
    const totalApproved = count(VERIFICATION_STATUS.VERIFIED);
    const totalRejected = count(VERIFICATION_STATUS.REJECTED);

    return {
      pending,
      underReview,
      infoRequested,
      approvedToday: all.filter(
        (v) =>
          v.status === VERIFICATION_STATUS.VERIFIED && withinToday(v.updatedAt),
      ).length,
      rejectedToday: all.filter(
        (v) =>
          v.status === VERIFICATION_STATUS.REJECTED && withinToday(v.updatedAt),
      ).length,
      totalApproved,
      totalRejected,
      totalSuspended: count(VERIFICATION_STATUS.SUSPENDED),
      totalExpired: count(VERIFICATION_STATUS.EXPIRED),
      totalVerifications: all.length,
      todayTotal: all.filter((v) => withinToday(v.createdAt)).length,
      duplicateFlagged: all.filter(
        (v) => Array.isArray(v.duplicateFlags) && v.duplicateFlags.length > 0,
      ).length,
      byType: {
        PENDING_VERIFICATION: pending,
        UNDER_REVIEW: underReview,
        INFO_REQUESTED: infoRequested,
        VERIFIED: totalApproved,
        REJECTED: totalRejected,
        SUSPENDED: count(VERIFICATION_STATUS.SUSPENDED),
        EXPIRED: count(VERIFICATION_STATUS.EXPIRED),
      },
    };
  }

  /**
   * The review queue. Rows carry structured education, submission version,
   * review aging and claim ownership; document bodies are never included.
   */
  async getQueue(bucket?: string): Promise<any[]> {
    const normalised = String(bucket || "").toLowerCase().replace(/[\s-]+/g, "_");
    const statuses =
      normalised && normalised !== "all" ? QUEUE_BUCKETS[normalised] : undefined;

    const rows = statuses
      ? await this.verificationsService.getVerificationsByStatus(statuses[0])
      : await this.verificationsService.getAllVerifications();

    if (!statuses) return rows;
    return rows.filter((r: any) => statuses.includes(r.status));
  }

  async getQueueByStatus(status?: string): Promise<any[]> {
    return this.getQueue(status);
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
    return this.verificationsService.getVerificationDetails(id);
  }

  // ------------------------------------------------------------------
  // Decisions
  // ------------------------------------------------------------------

  async processVerification(
    id: number,
    action: "APPROVED" | "REJECTED" | "REQUEST_INFO",
    options: ProcessVerificationOptions,
    actor: Actor,
  ): Promise<any> {
    if (action === "APPROVED") {
      return this.verificationsService.approveVerification(
        id,
        actor,
        options.reviewerNotes,
      );
    }
    if (action === "REJECTED") {
      return this.verificationsService.rejectVerification(
        id,
        options.rejectionReason,
        actor,
        options.reviewerNotes,
      );
    }
    if (action === "REQUEST_INFO") {
      const reason = options.infoRequestReason || options.rejectionReason;
      return this.verificationsService.requestMoreInformation(
        id,
        reason as string,
        actor,
        options.reviewerNotes,
      );
    }
    throw new BadRequestException(`Unsupported action: ${action}`);
  }

  async claim(id: number, actor: Actor): Promise<any> {
    return this.verificationsService.claimForReview(id, actor);
  }

  async release(id: number, actor: Actor): Promise<any> {
    return this.verificationsService.releaseClaim(id, actor);
  }

  async suspend(id: number, reason: string, actor: Actor): Promise<any> {
    return this.verificationsService.suspendVerification(id, reason, actor);
  }

  /**
   * The blockers that currently prevent approval, so the console can disable
   * the approve button and show the reviewer what is missing.
   */
  async getApprovalBlockers(id: number): Promise<string[]> {
    const record = await this.verifications.findOne({ where: { id } });
    if (!record) throw new NotFoundException(`Verification record #${id} not found`);
    return this.verificationsService.getApprovalBlockers(record);
  }

  // ------------------------------------------------------------------
  // Queues used by the secondary tabs
  // ------------------------------------------------------------------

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
      const docs = Array.isArray(v.documents) ? v.documents : [];
      return {
        ...v,
        // Metadata only: file bodies never travel in a list payload.
        documents: docs.map((d: any) => ({
          id: d.id ?? null,
          name: d.name ?? d.originalName ?? null,
          type: d.type ?? d.docType ?? null,
        })),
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
      all.filter(
        (v) => Array.isArray(v.certifications) && v.certifications.length > 0,
      ),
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
      .addOrderBy("a.id", "DESC")
      .skip(filters.offset || 0)
      .take(Math.min(filters.limit || 100, 500))
      .getMany();

    const userIds = [
      ...new Set(entries.flatMap((e) => [Number(e.userId), Number(e.performedBy)])),
    ].filter((n) => Number.isFinite(n) && n > 0);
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
            entry.performedByRole || performedByUser?.role || "System",
          details: entry.details,
          submissionVersion: entry.submissionVersion ?? null,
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

  // ------------------------------------------------------------------
  // Supervisor-id entry points (legacy API compatibility)
  // ------------------------------------------------------------------

  async approveSupervisor(userId: number, actor: Actor): Promise<any> {
    const record = await this.verifications.findOne({ where: { userId } });
    if (!record) {
      throw new BadRequestException(
        "This supervisor has not submitted a verification application, so they cannot be approved.",
      );
    }
    return this.verificationsService.approveVerification(record.id, actor);
  }

  async rejectSupervisor(
    userId: number,
    rejectionReason: string | undefined,
    actor: Actor,
  ): Promise<any> {
    const record = await this.verifications.findOne({ where: { userId } });
    if (!record) {
      throw new BadRequestException(
        "This supervisor has not submitted a verification application.",
      );
    }
    return this.verificationsService.rejectVerification(
      record.id,
      rejectionReason,
      actor,
    );
  }

  // Kept for callers that still import the helper; the audit writer now lives
  // in VerificationsService so every transition logs in one place.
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
