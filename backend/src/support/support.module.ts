// Support desk and knowledge base. Customers see only their own tickets and never staff notes.
import { Body, Controller, Get, HttpCode, Injectable, Module, NotFoundException, OnModuleDestroy, OnModuleInit, Param, ParseIntPipe, Patch, Post, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { DataSource, EntityManager } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { notify } from '../crops/notices';
import { fail } from '../farm-ops/common';
import { Trim } from '../farm-ops/dto';
import { CurrentUser, RequirePermission, RequireRoles, SignedIn } from '../rbac/decorators';
import { Permission, Role } from '../rbac/roles';
import { User } from '../users/user.entity';

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
export const REOPEN_DAYS = 7;
const CUSTOMERS = ['Farmer', 'Worker', 'Supervisor'];
const MAX_FILES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const LINK: Record<string, string> = { Farmer: '/help', Worker: '/worker/help', Supervisor: '/supervisor/help' };

class TicketDto {
  @IsInt() categoryId: number;
  @Trim() @IsString() @MinLength(5, { message: 'Give the problem a short title' }) @MaxLength(150) subject: string;
  @Trim() @IsString() @MinLength(10, { message: 'Describe the problem' }) @MaxLength(4000) description: string;
}
class TextDto { @Trim() @IsString() @IsNotEmpty({ message: 'Write something' }) @MaxLength(4000) body: string; }
class ReplyDto extends TextDto {
  @IsOptional() @IsBoolean() internal?: boolean;
  @IsOptional() @IsBoolean() needsCustomer?: boolean;
}
class RatingDto {
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @Trim() @IsString() @MaxLength(1000) feedback?: string;
}
class AssignDto { @IsInt() agentId: number; }
class PriorityDto { @IsIn(PRIORITIES) priority: string; }
class CategoryDto {
  @Trim() @IsString() @MinLength(3) @MaxLength(60) name: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
class PolicyDto {
  @IsIn(PRIORITIES) priority: string;
  @IsInt() @Min(15) @Max(100000) firstResponseMinutes: number;
  @IsInt() @Min(15) @Max(200000) resolutionMinutes: number;
}
class ArticleDto {
  @Trim() @IsString() @MinLength(5) @MaxLength(150) title: string;
  @Trim() @IsString() @MinLength(20) @MaxLength(20000) body: string;
  @IsInt() categoryId: number;
  @IsIn(['draft', 'published']) status: string;
}

const TICKET = `SELECT t.id, t.subject, t.description, t.status, t.priority, c.name AS category, t.requester_id AS "requesterId", r.name AS "requesterName", r.role AS "requesterRole",
  t.agent_id AS "agentId", a.name AS "agentName", t.created_at AS "createdAt", t.first_response_due AS "firstResponseDue", t.first_responded_at AS "firstRespondedAt",
  t.resolution_due AS "resolutionDue", t.resolved_at AS "resolvedAt", t.closed_at AS "closedAt", t.rating, t.feedback, t.escalated_at AS "escalatedAt",
  (t.resolved_at IS NULL AND t.closed_at IS NULL AND t.resolution_due < now()) AS overdue
  FROM support_tickets t JOIN support_categories c ON c.id = t.category_id JOIN users r ON r.id = t.requester_id LEFT JOIN users a ON a.id = t.agent_id`;

@Injectable()
export class SupportService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly audit: AuditService) {}

  onModuleInit() {
    if (process.env.NODE_ENV !== 'test') this.timer = setInterval(() => void this.sweep().catch(() => {}), 60_000).unref();
  }
  onModuleDestroy() { clearInterval(this.timer); }

  /** Closes tickets whose reopening window has passed, and reports missed deadlines once. */
  async sweep() {
    await this.db.query(`UPDATE support_tickets SET status = 'CLOSED', closed_at = now() WHERE status = 'RESOLVED' AND resolved_at < now() - make_interval(days => $1)`, [REOPEN_DAYS]);
    const late = await this.db.query(`SELECT id, subject, agent_id FROM support_tickets WHERE status IN ('OPEN','IN_PROGRESS','WAITING_FOR_CUSTOMER')
      AND (resolution_due < now() OR (first_responded_at IS NULL AND first_response_due < now()))`);
    for (const t of late) {
      for (const id of [t.agent_id, ...(await this.admins())]) await notify(this.db.manager, id, 'Support deadline missed', t.subject, `/staff/tickets/${t.id}`, `sla:${t.id}`);
    }
  }

  private async admins(): Promise<number[]> {
    return (await this.db.query(`SELECT id FROM users WHERE role = 'Superuser' AND status = 'active'`)).map((u: any) => u.id);
  }

  private event(m: EntityManager, ticketId: number, actor: User | null, event: string, detail: string | null = null, internal = false) {
    return m.query('INSERT INTO support_events (ticket_id, actor_id, event, detail, internal) VALUES ($1, $2, $3, $4, $5)', [ticketId, actor?.id ?? null, event, detail, internal]);
  }

  async categories(all = false) {
    return this.db.query(`SELECT id, name, active FROM support_categories ${all ? '' : 'WHERE active'} ORDER BY id`);
  }

  async mine(user: User) {
    await this.sweep();
    return this.db.query(`${TICKET} WHERE t.requester_id = $1 ORDER BY t.id DESC LIMIT 100`, [user.id]);
  }

  private async due(priority: string, from = 'now()') {
    const [p] = await this.db.query('SELECT first_response_minutes AS first, resolution_minutes AS full FROM support_policies WHERE priority = $1', [priority]);
    return p as { first: number; full: number };
  }

  async create(user: User, dto: TicketDto) {
    if (!CUSTOMERS.includes(user.role)) fail('Staff accounts do not open tickets.');
    const [category] = await this.db.query('SELECT 1 FROM support_categories WHERE id = $1 AND active', [dto.categoryId]);
    if (!category) fail('Choose a category from the list.');
    const p = await this.due('MEDIUM');
    const id = await this.db.transaction(async (m) => {
      const [row] = await m.query(`INSERT INTO support_tickets (requester_id, category_id, subject, description, first_response_due, resolution_due)
        VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5), now() + make_interval(mins => $6)) RETURNING id`, [user.id, dto.categoryId, dto.subject, dto.description, p.first, p.full]);
      await this.event(m, row.id, user, 'CREATED');
      return row.id as number;
    });
    return this.detail(user, id);
  }

  /** The ticket if this account may see it: its requester, or support staff. */
  private async ticket(user: User, id: number) {
    const [t] = await this.db.query(`${TICKET} WHERE t.id = $1`, [id]);
    if (!t || (CUSTOMERS.includes(user.role) && t.requesterId !== user.id)) throw new NotFoundException('Ticket not found');
    return t;
  }

  async detail(user: User, id: number) {
    const t = await this.ticket(user, id);
    const staff = !CUSTOMERS.includes(user.role);
    const only = staff ? '' : 'AND NOT x.internal';
    return {
      ...t,
      messages: await this.db.query(`SELECT x.id, x.body, x.internal, x.created_at AS "createdAt", u.name AS author, (u.id = t.requester_id) AS "fromRequester"
        FROM support_messages x JOIN users u ON u.id = x.author_id JOIN support_tickets t ON t.id = x.ticket_id WHERE x.ticket_id = $1 ${only} ORDER BY x.id`, [id]),
      history: await this.db.query(`SELECT x.id, x.event, x.detail, x.created_at AS "createdAt" FROM support_events x WHERE x.ticket_id = $1 ${only} ORDER BY x.id`, [id]),
      files: await this.db.query(`SELECT id, name, mime, size FROM attachments WHERE owner_type = 'ticket' AND owner_id = $1 ORDER BY id`, [id]),
      canReopen: t.status === 'RESOLVED' && Date.now() - new Date(t.resolvedAt).getTime() < REOPEN_DAYS * 86_400_000,
    };
  }

  async customerReply(user: User, id: number, dto: TextDto) {
    const t = await this.ticket(user, id);
    if (['RESOLVED', 'CLOSED'].includes(t.status)) fail('This ticket is resolved. Reopen it or open a new one.');
    await this.db.transaction(async (m) => {
      await m.query('INSERT INTO support_messages (ticket_id, author_id, body) VALUES ($1, $2, $3)', [id, user.id, dto.body]);
      await m.query(`UPDATE support_tickets SET status = CASE WHEN status = 'WAITING_FOR_CUSTOMER' THEN 'IN_PROGRESS' ELSE status END WHERE id = $1`, [id]);
      await this.event(m, id, user, 'MESSAGE_ADDED');
      await notify(m, t.agentId, 'Customer replied', t.subject, `/staff/tickets/${id}`);
    });
    return this.detail(user, id);
  }

  async confirm(user: User, id: number) {
    await this.ticket(user, id);
    const [rows] = await this.db.query(`UPDATE support_tickets SET status = 'CLOSED', closed_at = now() WHERE id = $1 AND status = 'RESOLVED' RETURNING id`, [id]);
    if (!rows.length) fail('Only a resolved ticket can be confirmed.');
    await this.event(this.db.manager, id, user, 'CLOSED', 'Confirmed by the requester');
    return this.detail(user, id);
  }

  async reopen(user: User, id: number, dto: TextDto) {
    const t = await this.ticket(user, id);
    if (!(await this.detail(user, id)).canReopen) fail(`A ticket can be reopened for ${REOPEN_DAYS} days after it is resolved.`);
    const p = await this.due(t.priority);
    await this.db.transaction(async (m) => {
      await m.query(`UPDATE support_tickets SET status = 'OPEN', resolved_at = NULL, resolution_due = now() + make_interval(mins => $2) WHERE id = $1`, [id, p.full]);
      await m.query('INSERT INTO support_messages (ticket_id, author_id, body) VALUES ($1, $2, $3)', [id, user.id, dto.body]);
      await this.event(m, id, user, 'REOPENED');
      await notify(m, t.agentId, 'Ticket reopened', t.subject, `/staff/tickets/${id}`);
    });
    return this.detail(user, id);
  }

  async rate(user: User, id: number, dto: RatingDto) {
    await this.ticket(user, id);
    const [rows] = await this.db.query(`UPDATE support_tickets SET rating = $2, feedback = $3 WHERE id = $1 AND rating IS NULL AND status IN ('RESOLVED','CLOSED') RETURNING id`,
      [id, dto.rating, dto.feedback || null]);
    if (!rows.length) fail('Service can be rated once, after the ticket is resolved.');
    await this.event(this.db.manager, id, user, 'FEEDBACK_SUBMITTED', `${dto.rating} out of 5`);
    return this.detail(user, id);
  }

  async attach(user: User, id: number, file?: { originalname: string; buffer: Buffer; size: number }) {
    const t = await this.ticket(user, id);
    if (t.status === 'CLOSED') fail('This ticket is closed.');
    if (!file) fail('Choose a file.');
    const head = file!.buffer;
    const mime = head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'image/png'
      : head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'image/jpeg'
      : head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WEBP' ? 'image/webp'
      : head.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf' : fail('Attach a PNG, JPEG, WebP or PDF file.');
    if (file!.size > MAX_BYTES) fail('A file must be 5 MB or smaller.');
    const [{ n }] = await this.db.query(`SELECT count(*)::int AS n FROM attachments WHERE owner_type = 'ticket' AND owner_id = $1`, [id]);
    if (n >= MAX_FILES) fail(`Attach at most ${MAX_FILES} files.`);
    await this.db.query(`INSERT INTO attachments (owner_type, owner_id, name, mime, size, data) VALUES ('ticket', $1, $2, $3, $4, $5)`, [id, file!.originalname.slice(0, 150), mime, file!.size, head]);
    await this.event(this.db.manager, id, user, 'ATTACHMENT_ADDED', file!.originalname.slice(0, 150));
    return this.detail(user, id);
  }

  async file(user: User, id: number, fileId: number) {
    await this.ticket(user, id);
    const [f] = await this.db.query(`SELECT name, mime, data FROM attachments WHERE id = $1 AND owner_type = 'ticket' AND owner_id = $2`, [fileId, id]);
    if (!f) throw new NotFoundException('File not found');
    return new StreamableFile(f.data, { type: f.mime, disposition: `attachment; filename="${f.name.replace(/[^\w. -]/g, '_')}"` });
  }

  // ---- Staff ----

  async queue() {
    await this.sweep();
    return {
      tickets: await this.db.query(`${TICKET} ORDER BY (t.status IN ('RESOLVED','CLOSED')), t.resolution_due LIMIT 300`),
      agents: await this.db.query(`SELECT id, name FROM users WHERE role IN ('CustomerCareAgent','Superuser') AND status = 'active' ORDER BY name`),
    };
  }

  private async open(id: number) {
    const [t] = await this.db.query(`${TICKET} WHERE t.id = $1`, [id]);
    if (!t) throw new NotFoundException('Ticket not found');
    if (t.status === 'CLOSED') fail('This ticket is closed.');
    return t;
  }

  /** Only the owner works a ticket; the Super Admin can step into any. */
  private owns(user: User, t: any) {
    if (user.role !== 'Superuser' && t.agentId !== user.id) fail('Take this ticket before working on it.');
  }

  async claim(user: User, id: number) {
    await this.open(id);
    const [rows] = await this.db.query(`UPDATE support_tickets SET agent_id = $2, status = CASE WHEN status = 'OPEN' THEN 'IN_PROGRESS' ELSE status END WHERE id = $1 AND agent_id IS NULL RETURNING id`, [id, user.id]);
    if (!rows.length) fail('Someone else has already taken this ticket.');
    await this.event(this.db.manager, id, user, 'ASSIGNED', user.name);
    return this.detail(user, id);
  }

  async assign(user: User, id: number, agentId: number) {
    const t = await this.open(id);
    this.owns(user, t);
    const [agent] = await this.db.query(`SELECT name FROM users WHERE id = $1 AND role IN ('CustomerCareAgent','Superuser') AND status = 'active'`, [agentId]);
    if (!agent) fail('Choose an active support agent.');
    await this.db.query('UPDATE support_tickets SET agent_id = $2 WHERE id = $1', [id, agentId]);
    await this.event(this.db.manager, id, user, 'TRANSFERRED', agent.name, true);
    await notify(this.db.manager, agentId, 'Ticket transferred to you', t.subject, `/staff/tickets/${id}`);
    return this.detail(user, id);
  }

  async priority(user: User, id: number, priority: string) {
    const t = await this.open(id);
    this.owns(user, t);
    const p = await this.due(priority);
    await this.db.query(`UPDATE support_tickets SET priority = $2, first_response_due = created_at + make_interval(mins => $3), resolution_due = created_at + make_interval(mins => $4) WHERE id = $1`,
      [id, priority, p.first, p.full]);
    await this.event(this.db.manager, id, user, 'PRIORITY_CHANGED', priority);
    return this.detail(user, id);
  }

  async staffReply(user: User, id: number, dto: ReplyDto) {
    const t = await this.open(id);
    if (!dto.internal) {
      this.owns(user, t);
      if (t.status === 'RESOLVED') fail('This ticket is already resolved.');
    }
    await this.db.transaction(async (m) => {
      await m.query('INSERT INTO support_messages (ticket_id, author_id, body, internal) VALUES ($1, $2, $3, $4)', [id, user.id, dto.body, !!dto.internal]);
      await this.event(m, id, user, dto.internal ? 'NOTE_ADDED' : 'MESSAGE_ADDED', null, !!dto.internal);
      if (dto.internal) return;
      await m.query('UPDATE support_tickets SET status = $2, first_responded_at = coalesce(first_responded_at, now()) WHERE id = $1', [id, dto.needsCustomer ? 'WAITING_FOR_CUSTOMER' : 'IN_PROGRESS']);
      await notify(m, t.requesterId, dto.needsCustomer ? 'Support needs more information' : 'Support replied', t.subject, `${LINK[t.requesterRole]}/tickets/${id}`);
    });
    return this.detail(user, id);
  }

  async resolve(user: User, id: number, dto: TextDto) {
    const t = await this.open(id);
    this.owns(user, t);
    if (t.status === 'RESOLVED') fail('This ticket is already resolved.');
    await this.db.transaction(async (m) => {
      await m.query('INSERT INTO support_messages (ticket_id, author_id, body) VALUES ($1, $2, $3)', [id, user.id, dto.body]);
      await m.query(`UPDATE support_tickets SET status = 'RESOLVED', resolved_at = now(), first_responded_at = coalesce(first_responded_at, now()) WHERE id = $1`, [id]);
      await this.event(m, id, user, 'RESOLVED');
      await notify(m, t.requesterId, 'Your ticket was resolved', `${t.subject}. Confirm it, or reopen within ${REOPEN_DAYS} days.`, `${LINK[t.requesterRole]}/tickets/${id}`);
    });
    return this.detail(user, id);
  }

  async escalate(user: User, id: number, dto: TextDto) {
    const t = await this.open(id);
    this.owns(user, t);
    await this.db.query('UPDATE support_tickets SET escalated_at = now() WHERE id = $1', [id]);
    await this.event(this.db.manager, id, user, 'ESCALATED', dto.body, true);
    for (const admin of await this.admins()) await notify(this.db.manager, admin, `Escalated ticket: ${t.subject}`, dto.body, `/staff/tickets/${id}`);
    return this.detail(user, id);
  }

  async articles(published: boolean) {
    return this.db.query(`SELECT a.id, a.title, a.body, a.status, a.category_id AS "categoryId", c.name AS category, a.updated_at AS "updatedAt"
      FROM support_articles a JOIN support_categories c ON c.id = a.category_id ${published ? `WHERE a.status = 'published'` : ''} ORDER BY c.id, a.title`);
  }

  async saveArticle(user: User, dto: ArticleDto, id?: number) {
    const values = [dto.title, dto.body, dto.categoryId, dto.status, user.id];
    const [saved] = id
      ? (await this.db.query(`UPDATE support_articles SET title = $1, body = $2, category_id = $3, status = $4, updated_by = $5, updated_at = now() WHERE id = $6 RETURNING id`, [...values, id]))[0]
      : await this.db.query('INSERT INTO support_articles (title, body, category_id, status, updated_by) VALUES ($1, $2, $3, $4, $5) RETURNING id', values);
    if (!saved) throw new NotFoundException('Article not found');
    await this.audit.record({ action: `knowledge.${dto.status === 'published' ? 'published' : 'saved'}`, actor: user, target: { type: 'article', id: saved.id } });
    return this.articles(false);
  }

  async settings() {
    const [report] = await this.db.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE status NOT IN ('RESOLVED','CLOSED'))::int AS open,
      count(*) FILTER (WHERE resolution_due < coalesce(resolved_at, now()))::int AS "missedDeadlines",
      round(avg(rating), 2)::float AS rating, round((avg(extract(epoch FROM resolved_at - created_at)) / 3600)::numeric, 1)::float AS "hoursToResolve" FROM support_tickets`);
    return {
      report,
      byAgent: await this.db.query(`SELECT u.id, u.name, count(*)::int AS tickets, count(*) FILTER (WHERE t.resolved_at IS NOT NULL)::int AS resolved, round(avg(t.rating), 2)::float AS rating
        FROM support_tickets t JOIN users u ON u.id = t.agent_id GROUP BY u.id, u.name ORDER BY u.name`),
      categories: await this.categories(true),
      policies: await this.db.query(`SELECT priority, first_response_minutes AS "firstResponseMinutes", resolution_minutes AS "resolutionMinutes" FROM support_policies ORDER BY array_position(ARRAY['URGENT','HIGH','MEDIUM','LOW'], priority::text)`),
    };
  }

  async saveCategory(user: User, dto: CategoryDto, id?: number) {
    if (id) await this.db.query('UPDATE support_categories SET name = $2, active = $3 WHERE id = $1', [id, dto.name, dto.active ?? true]);
    else await this.db.query('INSERT INTO support_categories (name) VALUES ($1)', [dto.name]);
    await this.audit.record({ action: 'support.category_saved', actor: user, details: { ...dto } });
    return this.settings();
  }

  async savePolicy(user: User, dto: PolicyDto) {
    if (dto.firstResponseMinutes > dto.resolutionMinutes) fail('The first response cannot be due after resolution.');
    await this.db.query('UPDATE support_policies SET first_response_minutes = $2, resolution_minutes = $3 WHERE priority = $1', [dto.priority, dto.firstResponseMinutes, dto.resolutionMinutes]);
    await this.audit.record({ action: 'support.policy_changed', actor: user, details: { ...dto } });
    return this.settings();
  }
}

const Id = (name = 'id') => Param(name, ParseIntPipe);

// A locked or read-only account can still ask for help.
@ApiTags('Help')
@ApiCookieAuth()
@SignedIn()
@Controller('support')
export class SupportController {
  constructor(private readonly support: SupportService) {}
  @Get('categories') categories() { return this.support.categories(); }
  @Get('articles') articles() { return this.support.articles(true); }
  @Get('tickets') mine(@CurrentUser() u: User) { return this.support.mine(u); }
  @Post('tickets') create(@CurrentUser() u: User, @Body() dto: TicketDto) { return this.support.create(u, dto); }
  @Get('tickets/:id') detail(@CurrentUser() u: User, @Id() id: number) {
    if (!CUSTOMERS.includes(u.role)) throw new NotFoundException('Ticket not found');
    return this.support.detail(u, id);
  }
  @Post('tickets/:id/messages') reply(@CurrentUser() u: User, @Id() id: number, @Body() dto: TextDto) { return this.support.customerReply(u, id, dto); }
  @Post('tickets/:id/confirm') @HttpCode(200) confirm(@CurrentUser() u: User, @Id() id: number) { return this.support.confirm(u, id); }
  @Post('tickets/:id/reopen') @HttpCode(200) reopen(@CurrentUser() u: User, @Id() id: number, @Body() dto: TextDto) { return this.support.reopen(u, id, dto); }
  @Post('tickets/:id/rating') @HttpCode(200) rate(@CurrentUser() u: User, @Id() id: number, @Body() dto: RatingDto) { return this.support.rate(u, id, dto); }
  @Post('tickets/:id/files') @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  attach(@CurrentUser() u: User, @Id() id: number, @UploadedFile() file: any) { return this.support.attach(u, id, file); }
  @Get('tickets/:id/files/:fileId') file(@CurrentUser() u: User, @Id() id: number, @Id('fileId') fileId: number) { return this.support.file(u, id, fileId); }
}

@ApiTags('Support desk')
@ApiCookieAuth()
@RequirePermission(Permission.SupportView)
@Controller('admin/support')
export class SupportDeskController {
  constructor(private readonly support: SupportService) {}
  @Get('tickets') queue() { return this.support.queue(); }
  @Get('tickets/:id') detail(@CurrentUser() u: User, @Id() id: number) { return this.support.detail(u, id); }
  @Get('tickets/:id/files/:fileId') file(@CurrentUser() u: User, @Id() id: number, @Id('fileId') fileId: number) { return this.support.file(u, id, fileId); }
  @Get('articles') articles() { return this.support.articles(false); }
  @Get('categories') categories() { return this.support.categories(); }

  @RequireRoles(Role.SupportAgent, Role.SuperAdmin) @Post('tickets/:id/claim') @HttpCode(200) claim(@CurrentUser() u: User, @Id() id: number) { return this.support.claim(u, id); }
  @RequireRoles(Role.SupportAgent, Role.SuperAdmin) @Post('tickets/:id/assign') @HttpCode(200) assign(@CurrentUser() u: User, @Id() id: number, @Body() dto: AssignDto) { return this.support.assign(u, id, dto.agentId); }
  @RequireRoles(Role.SupportAgent, Role.SuperAdmin) @Patch('tickets/:id/priority') priority(@CurrentUser() u: User, @Id() id: number, @Body() dto: PriorityDto) { return this.support.priority(u, id, dto.priority); }
  @RequireRoles(Role.SupportAgent, Role.SuperAdmin) @Post('tickets/:id/messages') reply(@CurrentUser() u: User, @Id() id: number, @Body() dto: ReplyDto) { return this.support.staffReply(u, id, dto); }
  @RequireRoles(Role.SupportAgent, Role.SuperAdmin) @Post('tickets/:id/resolve') @HttpCode(200) resolve(@CurrentUser() u: User, @Id() id: number, @Body() dto: TextDto) { return this.support.resolve(u, id, dto); }
  @RequireRoles(Role.SupportAgent, Role.SuperAdmin) @Post('tickets/:id/escalate') @HttpCode(200) escalate(@CurrentUser() u: User, @Id() id: number, @Body() dto: TextDto) { return this.support.escalate(u, id, dto); }

  @RequireRoles(Role.SuperAdmin) @Get('settings') settings() { return this.support.settings(); }
  @RequireRoles(Role.SuperAdmin) @Post('categories') addCategory(@CurrentUser() u: User, @Body() dto: CategoryDto) { return this.support.saveCategory(u, dto); }
  @RequireRoles(Role.SuperAdmin) @Patch('categories/:id') category(@CurrentUser() u: User, @Id() id: number, @Body() dto: CategoryDto) { return this.support.saveCategory(u, dto, id); }
  @RequireRoles(Role.SuperAdmin) @Patch('policies') policy(@CurrentUser() u: User, @Body() dto: PolicyDto) { return this.support.savePolicy(u, dto); }
  @RequireRoles(Role.SuperAdmin) @Post('articles') addArticle(@CurrentUser() u: User, @Body() dto: ArticleDto) { return this.support.saveArticle(u, dto); }
  @RequireRoles(Role.SuperAdmin) @Patch('articles/:id') article(@CurrentUser() u: User, @Id() id: number, @Body() dto: ArticleDto) { return this.support.saveArticle(u, dto, id); }
}

@Module({ controllers: [SupportController, SupportDeskController], providers: [SupportService] })
export class SupportModule {}
