import { Injectable } from "@nestjs/common";
import { inMemoryStore, saveStore } from "../common/data-store";
import {
  VerificationsService,
  SupervisorVerificationRecord,
} from "../verifications/verifications.service";
import { UsersService } from "../users/users.service";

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
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const todayEnd = new Date(todayStart.getTime() + 86400000 - 1);

    const allVerifications = inMemoryStore.supervisorVerifications || [];

    const pending = allVerifications.filter(
      (v: SupervisorVerificationRecord) => v.status === "PENDING_VERIFICATION",
    ).length;

    const totalApproved = allVerifications.filter(
      (v: SupervisorVerificationRecord) => v.status === "VERIFIED",
    ).length;

    const totalRejected = allVerifications.filter(
      (v: SupervisorVerificationRecord) => v.status === "REJECTED",
    ).length;

    const approvedToday = allVerifications.filter(
      (v: SupervisorVerificationRecord) => {
        if (v.status !== "VERIFIED") return false;
        const updatedAt = new Date(v.updatedAt);
        return updatedAt >= todayStart && updatedAt <= todayEnd;
      },
    ).length;

    const rejectedToday = allVerifications.filter(
      (v: SupervisorVerificationRecord) => {
        if (v.status !== "REJECTED") return false;
        const updatedAt = new Date(v.updatedAt);
        return updatedAt >= todayStart && updatedAt <= todayEnd;
      },
    ).length;

    const todayTotal = allVerifications.filter(
      (v: SupervisorVerificationRecord) => {
        const createdAt = new Date(v.createdAt);
        return createdAt >= todayStart && createdAt <= todayEnd;
      },
    ).length;

    const byType: Record<string, number> = {
      PENDING_VERIFICATION: allVerifications.filter(
        (v: SupervisorVerificationRecord) =>
          v.status === "PENDING_VERIFICATION",
      ).length,
      APPROVED: totalApproved,
      REJECTED: totalRejected,
    };

    return {
      pending,
      approvedToday,
      rejectedToday,
      totalApproved,
      totalRejected,
      totalVerifications: allVerifications.length,
      todayTotal,
      byType,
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
    return all.filter((s: any) => {
      const approvalState = s.approvalState || "pending";
      return approvalState === targetStatus;
    });
  }

  async getVerificationDetails(id: number): Promise<any> {
    const record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.id === id,
    );
    if (!record) {
      throw new Error(`Verification record #${id} not found`);
    }

    const user = await this.usersService
      .getUserById(record.userId)
      .catch(() => null);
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
    const record = inMemoryStore.supervisorVerifications.find(
      (v: SupervisorVerificationRecord) => v.id === id,
    );
    if (!record) {
      throw new Error(`Verification record #${id} not found`);
    }

    const now = new Date();

    if (action === "APPROVED") {
      record.status = "VERIFIED";
      record.updatedAt = now;
      await this.verificationsService.approveVerification(id);
    } else if (action === "REJECTED") {
      record.status = "REJECTED";
      record.rejectionReason = options.rejectionReason;
      record.updatedAt = now;
      await this.verificationsService.rejectVerification(
        id,
        options.rejectionReason,
      );
    } else if (action === "REQUEST_INFO") {
      record.status = "PENDING_VERIFICATION";
      record.updatedAt = now;
    }

    this.logAudit({
      verificationId: id,
      userId: record.userId,
      action,
      performedBy,
      details:
        action === "REJECTED"
          ? options.rejectionReason
          : options.infoRequestReason,
    });

    await saveStore();
    return this.getVerificationDetails(id);
  }

  async getCertificationQueue(): Promise<any[]> {
    const allVerifications = inMemoryStore.supervisorVerifications || [];
    return allVerifications
      .filter(
        (v: SupervisorVerificationRecord) =>
          v.certifications && v.certifications.length > 0,
      )
      .map((v: SupervisorVerificationRecord) => {
        const user = inMemoryStore.users?.find((u: any) => u.id === v.userId);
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

  async getDocumentReviewQueue(): Promise<any[]> {
    const allVerifications = inMemoryStore.supervisorVerifications || [];
    return allVerifications
      .filter(
        (v: SupervisorVerificationRecord) =>
          v.documents && v.documents.length > 0,
      )
      .map((v: SupervisorVerificationRecord) => {
        const user = inMemoryStore.users?.find((u: any) => u.id === v.userId);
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

  async getHistory(filters: {
    userId?: number;
    action?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ entries: any[]; total: number }> {
    let entries = inMemoryStore.verificationAuditLog || [];

    if (filters.userId) {
      entries = entries.filter(
        (e: VerificationAuditEntry) => e.userId === filters.userId,
      );
    }
    if (filters.action) {
      entries = entries.filter(
        (e: VerificationAuditEntry) => e.action === filters.action,
      );
    }
    if (filters.from) {
      const fromDate = new Date(filters.from);
      entries = entries.filter(
        (e: VerificationAuditEntry) => new Date(e.timestamp) >= fromDate,
      );
    }
    if (filters.to) {
      const toDate = new Date(filters.to);
      entries = entries.filter(
        (e: VerificationAuditEntry) => new Date(e.timestamp) <= toDate,
      );
    }

    entries.sort((a: VerificationAuditEntry, b: VerificationAuditEntry) => {
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    });

    const total = entries.length;
    let paginated = entries;
    if (filters.offset) {
      paginated = paginated.slice(filters.offset);
    }
    if (filters.limit) {
      paginated = paginated.slice(0, filters.limit);
    }

    const enrichedEntries = [];
    for (const entry of paginated) {
      const user = inMemoryStore.users?.find(
        (u: any) => Number(u.id) === Number(entry.userId),
      );
      const performedByUser = inMemoryStore.users?.find(
        (u: any) => Number(u.id) === Number(entry.performedBy),
      );
      const userName =
        user?.name ||
        (user?.firstName && user?.lastName
          ? `${user.firstName} ${user.lastName}`.trim()
          : null) ||
        user?.email ||
        `User #${entry.userId}`;
      enrichedEntries.push({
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
        userName: userName,
        userEmail: user?.email || "",
        userPhone: user?.phone || "",
      });
    }

    return { entries: enrichedEntries, total };
  }

  async getPendingSupervisors(): Promise<any[]> {
    return this.verificationsService.getPendingSupervisors();
  }

  async approveSupervisor(userId: number, performedBy: number): Promise<any> {
    this.logAudit({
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
    this.logAudit({
      verificationId: 0,
      userId,
      action: "SUPERVISOR_REJECTED",
      performedBy,
      details: rejectionReason,
    });
    return this.verificationsService.rejectSupervisor(userId, rejectionReason);
  }

  private logAudit(
    entry: Omit<VerificationAuditEntry, "id" | "timestamp">,
  ): void {
    if (!inMemoryStore.verificationAuditLog) {
      inMemoryStore.verificationAuditLog = [];
    }
    inMemoryStore.verificationAuditLog.push({
      id: inMemoryStore.verificationAuditLog.length + 1,
      timestamp: new Date(),
      ...entry,
    });
  }
}
