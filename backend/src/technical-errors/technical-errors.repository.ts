import { Injectable } from "@nestjs/common";
import {
  TechnicalError,
  ErrorSeverity,
  ErrorStatus,
} from "./entities/technical-error.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class TechnicalErrorsRepository {
  private deriveSeverity(statusCode: number): ErrorSeverity {
    if (statusCode >= 500) return "CRITICAL";
    if (statusCode >= 400) return "HIGH";
    if (statusCode >= 300) return "MEDIUM";
    return "LOW";
  }

  async findAll(): Promise<TechnicalError[]> {
    return [...(inMemoryStore.technicalErrors || [])];
  }

  async findById(id: number): Promise<TechnicalError | null> {
    const errors = inMemoryStore.technicalErrors || [];
    return errors.find((e) => e.id === id) || null;
  }

  async findByStatus(status: ErrorStatus): Promise<TechnicalError[]> {
    const errors = inMemoryStore.technicalErrors || [];
    return errors.filter((e) => e.status === status);
  }

  async getStats(): Promise<{
    total: number;
    open: number;
    resolved: number;
    criticalHigh: number;
  }> {
    const errors = inMemoryStore.technicalErrors || [];
    const total = errors.length;
    const open = errors.filter((e) => e.status === "OPEN").length;
    const resolved = errors.filter((e) => e.status === "RESOLVED").length;
    const criticalHigh = errors.filter(
      (e) => e.severity === "CRITICAL" || e.severity === "HIGH",
    ).length;

    return { total, open, resolved, criticalHigh };
  }

  async recordError(data: {
    statusCode: number;
    endpoint: string;
    method: string;
    errorMessage: string;
    errorName: string;
    stack?: string;
  }): Promise<TechnicalError> {
    if (!inMemoryStore.technicalErrors) {
      inMemoryStore.technicalErrors = [];
    }

    const id = getNextId("technicalErrors");
    const now = new Date();

    const error: TechnicalError = {
      id,
      timestamp: now,
      statusCode: data.statusCode,
      endpoint: data.endpoint,
      method: data.method,
      errorMessage: data.errorMessage,
      errorName: data.errorName,
      severity: this.deriveSeverity(data.statusCode),
      status: "OPEN",
      stack: data.stack,
      adminNotes: [],
      createdAt: now,
      updatedAt: now,
    };

    inMemoryStore.technicalErrors.push(error);
    await saveStore();
    return error;
  }

  async updateStatus(
    id: number,
    status: ErrorStatus,
    resolutionNote?: string,
  ): Promise<TechnicalError> {
    const errors = inMemoryStore.technicalErrors || [];
    const index = errors.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const error = errors[index];
    error.status = status;
    error.updatedAt = new Date();

    if (resolutionNote) {
      error.adminNotes.push({
        id: error.adminNotes.length + 1,
        note: resolutionNote,
        addedBy: "System",
        addedAt: new Date(),
      });
    }

    await saveStore();
    return error;
  }

  async addAdminNote(
    id: number,
    note: string,
    addedBy: string,
  ): Promise<TechnicalError> {
    const errors = inMemoryStore.technicalErrors || [];
    const index = errors.findIndex((e) => e.id === id);
    if (index === -1) return null;

    const error = errors[index];
    error.adminNotes.push({
      id: error.adminNotes.length + 1,
      note,
      addedBy,
      addedAt: new Date(),
    });
    error.updatedAt = new Date();

    await saveStore();
    return error;
  }
}
