import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { UserRole } from "../common/enums/role.enum";
import { AuditLogEntry } from "./admin.entity";
import * as bcrypt from "bcryptjs";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { User } from "../users/entities/user.entity";
import { AdminAuditLog } from "./entities/admin-audit-log.entity";
import { Escalation } from "./entities/escalation.entity";
import { Farmer } from "../farmers/entities/farmer.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { Issue } from "../issues/entities/issue.entity";
import { Payment } from "../payments/entities/payment.entity";
import { Crop } from "../crops/entities/crop.entity";
import { Task } from "../tasks/entities/task.entity";
import { Resource } from "../resources/entities/resource.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { TechnicalError } from "../technical-errors/entities/technical-error.entity";
import { OperationalIncident } from "../operations/entities/operational-incident.entity";
import { OperationalAlert } from "../operations/entities/operational-alert.entity";
import { SystemError } from "../operations/entities/system-error.entity";
import { nextSessionVersion } from "../auth/session-version";

const ADMIN_ROLES = [
  UserRole.SUPERUSER,
  UserRole.TECHNICAL_ADMIN,
  UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  UserRole.OPERATIONS_ADMIN,
  UserRole.ADMIN,
  UserRole.ADMIN1,
  UserRole.ADMIN2,
  UserRole.ADMIN3,
];

const CREATABLE_ADMIN_ROLES = [
  UserRole.TECHNICAL_ADMIN,
  UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  UserRole.OPERATIONS_ADMIN,
  UserRole.ADMIN,
  UserRole.ADMIN1,
  UserRole.ADMIN2,
  UserRole.ADMIN3,
];

@Injectable()
export class AdminService {
  constructor(
    private readonly broadcastGateway: BroadcastGateway,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(AdminAuditLog)
    private readonly auditLogs: Repository<AdminAuditLog>,
    @InjectRepository(Escalation)
    private readonly escalations: Repository<Escalation>,
    @InjectRepository(Farmer)
    private readonly farmers: Repository<Farmer>,
    @InjectRepository(SupervisorVerification)
    private readonly verifications: Repository<SupervisorVerification>,
    @InjectRepository(Issue)
    private readonly issues: Repository<Issue>,
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
    @InjectRepository(Crop)
    private readonly crops: Repository<Crop>,
    @InjectRepository(Task)
    private readonly tasks: Repository<Task>,
    @InjectRepository(Resource)
    private readonly resources: Repository<Resource>,
    @InjectRepository(Inspection)
    private readonly inspections: Repository<Inspection>,
    @InjectRepository(TechnicalError)
    private readonly technicalErrors: Repository<TechnicalError>,
    @InjectRepository(OperationalIncident)
    private readonly incidents: Repository<OperationalIncident>,
    @InjectRepository(OperationalAlert)
    private readonly alerts: Repository<OperationalAlert>,
    @InjectRepository(SystemError)
    private readonly systemErrors: Repository<SystemError>,
  ) {}

  private async getAdminAccounts(): Promise<User[]> {
    return this.users.find({
      where: { role: In(ADMIN_ROLES) },
      order: { id: "ASC" },
    });
  }

  async getAccounts(requesterRole: UserRole): Promise<any[]> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view admin accounts");
    }
    const accounts = await this.getAdminAccounts();
    return accounts.map((u: any) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      status: u.status === "active" ? "active" : "disabled",
      createdAt: u.createdAt,
      lastLoginAt: (u as any).lastLoginAt,
    }));
  }

  async createAccount(
    data: { email: string; password: string; name: string; role: UserRole; status?: string },
    createdBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can create admin accounts");
    }
    if (!CREATABLE_ADMIN_ROLES.includes(data.role)) {
      throw new BadRequestException(
        "Can only create these admin roles: TechnicalAdmin, SupervisorVerificationAdmin, OperationsAdmin, Admin, Admin1, Admin2, Admin3",
      );
    }
    const existing = await this.users
      .createQueryBuilder("u")
      .where("lower(u.email) = lower(:email)", { email: data.email })
      .getOne();
    if (existing) throw new BadRequestException("Email already exists");

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const name = data.name || data.email;
    const newUser = this.users.create({
      email: data.email,
      password: hashedPassword,
      name,
      firstName: name.split(" ")[0] || name,
      role: data.role,
      status: data.status || "active",
      createdBy,
    } as any) as unknown as User;
    const saved = await this.users.save(newUser);

    await this.logAudit({
      actorId: createdBy,
      actorRole: requesterRole,
      action: "ADMIN_CREATED",
      targetType: "AdminAccount",
      targetId: saved.id.toString(),
      result: "SUCCESS",
      metadata: { role: data.role, email: data.email },
    });

    return {
      id: saved.id,
      email: saved.email,
      name: saved.name,
      role: saved.role,
      status: saved.status,
      createdAt: saved.createdAt,
    };
  }

  async updateAccount(
    adminId: number,
    data: { name?: string; email?: string; password?: string; role?: UserRole; status?: string },
    updatedBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can update admin accounts");
    }
    const admin = await this.users.findOne({ where: { id: adminId } });
    if (!admin) throw new NotFoundException("Admin account not found");
    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot update Superuser account");
    }

    if (data.email && data.email !== admin.email) {
      const existing = await this.users
        .createQueryBuilder("u")
        .where("lower(u.email) = lower(:email) AND u.id <> :id", {
          email: data.email,
          id: adminId,
        })
        .getOne();
      if (existing) throw new BadRequestException("Email already exists");
    }
    if (data.role && data.role !== admin.role && !CREATABLE_ADMIN_ROLES.includes(data.role)) {
      throw new BadRequestException("Invalid admin role");
    }

    if (data.name) admin.name = data.name;
    if (data.email) admin.email = data.email;
    if (data.password) {
      admin.password = await bcrypt.hash(data.password, 10);
      admin.tokenVersion = nextSessionVersion(admin.tokenVersion);
    }
    if (data.role) admin.role = data.role;
    if (data.status) admin.status = data.status;
    const saved = await this.users.save(admin);
    if (data.password) this.broadcastGateway.endSessions(adminId);

    await this.logAudit({
      actorId: updatedBy,
      actorRole: requesterRole,
      action: "ADMIN_UPDATED",
      targetType: "AdminAccount",
      targetId: adminId.toString(),
      result: "SUCCESS",
      metadata: { changes: Object.keys(data) },
    });

    return { id: saved.id, email: saved.email, name: saved.name, role: saved.role, status: saved.status };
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
    const admin = await this.users.findOne({ where: { id: adminId } });
    if (!admin) throw new NotFoundException("Admin account not found");
    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot change Superuser role");
    }
    const oldRole = admin.role;
    admin.role = newRole;
    const saved = await this.users.save(admin);

    await this.logAudit({
      actorId: updatedBy,
      actorRole: requesterRole,
      action: "ADMIN_ROLE_CHANGED",
      targetType: "AdminAccount",
      targetId: adminId.toString(),
      result: "SUCCESS",
      metadata: { oldRole, newRole },
    });

    return { id: saved.id, email: saved.email, name: saved.name, role: saved.role, status: saved.status };
  }

  async updateStatus(
    adminId: number,
    status: "active" | "disabled",
    updatedBy: number,
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can enable/disable admin accounts");
    }
    const admin = await this.users.findOne({ where: { id: adminId } });
    if (!admin) throw new NotFoundException("Admin account not found");
    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot disable Superuser account");
    }
    admin.status = status;
    const saved = await this.users.save(admin);

    await this.logAudit({
      actorId: updatedBy,
      actorRole: requesterRole,
      action: status === "disabled" ? "ADMIN_DISABLED" : "ADMIN_ENABLED",
      targetType: "AdminAccount",
      targetId: adminId.toString(),
      result: "SUCCESS",
    });

    return { id: saved.id, email: saved.email, name: saved.name, role: saved.role, status: saved.status };
  }

  async deleteAccount(
    adminId: number,
    deletedBy: number,
    requesterRole: UserRole,
  ): Promise<{ success: boolean }> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can delete admin accounts");
    }
    const admin = await this.users.findOne({ where: { id: adminId } });
    if (!admin) throw new NotFoundException("Admin account not found");
    if (admin.role === UserRole.SUPERUSER) {
      throw new BadRequestException("Cannot delete Superuser account");
    }
    await this.users.delete({ id: adminId });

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
    filters: { actorId?: number; action?: string; from?: string; to?: string; limit?: number; offset?: number },
    requesterRole: UserRole,
  ): Promise<{ logs: AuditLogEntry[]; total: number }> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view audit logs");
    }
    const qb = this.auditLogs.createQueryBuilder("l");
    if (filters.actorId) qb.andWhere("l.actor_id = :actorId", { actorId: filters.actorId });
    if (filters.action) qb.andWhere("l.action = :action", { action: filters.action });
    if (filters.from) qb.andWhere("l.timestamp >= :from", { from: new Date(filters.from) });
    if (filters.to) qb.andWhere("l.timestamp <= :to", { to: new Date(filters.to) });

    const total = await qb.getCount();
    const logs = await qb
      .orderBy("l.timestamp", "DESC")
      .skip(filters.offset || 0)
      .take(filters.limit || 50)
      .getMany();

    const actorIds = [...new Set(logs.map((l) => Number(l.actorId)).filter(Boolean))];
    const actors = actorIds.length
      ? await this.users.find({ where: { id: In(actorIds) } })
      : [];
    const byId = new Map(actors.map((a) => [Number(a.id), a]));

    return {
      logs: logs.map((l) => ({
        ...l,
        actorEmail:
          l.actorEmail || (byId.get(Number(l.actorId)) as any)?.email || undefined,
      })) as any,
      total,
    };
  }

  async logAudit(entry: Omit<AuditLogEntry, "id" | "timestamp">): Promise<void> {
    try {
      const record = this.auditLogs.create({
        ...entry,
        id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
        timestamp: new Date(),
      } as any);
      const saved = await this.auditLogs.save(record);
      this.broadcastGateway.broadcastAuditLogChange("created", saved as any);
    } catch {
      // Audit logging should not fail the main operation.
    }
  }

  async getOverviewStats(requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view overview stats");
    }
    const [
      allUsers,
      totalFarms,
      activeFarms,
      pendingVerifications,
      openIssues,
      openEscalations,
      allPayments,
      totalCrops,
      totalTasks,
      totalResources,
      totalInspections,
      openTechnicalErrors,
    ] = await Promise.all([
      this.users.find(),
      this.users.count({ where: { role: "Farmer" as any } }),
      this.users.count({ where: { role: "Farmer" as any, status: "active" } }),
      this.verifications
        .createQueryBuilder("v")
        .where("v.status IN ('PENDING_VERIFICATION','pending')")
        .getCount(),
      this.issues.count({ where: { status: "open" as any } }),
      this.escalations
        .createQueryBuilder("e")
        .where("e.resolved_at IS NULL")
        .getCount(),
      this.payments.find(),
      this.crops.count(),
      this.tasks.count(),
      this.resources.count(),
      this.inspections.count(),
      this.technicalErrors
        .createQueryBuilder("e")
        .where("e.status IN ('open','OPEN')")
        .getCount(),
    ]);

    const usersByRole: Record<string, number> = {};
    for (const user of allUsers) {
      usersByRole[user.role] = (usersByRole[user.role] || 0) + 1;
    }

    const completedPayments = allPayments.filter((p) => p.status === "paid");
    const totalGrossRevenue = completedPayments.reduce(
      (sum, p) => sum + Number(p.grossAmount || p.amount || 0),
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
      openEscalations,
      financials: {
        totalGrossRevenue,
        totalOrgShare,
        totalSupervisorShare,
        totalPaymentsCount: allPayments.length,
        completedPaymentsCount: completedPayments.length,
      },
      systemHealth: {
        totalCrops,
        totalTasks,
        totalResources,
        totalInspections,
        totalPayments: allPayments.length,
        technicalErrors: openTechnicalErrors,
      },
    };
  }

  private async enrichPaymentRow(p: any) {
    const gross = Number(p.grossAmount || p.amount || 0);
    const orgShare =
      p.organizationAmount !== undefined
        ? Number(p.organizationAmount)
        : Math.round(gross * 0.1 * 100) / 100;
    const supShare =
      p.supervisorAmount !== undefined
        ? Number(p.supervisorAmount)
        : Math.round((gross - orgShare) * 100) / 100;
    const [farmer, supervisor] = await Promise.all([
      this.users.findOne({ where: { id: p.farmerId } }),
      this.users.findOne({ where: { id: p.supervisorId } }),
    ]);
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

  async getTransactions(requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER && requesterRole !== UserRole.ADMIN) {
      throw new ForbiddenException("Only Super Admin can view transactions");
    }
    const payments = await this.payments.find({ order: { createdAt: "DESC" } });
    return Promise.all(payments.map((p) => this.enrichPaymentRow(p)));
  }

  async getTransactionById(id: string | number, requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER && requesterRole !== UserRole.ADMIN) {
      throw new ForbiddenException("Only Super Admin can view transaction details");
    }
    const p = /^\d+$/.test(String(id))
      ? await this.payments.findOne({ where: { id: Number(id) } })
      : await this.payments.findOne({ where: { txnId: String(id) } });
    if (!p) throw new NotFoundException(`Transaction ${id} not found`);
    return this.enrichPaymentRow(p);
  }

  async getEscalations(requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can view escalations");
    }
    await this.syncEscalations();
    const rows = await this.escalations.find({ order: { createdAt: "DESC" } });
    const list = rows.map((e) => ({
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
    return { escalations: list, total: list.length };
  }

  private async syncEscalations(): Promise<void> {
    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    const signals: Array<{
      signature: string;
      type: string;
      priority: string;
      description: string;
      since?: Date;
    }> = [];

    const [incidents, alerts, errors, verifications, users, existing] =
      await Promise.all([
        this.incidents.find(),
        this.alerts.find(),
        this.systemErrors.find(),
        this.verifications.find(),
        this.users.find(),
        this.escalations.find(),
      ]);

    for (const i of incidents) {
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

    for (const a of alerts) {
      if (a.status !== "OPEN" || a.severity !== "CRITICAL") continue;
      signals.push({
        signature: `alert:${a.id}`,
        type: "Critical Alert",
        priority: "critical",
        description: `${a.alertId}: ${a.title} (${a.occurrenceCount || 1} occurrences)`,
        since: a.firstSeenAt || a.createdAt,
      });
    }

    const openCritical = errors.filter(
      (e) => e.severity === "Critical" && e.status !== "Resolved" && e.status !== "Closed",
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

    const userById = new Map(users.map((u) => [Number(u.id), u]));
    for (const v of verifications) {
      if (v.status !== "PENDING_VERIFICATION") continue;
      const waited = now - new Date(v.createdAt).getTime();
      if (!(waited > DAY)) continue;
      const user: any = userById.get(Number(v.userId));
      const days = Math.floor(waited / DAY);
      signals.push({
        signature: `verification:${v.id}`,
        type: "Supervisor Verification",
        priority: days >= 3 ? "high" : "medium",
        description: `${user?.name || user?.email || `User #${v.userId}`} has waited ${days} day${days === 1 ? "" : "s"} for supervisor verification`,
        since: v.createdAt,
      });
    }

    const active = new Set(signals.map((s) => s.signature));
    const bySignature = new Map(existing.map((e) => [e.signature, e]));

    for (const sig of signals) {
      const current = bySignature.get(sig.signature);
      if (!current) {
        await this.escalations.save(
          this.escalations.create({
            signature: sig.signature,
            source: sig.signature.split(":")[0],
            type: sig.type,
            priority: sig.priority,
            description: sig.description,
            createdBy: "System",
            createdAt: sig.since || new Date(),
          } as any),
        );
      } else if (!current.resolvedAt) {
        if (current.description !== sig.description || current.priority !== sig.priority) {
          current.description = sig.description;
          current.priority = sig.priority;
          await this.escalations.save(current);
        }
      }
    }

    for (const e of existing) {
      if (e.signature && !e.resolvedAt && !active.has(e.signature)) {
        e.resolvedAt = new Date();
        e.resolution = "Auto-resolved: the underlying issue is no longer open";
        e.resolvedBy = null;
        await this.escalations.save(e);
      }
    }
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
    const escalation = await this.escalations.findOne({ where: { id: escalationId } });
    if (!escalation) throw new NotFoundException("Escalation not found");

    escalation.resolvedAt = new Date();
    escalation.resolution = resolution;
    escalation.resolvedBy = resolvedBy;
    await this.escalations.save(escalation);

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
    const dateFrom = filters.dateFrom ? new Date(filters.dateFrom) : new Date(0);
    const dateTo = filters.dateTo ? new Date(filters.dateTo) : new Date();

    const [users, payments, tasks, issues] = await Promise.all([
      this.users
        .createQueryBuilder("u")
        .where("u.created_at BETWEEN :from AND :to", { from: dateFrom, to: dateTo })
        .getMany(),
      this.payments
        .createQueryBuilder("p")
        .where("COALESCE(p.paid_at, p.created_at) BETWEEN :from AND :to", {
          from: dateFrom,
          to: dateTo,
        })
        .getMany(),
      this.tasks
        .createQueryBuilder("t")
        .where("t.created_at BETWEEN :from AND :to", { from: dateFrom, to: dateTo })
        .getMany(),
      this.issues
        .createQueryBuilder("i")
        .where("i.created_at BETWEEN :from AND :to", { from: dateFrom, to: dateTo })
        .getMany(),
    ]);

    const totalPaymentAmount = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

    return {
      period: { dateFrom: dateFrom.toISOString(), dateTo: dateTo.toISOString() },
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
        paymentsByStatus: payments.reduce((acc: Record<string, number>, p: any) => {
          acc[p.status || "completed"] = (acc[p.status || "completed"] || 0) + 1;
          return acc;
        }, {}),
      },
    };
  }

  async searchUsers(
    filters: { query?: string; role?: string; status?: string; verified?: boolean; limit?: number; offset?: number },
    requesterRole: UserRole,
  ): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can search users");
    }
    const qb = this.users.createQueryBuilder("u");
    if (filters.query) {
      qb.andWhere("(u.name ILIKE :q OR u.email ILIKE :q OR u.phone ILIKE :q)", {
        q: `%${filters.query}%`,
      });
    }
    if (filters.role) qb.andWhere("u.role = :role", { role: filters.role });
    if (filters.status) qb.andWhere("u.status = :status", { status: filters.status });
    if (filters.verified !== undefined) {
      qb.andWhere("u.is_verified = :verified", { verified: filters.verified });
    }
    const total = await qb.getCount();
    const users = await qb
      .orderBy("u.id", "ASC")
      .skip(filters.offset || 0)
      .take(filters.limit || 50)
      .getMany();
    return {
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        verified: !!u.isVerified,
        createdAt: u.createdAt,
      })),
      total,
      offset: filters.offset || 0,
      limit: filters.limit || 50,
    };
  }

  async exportUsers(requesterRole: UserRole): Promise<any> {
    if (requesterRole !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only Superuser can export users");
    }
    const users = await this.users.find({ order: { id: "ASC" } });
    const csvHeaders = ["ID", "Name", "Email", "Role", "Status", "Verified", "Created At"];
    const csvRows = users.map((u) => [
      u.id,
      u.name,
      u.email,
      u.role,
      u.status || "active",
      u.isVerified ? "Yes" : "No",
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
