import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { VerificationAuditLog } from "../verification-admin/entities/verification-audit-log.entity";

export interface VerificationAuditInput {
  verificationId: number | null;
  userId: number;
  action: string;
  performedBy: number;
  performedByRole?: string | null;
  details?: string | null;
  submissionVersion?: number | null;
}

/**
 * Single writer for verification_audit_log. Every lifecycle action goes
 * through here so the actor, role and submission version are always recorded.
 */
@Injectable()
export class VerificationAuditService {
  constructor(
    @InjectRepository(VerificationAuditLog)
    private readonly repository: Repository<VerificationAuditLog>,
  ) {}

  async log(
    input: VerificationAuditInput,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager
      ? manager.getRepository(VerificationAuditLog)
      : this.repository;
    await repo.insert({
      verificationId: input.verificationId ?? null,
      userId: input.userId,
      action: input.action,
      performedBy: input.performedBy,
      performedByRole: input.performedByRole ?? undefined,
      details: input.details ?? undefined,
      submissionVersion: input.submissionVersion ?? null,
      timestamp: new Date(),
    });
  }

  async listForVerification(
    verificationId: number,
    limit = 200,
  ): Promise<VerificationAuditLog[]> {
    return this.repository.find({
      where: { verificationId },
      order: { timestamp: "DESC", id: "DESC" },
      take: Math.min(Math.max(limit, 1), 500),
    });
  }
}
