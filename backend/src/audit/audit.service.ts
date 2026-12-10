import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AuditLog } from './audit-log.entity';

export interface AuditEntry {
  action: string;
  actor?: { id: number; role: string } | null;
  target?: { type: 'user' | 'session' | 'role' | 'route' | 'application' | 'agreement' | 'payment' | 'wage_rule' | 'ticket' | 'article' | 'incident'; id: number | string } | null;
  details?: Record<string, unknown>;
  ip?: string;
}

// A safety net: callers must not pass secrets, and anything named like one is dropped.
const SECRET = /password|token|secret|code|hash|cookie|authorization/i;

@Injectable()
export class AuditService {
  constructor(@InjectRepository(AuditLog) private readonly logs: Repository<AuditLog>) {}

  // Pass the transaction's manager so a change and its record succeed or fail together.
  async record({ action, actor, target, details = {}, ip }: AuditEntry, manager?: EntityManager) {
    const repository = manager ? manager.getRepository(AuditLog) : this.logs;
    await repository.insert({
      action,
      actorId: actor?.id ?? null,
      actorRole: actor?.role ?? null,
      targetType: target?.type ?? null,
      targetId: target ? String(target.id) : null,
      details: Object.fromEntries(Object.entries(details).filter(([key]) => !SECRET.test(key))) as object,
      ip: ip ?? null,
    });
  }
}
