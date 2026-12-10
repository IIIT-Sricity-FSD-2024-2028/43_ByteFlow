// Inventory, supervisor visits and reports, and photo evidence.
import { Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { CropPlan } from '../crops/crops.entity';
import { formatDate, todayIst } from '../crops/logic/dates';
import { notify } from '../crops/notices';
import { supervisedFarmers, supervisorOf } from '../crops/supervising';
import { inForce, isAvailable } from '../supervision/access';
import { User } from '../users/user.entity';
import { fail, names, once } from './common';
import { ItemDto, MovementDto, ReportDto, VisitAnswerDto, VisitDto } from './dto';
import { Attachment, Item, Movement, Task, VisitReport, VisitRequest } from './farm-ops.entity';
import { round } from './wage-math';

const MAX_PHOTOS = 3;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

@Injectable()
export class CareService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  // ---- Inventory ----

  async inventory(farmerId: number) {
    const [items, movements] = await Promise.all([
      this.db.manager.find(Item, { where: { farmerId }, order: { name: 'ASC' } }),
      this.db.manager.find(Movement, { where: { farmerId }, order: { id: 'DESC' }, take: 500 }),
    ]);
    return items.map((i) => ({ ...i, status: i.quantity <= 0 ? 'out' : i.quantity <= i.threshold ? 'low' : 'good', movements: movements.filter((m) => m.itemId === i.id) }));
  }

  private async item(farmerId: number, id: number, manager: EntityManager = this.db.manager) {
    const item = await manager.findOne(Item, { where: { id, farmerId }, ...(manager.queryRunner?.isTransactionActive && { lock: { mode: 'pessimistic_write' as const } }) });
    if (!item) throw new NotFoundException('Item not found');
    return item;
  }

  private details(value?: Record<string, string>) {
    return Object.fromEntries(Object.entries(value ?? {}).slice(0, 15).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [k.slice(0, 40), String(v).trim().slice(0, 300)]));
  }

  async saveItem(farmerId: number, dto: ItemDto, id?: number) {
    const { quantity, details, ...fields } = dto;
    const data = { ...fields, location: dto.location || null, notes: dto.notes || null, details: this.details(details), farmerId };
    await this.db.transaction(async (manager) => {
      // The quantity of an existing item changes only through stock records.
      if (id) {
        await this.item(farmerId, id, manager);
        await manager.update(Item, id, data);
      } else {
        const item = await manager.save(Item, { ...data, quantity: quantity ?? 0 });
        if (quantity) await manager.save(Movement, { itemId: item.id, farmerId, kind: 'add', quantity, date: todayIst(), note: 'Opening stock' });
      }
    });
    return this.inventory(farmerId);
  }

  async removeItem(farmerId: number, id: number) {
    await this.item(farmerId, id);
    if (await this.db.manager.query('SELECT 1 FROM stock_movements WHERE item_id = $1 AND cost > 0', [id]).then((r) => r.length)) {
      fail('This item has purchases recorded in finance, so it is kept. Set its quantity to zero instead.');
    }
    await this.db.manager.delete(Movement, { itemId: id });
    await this.db.manager.delete(Item, id);
    return this.inventory(farmerId);
  }

  async move(farmerId: number, id: number, dto: MovementDto) {
    if (dto.date && dto.date > todayIst()) fail('The date cannot be in the future.');
    if (dto.taskId && !(await this.db.manager.existsBy(Task, { id: dto.taskId, farmerId }))) throw new NotFoundException('Task not found');
    if (dto.planId && !(await this.db.manager.existsBy(CropPlan, { id: dto.planId, farmerId }))) throw new NotFoundException('Crop plan not found');
    await this.db.transaction(async (manager) => {
      const item = await this.item(farmerId, id, manager);
      if (dto.kind !== 'correct' && dto.quantity <= 0) fail('Enter a quantity above zero.');
      const change = dto.kind === 'add' ? dto.quantity : dto.kind === 'use' ? -dto.quantity : round(dto.quantity - item.quantity);
      const quantity = round(item.quantity + change);
      if (quantity < 0) fail(`Only ${item.quantity} ${item.unit} is in stock.`);
      await manager.update(Item, id, { quantity });
      const movement = await manager.save(Movement, { itemId: id, farmerId, kind: dto.kind, quantity: change, cost: dto.kind === 'add' ? dto.cost ?? null : null, date: dto.date ?? todayIst(), note: dto.note || null, taskId: dto.taskId ?? null, planId: dto.planId ?? null });
      // Said once, when stock falls to the warning level.
      if (quantity <= item.threshold && item.quantity > item.threshold) {
        await notify(manager, farmerId, `${quantity <= 0 ? 'Out of' : 'Low on'} ${item.name}`, `${quantity} ${item.unit} left; warning level ${item.threshold}.`, '/farmer/inventory', `low:${id}:${movement.id}`);
      }
    });
    return this.inventory(farmerId);
  }

  // ---- Visits ----

  private async agreement(farmerId: number, manager: EntityManager = this.db.manager) {
    const [row] = await manager.query(`SELECT a.supervisor_id AS "supervisorId", a.plan, a.plan_code AS "planCode" FROM supervision_agreements a
      WHERE a.farmer_id = $1 AND ${inForce('a', '$2::date')} ORDER BY a.id DESC LIMIT 1`, [farmerId, todayIst()]);
    return row ?? null;
  }

  /** Accepted and completed requests count, by the Indian month they were made in. */
  async quota(farmerId: number, month = todayIst().slice(0, 7), manager: EntityManager = this.db.manager) {
    const agreement = await this.agreement(farmerId, manager);
    const [{ used }] = await manager.query(`SELECT count(*)::int AS used FROM visit_requests WHERE farmer_id = $1 AND status IN ('accepted', 'completed')
      AND to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') = $2`, [farmerId, month]);
    const limit = agreement?.plan.visitsPerMonth ?? 0;
    const [y, m] = month.split('-').map(Number);
    return { planTitle: agreement?.plan.title ?? null, limit, used, remaining: Math.max(0, limit - used), month, resetsOn: new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10) };
  }

  private async visitViews(requests: VisitRequest[], reports: VisitReport[]) {
    const photos = reports.length ? await this.db.manager.findBy(Attachment, { ownerType: 'report', ownerId: In(reports.map((r) => r.id)) }) : [];
    const people = await names(this.db.manager, [...requests, ...reports].flatMap((r) => [r.farmerId, r.supervisorId]));
    const label = <T extends { farmerId: number; supervisorId: number }>(r: T) => ({ ...r, farmerName: people.get(r.farmerId)!.name, supervisorName: people.get(r.supervisorId)!.name });
    const tasks = requests.length ? await this.db.manager.findBy(Task, { inspectionRequestId: In(requests.map((r) => r.id)) }) : [];
    const withTask = (r: VisitRequest) => ({ ...label(r), task: tasks.filter((t) => t.inspectionRequestId === r.id).map((t) => ({ id: t.id, title: t.title, status: t.status, deadline: t.deadline }))[0] ?? null });
    return { requests: requests.map(withTask), reports: reports.map((r) => ({ ...label(r), photos: photos.filter((p) => p.ownerId === r.id) })) };
  }

  async farmerVisits(farmerId: number) {
    const [requests, reports, quota] = await Promise.all([
      this.db.manager.find(VisitRequest, { where: { farmerId }, order: { id: 'DESC' }, take: 100 }),
      this.db.manager.find(VisitReport, { where: { farmerId, status: 'submitted' }, order: { inspectionDate: 'DESC' }, take: 100 }),
      this.quota(farmerId),
    ]);
    return { ...(await this.visitViews(requests, reports)), quota };
  }

  async requestVisit(farmer: User, dto: VisitDto) {
    const agreement = await this.agreement(farmer.id);
    if (!agreement) fail('An active supervision plan is needed to request a visit.');
    if (!(await isAvailable(this.db.manager, agreement.supervisorId))) fail('Your supervisor is unavailable. Choose another supervisor to request visits.');
    if (dto.preferredDate < todayIst()) fail('Choose today or a later date.');
    const quota = await this.quota(farmer.id);
    if (quota.remaining <= 0) fail(`Your ${quota.planTitle} plan includes ${quota.limit} visit${quota.limit === 1 ? '' : 's'} a month and this month’s are used. You can ask again from ${formatDate(quota.resetsOn)}.`);
    await this.db.transaction(async (manager) => {
      const request = await once(manager.save(VisitRequest, { ...dto, message: dto.message || null, farmerId: farmer.id, supervisorId: agreement.supervisorId, status: 'pending' }), 'You already have a pending request for that date.');
      await notify(manager, agreement.supervisorId, 'Visit requested', `${farmer.name} asks for a visit on ${formatDate(dto.preferredDate)}.`, '/supervisor/inspections', `visit:${request.id}`);
    });
    return this.farmerVisits(farmer.id);
  }

  async cancelVisit(farmerId: number, id: number) {
    const done = await this.db.manager.update(VisitRequest, { id, farmerId, status: 'pending' }, { status: 'cancelled' });
    if (!done.affected) fail('Only a pending request can be cancelled.');
    return this.farmerVisits(farmerId);
  }

  async supervisorVisits(supervisorId: number) {
    const farmers = await supervisedFarmers(this.db.manager, supervisorId);
    const where = { supervisorId, farmerId: In(farmers) };
    const [requests, reports] = await Promise.all([
      this.db.manager.find(VisitRequest, { where, order: { id: 'DESC' }, take: 200 }),
      this.db.manager.find(VisitReport, { where, order: { inspectionDate: 'DESC' }, take: 200 }),
    ]);
    const people = await names(this.db.manager, farmers);
    return { ...(await this.visitViews(requests, reports)), farmers: farmers.map((id) => people.get(id)!) };
  }

  async answerVisit(supervisor: User, id: number, dto: VisitAnswerDto) {
    const request = await this.db.manager.findOneBy(VisitRequest, { id, supervisorId: supervisor.id });
    if (!request || (await supervisorOf(this.db.manager, request.farmerId)) !== supervisor.id) throw new NotFoundException('Visit request not found');
    if (dto.scheduledDate && dto.scheduledDate < todayIst()) fail('Choose today or a later date.');
    await this.db.transaction(async (manager) => {
      // One answer at a time per farmer, so the monthly allowance cannot be overrun.
      await manager.query('SELECT pg_advisory_xact_lock($1, $2)', [7301, request.farmerId]);
      const accept = dto.decision === 'accept';
      if (accept) {
        const month = todayIst(request.createdAt).slice(0, 7);
        if ((await this.quota(request.farmerId, month, manager)).remaining <= 0) fail('The farmer’s visits for that month are already used.');
      }
      const done = await manager.update(VisitRequest, { id, status: 'pending' }, { status: accept ? 'accepted' : 'rejected', responseNote: dto.note || null, scheduledDate: accept ? dto.scheduledDate ?? request.preferredDate : null });
      if (!done.affected) fail('This request has already been answered.');
      if (accept) await this.inspectionTask(manager, request, dto.scheduledDate ?? request.preferredDate);
      await notify(manager, request.farmerId, `Visit ${accept ? 'accepted' : 'declined'}`, accept ? `Planned for ${formatDate(dto.scheduledDate ?? request.preferredDate)}.` : dto.note || 'Your supervisor declined the request.', '/farmer/visits', `visit-answer:${id}`);
    });
    return this.supervisorVisits(supervisor.id);
  }

  /** One task for each accepted visit, as in the original application. The index refuses a second. */
  private async inspectionTask(manager: EntityManager, request: VisitRequest, date: string) {
    if (await manager.existsBy(Task, { inspectionRequestId: request.id })) return;
    await manager.save(Task, {
      farmerId: request.farmerId, inspectionRequestId: request.id, planId: null, activityId: null, mode: 'inspection', status: 'pending',
      priority: 'medium', title: 'Farm Inspection', description: request.message, deadline: date, estimatedHours: 0,
    });
  }

  async saveReport(supervisor: User, dto: ReportDto, id?: number) {
    const existing = id ? await this.db.manager.findOneBy(VisitReport, { id, supervisorId: supervisor.id }) : null;
    if (id && !existing) throw new NotFoundException('Report not found');
    if (existing?.status === 'submitted') fail('A submitted report cannot be changed.');
    const requestId = existing ? existing.requestId : dto.requestId ?? null;
    let farmerId = existing?.farmerId ?? dto.farmerId;
    if (requestId) {
      const request = await this.db.manager.findOneBy(VisitRequest, { id: requestId, supervisorId: supervisor.id });
      if (!request) throw new NotFoundException('Visit request not found');
      if (request.status !== 'accepted') fail('Only an accepted visit can be reported on.');
      farmerId = request.farmerId;
    }
    if (!farmerId || !(await supervisedFarmers(this.db.manager, supervisor.id)).includes(farmerId)) throw new NotFoundException('Farmer not found');
    if (dto.inspectionDate > todayIst()) fail('The inspection date cannot be in the future.');
    if (dto.submit && !(dto.observations && dto.recommendations)) fail('Add observations and recommendations before submitting.');
    const { submit, requestId: _r, farmerId: _f, ...fields } = dto;
    const reportId = await this.db.transaction(async (manager) => {
      const report = await once(manager.save(VisitReport, {
        ...fields, ...(id && { id }), requestId, farmerId: farmerId!, supervisorId: supervisor.id, observations: dto.observations || null,
        recommendations: dto.recommendations || null, compliance: dto.compliance ?? [], followUpDate: dto.followUpDate || null, priority: dto.priority || null,
        status: submit ? 'submitted' : 'draft',
      }), 'This visit already has a report.');
      if (submit) {
        if (requestId) {
          await manager.update(VisitRequest, requestId, { status: 'completed' });
          await manager.update(Task, { inspectionRequestId: requestId }, { status: 'completed', progress: 100, reviewedAt: new Date() });
        }
        await notify(manager, farmerId!, 'Visit report ready', `From your visit on ${formatDate(dto.inspectionDate)}.`, '/farmer/visits', `report:${report.id}`);
      }
      return report.id;
    });
    return { ...(await this.supervisorVisits(supervisor.id)), savedId: reportId };
  }

  // ---- Photos ----

  async addPhoto(owner: 'issue' | 'report', ownerId: number, file?: { originalname: string; buffer: Buffer; size: number }) {
    if (!file) fail('Choose a photo.');
    const png = file!.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const jpeg = file!.buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    if (!png && !jpeg) fail('Attach a PNG or JPEG photo.');
    if (file!.size > MAX_PHOTO_BYTES) fail('The photo must be 2 MB or smaller.');
    if ((await this.db.manager.countBy(Attachment, { ownerType: owner, ownerId })) >= MAX_PHOTOS) fail(`Attach at most ${MAX_PHOTOS} photos.`);
    await this.db.manager.insert(Attachment, { ownerType: owner, ownerId, name: file!.originalname.slice(0, 150), mime: png ? 'image/png' : 'image/jpeg', size: file!.size, data: file!.buffer });
    return { added: true };
  }

  async photo(owner: 'issue' | 'report', ownerId: number, photoId: number) {
    const found = await this.db.manager.createQueryBuilder(Attachment, 'a').addSelect('a.data').where('a.id = :photoId AND a.ownerType = :owner AND a.ownerId = :ownerId', { photoId, owner, ownerId }).getOne();
    if (!found) throw new NotFoundException('Photo not found');
    return new StreamableFile(found.data, { type: found.mime, disposition: 'inline' });
  }
}
