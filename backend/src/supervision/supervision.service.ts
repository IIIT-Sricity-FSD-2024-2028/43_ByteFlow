import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { FarmLocation, FarmerProfile } from '../farmer/farmer.entity';
import { Submission, Workplace } from '../supervisor/supervisor.entity';
import { AccountStatus, User } from '../users/user.entity';
import { farmAccess, GRACE_DAYS, inForce, isAvailable, RENEWAL_WINDOW_DAYS, UNPAID_HOLD_HOURS } from './access';
import { addDays, todayIst } from '../crops/logic/dates';
import { dropVisits, handOver, settle } from './lifecycle';
import { RequestDto, TermsDto } from './dto';
import { Agreement, AgreementEvent, AgreementStatus as S, Payment, Refund } from './supervision.entity';
import { PLANS, PLATFORM_SHARE, REQUEST_TTL_DAYS, SEATS_PER_PLAN, supervisorShare } from './plans';

const OPEN = [S.Pending, S.Changes];
const today = () => todayIst();
const expiry = () => new Date(Date.now() + REQUEST_TTL_DAYS * 86_400_000);
export const addMonths = (date: string, months: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
};

const radians = (degrees: number) => (degrees * Math.PI) / 180;
export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const h = Math.sin(radians(b.latitude - a.latitude) / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(radians(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const isVerified = (u: User) => u.status === AccountStatus.Active && Boolean(u.verifiedUntil && u.verifiedUntil > new Date());

@Injectable()
export class SupervisionService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  private get radiusKm() {
    return Number(this.config.get('SUPERVISOR_DISCOVERY_RADIUS_KM')) || 15;
  }

  private get paymentsEnabled() {
    return this.config.get('PAYMENT_DEMO') === 'true';
  }

  // ---- Discovery ----

  async discover(farmer: User) {
    const home = await this.farmPosition(farmer);
    const eligible = await this.nearby(home);
    return { radiusKm: this.radiusKm, supervisors: await Promise.all(eligible.map((s) => this.card(s))) };
  }

  async profile(farmer: User, supervisorId: number) {
    const found = (await this.nearby(await this.farmPosition(farmer), supervisorId))[0];
    if (!found) throw new NotFoundException('This supervisor is not available near your farm.');
    return { ...(await this.card(found)), radiusKm: this.radiusKm };
  }

  private async farmPosition(farmer: User) {
    if (!farmer.farmerProfileCompleted) throw new ConflictException('Complete your farm profile first.');
    return this.db.manager.findOneByOrFail(FarmLocation, { farmerId: farmer.id });
  }

  // Verified, active supervisors with a workplace inside the radius, nearest first.
  private async nearby(home: FarmLocation, only?: number) {
    const rows: { id: number; latitude: string; longitude: string }[] = await this.db.query(
      `SELECT u.id, w.latitude, w.longitude FROM users u JOIN supervisor_workplaces w ON w.supervisor_id = u.id
        WHERE u.role = 'Supervisor' AND u.status = 'active' AND u.verified_until > now()${only ? ' AND u.id = $1' : ''}`,
      only ? [only] : [],
    );
    return rows
      .map((r) => ({ id: r.id, distance: distanceKm(home, { latitude: Number(r.latitude), longitude: Number(r.longitude) }) }))
      .filter((r) => r.distance <= this.radiusKm + 0.001)
      .sort((a, b) => a.distance - b.distance);
  }

  // What a farmer may know before an agreement: qualifications and locality, never contact or position.
  private async card({ id, distance }: { id: number; distance: number }) {
    const manager = this.db.manager;
    const user = await manager.findOneByOrFail(User, { id });
    const workplace = await manager.findOneByOrFail(Workplace, { supervisorId: id });
    // The approved submission, not any later draft.
    const [row] = await manager.query(
      `SELECT s.data FROM supervisor_applications a JOIN supervisor_submissions s ON s.application_id = a.id AND s.version = a.current_version WHERE a.user_id = $1`,
      [id],
    );
    const data = (row?.data ?? {}) as Submission['data'];
    const taken = await this.seatsTaken(manager, id);
    const [rating] = await manager.query('SELECT score::float, total, average::float FROM rating_profiles WHERE user_id = $1', [id]);
    return {
      rating: rating ?? null,
      id,
      name: user.name,
      distanceKm: Math.round(distance * 10) / 10,
      locality: [workplace.villageTown, workplace.district, workplace.state].filter(Boolean).join(', '),
      degreeLevel: data.education?.degreeLevel ?? null,
      program: data.education?.program ?? null,
      specialization: data.education?.specialization ?? null,
      institution: data.education?.institutionName ?? null,
      experienceYears: data.experience?.years ?? null,
      skills: data.experience?.skills ?? null,
      certifications: (data.certifications ?? []).map((c) => ({ type: c.type, issuer: c.issuer })),
      plans: PLANS.map((p) => ({ ...p, seatsLeft: Math.max(0, SEATS_PER_PLAN - (taken[p.code] ?? 0)) })),
    };
  }

  private async seatsTaken(manager: EntityManager, supervisorId: number, exceptFarmer = 0): Promise<Record<string, number>> {
    const rows: { plan_code: string; n: string }[] = await manager.query(
      // A farmer renewing with the same supervisor holds one place, not two. Ended terms hold none.
      `SELECT plan_code, count(DISTINCT farmer_id) AS n FROM supervision_agreements
        WHERE supervisor_id = $1 AND status = 'accepted' AND (end_date IS NULL OR end_date > $2) AND farmer_id <> $3 GROUP BY plan_code`,
      [supervisorId, today(), exceptFarmer],
    );
    return Object.fromEntries(rows.map((r) => [r.plan_code, Number(r.n)]));
  }

  // ---- Farmer ----

  async overview(farmer: User) {
    await this.expireDue();
    const manager = this.db.manager;
    const agreements = await manager.find(Agreement, { where: { farmerId: farmer.id }, order: { id: 'DESC' } });
    const ids = agreements.map((a) => a.id);
    const events = ids.length ? await manager.find(AgreementEvent, { where: { agreementId: In(ids) }, order: { id: 'ASC' } }) : [];
    const payments = ids.length ? await manager.find(Payment, { where: { agreementId: In(ids) }, order: { id: 'ASC' } }) : [];
    const supervisors = ids.length ? await manager.findBy(User, { id: In(agreements.map((a) => a.supervisorId)) }) : [];
    const access = await farmAccess(manager, farmer.id);
    const refunds = ids.length ? await manager.findBy(Refund, { agreementId: In(ids) }) : [];
    const current = agreements.find((a) => a.status === S.Accepted && !a.followsId);
    const currentPaid = Boolean(current && payments.some((p) => p.agreementId === current.id && p.status === 'succeeded'));
    const available = current ? await isAvailable(manager, current.supervisorId) : true;
    const endedOn = access === 'readonly' ? agreements.filter((a) => a.status === S.Ended).map((a) => a.endDate!).sort().at(-1) ?? null : null;
    const accepted = agreements.find((a) => a.status === S.Accepted);
    const stage = !farmer.farmerProfileCompleted ? 'profile_incomplete'
      : access !== 'none' ? 'unlocked'
      : accepted ? 'payment_pending'
      : agreements.some((a) => OPEN.includes(a.status as never)) ? 'request_pending'
      : 'no_supervisor';
    return {
      stage,
      access,
      graceEnds: endedOn && addDays(endedOn, GRACE_DAYS) >= today() ? addDays(endedOn, GRACE_DAYS) : null,
      supervisorUnavailable: currentPaid && !available,
      canRenew: currentPaid && (!available || current!.endDate! <= addDays(today(), RENEWAL_WINDOW_DAYS)),
      currentId: currentPaid ? current!.id : null,
      paymentsEnabled: this.paymentsEnabled,
      agreements: agreements.map((a) => {
        const supervisor = supervisors.find((u) => u.id === a.supervisorId)!;
        const attempts = payments.filter((p) => p.agreementId === a.id);
        return {
          ...a,
          supervisor: {
            id: supervisor.id,
            name: supervisor.name,
            verified: isVerified(supervisor),
            // Contact details are shared once the supervisor has accepted.
            ...(a.status === S.Accepted && { email: supervisor.email, phone: supervisor.phone }),
          },
          paid: attempts.some((p) => p.status === 'succeeded'),
          refund: refunds.find((r) => r.agreementId === a.id) ?? null,
          refundable: a.status === S.Accepted && attempts.some((p) => p.status === 'succeeded') ? this.refundFor(a) : null,
          payments: attempts.map(({ platformAmount, supervisorAmount, farmerId, ...p }) => p),
          events: events.filter((e) => e.agreementId === a.id),
        };
      }),
    };
  }

  async request(farmer: User, dto: RequestDto) {
    await this.checkSelectable(farmer, dto.supervisorId);
    await this.locked(farmer.id, dto.supervisorId, (manager) => this.create(manager, farmer, dto.supervisorId, dto.planCode, dto));
    return this.overview(farmer);
  }

  async resubmit(farmer: User, id: number, dto: TermsDto) {
    const found = await this.own({ id, farmerId: farmer.id });
    await this.checkSelectable(farmer, found.supervisorId);
    await this.locked(farmer.id, found.supervisorId, async (manager) => {
      const agreement = await manager.findOneByOrFail(Agreement, { id });
      if (agreement.status !== S.Changes) throw new ConflictException('Only a request awaiting changes can be sent again.');
      await this.checkOpening(manager, farmer.id, agreement.supervisorId, agreement.planCode, id);
      await this.move(manager, agreement, S.Pending, 'resubmitted', farmer, agreement.reason ? `Addressed: ${agreement.reason}`.slice(0, 1000) : null, {
        revision: agreement.revision + 1,
        expiresAt: expiry(),
        reason: null,
        ...(dto.notes !== undefined && { notes: dto.notes }),
        ...(dto.startDate && { requestedStartDate: this.startDate(dto.startDate) }),
      });
    });
    return this.overview(farmer);
  }

  // An expired request is raised again as a new one; the old one keeps its history.
  async requestAgain(farmer: User, id: number) {
    await this.expireDue();
    const found = await this.own({ id, farmerId: farmer.id });
    if (found.status !== S.Expired) throw new ConflictException('Only an expired request can be requested again.');
    await this.checkSelectable(farmer, found.supervisorId);
    await this.locked(farmer.id, found.supervisorId, (manager) =>
      this.create(manager, farmer, found.supervisorId, found.planCode, { notes: found.notes ?? undefined }, found.id));
    return this.overview(farmer);
  }

  async farmerCancel(farmer: User, id: number, reason?: string) {
    const found = await this.own({ id, farmerId: farmer.id });
    await this.cancel(farmer, found, [...OPEN, S.Accepted], reason);
    return this.overview(farmer);
  }

  private async checkSelectable(farmer: User, supervisorId: number) {
    await this.expireDue();
    if (!(await this.nearby(await this.farmPosition(farmer), supervisorId)).length) {
      throw new BadRequestException(`This supervisor is not available within ${this.radiusKm} km of your farm.`);
    }
  }

  private startDate(value?: string) {
    const date = value?.slice(0, 10) ?? today();
    if (date < today()) throw new BadRequestException({ message: 'Validation failed', errors: [{ field: 'startDate', message: 'Choose today or a later date' }] });
    return date;
  }

  /** Returns the running agreement a new request would follow, if one is allowed beside it. */
  private async checkOpening(manager: EntityManager, farmerId: number, supervisorId: number, planCode: string, exceptId = 0): Promise<Agreement | null> {
    const held = await manager.findBy(Agreement, { farmerId, status: S.Accepted });
    let current: Agreement | null = null;
    if (held.length) {
      current = held.length === 1 && !held[0].followsId ? held[0] : null;
      const renewable = current && await manager.existsBy(Payment, { agreementId: current.id, status: 'succeeded' })
        && (current.endDate! <= addDays(today(), RENEWAL_WINDOW_DAYS) || !(await isAvailable(manager, current.supervisorId)));
      if (!renewable) throw new ConflictException('You already have an active supervision agreement. A farm can hold one at a time.');
    }
    const duplicate = await manager.findOneBy(Agreement, { farmerId, supervisorId, planCode, status: In(OPEN) });
    if (duplicate && duplicate.id !== exceptId) throw new ConflictException('You already have an open request for this plan.');
    if (((await this.seatsTaken(manager, supervisorId, farmerId))[planCode] ?? 0) >= SEATS_PER_PLAN) {
      throw new ConflictException('This plan is full. Choose another plan or supervisor.');
    }
    return current;
  }

  private async create(manager: EntityManager, farmer: User, supervisorId: number, planCode: string, terms: TermsDto, supersedesId?: number) {
    const current = await this.checkOpening(manager, farmer.id, supervisorId, planCode);
    // Priced here; nothing the browser sends can change the amount.
    const { title, months, price, visitsPerMonth, frequency, services } = PLANS.find((p) => p.code === planCode)!;
    const { identifiers } = await manager.insert(Agreement, {
      farmerId: farmer.id, supervisorId, planCode, price,
      plan: { title, months, price, visitsPerMonth, frequency, services },
      status: S.Pending, notes: terms.notes || null, requestedStartDate: this.startDate(terms.startDate),
      supersedesId: supersedesId ?? null, followsId: current?.id ?? null, expiresAt: expiry(),
    });
    await this.record(manager, identifiers[0].id, supersedesId ? 'requested_again' : 'requested', farmer, title);
  }

  // ---- Supervisor ----

  async incoming(supervisor: User) {
    await this.expireDue();
    const manager = this.db.manager;
    const agreements = await manager.find(Agreement, { where: { supervisorId: supervisor.id }, order: { id: 'DESC' } });
    const farmerIds = agreements.map((a) => a.farmerId);
    const ids = agreements.map((a) => a.id);
    const [farmers, profiles, places, events, payments, refunds] = ids.length ? await Promise.all([
      manager.findBy(User, { id: In(farmerIds) }),
      manager.findBy(FarmerProfile, { userId: In(farmerIds) }),
      manager.findBy(FarmLocation, { farmerId: In(farmerIds) }),
      manager.find(AgreementEvent, { where: { agreementId: In(ids) }, order: { id: 'ASC' } }),
      manager.findBy(Payment, { agreementId: In(ids), status: 'succeeded' }),
      manager.findBy(Refund, { agreementId: In(ids) }),
    ]) : [[], [], [], [], [], []];
    const taken = await this.seatsTaken(manager, supervisor.id);
    // The one definition of a farmer: paid and in force today. Accepted but unpaid is awaiting payment.
    const inForceIds = new Set<number>((await manager.query(`SELECT a.id FROM supervision_agreements a WHERE a.supervisor_id = $1 AND ${inForce('a', '$2::date')}`, [supervisor.id, todayIst()])).map((r: { id: number }) => r.id));
    const awaiting = agreements.filter((a) => a.status === S.Accepted && !payments.some((p) => p.agreementId === a.id)).length;
    return {
      capacity: PLANS.map((p) => ({ ...p, seats: SEATS_PER_PLAN, taken: taken[p.code] ?? 0 })),
      farmers: { active: new Set(agreements.filter((a) => inForceIds.has(a.id)).map((a) => a.farmerId)).size, awaitingPayment: awaiting },
      requests: agreements.map((a) => {
        const farmer = farmers.find((u) => u.id === a.farmerId)!;
        const payment = payments.find((p) => p.agreementId === a.id);
        // Farm and contact details only while the request or agreement is live.
        const live = [...OPEN, S.Accepted].includes(a.status as never);
        const profile = live ? profiles.find((p) => p.userId === a.farmerId) : undefined;
        const place = live ? places.find((p) => p.farmerId === a.farmerId) : undefined;
        return {
          ...a,
          farmer: {
            name: farmer.name,
            ...(live && { email: farmer.email, phone: farmer.phone }),
            location: place ? [place.villageTown, place.district, place.state].filter(Boolean).join(', ') : null,
            farmArea: profile?.farmArea ?? null,
            farmAreaUnit: profile?.farmAreaUnit ?? null,
            soilType: profile?.soilType ?? null,
            irrigationSource: profile?.irrigationSource ?? null,
          },
          paid: Boolean(payment),
          active: inForceIds.has(a.id),
          share: payment ? supervisorShare(payment.amount - (refunds.find((r) => r.agreementId === a.id)?.amount ?? 0)) : null,
          events: events.filter((e) => e.agreementId === a.id),
        };
      }),
    };
  }

  async accept(supervisor: User, id: number) {
    await this.expireDue();
    const found = await this.own({ id, supervisorId: supervisor.id });
    await this.locked(found.farmerId, supervisor.id, async (manager) => {
      const agreement = await this.pending(manager, id);
      const held = await manager.findBy(Agreement, { farmerId: agreement.farmerId, status: S.Accepted });
      const previous = held.find((a) => a.id === agreement.followsId);
      if (held.length > (previous ? 1 : 0)) throw new ConflictException('This farmer already has an active supervision agreement.');
      if (((await this.seatsTaken(manager, supervisor.id, agreement.farmerId))[agreement.planCode] ?? 0) >= SEATS_PER_PLAN) {
        throw new ConflictException(`Your ${agreement.plan.title} plan is full (${SEATS_PER_PLAN} farmers).`);
      }
      // A renewal begins when the running term ends; a replacement for an unavailable supervisor begins now.
      const waits = previous && await isAvailable(manager, previous.supervisorId);
      const earliest = waits ? previous!.endDate! : today();
      const startDate = agreement.requestedStartDate > earliest ? agreement.requestedStartDate : earliest;
      await this.move(manager, agreement, S.Accepted, 'accepted', supervisor, null, {
        startDate, endDate: addMonths(startDate, agreement.plan.months), followsId: previous?.id ?? null,
        expiresAt: new Date(Date.now() + UNPAID_HOLD_HOURS * 3_600_000),
      });
    });
    return this.incoming(supervisor);
  }

  async decline(supervisor: User, id: number, to: 'rejected' | 'changes_requested', reason?: string) {
    await this.expireDue();
    const found = await this.own({ id, supervisorId: supervisor.id });
    await this.locked(found.farmerId, supervisor.id, async (manager) => {
      const text = reason || 'Request declined by supervisor.';
      await this.move(manager, await this.pending(manager, id), to, to, supervisor, text, { reason: text, expiresAt: expiry() });
    });
    return this.incoming(supervisor);
  }

  async supervisorCancel(supervisor: User, id: number, reason?: string) {
    const found = await this.own({ id, supervisorId: supervisor.id });
    // An open request is answered, not cancelled.
    await this.cancel(supervisor, found, [S.Accepted], reason);
    return this.incoming(supervisor);
  }

  // ---- Payment (demonstration gateway) ----

  async startPayment(farmer: User, agreementId: number) {
    this.requireGateway();
    await this.own({ id: agreementId, farmerId: farmer.id });
    const payment = await this.db.transaction(async (manager) => {
      const agreement = await this.payable(manager, agreementId);
      const open = await manager.findOneBy(Payment, { agreementId, status: 'pending' });
      if (open) return open;
      const platformAmount = Math.round(agreement.price * PLATFORM_SHARE * 100) / 100;
      const created = await manager.save(Payment, manager.create(Payment, {
        agreementId, farmerId: farmer.id, amount: agreement.price, platformAmount,
        supervisorAmount: agreement.price - platformAmount, status: 'pending',
        reference: `FARMOPS-DEMO-${randomBytes(8).toString('hex').toUpperCase()}`,
      }));
      await this.audit.record({ action: 'payment.initiated', actor: farmer, target: { type: 'payment', id: created.id }, details: { agreementId, amount: agreement.price } }, manager);
      return created;
    });
    return { paymentId: payment.id, ...(await this.overview(farmer)) };
  }

  async completePayment(farmer: User, paymentId: number, outcome: 'success' | 'failed' | 'cancelled') {
    this.requireGateway();
    const found = await this.db.manager.findOneBy(Payment, { id: paymentId, farmerId: farmer.id });
    if (!found) throw new NotFoundException('Payment not found');
    const status = outcome === 'success' ? 'succeeded' : outcome;
    await this.db.transaction(async (manager) => {
      // The agreement is locked first, in the same order as cancellation.
      const agreement = await manager.findOne(Agreement, { where: { id: found.agreementId }, lock: { mode: 'pessimistic_write' } });
      const payment = await manager.findOneByOrFail(Payment, { id: paymentId });
      // A repeated confirmation changes nothing.
      if (payment.status === status) return;
      if (payment.status !== 'pending') throw new ConflictException('This payment attempt is already finished. Start a new one.');
      const paying = status === 'succeeded' ? await this.payable(manager, agreement!.id) : null;
      await manager.update(Payment, { id: paymentId }, {
        status, completedAt: new Date(), receiptNumber: status === 'succeeded' ? `FO-R-${String(paymentId).padStart(6, '0')}` : null,
      });
      await this.record(manager, payment.agreementId, `payment_${status}`, farmer, payment.reference, false);
      if (paying) await this.begin(manager, farmer, paying);
      await this.audit.record({ action: `payment.${status}`, actor: farmer, target: { type: 'payment', id: paymentId }, details: { agreementId: payment.agreementId, amount: payment.amount } }, manager);
    });
    return this.overview(farmer);
  }

  // On payment: place the term in time, and replace a supervisor who can no longer act.
  private async begin(manager: EntityManager, farmer: User, agreement: Agreement) {
    const previous = agreement.followsId ? await manager.findOneBy(Agreement, { id: agreement.followsId, status: S.Accepted }) : null;
    if (previous && await isAvailable(manager, previous.supervisorId)) return;
    if (previous) await this.terminate(manager, farmer, previous, 'Replaced because the supervisor is unavailable.');
    const startDate = agreement.startDate! > today() ? agreement.startDate! : today();
    await manager.update(Agreement, { id: agreement.id }, { followsId: null, startDate, endDate: addMonths(startDate, agreement.plan.months) });
    await handOver(manager, farmer.id, agreement.supervisorId);
  }

  /** Whole months of the term that have not started yet. */
  private refundFor(agreement: Agreement) {
    let months = 0;
    for (let i = 0; i < agreement.plan.months; i++) if (addMonths(agreement.startDate!, i) > today()) months++;
    return { months, amount: Math.round((agreement.price / agreement.plan.months) * months * 100) / 100 };
  }

  private async terminate(manager: EntityManager, actor: User, agreement: Agreement, reason: string) {
    const { months, amount } = this.refundFor(agreement);
    if (amount > 0) {
      await manager.insert(Refund, { agreementId: agreement.id, farmerId: agreement.farmerId, amount, months, reason: reason.slice(0, 500), reference: `FARMOPS-REFUND-${randomBytes(8).toString('hex').toUpperCase()}` });
    }
    await this.move(manager, agreement, S.Cancelled, 'cancelled', actor, amount > 0 ? `${reason} ₹${amount} refunded for ${months} unused month(s).` : reason, { reason });
    await dropVisits(manager, agreement.farmerId, agreement.supervisorId);
  }

  private requireGateway() {
    if (!this.paymentsEnabled) throw new ServiceUnavailableException('Demonstration payments are not enabled on this server.');
  }

  private async payable(manager: EntityManager, id: number) {
    const agreement = await manager.findOne(Agreement, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (agreement?.status !== S.Accepted) throw new ConflictException('Payment opens after the supervisor accepts your request.');
    if (await manager.existsBy(Payment, { agreementId: id, status: 'succeeded' })) throw new ConflictException('This agreement is already paid.');
    if (!isVerified(await manager.findOneByOrFail(User, { id: agreement.supervisorId }))) {
      throw new ConflictException('Your supervisor is not currently verified, so payment is on hold.');
    }
    return agreement;
  }

  // ---- Shared ----

  // Lapsed requests, ended terms and renewals are settled before every read and decision.
  async expireDue() {
    await this.db.transaction((manager) => settle(manager));
  }

  // Someone else's record is reported as missing.
  private async own(where: { id: number; farmerId?: number; supervisorId?: number }) {
    const agreement = await this.db.manager.findOneBy(Agreement, where);
    if (!agreement) throw new NotFoundException('Request not found');
    return agreement;
  }

  private async pending(manager: EntityManager, id: number) {
    const agreement = await manager.findOneByOrFail(Agreement, { id });
    if (agreement.status !== S.Pending) throw new ConflictException(`This request is ${agreement.status.replace('_', ' ')} and can no longer be answered.`);
    return agreement;
  }

  // Seats and the one-agreement rule are checked while both parties are locked.
  private locked<T>(farmerId: number, supervisorId: number, work: (manager: EntityManager) => Promise<T>) {
    return this.db.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`supervision:${supervisorId}`]);
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`farmer:${farmerId}`]);
      return work(manager);
    });
  }

  private async cancel(actor: User, found: Agreement, allowed: string[], reason?: string) {
    await this.locked(found.farmerId, found.supervisorId, async (manager) => {
      const agreement = await manager.findOneOrFail(Agreement, { where: { id: found.id }, lock: { mode: 'pessimistic_write' } });
      if (!allowed.includes(agreement.status)) throw new ConflictException('This can’t be cancelled now.');
      if (await manager.existsBy(Payment, { agreementId: agreement.id, status: 'succeeded' })) {
        // Only the farmer ends a paid term; unused full months are refunded.
        if (actor.role !== 'Farmer') throw new ConflictException('Only the farmer can end a paid agreement.');
        await this.terminate(manager, actor, agreement, reason || 'Cancelled by the farmer.');
        // A renewal already waiting starts now.
        const next = await manager.findOneBy(Agreement, { followsId: agreement.id, status: S.Accepted });
        if (next && await manager.existsBy(Payment, { agreementId: next.id, status: 'succeeded' })) {
          await manager.update(Agreement, { id: next.id }, { followsId: null, startDate: today(), endDate: addMonths(today(), next.plan.months) });
          await handOver(manager, next.farmerId, next.supervisorId);
        }
        return;
      }
      await manager.update(Payment, { agreementId: agreement.id, status: 'pending' }, { status: 'cancelled', completedAt: new Date() });
      const text = reason || `Cancelled by the ${actor.role.toLowerCase()}.`;
      await this.move(manager, agreement, S.Cancelled, 'cancelled', actor, text, { reason: text });
    });
  }

  private async move(manager: EntityManager, agreement: Agreement, status: string, action: string, actor: User, detail: string | null, changes: Partial<Agreement> = {}) {
    await manager.update(Agreement, { id: agreement.id }, { ...changes, status } as object);
    await this.record(manager, agreement.id, action, actor, detail);
  }

  private async record(manager: EntityManager, agreementId: number, action: string, actor: User | null, detail: string | null, audit = true) {
    await manager.insert(AgreementEvent, { agreementId, action, actorRole: actor?.role ?? 'System', detail });
    if (audit) await this.audit.record({ action: `supervision.${action}`, actor, target: { type: 'agreement', id: agreementId } }, manager);
  }
}
