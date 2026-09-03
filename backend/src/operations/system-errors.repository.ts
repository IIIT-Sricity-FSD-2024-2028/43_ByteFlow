import { Injectable } from "@nestjs/common";
import {
  SystemError,
  SystemErrorType,
  SystemErrorSeverity,
  SystemErrorStatus,
} from "./entities/system-error.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class SystemErrorsRepository {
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
    return `ERR-${datePart}-${timePart}`;
  }

  async findAll(filters?: {
    severity?: SystemErrorSeverity;
    status?: SystemErrorStatus;
    module?: string;
    search?: string;
  }): Promise<SystemError[]> {
    let errors = [...(inMemoryStore.systemErrors || [])];

    if (filters) {
      if (filters.severity) {
        errors = errors.filter((e) => e.severity === filters.severity);
      }
      if (filters.status) {
        errors = errors.filter((e) => e.status === filters.status);
      }
      if (filters.module) {
        errors = errors.filter(
          (e) =>
            e.module &&
            e.module.toLowerCase().includes(filters.module.toLowerCase()),
        );
      }
      if (filters.search) {
        const s = filters.search.toLowerCase();
        errors = errors.filter(
          (e) =>
            (e.errorId && e.errorId.toLowerCase().includes(s)) ||
            (e.title && e.title.toLowerCase().includes(s)) ||
            (e.message && e.message.toLowerCase().includes(s)),
        );
      }
    }

    errors.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    return errors;
  }

  async findById(id: number): Promise<SystemError | null> {
    const errors = inMemoryStore.systemErrors || [];
    return errors.find((e) => e.id === id) || null;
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
    const errors = inMemoryStore.systemErrors || [];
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
    if (!inMemoryStore.systemErrors) {
      inMemoryStore.systemErrors = [];
    }

    const id = getNextId("systemErrors");
    const now = new Date();
    const statusCode = data.statusCode || 500;

    const error: SystemError = {
      id,
      errorId: this.generateErrorId(),
      title: data.title,
      message: data.message,
      type:
        data.type ||
        this.deriveType(statusCode, data.endpoint || ""),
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
    };

    inMemoryStore.systemErrors.push(error);
    await saveStore();
    return error;
  }

  async updateStatus(
    id: number,
    status: SystemErrorStatus,
    changedBy: string,
    note?: string,
  ): Promise<SystemError> {
    const errors = inMemoryStore.systemErrors || [];
    const index = errors.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const error = errors[index];
    const previousStatus = error.status;
    error.status = status;
    error.updatedAt = new Date();

    error.statusHistory.push({
      from: previousStatus,
      to: status,
      changedBy,
      changedAt: new Date(),
      note,
    });

    if (status === "Resolved" && note) {
      error.resolutionNotes = note;
    }

    await saveStore();
    return error;
  }

  async assign(
    id: number,
    assignedTo: string,
    changedBy: string,
  ): Promise<SystemError> {
    const errors = inMemoryStore.systemErrors || [];
    const index = errors.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const error = errors[index];
    error.assignedTo = assignedTo;
    error.updatedAt = new Date();

    if (error.status === "Open") {
      const previousStatus = error.status;
      error.status = "Investigating";
      error.statusHistory.push({
        from: previousStatus,
        to: "Investigating",
        changedBy,
        changedAt: new Date(),
        note: `Assigned to ${assignedTo}`,
      });
    }

    await saveStore();
    return error;
  }

  async resolve(
    id: number,
    resolutionNotes: string,
    changedBy: string,
  ): Promise<SystemError> {
    const errors = inMemoryStore.systemErrors || [];
    const index = errors.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const error = errors[index];
    const previousStatus = error.status;
    error.status = "Resolved";
    error.resolutionNotes = resolutionNotes;
    error.updatedAt = new Date();

    if (!error.notes) error.notes = [];
    error.notes.push({
      id: `${Date.now().toString(36)}${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      author: changedBy,
      text: `Marked as Resolved: ${resolutionNotes}`,
      createdAt: new Date(),
    });

    error.statusHistory.push({
      from: previousStatus,
      to: "Resolved",
      changedBy,
      changedAt: new Date(),
      note: resolutionNotes,
    });

    await saveStore();
    return error;
  }

  async addNote(
    id: number,
    note: string,
    changedBy: string,
  ): Promise<SystemError> {
    const errors = inMemoryStore.systemErrors || [];
    const index = errors.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const error = errors[index];
    if (!error.notes) error.notes = [];
    error.notes.push({
      id: `${Date.now().toString(36)}${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      author: changedBy,
      text: note,
      createdAt: new Date(),
    });
    error.resolutionNotes = error.resolutionNotes
      ? `${error.resolutionNotes}\n\n[${changedBy}] ${note}`
      : `[${changedBy}] ${note}`;
    error.updatedAt = new Date();

    await saveStore();
    return error;
  }
}
