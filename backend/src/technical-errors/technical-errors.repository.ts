import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  TechnicalError,
  ErrorSeverity,
  ErrorStatus,
} from "./entities/technical-error.entity";

@Injectable()
export class TechnicalErrorsRepository {
  constructor(
    @InjectRepository(TechnicalError)
    private readonly repository: Repository<TechnicalError>,
  ) {}

  private deriveSeverity(statusCode: number): ErrorSeverity {
    if (statusCode >= 500) return "CRITICAL";
    if (statusCode === 400 || statusCode === 422) return "MEDIUM";
    return "LOW";
  }

  async findAll(): Promise<TechnicalError[]> {
    return this.repository.find({ order: { timestamp: "DESC" } });
  }

  async findById(id: number): Promise<TechnicalError | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByStatus(status: ErrorStatus): Promise<TechnicalError[]> {
    return this.repository.find({
      where: { status },
      order: { timestamp: "DESC" },
    });
  }

  async getStats(): Promise<{
    total: number;
    open: number;
    resolved: number;
    criticalHigh: number;
  }> {
    const [total, open, resolved, criticalHigh] = await Promise.all([
      this.repository.count(),
      this.repository.count({ where: { status: "OPEN" } }),
      this.repository.count({ where: { status: "RESOLVED" } }),
      this.repository
        .createQueryBuilder("e")
        .where("e.severity IN (:...severities)", { severities: ["CRITICAL", "HIGH"] })
        .getCount(),
    ]);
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
    const now = new Date();
    const error = this.repository.create({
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
    });
    return this.repository.save(error);
  }

  async updateStatus(
    id: number,
    status: ErrorStatus,
    resolutionNote?: string,
  ): Promise<TechnicalError | null> {
    const error = await this.repository.findOne({ where: { id } });
    if (!error) return null;
    error.status = status;
    error.updatedAt = new Date();
    if (resolutionNote) {
      const notes = Array.isArray(error.adminNotes) ? error.adminNotes : [];
      notes.push({
        id: notes.length + 1,
        note: resolutionNote,
        addedBy: "System",
        addedAt: new Date(),
      });
      error.adminNotes = notes;
    }
    return this.repository.save(error);
  }

  async addAdminNote(
    id: number,
    note: string,
    addedBy: string,
  ): Promise<TechnicalError | null> {
    const error = await this.repository.findOne({ where: { id } });
    if (!error) return null;
    const notes = Array.isArray(error.adminNotes) ? error.adminNotes : [];
    notes.push({ id: notes.length + 1, note, addedBy, addedAt: new Date() });
    error.adminNotes = notes;
    error.updatedAt = new Date();
    return this.repository.save(error);
  }
}
