import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, EntityManager, IsNull, MoreThan } from 'typeorm';
import { AuditLog } from '../audit/audit-log.entity';
import { AuditService } from '../audit/audit.service';
import { Session } from '../auth/session.entity';
import { UserPermission } from '../rbac/rbac.entity';
import { RbacService } from '../rbac/rbac.service';
import { Permission, PUBLIC_ROLES, Role, STAFF_ROLES } from '../rbac/roles';
import { todayIst } from '../crops/logic/dates';
import { farmAccess, inForce } from '../supervision/access';
import { PLANS, SEATS_PER_PLAN } from '../supervision/plans';
import { Application } from '../supervisor/supervisor.entity';
import { AccountStatus, User } from '../users/user.entity';
import { AuditQuery, ListQuery, UserQuery } from './admin.dto';

export const PAGE_SIZE = 25;
const page = <T>(items: T[], total: number, current: number) => ({ items, total, page: current, pageSize: PAGE_SIZE });
const like = (text: string) => `%${text.trim().replace(/[\\%_]/g, '\\$&')}%`;
const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, '$1•••$2');
const maskPhone = (phone: string | null) => phone && `••••••${phone.slice(-4)}`;

// Read models for the staff portal, and the few account changes the Super Admin may make.
@Injectable()
export class AdminService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  // Only the Super Admin sees staff accounts.
  private visibleRoles(actor: User): Role[] {
    return actor.role === Role.SuperAdmin ? Object.values(Role) : PUBLIC_ROLES;
  }

  private async can(actor: User) {
    const held = await this.rbac.permissionsFor(actor);
    return (permission: string) => held.includes(permission);
  }

  private summary(user: User, contact: boolean) {
    return {
      id: user.id, name: user.name, role: user.role, status: user.status, createdAt: user.createdAt,
      email: contact ? user.email : maskEmail(user.email), phone: contact ? user.phone : maskPhone(user.phone),
    };
  }

  async overview(actor: User) {
    const roles = this.visibleRoles(actor);
    const rows: { role: string; status: string; count: number }[] = await this.db.query(
      `SELECT role, status, count(*)::int AS count FROM users WHERE role = ANY($1) GROUP BY role, status`, [roles]);
    const [{ recent }] = await this.db.query(
      `SELECT count(*)::int AS recent FROM users WHERE role = ANY($1) AND created_at > now() - interval '7 days'`, [roles]);
    return { accounts: rows, registeredThisWeek: recent };
  }

  async users(actor: User, { search, role, status, page: current = 1 }: UserQuery) {
    const contact = (await this.can(actor))(Permission.UsersContact);
    const query = this.db.getRepository(User).createQueryBuilder('u').where('u.role IN (:...roles)', { roles: this.visibleRoles(actor) });
    if (role === 'staff') query.andWhere('u.role IN (:...staff)', { staff: STAFF_ROLES });
    else if (role) query.andWhere('u.role = :role', { role });
    if (status) query.andWhere('u.status = :status', { status });
    if (search?.trim()) {
      // Searching by contact detail needs the right to see it.
      query.andWhere(new Brackets((q) => {
        q.where('u.name ILIKE :search', { search: like(search) });
        if (contact) q.orWhere('u.email ILIKE :search').orWhere('u.phone ILIKE :search');
      }));
    }
    const [found, total] = await query.orderBy('u.id', 'DESC').skip((current - 1) * PAGE_SIZE).take(PAGE_SIZE).getManyAndCount();
    return page(found.map((u) => this.summary(u, contact)), total, current);
  }

  private async visible(actor: User, id: number, manager: EntityManager = this.db.manager) {
    const user = await manager.findOneBy(User, { id });
    if (!user || !this.visibleRoles(actor).includes(user.role)) throw new NotFoundException('Account not found');
    return user;
  }

  async user(actor: User, id: number, ip?: string) {
    const user = await this.visible(actor, id);
    const may = await this.can(actor);
    const contact = may(Permission.UsersContact);
    // Staff looking at a person's contact details leaves a trace.
    if (contact && actor.role !== Role.SuperAdmin) {
      await this.audit.record({ action: 'user.record_viewed', actor, target: { type: 'user', id }, ip });
    }
    const [lastSession] = await this.db.manager.find(Session, { where: { userId: id }, order: { createdAt: 'DESC' }, take: 1 });
    return {
      ...this.summary(user, contact),
      lastSignInAt: lastSession?.createdAt ?? null,
      activeSessions: await this.db.manager.countBy(Session, { userId: id, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) }),
      stage: await this.stage(user),
      agreements: may(Permission.SubscriptionsView) ? await this.agreementRows('a.farmer_id = $1 OR a.supervisor_id = $1', [id]) : null,
      permissions: actor.role === Role.SuperAdmin && STAFF_ROLES.includes(user.role)
        ? { effective: await this.rbac.permissionsFor(user), overrides: await this.db.manager.findBy(UserPermission, { userId: id }) }
        : null,
      history: may(Permission.AuditView)
        ? await this.db.manager.find(AuditLog, { where: [{ targetType: 'user', targetId: String(id) }, { actorId: id }], order: { id: 'DESC' }, take: 15 })
        : null,
    };
  }

  // Where the person is in onboarding, in words support staff can pass on.
  private async stage(user: User): Promise<string | null> {
    if (user.role === Role.Farmer) {
      if (!user.farmerProfileCompleted) return 'Farm profile not complete';
      const access = await farmAccess(this.db.manager, user.id);
      if (access !== 'none') return access === 'full' ? 'Dashboard open' : 'Read-only: term ended';
      const [row] = await this.db.query(
        `SELECT status FROM supervision_agreements WHERE farmer_id = $1 AND status IN ('accepted','pending','changes_requested')
         ORDER BY (status = 'accepted') DESC, id DESC LIMIT 1`, [user.id]);
      if (!row) return 'Has not chosen a supervisor';
      return row.status === 'accepted' ? 'Accepted, payment due' : row.status === 'pending' ? 'Waiting for a supervisor' : 'Asked to change a request';
    }
    if (user.role === Role.Worker) return user.profileCompleted ? 'Profile complete' : 'Profile not complete';
    if (user.role === Role.Supervisor) {
      if (user.verifiedUntil && user.verifiedUntil > new Date()) return 'Verified';
      const application = await this.db.manager.findOneBy(Application, { userId: user.id });
      return application ? `Verification: ${application.status.replace(/_/g, ' ').toLowerCase()}` : 'Application not started';
    }
    return null;
  }

  // ---- Account changes ----

  /** Locks the Super Admins so two of them cannot remove each other at the same moment. */
  private async change(actor: User, id: number, apply: (manager: EntityManager, user: User) => Promise<void>) {
    if (actor.id === id) throw new ForbiddenException('You cannot change your own account here');
    await this.db.transaction(async (manager) => {
      const admins: { id: number }[] = await manager.query(
        `SELECT id FROM users WHERE role = $1 AND status = 'active' ORDER BY id FOR UPDATE`, [Role.SuperAdmin]);
      if (!admins.some((a) => a.id === actor.id)) throw new ForbiddenException('Your account can no longer do this');
      const user = await this.visible(actor, id, manager);
      if (admins.length === 1 && admins[0].id === id) throw new ConflictException('The last active Super Admin cannot be changed');
      await apply(manager, user);
      await manager.update(Session, { userId: id, revokedAt: IsNull() }, { revokedAt: new Date() });
      await manager.query(`UPDATE supervisor_applications SET claimed_by = NULL, claimed_at = NULL,
        status = CASE WHEN status = 'UNDER_REVIEW' THEN 'PENDING_VERIFICATION' ELSE status END WHERE claimed_by = $1`, [id]);
    });
  }

  async setStatus(actor: User, id: number, status: 'active' | 'blocked', reason: string | undefined, ip?: string) {
    if (status === 'blocked' && !reason?.trim()) throw new BadRequestException('Say why this account is being suspended');
    await this.change(actor, id, async (manager, user) => {
      const blocked = user.status === AccountStatus.Blocked;
      if (blocked === (status === 'blocked')) throw new ConflictException(`This account is already ${blocked ? 'suspended' : 'active'}`);
      let next = status === 'blocked' ? AccountStatus.Blocked : AccountStatus.Active;
      const update: Partial<User> = {};
      // Reactivating a supervisor restores only what their verification still allows.
      if (next === AccountStatus.Active && user.role === Role.Supervisor) {
        const application = await manager.findOneBy(Application, { userId: id });
        const verified = application?.status === 'VERIFIED' && application.expiresAt && application.expiresAt > new Date();
        if (!verified) next = AccountStatus.PendingVerification;
        update.verifiedUntil = verified ? application!.expiresAt : null;
      }
      await manager.update(User, { id }, { ...update, status: next });
      await this.audit.record({
        action: status === 'blocked' ? 'account.suspended' : 'account.activated', actor, target: { type: 'user', id },
        details: { from: user.status, to: next, reason: reason?.trim() || null }, ip,
      }, manager);
    });
    return this.user(actor, id, ip);
  }

  async setRole(actor: User, id: number, role: Role, ip?: string) {
    await this.change(actor, id, async (manager, user) => {
      if (!STAFF_ROLES.includes(user.role)) throw new ForbiddenException('Only staff accounts can change role');
      if (user.role === role) throw new ConflictException('The account already has this role');
      await manager.update(User, { id }, { role });
      // Exceptions granted for the old job do not follow the person into the new one.
      await manager.delete(UserPermission, { userId: id });
      await this.audit.record({ action: 'staff.role_changed', actor, target: { type: 'user', id }, details: { from: user.role, to: role }, ip }, manager);
    });
    return this.user(actor, id, ip);
  }

  // ---- Records ----

  async auditLog(query: AuditQuery) {
    const { action, actorRole, targetType, userId, from, to, page: current = 1 } = query;
    const builder = this.db.getRepository(AuditLog).createQueryBuilder('l');
    if (action?.trim()) builder.andWhere('l.action ILIKE :action', { action: like(action) });
    if (actorRole) builder.andWhere('l.actorRole = :actorRole', { actorRole });
    if (targetType) builder.andWhere('l.targetType = :targetType', { targetType });
    if (userId) builder.andWhere(`(l.actorId = :userId OR (l.targetType = 'user' AND l.targetId = :target))`, { userId, target: String(userId) });
    if (from) builder.andWhere('l.createdAt >= :from', { from });
    if (to) builder.andWhere(`l.createdAt < CAST(:to AS date) + 1`, { to });
    const [items, total] = await builder.orderBy('l.id', 'DESC').skip((current - 1) * PAGE_SIZE).take(PAGE_SIZE).getManyAndCount();
    const ids = [...new Set(items.flatMap((i) => (i.actorId ? [i.actorId] : [])))];
    const people: { id: number; name: string }[] = await this.db.query(`SELECT id, name FROM users WHERE id = ANY($1)`, [ids]);
    return page(items.map((i) => ({ ...i, actorName: people.find((p) => p.id === i.actorId)?.name ?? null })), total, current);
  }

  private agreementRows(where: string, values: unknown[], tail = '') {
    return this.db.query(
      `SELECT a.id, a.status, a.plan->>'title' AS plan, a.price::float AS price, a.start_date::text AS "startDate", a.end_date::text AS "endDate",
         a.created_at AS "createdAt", f.id AS "farmerId", f.name AS farmer, s.id AS "supervisorId", s.name AS supervisor,
         EXISTS (SELECT 1 FROM payments p WHERE p.agreement_id = a.id AND p.status = 'succeeded') AS paid,
         count(*) OVER()::int AS total
       FROM supervision_agreements a JOIN users f ON f.id = a.farmer_id JOIN users s ON s.id = a.supervisor_id
       WHERE ${where} ORDER BY a.id DESC ${tail}`, values);
  }

  async agreements({ search, status, page: current = 1 }: ListQuery) {
    const rows = await this.agreementRows(
      `($1::text IS NULL OR a.status = $1) AND ($2::text IS NULL OR f.name ILIKE $2 OR s.name ILIKE $2)`,
      [status || null, search?.trim() ? like(search) : null],
      `LIMIT ${PAGE_SIZE} OFFSET ${(current - 1) * PAGE_SIZE}`);
    return page(rows, rows[0]?.total ?? 0, current);
  }

  async transactions({ search, status, page: current = 1 }: ListQuery) {
    // Payments and the refunds that returned money from them, one list. A refund has no platform or supervisor split of its own.
    const rows = await this.db.query(
      `WITH tx AS (
         SELECT 'payment' AS kind, p.id, p.status, p.amount::float AS amount, p.platform_amount::float AS "platformAmount", p.supervisor_amount::float AS "supervisorAmount",
           p.reference, p.receipt_number AS "receiptNumber", p.created_at AS "createdAt", p.agreement_id AS "agreementId", a.farmer_id, a.supervisor_id
         FROM payments p JOIN supervision_agreements a ON a.id = p.agreement_id
         UNION ALL
         SELECT 'refund', r.id, 'refunded', r.amount::float, NULL, NULL, r.reference, NULL, r.created_at, r.agreement_id, r.farmer_id, a.supervisor_id
         FROM refunds r JOIN supervision_agreements a ON a.id = r.agreement_id
       )
       SELECT t.kind, t.id, t.status, t.amount, t."platformAmount", t."supervisorAmount", t.reference, t."receiptNumber", t."createdAt", t."agreementId",
         f.name AS farmer, s.name AS supervisor, count(*) OVER()::int AS total
       FROM tx t JOIN users f ON f.id = t.farmer_id JOIN users s ON s.id = t.supervisor_id
       WHERE ($1::text IS NULL OR t.status = $1)
         AND ($2::text IS NULL OR f.name ILIKE $2 OR s.name ILIKE $2 OR t.reference ILIKE $2 OR t."receiptNumber" ILIKE $2)
       ORDER BY t."createdAt" DESC, t.kind, t.id DESC LIMIT ${PAGE_SIZE} OFFSET $3`,
      [status || null, search?.trim() ? like(search) : null, (current - 1) * PAGE_SIZE]);
    return page(rows, rows[0]?.total ?? 0, current);
  }

  async operations() {
    const agreements = await this.db.query(`SELECT status, count(*)::int AS count FROM supervision_agreements GROUP BY status`);
    const supervisors = await this.db.query(
      `SELECT u.id, u.name, (u.status = 'active' AND u.verified_until > now()) IS TRUE AS verified,
         (w.supervisor_id IS NOT NULL) AS "hasWorkplace", w.district,
         count(DISTINCT a.farmer_id) FILTER (WHERE ${inForce('a', '$1::date')})::int AS farmers,
         count(a.id) FILTER (WHERE a.status = 'pending' AND a.expires_at > now())::int AS waiting
       FROM users u LEFT JOIN supervisor_workplaces w ON w.supervisor_id = u.id
         LEFT JOIN supervision_agreements a ON a.supervisor_id = u.id
       WHERE u.role = 'Supervisor' GROUP BY u.id, w.supervisor_id ORDER BY u.name`, [todayIst()]);
    const unpaid = await this.agreementRows(
      `a.status = 'accepted' AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.agreement_id = a.id AND p.status = 'succeeded')`, []);
    const [farmers] = await this.db.query(
      `SELECT count(*)::int AS total, count(*) FILTER (WHERE farmer_profile_completed)::int AS "profileComplete",
         count(*) FILTER (WHERE EXISTS (SELECT 1 FROM supervision_agreements a
           WHERE a.farmer_id = users.id AND ${inForce('a', '$1::date')}))::int AS supervised
       FROM users WHERE role = 'Farmer'`, [todayIst()]);
    return { farmers, agreements, supervisors, awaitingPayment: unpaid, seatsPerSupervisor: SEATS_PER_PLAN * Object.keys(PLANS).length };
  }

  // Health and counts only: no connection strings, keys, identities or addresses.
  async system() {
    const started = Date.now();
    let database: { status: string; latencyMs: number | null; migrations: number | null } = { status: 'down', latencyMs: null, migrations: null };
    try {
      const [row] = await this.db.query(`SELECT count(*)::int AS migrations FROM ${this.db.options.migrationsTableName ?? 'migrations'}`);
      database = { status: 'up', latencyMs: Date.now() - started, migrations: row.migrations };
    } catch { /* reported as down */ }
    const events = database.status === 'up' ? await this.db.query(
      `SELECT action, actor_role AS "actorRole", CASE WHEN target_type = 'route' THEN target_id END AS route, created_at AS "createdAt"
       FROM audit_logs WHERE action IN ('auth.login_failed','access.denied') ORDER BY id DESC LIMIT 20`) : [];
    const [counts] = database.status === 'up' ? await this.db.query(
      `SELECT count(*) FILTER (WHERE action = 'auth.login_failed')::int AS "failedSignIns",
         count(*) FILTER (WHERE action = 'access.denied')::int AS "deniedRequests",
         (SELECT count(*)::int FROM sessions WHERE revoked_at IS NULL AND expires_at > now()) AS "activeSessions"
       FROM audit_logs WHERE created_at > now() - interval '24 hours'`) : [{}];
    const set = (key: string) => Boolean(this.config.get(key));
    return {
      checkedAt: new Date(), database,
      api: { status: 'up', uptimeSeconds: Math.floor(process.uptime()), memoryMb: Math.round(process.memoryUsage().rss / 1048576), node: process.version, environment: this.config.get('NODE_ENV') },
      services: [
        { name: 'Demonstration payment gateway', state: this.config.get('PAYMENT_DEMO') === 'true' ? 'Enabled' : 'Disabled' },
        { name: 'Place search and address checks', state: set('GEOCODER_URL') ? 'Configured, not checked' : 'Off' },
        { name: 'Email delivery', state: 'No provider' },
      ],
      lastDay: counts, events,
    };
  }
}
