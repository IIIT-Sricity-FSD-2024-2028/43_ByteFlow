import { Injectable, NotFoundException } from "@nestjs/common";
import { TechnicalErrorsRepository } from "./technical-errors.repository";
import { TechnicalError, ErrorStatus } from "./entities/technical-error.entity";

@Injectable()
export class TechnicalErrorsService {
  constructor(private readonly repository: TechnicalErrorsRepository) {}

  async getAll(): Promise<TechnicalError[]> {
    return this.repository.findAll();
  }

  async getById(id: number): Promise<TechnicalError> {
    const error = await this.repository.findById(id);
    if (!error) {
      throw new NotFoundException(`Technical error #${id} not found`);
    }
    return error;
  }

  async getByStatus(status: ErrorStatus): Promise<TechnicalError[]> {
    return this.repository.findByStatus(status);
  }

  async getStats(): Promise<{
    total: number;
    open: number;
    resolved: number;
    criticalHigh: number;
  }> {
    return this.repository.getStats();
  }

  async updateStatus(
    id: number,
    status: ErrorStatus,
    resolutionNote?: string,
  ): Promise<TechnicalError> {
    const error = await this.repository.updateStatus(
      id,
      status,
      resolutionNote,
    );
    if (!error) {
      throw new NotFoundException(`Technical error #${id} not found`);
    }
    return error;
  }

  async addAdminNote(
    id: number,
    note: string,
    addedBy: string,
  ): Promise<TechnicalError> {
    const error = await this.repository.addAdminNote(id, note, addedBy);
    if (!error) {
      throw new NotFoundException(`Technical error #${id} not found`);
    }
    return error;
  }

  async recordError(data: {
    statusCode: number;
    endpoint: string;
    method: string;
    errorMessage: string;
    errorName: string;
    stack?: string;
  }): Promise<TechnicalError> {
    return this.repository.recordError(data);
  }
}
