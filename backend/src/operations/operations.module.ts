// Incidents for operations and security staff, the technical error log, and data exports.
import { Body, Controller, Get, Header, Module, NotFoundException, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { notify } from '../crops/notices';
import { fail } from '../farm-ops/common';
import { Trim } from '../farm-ops/dto';
import { CurrentUser, RequirePermission, RequireRoles } from '../rbac/decorators';
import { Permission, Role } from '../rbac/roles';
import { User } from '../users/user.entity';
import { metrics } from './error-log';

const SEVERITIES = ['low', 'medium', 'high', 'critical'];
const STATES = ['open', 'investigating', 'resolved'];

class IncidentDto {
  @IsIn(['operational', 'security']) kind: string;
  @Trim() @IsString() @MinLength(5) @MaxLength(150) title: string;
  @Trim() @IsString() @MinLength(10) @MaxLength(2000) description: string;
  @IsIn(SEVERITIES) severity: string;
  @IsOptional() @IsInt() farmerId?: number;
}
class UpdateDto {
  @IsOptional() @IsIn(STATES) status?: string;
  @IsOptional() @IsInt() assigneeId?: number;
  @Trim() @IsString() @MinLength(3, { message: 'Say what was done or found' }) @MaxLength(2000) note: string;
}
class ErrorDto {
  @IsIn(['new', 'investigating', 'resolved']) status: string;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) note?: string;
}

/** Which incidents an account works: operations staff handle operational ones, technical staff security ones. */
const kinds = (u: User) => u.role === 'Superuser' ? ['operational', 'security'] : u.role === 'OperationsAdmin' ? ['operational'] : u.role === 'TechnicalAdmin' ? ['security'] : [];

@ApiTags('Incidents')
@ApiCookieAuth()
@RequireRoles(Role.OperationsAdmin, Role.TechnicalAdmin, Role.SuperAdmin)
@Controller('admin/incidents')
export class IncidentsController {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly audit: AuditService) {}

  @Get() async list(@CurrentUser() u: User) {
    const incidents = await this.db.query(`SELECT i.id, i.kind, i.title, i.description, i.severity, i.status, i.assignee_id AS "assigneeId", a.name AS assignee, f.name AS farmer, i.created_at AS "createdAt"
      FROM incidents i LEFT JOIN users a ON a.id = i.assignee_id LEFT JOIN users f ON f.id = i.farmer_id WHERE i.kind = ANY($1) ORDER BY (i.status = 'resolved'), i.id DESC LIMIT 200`, [kinds(u)]);
    const notes = await this.db.query(`SELECT n.incident_id AS "incidentId", n.id, n.note, n.status, u.name AS author, n.created_at AS "createdAt"
      FROM incident_notes n JOIN users u ON u.id = n.author_id WHERE n.incident_id = ANY($1) ORDER BY n.id`, [incidents.map((i: any) => i.id)]);
    return {
      kinds: kinds(u),
      incidents: incidents.map((i: any) => ({ ...i, notes: notes.filter((n: any) => n.incidentId === i.id) })),
      staff: await this.db.query(`SELECT id, name, role FROM users WHERE role IN ('OperationsAdmin','TechnicalAdmin','Superuser') AND status = 'active' ORDER BY name`),
      farmers: u.role === 'TechnicalAdmin' ? [] : await this.db.query(`SELECT id, name FROM users WHERE role = 'Farmer' AND status = 'active' ORDER BY name LIMIT 500`),
    };
  }

  @Post() async create(@CurrentUser() u: User, @Body() dto: IncidentDto) {
    if (!kinds(u).includes(dto.kind)) fail('You cannot record that kind of incident.');
    if (dto.farmerId && !(await this.db.query(`SELECT 1 FROM users WHERE id = $1 AND role = 'Farmer'`, [dto.farmerId])).length) fail('Choose a farmer.');
    const [row] = await this.db.query('INSERT INTO incidents (kind, title, description, severity, farmer_id, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [dto.kind, dto.title, dto.description, dto.severity, dto.farmerId ?? null, u.id]);
    await this.audit.record({ action: 'incident.opened', actor: u, target: { type: 'incident', id: row.id }, details: { kind: dto.kind, severity: dto.severity, farmerId: dto.farmerId ?? null } });
    return this.list(u);
  }

  @Patch(':id') async update(@CurrentUser() u: User, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDto) {
    const [found] = await this.db.query('SELECT kind, title FROM incidents WHERE id = $1', [id]);
    if (!found || !kinds(u).includes(found.kind)) throw new NotFoundException('Incident not found');
    if (dto.assigneeId) {
      const [who] = await this.db.query(`SELECT role FROM users WHERE id = $1 AND status = 'active'`, [dto.assigneeId]);
      if (!who || !kinds(who).includes(found.kind)) fail('That person cannot work this kind of incident.');
      await notify(this.db.manager, dto.assigneeId, `Incident assigned: ${found.title}`, dto.note, '/staff/incidents');
    }
    await this.db.query('UPDATE incidents SET status = coalesce($2, status), assignee_id = coalesce($3, assignee_id) WHERE id = $1', [id, dto.status ?? null, dto.assigneeId ?? null]);
    await this.db.query('INSERT INTO incident_notes (incident_id, author_id, note, status) VALUES ($1, $2, $3, $4)', [id, u.id, dto.note, dto.status ?? null]);
    await this.audit.record({ action: 'incident.updated', actor: u, target: { type: 'incident', id }, details: { status: dto.status ?? null, assigneeId: dto.assigneeId ?? null } });
    return this.list(u);
  }
}

@ApiTags('Error log')
@ApiCookieAuth()
@RequirePermission(Permission.SystemView)
@Controller('admin/errors')
export class ErrorLogController {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly audit: AuditService) {}

  @Get() async list() {
    return {
      errors: await this.db.query(`SELECT id, method, path, name, message, count, status, note, first_seen AS "firstSeen", last_seen AS "lastSeen" FROM app_errors ORDER BY (status = 'resolved'), last_seen DESC LIMIT 200`),
      metrics: metrics(),
    };
  }

  @RequireRoles(Role.TechnicalAdmin, Role.SuperAdmin)
  @Patch(':id') async update(@CurrentUser() u: User, @Param('id', ParseIntPipe) id: number, @Body() dto: ErrorDto) {
    const [rows] = await this.db.query('UPDATE app_errors SET status = $2, note = coalesce($3, note) WHERE id = $1 RETURNING id', [id, dto.status, dto.note ?? null]);
    if (!rows.length) throw new NotFoundException('Error not found');
    await this.audit.record({ action: 'error.updated', actor: u, details: { errorId: id, status: dto.status } });
    return this.list();
  }
}

// A leading =, +, - or @ would run as a formula in a spreadsheet.
const cell = (v: unknown) => `"${String(v instanceof Date ? v.toISOString() : v ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`;
export const csv = (rows: Record<string, unknown>[]) => rows.length ? [Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.map(cell).join(',')).join('\r\n') : '';

@ApiTags('Exports')
@ApiCookieAuth()
@Controller('admin/export')
export class ExportController {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly audit: AuditService) {}

  private async file(actor: User, what: string, sql: string, values: unknown[] = []) {
    const rows = await this.db.query(sql, values);
    await this.audit.record({ action: 'data.exported', actor, details: { what, rows: rows.length } });
    return csv(rows);
  }

  @RequireRoles(Role.SuperAdmin)
  @Get('users') @Header('Content-Type', 'text/csv; charset=utf-8')
  users(@CurrentUser() u: User) {
    return this.file(u, 'users', 'SELECT id, name, email, phone, role, status, created_at FROM users ORDER BY id');
  }

  @RequirePermission(Permission.AuditView)
  @Get('audit') @Header('Content-Type', 'text/csv; charset=utf-8')
  auditLog(@CurrentUser() u: User, @Query('from') from?: string, @Query('to') to?: string) {
    const day = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null);
    return this.file(u, 'audit', `SELECT id, created_at, actor_id, actor_role, action, target_type, target_id FROM audit_logs
      WHERE ($1::date IS NULL OR created_at >= $1::date) AND ($2::date IS NULL OR created_at < $2::date + 1) ORDER BY id DESC LIMIT 10000`, [day(from), day(to)]);
  }

  @RequirePermission(Permission.TransactionsView)
  @Get('transactions') @Header('Content-Type', 'text/csv; charset=utf-8')
  transactions(@CurrentUser() u: User) {
    // Same rows as the transactions list: each payment, and each refund as its own row.
    return this.file(u, 'transactions', `WITH tx AS (
        SELECT 'payment' AS kind, p.reference, p.receipt_number, p.status, p.amount, a.farmer_id, a.supervisor_id, p.created_at, p.completed_at
        FROM payments p JOIN supervision_agreements a ON a.id = p.agreement_id
        UNION ALL
        SELECT 'refund', r.reference, NULL, 'refunded', r.amount, r.farmer_id, a.supervisor_id, r.created_at, NULL
        FROM refunds r JOIN supervision_agreements a ON a.id = r.agreement_id)
      SELECT t.kind, t.reference, t.receipt_number, t.status, t.amount, f.name AS farmer, s.name AS supervisor, t.created_at, t.completed_at
      FROM tx t JOIN users f ON f.id = t.farmer_id JOIN users s ON s.id = t.supervisor_id ORDER BY t.created_at DESC, t.kind, t.reference DESC`);
  }
}

@Module({ controllers: [IncidentsController, ErrorLogController, ExportController] })
export class OperationsModule {}
