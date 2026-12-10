// Finding workers and farms, invitations and applications, employment, attendance and leave.
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { addDays, daysBetween, formatDate, todayIst } from '../crops/logic/dates';
import { notify } from '../crops/notices';
import { haversineMeters } from '../crops/weather/geo.util';
import { User } from '../users/user.entity';
import { activeEmployment, activeStaff, checkWage, fail, myEmployee, myJob, names, once } from './common';
import { ApplyDto, CheckInDto, InviteDto, LeaveDto, PointDto, RespondDto } from './dto';
import { Assignment, Attendance, AttendancePoint, Employment, EmploymentEvent, HireRequest, Leave, Task } from './farm-ops.entity';
import { verifyLocation } from './location-check';
import { farmAccess, inForce } from '../supervision/access';
import { round } from './wage-math';

const WORKER_LINK = '/worker/farm';
const km = (a: any, b: any) => (a && b ? Math.round(haversineMeters(a, b) / 100) / 10 : null);

@Injectable()
export class WorkforceService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private farmPlace(manager: EntityManager, farmerId: number) {
    return manager.query(`SELECT latitude::float, longitude::float, village_town AS "villageTown", district FROM farm_locations WHERE farmer_id = $1`, [farmerId]).then((r) => r[0] ?? null);
  }

  /** Workers with a finished profile who are free to join, nearest first. No contact details until there is a link. */
  async findWorkers(farmerId: number, filter: { search?: string; skill?: string; availability?: string; maxKm?: number }) {
    const place = await this.farmPlace(this.db.manager, farmerId);
    const rows = await this.db.query(`SELECT u.id, u.name, p.skills, p.experience_years AS "experienceYears", p.availability,
        (SELECT average::float FROM rating_profiles r WHERE r.user_id = u.id) AS "rating",
        l.village_town AS "villageTown", l.district, l.latitude::float, l.longitude::float
      FROM users u JOIN worker_profiles p ON p.user_id = u.id JOIN worker_locations l ON l.worker_id = u.id
      WHERE u.role = 'Worker' AND u.status = 'active' AND p.availability <> 'Not available'
        AND NOT EXISTS (SELECT 1 FROM employments e WHERE e.worker_id = u.id AND e.ended_at IS NULL)`);
    const pending = await this.db.manager.findBy(HireRequest, { farmerId, status: 'pending' });
    const needle = filter.search?.toLowerCase();
    const skill = filter.skill?.toLowerCase();
    return rows
      .map(({ latitude, longitude, ...w }: any) => ({ ...w, distanceKm: km(place, { latitude, longitude }), requested: pending.some((r) => r.workerId === w.id) }))
      .filter((w: any) => (!needle || `${w.name} ${w.villageTown} ${w.district}`.toLowerCase().includes(needle))
        && (!skill || (w.skills ?? []).some((s: string) => s.toLowerCase().includes(skill)))
        && (!filter.availability || w.availability === filter.availability)
        && (!filter.maxKm || (w.distanceKm !== null && w.distanceKm <= filter.maxKm)))
      .sort((a: any, b: any) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9))
      .slice(0, 100);
  }

  /** Farms a worker may apply to: those with active supervision. */
  async findFarms(workerId: number, search?: string) {
    const [mine] = await this.db.query('SELECT latitude::float, longitude::float FROM worker_locations WHERE worker_id = $1', [workerId]);
    const rows = await this.db.query(`SELECT u.id, u.name, p.farm_name AS "farmName", l.village_town AS "villageTown", l.district, l.latitude::float, l.longitude::float
      FROM users u JOIN farmer_profiles p ON p.user_id = u.id JOIN farm_locations l ON l.farmer_id = u.id
      WHERE u.status = 'active' AND EXISTS (SELECT 1 FROM supervision_agreements a WHERE a.farmer_id = u.id AND ${inForce('a', '$1::date')})`, [todayIst()]);
    const needle = search?.toLowerCase();
    return rows.map(({ latitude, longitude, ...f }: any) => ({ ...f, distanceKm: km(mine, { latitude, longitude }) }))
      .filter((f: any) => !needle || `${f.name} ${f.farmName} ${f.villageTown} ${f.district}`.toLowerCase().includes(needle))
      .sort((a: any, b: any) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9))
      .slice(0, 100);
  }

  private async requestViews(requests: HireRequest[]) {
    const people = await names(this.db.manager, requests.flatMap((r) => [r.farmerId, r.workerId]));
    // A phone number is shared once someone has reached out or been hired.
    return requests.map((r) => ({
      ...r,
      worker: { ...people.get(r.workerId)!, phone: r.direction === 'application' || r.status === 'accepted' ? people.get(r.workerId)!.phone : null },
      farmer: people.get(r.farmerId)!,
    }));
  }

  async invite(farmer: User, dto: InviteDto) {
    let workerId = dto.workerId;
    if (!workerId) {
      const value = dto.identifier || fail('Enter the worker’s email or phone number.');
      const digits = value.replace(/\D/g, '').slice(-10);
      const [found] = await this.db.query(`SELECT id FROM users WHERE role = 'Worker' AND (lower(email) = lower($1) OR ($2 <> '' AND right(phone, 10) = $2))`, [value, value.includes('@') ? '' : digits]);
      workerId = found?.id ?? fail('No worker is registered with that email or phone number.');
    }
    const worker = await this.db.manager.findOneBy(User, { id: workerId!, role: 'Worker' as any, status: 'active' as any });
    if (!worker?.profileCompleted) throw new NotFoundException('That worker has not finished setting up their profile.');
    const job = await activeEmployment(this.db.manager, worker.id);
    if (job) fail(job.farmerId === farmer.id ? 'This worker is already on your farm.' : 'This worker is working for another farmer.');
    await checkWage(this.db.manager, farmer.id, dto.dailyWage);
    await this.db.transaction(async (manager) => {
      const request = await once(manager.save(HireRequest, { farmerId: farmer.id, workerId: worker.id, direction: 'invitation', dailyWage: dto.dailyWage, message: dto.message || null, status: 'pending' }),
        'There is already a pending request with this worker.');
      await notify(manager, worker.id, 'A farmer invited you', `${farmer.name} offers ₹${dto.dailyWage} a day.`, WORKER_LINK, `invite:${request.id}`);
    });
    return this.farmerOverview(farmer.id);
  }

  async apply(worker: User, dto: ApplyDto) {
    if (await activeEmployment(this.db.manager, worker.id)) fail('Leave your current farm before applying to another.');
    const farms = await this.findFarms(worker.id);
    if (!farms.some((f: any) => f.id === dto.farmerId)) throw new NotFoundException('Farm not found');
    await this.db.transaction(async (manager) => {
      const request = await once(manager.save(HireRequest, { farmerId: dto.farmerId, workerId: worker.id, direction: 'application', message: dto.message || null, status: 'pending' }),
        'There is already a pending request with this farmer.');
      await notify(manager, dto.farmerId, 'A worker asked to join', `${worker.name} applied to work on your farm.`, '/farmer/team', `apply:${request.id}`);
    });
    return this.workerOverview(worker.id);
  }

  /** The other side answers: the worker an invitation, the farmer an application. */
  async respond(user: User, id: number, dto: RespondDto) {
    const asFarmer = user.role === 'Farmer';
    await this.db.transaction(async (manager) => {
      const request = await manager.findOne(HireRequest, { where: { id, ...(asFarmer ? { farmerId: user.id } : { workerId: user.id }) }, lock: { mode: 'pessimistic_write' } });
      if (!request) throw new NotFoundException('Request not found');
      if (request.status !== 'pending') fail('This request has already been answered.');
      if (request.direction !== (asFarmer ? 'application' : 'invitation')) fail('The other person has to answer this request.');
      const other = asFarmer ? request.workerId : request.farmerId;
      const link = asFarmer ? WORKER_LINK : '/farmer/team';
      if (dto.decision === 'accept') await this.openFarm(request.farmerId);
      if (dto.decision === 'reject') {
        await manager.update(HireRequest, id, { status: 'rejected', reason: dto.reason || null, respondedAt: new Date() });
        return notify(manager, other, 'Work request declined', `${user.name} declined.${dto.reason ? ' ' + dto.reason : ''}`, link, `answer:${id}`);
      }
      const dailyWage = (asFarmer ? dto.dailyWage : request.dailyWage) ?? fail('Enter the daily wage.');
      await checkWage(manager, request.farmerId, dailyWage);
      const job = await once(manager.save(Employment, { farmerId: request.farmerId, workerId: request.workerId, dailyWage }), 'This worker already has an employer.');
      await manager.save(EmploymentEvent, { employmentId: job.id, action: 'started', detail: `₹${dailyWage} a day` });
      await manager.update(HireRequest, id, { status: 'accepted', dailyWage, respondedAt: new Date() });
      await notify(manager, other, 'Work request accepted', `${user.name} accepted. Daily wage ₹${dailyWage}.`, link, `answer:${id}`);
    });
    return asFarmer ? this.farmerOverview(user.id) : this.workerOverview(user.id);
  }

  async withdraw(user: User, id: number) {
    const request = await this.db.manager.findOneBy(HireRequest, { id, status: 'pending', ...(user.role === 'Farmer' ? { farmerId: user.id, direction: 'invitation' } : { workerId: user.id, direction: 'application' }) });
    if (!request) throw new NotFoundException('Only your own pending request can be withdrawn.');
    await this.db.manager.update(HireRequest, id, { status: 'cancelled', respondedAt: new Date() });
    return user.role === 'Farmer' ? this.farmerOverview(user.id) : this.workerOverview(user.id);
  }

  private async jobViews(jobs: Employment[]) {
    const ids = jobs.map((j) => j.id);
    const [people, events] = await Promise.all([
      names(this.db.manager, jobs.flatMap((j) => [j.farmerId, j.workerId])),
      ids.length ? this.db.manager.find(EmploymentEvent, { where: { employmentId: In(ids) }, order: { id: 'ASC' } }) : [],
    ]);
    return jobs.map((j) => ({ ...j, worker: people.get(j.workerId)!, farmer: people.get(j.farmerId)!, events: events.filter((e) => e.employmentId === j.id) }));
  }

  async farmerOverview(farmerId: number) {
    const [jobs, requests, point, place] = await Promise.all([
      this.db.manager.find(Employment, { where: { farmerId }, order: { id: 'DESC' } }),
      this.db.manager.find(HireRequest, { where: { farmerId }, order: { id: 'DESC' }, take: 50 }),
      this.db.manager.findOneBy(AttendancePoint, { farmerId }),
      this.farmPlace(this.db.manager, farmerId),
    ]);
    const profiles = jobs.length ? await this.db.query('SELECT user_id AS id, skills, experience_years AS "experienceYears", availability FROM worker_profiles WHERE user_id = ANY($1)', [jobs.map((j) => j.workerId)]) : [];
    const present = await this.db.manager.findBy(Attendance, { farmerId, date: todayIst(), status: 'present' });
    const views = await this.jobViews(jobs);
    return {
      staff: views.filter((j) => !j.endedAt).map((j) => ({ ...j, profile: profiles.find((p: any) => p.id === j.workerId) ?? null, checkedIn: present.some((a) => a.employmentId === j.id) })),
      former: views.filter((j) => j.endedAt), requests: await this.requestViews(requests), attendancePoint: point,
      farmPlace: place && { latitude: place.latitude, longitude: place.longitude },
    };
  }

  async workerOverview(workerId: number) {
    const [jobs, requests] = await Promise.all([
      this.db.manager.find(Employment, { where: { workerId }, order: { id: 'DESC' } }),
      this.db.manager.find(HireRequest, { where: { workerId }, order: { id: 'DESC' }, take: 50 }),
    ]);
    const views = await this.jobViews(jobs);
    return { job: views.find((j) => !j.endedAt) ?? null, former: views.filter((j) => j.endedAt), requests: await this.requestViews(requests) };
  }

  async setWage(farmerId: number, workerId: number, dailyWage: number) {
    const job = await myEmployee(this.db.manager, farmerId, workerId);
    await checkWage(this.db.manager, farmerId, dailyWage);
    if (job.dailyWage !== dailyWage) {
      await this.db.transaction(async (manager) => {
        await manager.update(Employment, job.id, { dailyWage });
        await manager.save(EmploymentEvent, { employmentId: job.id, action: 'wage_changed', detail: `₹${job.dailyWage} to ₹${dailyWage} a day` });
        await notify(manager, workerId, 'Your daily wage changed', `It is now ₹${dailyWage}. Days already worked keep their rate.`, WORKER_LINK);
      });
    }
    return this.farmerOverview(farmerId);
  }

  /** Either side ends it. What was earned stays payable; current work and future leave do not carry over. */
  async end(user: User, workerId: number, reason?: string) {
    const asFarmer = user.role === 'Farmer';
    const job = asFarmer ? await myEmployee(this.db.manager, user.id, workerId) : await myJob(this.db.manager, user.id);
    await this.db.transaction(async (manager) => {
      const by = asFarmer ? 'farmer' : 'worker';
      await manager.update(Employment, job.id, { endedAt: new Date(), endedBy: by, endReason: reason || null });
      await manager.save(EmploymentEvent, { employmentId: job.id, action: 'ended', detail: `By the ${by}${reason ? ': ' + reason : ''}` });
      // An open shift closes now and waits for the former employer's decision.
      for (const shift of await manager.findBy(Attendance, { employmentId: job.id, status: In(['pending_checkin', 'present']) })) {
        const now = new Date();
        await manager.update(Attendance, shift.id, { status: 'pending_checkout', checkOut: now, hours: round(Math.min(24, (now.getTime() - shift.checkIn.getTime()) / 3_600_000)) });
      }
      await manager.createQueryBuilder().update(Leave).set({ status: 'cancelled', decidedAt: new Date() })
        .where('employment_id = :id AND (status = :pending OR (status = :approved AND start_date > :today))', { id: job.id, pending: 'pending', approved: 'approved', today: todayIst() }).execute();
      // Unfinished tasks go back to the farmer; work already submitted can still be reviewed and paid.
      const mine = await manager.findBy(Assignment, { employmentId: job.id });
      for (const task of mine.length ? await manager.findBy(Task, { id: In(mine.map((a) => a.taskId)), status: In(['pending', 'in_progress']) }) : []) {
        await manager.delete(Assignment, { taskId: task.id, employmentId: job.id });
        if (!(await manager.existsBy(Assignment, { taskId: task.id }))) await manager.update(Task, task.id, { status: 'pending', mode: 'direct', progress: 0, startedAt: null });
      }
      await notify(manager, asFarmer ? job.workerId : job.farmerId, 'Employment ended', `${user.name} ended the employment.${reason ? ' ' + reason : ''}`, asFarmer ? WORKER_LINK : '/farmer/team', `ended:${job.id}`);
    });
    return asFarmer ? this.farmerOverview(user.id) : this.workerOverview(user.id);
  }

  async setPoint(farmerId: number, dto: PointDto) {
    await this.db.manager.upsert(AttendancePoint, { farmerId, ...dto }, ['farmerId']);
    return this.farmerOverview(farmerId);
  }

  /** New work needs the farmer's term to be running. */
  private async openFarm(farmerId: number) {
    if ((await farmAccess(this.db.manager, farmerId)) !== 'full') fail('This farm’s supervision term has ended, so new work is paused.');
  }

  // ---- Attendance ----

  async checkIn(worker: User, dto: CheckInDto) {
    const job = await myJob(this.db.manager, worker.id);
    await this.openFarm(job.farmerId);
    const date = todayIst();
    const onLeave = await this.db.query(`SELECT 1 FROM leaves WHERE worker_id = $1 AND status = 'approved' AND $2::date BETWEEN start_date AND end_date`, [worker.id, date]);
    if (onLeave.length) fail('You are on approved leave today.');
    const point = await this.db.manager.findOneBy(AttendancePoint, { farmerId: job.farmerId });
    await this.db.transaction(async (manager) => {
      const record = await once(manager.save(Attendance, {
        employmentId: job.id, farmerId: job.farmerId, workerId: worker.id, date, checkIn: new Date(), status: 'pending_checkin',
        dailyWage: job.dailyWage, verification: verifyLocation(point, dto.location, dto.locationError),
      }), 'You are already checked in today.');
      await notify(manager, job.farmerId, `${worker.name} checked in`, 'Approve or reject the check-in.', '/farmer/team/attendance', `checkin:${record.id}`);
    });
    return this.workerAttendance(worker.id);
  }

  async checkOut(worker: User) {
    const record = await this.db.manager.findOneBy(Attendance, { workerId: worker.id, date: todayIst(), status: In(['pending_checkin', 'present']) });
    if (!record) fail('Check in first.');
    if (record!.status === 'pending_checkin') fail('Your check-in is still waiting for the farmer’s approval.');
    const now = new Date();
    await this.db.transaction(async (manager) => {
      await manager.update(Attendance, record!.id, { status: 'pending_checkout', checkOut: now, hours: round((now.getTime() - record!.checkIn.getTime()) / 3_600_000) });
      await notify(manager, record!.farmerId, `${worker.name} checked out`, 'Approve or reject the day.', '/farmer/team/attendance', `checkout:${record!.id}`);
    });
    return this.workerAttendance(worker.id);
  }

  async workerAttendance(workerId: number) {
    const records = await this.db.manager.find(Attendance, { where: { workerId }, order: { date: 'DESC', id: 'DESC' }, take: 120 });
    return { today: todayIst(), records };
  }

  async farmerAttendance(farmerId: number, workerId?: number) {
    const records = await this.db.manager.find(Attendance, { where: { farmerId, ...(workerId && { workerId }) }, order: { date: 'DESC', id: 'DESC' }, take: 200 });
    const people = await names(this.db.manager, records.map((r) => r.workerId));
    return records.map((r) => ({ ...r, workerName: people.get(r.workerId)!.name }));
  }

  async decideAttendance(farmerId: number, id: number, decision: string) {
    const record = await this.db.manager.findOneBy(Attendance, { id, farmerId });
    if (!record) throw new NotFoundException('Attendance not found');
    if (!['pending_checkin', 'pending_checkout'].includes(record.status)) fail('Only a pending record can be decided.');
    const status = decision === 'reject' ? 'rejected' : record.status === 'pending_checkin' ? 'present' : 'approved';
    await this.db.transaction(async (manager) => {
      const updated = await manager.update(Attendance, { id, status: record.status }, { status, ...(status === 'rejected' && { hours: 0 }) });
      if (!updated.affected) fail('This record has already changed. Reload the page.');
      await notify(manager, record.workerId, `Attendance ${status === 'rejected' ? 'rejected' : 'approved'}`, `For ${formatDate(record.date)}.`, '/worker/attendance', `attendance:${id}:${status}`);
    });
    return this.farmerAttendance(farmerId);
  }

  // ---- Leave ----

  async requestLeave(worker: User, dto: LeaveDto) {
    const job = await myJob(this.db.manager, worker.id);
    const tomorrow = addDays(todayIst(), 1);
    const last = addDays(tomorrow, 59);
    if (dto.endDate < dto.startDate) fail('The end date is before the start date.');
    if (dto.startDate < tomorrow || dto.endDate > last) fail('Leave must be between tomorrow and 60 days from now.');
    const days = daysBetween(dto.startDate, dto.endDate) + 1;
    if (days > 30) fail('A leave request cannot exceed 30 days.');
    const clash = await this.db.query(`SELECT 1 FROM leaves WHERE worker_id = $1 AND status IN ('pending', 'approved') AND start_date <= $3 AND end_date >= $2`, [worker.id, dto.startDate, dto.endDate]);
    if (clash.length) fail('You already have leave pending or approved in those dates.');
    await this.db.transaction(async (manager) => {
      const leave = await manager.save(Leave, { ...dto, days, employmentId: job.id, farmerId: job.farmerId, workerId: worker.id, status: 'pending' });
      await notify(manager, job.farmerId, `${worker.name} asked for leave`, `${formatDate(dto.startDate)} to ${formatDate(dto.endDate)}.`, '/farmer/team/leave', `leave:${leave.id}`);
    });
    return this.workerLeave(worker.id);
  }

  workerLeave(workerId: number) {
    return this.db.manager.find(Leave, { where: { workerId }, order: { id: 'DESC' }, take: 60 });
  }

  async cancelLeave(workerId: number, id: number) {
    const done = await this.db.manager.update(Leave, { id, workerId, status: 'pending' }, { status: 'cancelled', decidedAt: new Date() });
    if (!done.affected) fail('Only a pending request can be withdrawn.');
    return this.workerLeave(workerId);
  }

  async farmerLeave(farmerId: number) {
    const leaves = await this.db.manager.find(Leave, { where: { farmerId }, order: { id: 'DESC' }, take: 100 });
    const people = await names(this.db.manager, leaves.map((l) => l.workerId));
    return leaves.map((l) => ({ ...l, workerName: people.get(l.workerId)!.name }));
  }

  async decideLeave(farmerId: number, id: number, decision: string) {
    const leave = await this.db.manager.findOneBy(Leave, { id, farmerId, status: 'pending' });
    if (!leave) throw new NotFoundException('No pending leave request found.');
    const status = decision === 'approve' ? 'approved' : 'rejected';
    await this.db.transaction(async (manager) => {
      await manager.update(Leave, id, { status, decidedAt: new Date() });
      await notify(manager, leave.workerId, `Leave ${status}`, `${formatDate(leave.startDate)} to ${formatDate(leave.endDate)}.`, '/worker/leave', `leave-decision:${id}`);
    });
    return this.farmerLeave(farmerId);
  }
}
