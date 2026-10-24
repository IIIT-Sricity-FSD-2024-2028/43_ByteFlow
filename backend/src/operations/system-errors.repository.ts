import { Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  SystemError,
  SystemErrorType,
  SystemErrorSeverity,
  SystemErrorStatus,
} from "./entities/system-error.entity";

@Injectable()
export class SystemErrorsRepository {
  constructor(
    @InjectRepository(SystemError)
    private readonly repository: Repository<SystemError>,
  ) {}

  private deriveSeverity(statusCode: number): SystemErrorSeverity {
    if (statusCode >= 500) return "Critical";
    if (statusCode === 401 || statusCode === 403) return "High";
    if (statusCode === 400 || statusCode === 404 || statusCode === 422)
      return "Medium";
    return "Low";
  }

  private deriveType(statusCode: number, endpoint: string): SystemErrorType {
    if (statusCode === 401 || statusCode === 403)
      return statusCode === 401
        ? "Authentication Error"
        : "Authorization Error";
    if (statusCode >= 500 && statusCode < 600) return "Backend Error";
    if (endpoint && endpoint.startsWith("/api")) return "API Error";
    return "Unknown/System Error";
  }

  private generateErrorId(): string {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timePart = now.getTime().toString(36).slice(-4).toUpperCase();
    return `ERR-${datePart}-${timePart}${randomBytes(3).toString("hex").toUpperCase()}`;
  }

  async findAll(filters?: {
    severity?: SystemErrorSeverity;
    status?: SystemErrorStatus;
    module?: string;
    search?: string;
  }): Promise<SystemError[]> {
    const qb = this.repository.createQueryBuilder("e");
    if (filters?.severity) qb.andWhere("e.severity = :severity", { severity: filters.severity });
    if (filters?.status) qb.andWhere("e.status = :status", { status: filters.status });
    if (filters?.module) qb.andWhere("e.module ILIKE :module", { module: `%${filters.module}%` });
    if (filters?.search) {
      qb.andWhere(
        "(e.error_id ILIKE :search OR e.title ILIKE :search OR e.message ILIKE :search)",
        { search: `%${filters.search}%` },
      );
    }
    return qb.orderBy("e.created_at", "DESC").getMany();
  }

  async findById(id: number): Promise<SystemError | null> {
    return this.repository.findOne({ where: { id } });
  }

  async getStats(): Promise<{
    total: number;
    open: number;
    critical: number;
    inProgress: number;
    resolved: number;
    investigating: number;
    closed: number;
  }> {
    const errors = await this.repository.find();
    return {
      total: errors.length,
      open: errors.filter((e) => e.status === "Open").length,
      critical: errors.filter((e) => e.severity === "Critical").length,
      inProgress: errors.filter((e) => e.status === "In Progress").length,
      resolved: errors.filter((e) => e.status === "Resolved").length,
      investigating: errors.filter((e) => e.status === "Investigating").length,
      closed: errors.filter((e) => e.status === "Closed").length,
    };
  }

  async recordError(data: {
    title: string;
    message: string;
    type?: SystemErrorType;
    module: string;
    statusCode?: number;
    endpoint?: string;
    method?: string;
    stack?: string;
    affectedUser?: string;
    affectedUserRole?: string;
    severity?: SystemErrorSeverity;
  }): Promise<SystemError> {
    const now = new Date();
    const statusCode = data.statusCode || 500;
    const error = this.repository.create({
      errorId: this.generateErrorId(),
      title: data.title,
      message: data.message,
      type: data.type || this.deriveType(statusCode, data.endpoint || ""),
      module: data.module,
      severity: data.severity || this.deriveSeverity(statusCode),
      status: "Open",
      statusCode,
      endpoint: data.endpoint,
      method: data.method,
      stack: data.stack,
      affectedUser: data.affectedUser,
      affectedUserRole: data.affectedUserRole,
      notes: [],
      statusHistory: [
        {
          from: "",
          to: "Open",
          changedBy: "System",
          changedAt: now,
          note: "Error automatically recorded",
        },
      ],
      createdAt: now,
      updatedAt: now,
    });
    return this.repository.save(error);
  }

  async updateStatus(
    id: number,
    status: SystemErrorStatus,
    changedBy: string,
    note?: string,
  ): Promise<SystemError | null> {
    const error = await this.repository.findOne({ where: { id } });
    if (!error) return null;
    const previousStatus = error.status;
    error.status = status;
    error.updatedAt = new Date();
    error.statusHistory = [
      ...(error.statusHistory || []),
      {
        from: previousStatus,
        to: status,
        changedBy,
        changedAt: new Date(),
        note,
      },
    ];
    if (status === "Resolved" && note) error.resolutionNotes = note;
    return this.repository.save(error);
  }

  async assign(
    id: number,
    assignedTo: string,
    changedBy: string,
  ): Promise<SystemError | null> {
    const error = await this.repository.findOne({ where: { id } });
    if (!error) return null;
    error.assignedTo = assignedTo;
    error.updatedAt = new Date();
    if (error.status === "Open") {
      const previousStatus = error.status;
      error.status = "Investigating";
      error.statusHistory = [
        ...(error.statusHistory || []),
        {
          from: previousStatus,
          to: "Investigating",
          changedBy,
          changedAt: new Date(),
          note: `Assigned to ${assignedTo}`,
        },
      ];
    }
    return this.repository.save(error);
  }

  async resolve(
    id: number,
    resolutionNotes: string,
    changedBy: string,
  ): Promise<SystemError | null> {
    const error = await this.repository.findOne({ where: { id } });
    if (!error) return null;
    const previousStatus = error.status;
    error.status = "Resolved";
    error.resolutionNotes = resolutionNotes;
    error.updatedAt = new Date();
    error.notes = [
      ...(error.notes || []),
      {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
        author: changedBy,
        text: `Marked as Resolved: ${resolutionNotes}`,
        createdAt: new Date(),
      },
    ];
    error.statusHistory = [
      ...(error.statusHistory || []),
      {
        from: previousStatus,
        to: "Resolved",
        changedBy,
        changedAt: new Date(),
        note: resolutionNotes,
      },
    ];
    return this.repository.save(error);
  }

  async addNote(
    id: number,
    note: string,
    changedBy: string,
  ): Promise<SystemError | null> {
    const error = await this.repository.findOne({ where: { id } });
    if (!error) return null;
    error.notes = [
      ...(error.notes || []),
      {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
        author: changedBy,
        text: note,
        createdAt: new Date(),
      },
    ];
    error.resolutionNotes = error.resolutionNotes
      ? `${error.resolutionNotes}\n\n[${changedBy}] ${note}`
      : `[${changedBy}] ${note}`;
    error.updatedAt = new Date();
    return this.repository.save(error);
  }
}
