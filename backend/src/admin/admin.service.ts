import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { UserRole } from "../common/enums/role.enum";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { AuditLogEntry } from "./admin.entity";
import * as bcrypt from "bcryptjs";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class AdminService {
  constructor(private readonly broadcastGateway: BroadcastGateway) {}
  private getAdminAccounts() {
    const adminRoles = [
      UserRole.SUPERUSER,
      UserRole.TECHNICAL_ADMIN,
      UserRole.SUPERVISOR_VERIFICATION_ADMIN,
      UserRole.OPERATIONS_ADMIN,
      UserRole.ADMIN,
      UserRole.ADMIN1,
      UserRole.ADMIN2,
      UserRole.ADMIN3,
    ];
    return inMemoryStore.users.filter((u: any) =>
      adminRoles.includes(u.role as UserRole),
    );
  }

  private getAuditLogsStore() {
    if (!inMemoryStore.adminAuditLogs) {
      inMemoryStore.adminAuditLogs = [];
    }
    return inMemoryStore.adminAuditLogs;
  }

  async getAccounts(requesterRole: UserRole): Promise<any[]> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view admin accounts");
    }
    return this.getAdminAccounts().map((u: any) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      status: u.status === "active" ? "active" : "disabled",
      createdAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
    }));
  }

  async createAccount(
    data: {
      email: string;
      password: string;
      name: string;
      role: UserRole;
      status?: string;
    },
    createdBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can create admin accounts");
    }

    const allowedRoles = [
      UserRole.TECHNICAL_ADMIN,
      UserRole.SUPERVISOR_VERIFICATION_ADMIN,
      UserRole.OPERATIONS_ADMIN,
      UserRole.ADMIN,
      UserRole.ADMIN1,
      UserRole.ADMIN2,
      UserRole.ADMIN3,
    ];
    if (!allowedRoles.includes(data.role)) {
      throw new BadRequestException(
        "Can only create these admin roles: TechnicalAdmin, SupervisorVerificationAdmin, OperationsAdmin, Admin, Admin1, Admin2, Admin3",
      );
    }

    const existing = inMemoryStore.users.find(
      (u: any) => u.email?.toLowerCase() === data.email.toLowerCase(),
    );
    if (existing) {
      throw new BadRequestException("Email already exists");
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const newUser = {
      id: getNextId("users"),
      email: data.email,
      password: hashedPassword,
      name: data.name,
      role: data.role,
      status: data.status || "active",
      createdAt: new Date(),
      createdBy,
    };

    inMemoryStore.users.push(newUser);
    await saveStore();

    await this.logAudit({
      actorId: createdBy,
      actorRole: requesterRole,
      action: "ADMIN_CREATED",
      targetType: "AdminAccount",
      targetId: newUser.id.toString(),
      result: "SUCCESS",
      metadata: { role: data.role, email: data.email },
    });

    return {
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role,
      status: newUser.status,
      createdAt: newUser.createdAt,
    };
  }

  async updateAccount(
    adminId: number,
    data: {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      status?: string;
    },
    updatedBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can update admin accounts");
    }

    const admin = inMemoryStore.users.find((u: any) => u.id === adminId);
    if (!admin) {
      throw new NotFoundException("Admin account not found");
    }

    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot update Superuser account");
    }

    if (data.email && data.email !== admin.email) {
      const existing = inMemoryStore.users.find(
        (u: any) =>
          u.email?.toLowerCase() === data.email.toLowerCase() &&
          u.id !== adminId,
      );
      if (existing) {
        throw new BadRequestException("Email already exists");
      }
    }

    if (data.role && data.role !== admin.role) {
      const allowedRoles = [
        UserRole.TECHNICAL_ADMIN,
        UserRole.SUPERVISOR_VERIFICATION_ADMIN,
        UserRole.OPERATIONS_ADMIN,
        UserRole.ADMIN,
        UserRole.ADMIN1,
        UserRole.ADMIN2,
        UserRole.ADMIN3,
      ];
      if (!allowedRoles.includes(data.role)) {
        throw new BadRequestException("Invalid admin role");
      }
    }

    if (data.name) admin.name = data.name;
    if (data.email) admin.email = data.email;
    if (data.password) admin.password = await bcrypt.hash(data.password, 10);
    if (data.role) admin.role = data.role;
    if (data.status) admin.status = data.status;
    admin.updatedAt = new Date();
    await saveStore();

    await this.logAudit({
      actorId: updatedBy,
      actorRole: requesterRole,
      action: "ADMIN_UPDATED",
      targetType: "AdminAccount",
      targetId: adminId.toString(),
      result: "SUCCESS",
      metadata: { changes: Object.keys(data) },
    });

    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      status: admin.status,
    };
  }

  async updateRole(
    adminId: number,
    newRole: UserRole,
    updatedBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can change admin roles");
    }

    const admin = inMemoryStore.users.find((u: any) => u.id === adminId);
    if (!admin) {
      throw new NotFoundException("Admin account not found");
    }

    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot change Superuser role");
    }

    const oldRole = admin.role;
    admin.role = newRole;
    admin.updatedAt = new Date();
    await saveStore();

    await this.logAudit({
      actorId: updatedBy,
      actorRole: requesterRole,
      action: "ADMIN_ROLE_CHANGED",
      targetType: "AdminAccount",
      targetId: adminId.toString(),
      result: "SUCCESS",
      metadata: { oldRole, newRole },
    });

    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      status: admin.status,
    };
  }

  async updateStatus(
    adminId: number,
    status: "active" | "disabled",
    updatedBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException(
        "Only Superuser can enable/disable admin accounts",
      );
    }

    const admin = inMemoryStore.users.find((u: any) => u.id === adminId);
    if (!admin) {
      throw new NotFoundException("Admin account not found");
    }

    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot disable Superuser account");
    }

    admin.status = status;
    admin.updatedAt = new Date();
    await saveStore();

    await this.logAudit({
      actorId: updatedBy,
      actorRole: requesterRole,
      action: status === "disabled" ? "ADMIN_DISABLED" : "ADMIN_ENABLED",
      targetType: "AdminAccount",
      targetId: adminId.toString(),
      result: "SUCCESS",
    });

    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      status: admin.status,
    };
  }

  async deleteAccount(
    adminId: number,
    deletedBy: number,
    requesterRole: UserRole,
  ): Promise<{ success: boolean }> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can delete admin accounts");
    }

    const admin = inMemoryStore.users.find((u: any) => u.id === adminId);
    if (!admin) {
      throw new NotFoundException("Admin account not found");
    }

    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot delete Superuser account");
    }

    const index = inMemoryStore.users.findIndex((u: any) => u.id === adminId);
    inMemoryStore.users.splice(index, 1);
    await saveStore();

    await this.logAudit({
      actorId: deletedBy,
      actorRole: requesterRole,
      action: "ADMIN_DELETED",
      targetType: "AdminAccount",
      targetId: adminId.toString(),
      result: "SUCCESS",
    });

    return { success: true };
  }

  async getAuditLogs(
    filters: {
      actorId?: number;
      action?: string;
      from?: string;
      to?: string;
      limit?: number;
      offset?: number;
    },
    requesterRole: UserRole,
  ): Promise<{ logs: AuditLogEntry[]; total: number }> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view audit logs");
    }

    let logs = this.getAuditLogsStore();

    if (filters.actorId) {
      logs = logs.filter((l: AuditLogEntry) => l.actorId === filters.actorId);
    }
    if (filters.action) {
      logs = logs.filter((l: AuditLogEntry) => l.action === filters.action);
    }
    if (filters.from) {
      logs = logs.filter(
        (l: AuditLogEntry) => new Date(l.timestamp) >= new Date(filters.from!),
      );
    }
    if (filters.to) {
      logs = logs.filter(
        (l: AuditLogEntry) => new Date(l.timestamp) <= new Date(filters.to!),
      );
    }

    logs.sort(
      (a: AuditLogEntry, b: AuditLogEntry) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    const total = logs.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 50;

    const enrichedLogs = logs
      .slice(offset, offset + limit)
      .map((l: AuditLogEntry) => {
        if (l.actorEmail || !l.actorId) {
          return l;
        }
        const actor = inMemoryStore.users.find((u: any) => u.id === l.actorId);
        return actor ? { ...l, actorEmail: actor.email } : l;
      });

    return {
      logs: enrichedLogs,
      total,
    };
  }

  async logAudit(
    entry: Omit<AuditLogEntry, "id" | "timestamp">,
  ): Promise<void> {
    const logs = this.getAuditLogsStore();
    const newLog: AuditLogEntry = {
      ...entry,
      id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString(),
    } as AuditLogEntry;
    logs.push(newLog);

    if (logs.length > 10000) {
      logs.splice(0, logs.length - 10000);
    }

    try {
      await saveStore();
      this.broadcastGateway.broadcastAuditLogChange("created", newLog);
    } catch {
      // Audit logging should not fail the main operation
    }
  }

  async getOverviewStats(requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view overview stats");
    }

    const allUsers = inMemoryStore.users || [];
    const usersByRole: Record<string, number> = {};
    const adminRoles = [
      UserRole.SUPERUSER,
      UserRole.TECHNICAL_ADMIN,
      UserRole.SUPERVISOR_VERIFICATION_ADMIN,
      UserRole.OPERATIONS_ADMIN,
      UserRole.ADMIN,
      UserRole.ADMIN1,
      UserRole.ADMIN2,
      UserRole.ADMIN3,
    ];

    for (const user of allUsers) {
      const role = user.role as string;
      usersByRole[role] = (usersByRole[role] || 0) + 1;
    }

    const activeFarms = (inMemoryStore.farmers || []).filter(
      (f: any) => f.status === "active",
    ).length;
    const totalFarms = (inMemoryStore.farmers || []).length;

    const pendingVerifications = (
      inMemoryStore.supervisorVerifications || []
    ).filter((v: any) => v.status === "pending").length;

    const openIssues = (inMemoryStore.issues || []).filter(
      (i: any) => i.status === "open",
    ).length;

    const escalations = (inMemoryStore.escalations || []).filter(
      (e: any) => !e.resolvedAt,
    ).length;

    const allPayments = inMemoryStore.payments || [];
    const completedPayments = allPayments.filter(
      (p: any) => p.status === "paid",
    );
    const totalGrossRevenue = completedPayments.reduce(
      (sum: number, p: any) => sum + Number(p.grossAmount || p.amount || 0),
      0,
    );
    const totalOrgShare = Math.round(totalGrossRevenue * 0.1 * 100) / 100;
    const totalSupervisorShare =
      Math.round((totalGrossRevenue - totalOrgShare) * 100) / 100;

    return {
      usersByRole,
      totalUsers: allUsers.length,
      activeFarms,
      totalFarms,
      pendingVerifications,
      openIssues,
      openEscalations: escalations,
      financials: {
        totalGrossRevenue,
        totalOrgShare,
        totalSupervisorShare,
        totalPaymentsCount: allPayments.length,
        completedPaymentsCount: completedPayments.length,
      },
      systemHealth: {
        totalCrops: (inMemoryStore.crops || []).length,
        totalTasks: (inMemoryStore.tasks || []).length,
        totalResources: (inMemoryStore.resources || []).length,
        totalInspections: (inMemoryStore.inspections || []).length,
        totalPayments: allPayments.length,
        technicalErrors: (inMemoryStore.technicalErrors || []).filter(
          (e: any) => e.status === "open",
        ).length,
      },
    };
  }

  async getTransactions(requesterRole: UserRole): Promise<any> {
    if (
      requesterRole !== UserRole.SUPERUSER &&
      requesterRole !== UserRole.ADMIN
    ) {
      throw new ForbiddenException("Only Super Admin can view transactions");
    }

    const payments = inMemoryStore.payments || [];
    return payments
      .map((p: any) => {
        const gross = Number(p.grossAmount || p.amount || 0);
        const orgShare =
          p.organizationAmount !== undefined
            ? Number(p.organizationAmount)
            : Math.round(gross * 0.1 * 100) / 100;
        const supShare =
          p.supervisorAmount !== undefined
            ? Number(p.supervisorAmount)
            : Math.round((gross - orgShare) * 100) / 100;

        const farmer = (inMemoryStore.users || []).find(
          (u: any) => Number(u.id) === Number(p.farmerId),
        );
        const supervisor = (inMemoryStore.users || []).find(
          (u: any) => Number(u.id) === Number(p.supervisorId),
        );

        return {
          id: p.id,
          farmerId: p.farmerId,
          farmerName: farmer?.name || `Farmer #${p.farmerId}`,
          farmerEmail: farmer?.email || null,
          farmerPhone: farmer?.phone || null,
          supervisorId: p.supervisorId,
          supervisorName: supervisor?.name || `Supervisor #${p.supervisorId}`,
          supervisorEmail: supervisor?.email || null,
          supervisorPhone: supervisor?.phone || null,
          planId: p.planId,
          planCode: p.planCode,
          planTitle: p.planTitle || "Supervision Plan",
          amount: gross,
          grossAmount: gross,
          organizationAmount: orgShare,
          supervisorAmount: supShare,
          organizationDeduction: orgShare,
          currency: p.currency || "INR",
          status: p.status || "pending",
          txnId: p.txnId,
          createdAt: p.createdAt,
          paidAt: p.paidAt,
        };
      })
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  async getTransactionById(
    id: string | number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (
      requesterRole !== UserRole.SUPERUSER &&
      requesterRole !== UserRole.ADMIN
    ) {
      throw new ForbiddenException(
        "Only Super Admin can view transaction details",
      );
    }

    const payments = inMemoryStore.payments || [];
    const p = payments.find(
      (item: any) =>
        String(item.id) === String(id) ||
        String(item.txnId).toLowerCase() === String(id).toLowerCase(),
    );
    if (!p) {
      throw new NotFoundException(`Transaction ${id} not found`);
    }

    const gross = Number(p.grossAmount || p.amount || 0);
    const orgShare =
      p.organizationAmount !== undefined
        ? Number(p.organizationAmount)
        : Math.round(gross * 0.1 * 100) / 100;
    const supShare =
      p.supervisorAmount !== undefined
        ? Number(p.supervisorAmount)
        : Math.round((gross - orgShare) * 100) / 100;

    const farmer = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(p.farmerId),
    );
    const supervisor = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(p.supervisorId),
    );

    return {
      id: p.id,
      farmerId: p.farmerId,
      farmerName: farmer?.name || `Farmer #${p.farmerId}`,
      farmerEmail: farmer?.email || null,
      farmerPhone: farmer?.phone || null,
      supervisorId: p.supervisorId,
      supervisorName: supervisor?.name || `Supervisor #${p.supervisorId}`,
      supervisorEmail: supervisor?.email || null,
      supervisorPhone: supervisor?.phone || null,
      planId: p.planId,
      planCode: p.planCode,
      planTitle: p.planTitle || "Supervision Plan",
      amount: gross,
      grossAmount: gross,
      organizationAmount: orgShare,
      supervisorAmount: supShare,
      organizationDeduction: orgShare,
      currency: p.currency || "INR",
      status: p.status || "pending",
      txnId: p.txnId,
      createdAt: p.createdAt,
      paidAt: p.paidAt,
    };
  }

  async getEscalations(requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view escalations");
    }

    if (!inMemoryStore.escalations) {
      inMemoryStore.escalations = [];
    }
    await this.syncEscalations();

    const escalations = (inMemoryStore.escalations as any[]).map((e) => ({
      id: e.id,
      type: e.type,
      priority: e.priority,
      description: e.description,
      status: e.resolvedAt ? "resolved" : "open",
      createdBy: e.createdBy,
      createdAt: e.createdAt,
      resolvedAt: e.resolvedAt,
      resolution: e.resolution,
      resolvedBy: e.resolvedBy,
      source: e.source,
    }));

    escalations.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return { escalations, total: escalations.length };
  }

  /**
   * Escalations are raised automatically from live system state, so the
   * Super Admin sees what currently needs attention:
   *  - open CRITICAL/HIGH operational incidents
   *  - open CRITICAL operational alerts
   *  - unresolved critical system errors
   *  - supervisor verifications waiting longer than 24 hours
   * Each source has a stable signature: an open escalation is auto-resolved
   * when its source clears, and one the Super Admin resolved is not re-raised.
   */
  private async syncEscalations(): Promise<void> {
    const list: any[] = inMemoryStore.escalations;
    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    const signals: Array<{
      signature: string;
      type: string;
      priority: string;
      description: string;
      since?: string;
    }> = [];

    for (const i of (inMemoryStore.incidents || []) as any[]) {
      if (!["OPEN", "INVESTIGATING"].includes(i.status)) continue;
      if (!["CRITICAL", "HIGH"].includes(i.severity)) continue;
      signals.push({
        signature: `incident:${i.id}`,
        type: "Operational Incident",
        priority: i.severity === "CRITICAL" ? "critical" : "high",
        description: `${i.incidentId}: ${i.title} (${i.status.toLowerCase()}${i.owner ? `, owner ${i.owner}` : ", unassigned"})`,
        since: i.createdAt,
      });
    }

    for (const a of (inMemoryStore.alerts || []) as any[]) {
      if (a.status !== "OPEN" || a.severity !== "CRITICAL") continue;
      signals.push({
        signature: `alert:${a.id}`,
        type: "Critical Alert",
        priority: "critical",
        description: `${a.alertId}: ${a.title} (${a.occurrenceCount || 1} occurrences)`,
        since: a.firstSeenAt || a.createdAt,
      });
    }

    const openCritical = ((inMemoryStore.systemErrors || []) as any[]).filter(
      (e) =>
        e.severity === "Critical" &&
        e.status !== "Resolved" &&
        e.status !== "Closed",
    );
    if (openCritical.length > 0) {
      const modules = Array.from(new Set(openCritical.map((e) => e.module)));
      signals.push({
        signature: "errors:critical",
        type: "System Errors",
        priority: "high",
        description: `${openCritical.length} unresolved critical server errors in ${modules.join(", ")}`,
      });
    }

    for (const v of (inMemoryStore.supervisorVerifications || []) as any[]) {
      if (v.status !== "PENDING_VERIFICATION") continue;
      const waited = now - new Date(v.createdAt).getTime();
      if (!(waited > DAY)) continue;
      const user = ((inMemoryStore.users || []) as any[]).find(
        (u) => Number(u.id) === Number(v.userId),
      );
      const days = Math.floor(waited / DAY);
      signals.push({
        signature: `verification:${v.id}`,
        type: "Supervisor Verification",
        priority: days >= 3 ? "high" : "medium",
        description: `${user?.name || user?.email || `User #${v.userId}`} has waited ${days} day${days === 1 ? "" : "s"} for supervisor verification`,
        since: v.createdAt,
      });
    }

    let changed = false;
    const active = new Set(signals.map((s) => s.signature));

    for (const sig of signals) {
      const existing = list.find((e) => e.signature === sig.signature);
      if (!existing) {
        list.push({
          id: getNextId("escalations" as any),
          signature: sig.signature,
          source: sig.signature.split(":")[0],
          type: sig.type,
          priority: sig.priority,
          description: sig.description,
          createdBy: "System",
          createdAt: sig.since || new Date().toISOString(),
        });
        changed = true;
      } else if (!existing.resolvedAt) {
        // Keep open escalations current (counts, status, owner change).
        if (
          existing.description !== sig.description ||
          existing.priority !== sig.priority
        ) {
          existing.description = sig.description;
          existing.priority = sig.priority;
          changed = true;
        }
      }
    }

    for (const e of list) {
      if (e.signature && !e.resolvedAt && !active.has(e.signature)) {
        e.resolvedAt = new Date().toISOString();
        e.resolution = "Auto-resolved: the underlying issue is no longer open";
        e.resolvedBy = null;
        changed = true;
      }
    }

    if (changed) await saveStore();
  }

  async resolveEscalation(
    escalationId: number,
    resolution: string,
    resolvedBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can resolve escalations");
    }

    if (!inMemoryStore.escalations) {
      inMemoryStore.escalations = [];
    }

    const escalation = inMemoryStore.escalations.find(
      (e: any) => e.id === escalationId,
    );
    if (!escalation) {
      throw new NotFoundException("Escalation not found");
    }

    escalation.resolvedAt = new Date().toISOString();
    escalation.resolution = resolution;
    escalation.resolvedBy = resolvedBy;

    await saveStore();

    await this.logAudit({
      actorId: resolvedBy,
      actorRole: requesterRole,
      action: "ESCALATION_RESOLVED",
      targetType: "Escalation",
      targetId: escalationId.toString(),
      result: "SUCCESS",
      metadata: { resolution },
    });

    return {
      id: escalation.id,
      status: "resolved",
      resolvedAt: escalation.resolvedAt,
      resolution: escalation.resolution,
    };
  }

  async getSystemReport(
    filters: { dateFrom?: string; dateTo?: string },
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view system reports");
    }

    const dateFrom = filters.dateFrom
      ? new Date(filters.dateFrom)
      : new Date(0);
    const dateTo = filters.dateTo ? new Date(filters.dateTo) : new Date();

    const users = (inMemoryStore.users || []).filter((u: any) => {
      const createdAt = new Date(u.createdAt);
      return createdAt >= dateFrom && createdAt <= dateTo;
    });

    const payments = (inMemoryStore.payments || []).filter((p: any) => {
      const paymentDate = new Date(p.paymentDate || p.createdAt);
      return paymentDate >= dateFrom && paymentDate <= dateTo;
    });

    const tasks = (inMemoryStore.tasks || []).filter((t: any) => {
      const createdAt = new Date(t.createdAt);
      return createdAt >= dateFrom && createdAt <= dateTo;
    });

    const issues = (inMemoryStore.issues || []).filter((i: any) => {
      const createdAt = new Date(i.createdAt);
      return createdAt >= dateFrom && createdAt <= dateTo;
    });

    const totalPaymentAmount = payments.reduce(
      (sum: number, p: any) => sum + (p.amount || 0),
      0,
    );

    return {
      period: {
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
      },
      usersRegistered: users.length,
      paymentsProcessed: payments.length,
      totalPaymentAmount,
      tasksCreated: tasks.length,
      issuesReported: issues.length,
      breakdowns: {
        usersByRole: users.reduce((acc: Record<string, number>, u: any) => {
          acc[u.role] = (acc[u.role] || 0) + 1;
          return acc;
        }, {}),
        paymentsByStatus: payments.reduce(
          (acc: Record<string, number>, p: any) => {
            acc[p.status || "completed"] =
              (acc[p.status || "completed"] || 0) + 1;
            return acc;
          },
          {},
        ),
      },
    };
  }

  async searchUsers(
    filters: {
      query?: string;
      role?: string;
      status?: string;
      verified?: boolean;
      limit?: number;
      offset?: number;
    },
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can search users");
    }

    let users = inMemoryStore.users || [];

    if (filters.query) {
      const q = filters.query.toLowerCase();
      users = users.filter(
        (u: any) =>
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q),
      );
    }

    if (filters.role) {
      users = users.filter((u: any) => u.role === filters.role);
    }

    if (filters.status) {
      users = users.filter((u: any) => u.status === filters.status);
    }

    if (filters.verified !== undefined) {
      users = users.filter((u: any) =>
        filters.verified
          ? u.verifiedAt || u.isVerified
          : !u.verifiedAt && !u.isVerified,
      );
    }

    const total = users.length;
    const offset = filters.offset || 0;
    const limit = filters.limit || 50;

    const paginatedUsers = users
      .slice(offset, offset + limit)
      .map((u: any) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        verified: !!(u.verifiedAt || u.isVerified),
        createdAt: u.createdAt,
      }));

    return { users: paginatedUsers, total, offset, limit };
  }

  async exportUsers(requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can export users");
    }

    const users = inMemoryStore.users || [];
    const csvHeaders = [
      "ID",
      "Name",
      "Email",
      "Role",
      "Status",
      "Verified",
      "Created At",
    ];
    const csvRows = users.map((u: any) => [
      u.id,
      u.name,
      u.email,
      u.role,
      u.status || "active",
      !!(u.verifiedAt || u.isVerified) ? "Yes" : "No",
      u.createdAt,
    ]);

    const csvContent = [
      csvHeaders.join(","),
      ...csvRows.map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
      ),
    ].join("\n");

    return {
      filename: `users_export_${new Date().toISOString().split("T")[0]}.csv`,
      content: csvContent,
      mimeType: "text/csv",
      total: users.length,
    };
  }
}
