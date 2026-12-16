// Wages (one calculation for preview, payment and slip) and the farm's money.
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull } from 'typeorm';
import { CropPlan } from '../crops/crops.entity';
import { formatDate, todayIst } from '../crops/logic/dates';
import { notify } from '../crops/notices';
import { farmRules, fail, names, once } from './common';
import { EntryDto, EXPENSE_CATEGORIES, INCOME_CATEGORIES, WageCreateDto, WagePayDto, WagePreviewDto } from './dto';
import { Employment, FinanceEntry, WageItem, WagePayment } from './farm-ops.entity';
import { calculateWage, round } from './wage-math';

export interface Line { id: string; date: string; kind: 'income' | 'expense'; category: string; amount: number; description: string; source: string; planId: number | null }

@Injectable()
export class MoneyService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private async job(farmerId: number, employmentId: number) {
    const job = await this.db.manager.findOneBy(Employment, { id: employmentId, farmerId });
    if (!job) throw new NotFoundException('That worker has not worked on your farm.');
    return job;
  }

  /** What is payable now for one employment: approved days and approved tasks not yet in any payment. */
  async preview(farmerId: number, dto: WagePreviewDto, manager: EntityManager = this.db.manager) {
    const job = await this.job(farmerId, dto.employmentId);
    const range = [job.id, job.workerId, dto.from ?? null, dto.to ?? null];
    const days = await manager.query(`SELECT id, to_char(date, 'YYYY-MM-DD') AS date, hours::float, daily_wage::float AS "dailyWage" FROM attendance a
      WHERE employment_id = $1 AND status = 'approved' AND hours > 0 AND ($3::date IS NULL OR date >= $3) AND ($4::date IS NULL OR date <= $4)
        AND NOT EXISTS (SELECT 1 FROM wage_items i WHERE i.kind = 'attendance' AND i.ref_id = a.id AND i.worker_id = $2) ORDER BY date, id`, range);
    const tasks = (await manager.query(`SELECT t.id, t.title, to_char(t.reviewed_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS date,
        (t.estimated_hours / (SELECT count(*) FROM task_assignments x WHERE x.task_id = t.id AND x.response = 'accepted'))::float AS hours,
        a.daily_wage::float AS "dailyWage", t.tip::float AS tip,
        EXISTS (SELECT 1 FROM wage_items i WHERE i.kind = 'tip' AND i.ref_id = t.id AND i.worker_id = $2) AS "tipPaid"
      FROM tasks t JOIN task_assignments a ON a.task_id = t.id AND a.employment_id = $1 AND a.response = 'accepted'
      WHERE t.status = 'completed' AND ($3::date IS NULL OR (t.reviewed_at AT TIME ZONE 'Asia/Kolkata')::date >= $3) AND ($4::date IS NULL OR (t.reviewed_at AT TIME ZONE 'Asia/Kolkata')::date <= $4)
        AND NOT EXISTS (SELECT 1 FROM wage_items i WHERE i.kind = 'task' AND i.ref_id = t.id AND i.worker_id = $2) ORDER BY t.reviewed_at`, range))
      .map(({ tipPaid, ...t }: any) => ({ ...t, hours: round(t.hours), tip: tipPaid ? 0 : t.tip }));
    const people = await names(manager, [job.workerId]);
    // Hours settled by earlier payments, including those made under the first formula.
    const past = await manager.findBy(WagePayment, { employmentId: job.id, status: In(['pending', 'paid']) });
    const earlier = {
      attendedHours: past.reduce((sum, p) => sum + p.breakdown.attendedHours, 0),
      incentiveHours: past.reduce((sum, p) => sum + (p.breakdown.incentiveHours ?? p.breakdown.taskHours), 0),
    };
    // Every approved session of the employment, so weekly limits count days already paid.
    const others = await manager.query(`SELECT id, to_char(date, 'YYYY-MM-DD') AS date, hours::float FROM attendance WHERE employment_id = $1 AND status = 'approved'`, [job.id]);
    const calculation = calculateWage(days, tasks, earlier, await farmRules(manager, farmerId), others);
    // A task with no attended hour left and no tip waits for a later payment.
    return { employmentId: job.id, worker: people.get(job.workerId)!, ...calculation, tasks: calculation.tasks.filter((t) => t.incentiveHours > 0 || t.tip > 0) };
  }

  async create(farmerId: number, dto: WageCreateDto) {
    const job = await this.job(farmerId, dto.employmentId);
    const adjustments = dto.adjustments ?? [];
    await this.db.transaction(async (manager) => {
      // One calculation at a time per employment, so an attended hour cannot earn twice.
      await manager.query('SELECT pg_advisory_xact_lock($1, $2)', [7302, job.id]);
      const calculation = await this.preview(farmerId, dto, manager);
      if (calculation.total <= 0) fail('There is no approved, unpaid work for this worker.');
      const amount = round(calculation.total + adjustments.reduce((sum, a) => sum + a.amount, 0));
      if (amount < calculation.total && amount < round(calculation.guaranteed + calculation.tips)) fail('An adjustment cannot take away guaranteed pay or tips.');
      const payment = await manager.save(WagePayment, {
        farmerId, workerId: job.workerId, employmentId: job.id, periodStart: calculation.periodStart!, periodEnd: calculation.periodEnd!,
        calculated: calculation.total, amount, status: 'pending', notes: dto.notes || null, breakdown: { ...calculation, adjustments },
      });
      const items = [
        ...calculation.days.map((d) => ({ kind: 'attendance' as const, refId: d.id })),
        ...calculation.tasks.filter((t) => t.incentiveHours > 0).map((t) => ({ kind: 'task' as const, refId: t.id })),
        ...calculation.tasks.filter((t) => t.tip > 0).map((t) => ({ kind: 'tip' as const, refId: t.id })),
      ];
      await once(manager.insert(WageItem, items.map((i) => ({ ...i, paymentId: payment.id, workerId: job.workerId }))), 'Some of this work is already in another payment. Calculate again.');
      await notify(manager, job.workerId, 'Wage recorded', `₹${payment.amount} for ${formatDate(payment.periodStart)} to ${formatDate(payment.periodEnd)}, awaiting payment.`, '/worker/earnings', `wage:${payment.id}`);
    });
    return this.payments(farmerId);
  }

  private async paymentViews(payments: WagePayment[]) {
    const people = await names(this.db.manager, payments.flatMap((p) => [p.workerId, p.farmerId]));
    return payments.map((p) => ({ ...p, workerName: people.get(p.workerId)!.name, farmerName: people.get(p.farmerId)!.name, outstanding: p.status === 'pending' ? round(p.amount - (p.paidAmount ?? 0)) : 0 }));
  }

  async payments(farmerId: number) {
    return this.paymentViews(await this.db.manager.find(WagePayment, { where: { farmerId }, order: { id: 'DESC' }, take: 200 }));
  }

  async earnings(workerId: number) {
    const payments = await this.paymentViews(await this.db.manager.find(WagePayment, { where: { workerId, status: In(['pending', 'paid']) }, order: { id: 'DESC' }, take: 200 }));
    // Paid includes part-payments on a pending wage; pending is what is still owed.
    const paid = round(payments.reduce((total, p) => total + (p.paidAmount ?? 0), 0));
    const pending = round(payments.reduce((total, p) => total + p.outstanding, 0));
    return { payments, paid, pending };
  }

  async pay(farmerId: number, id: number, dto: WagePayDto) {
    await this.db.transaction(async (manager) => {
      // Locked, so two submits cannot both settle the same balance.
      const payment = await manager.findOne(WagePayment, { where: { id, farmerId }, lock: { mode: 'pessimistic_write' } });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status !== 'pending') fail('This payment is already settled or cancelled.');
      const { guaranteed, attendanceAmount, tips } = payment.breakdown;
      const owed = guaranteed ?? attendanceAmount;
      const floor = owed === undefined ? 0 : Math.min(payment.amount, round(owed + tips));
      const outstanding = round(payment.amount - (payment.paidAmount ?? 0));
      // No amount is omitted: the whole balance is paid. Nothing above the balance is accepted.
      const amount = dto.paidAmount ?? outstanding;
      if (amount <= 0) fail('There is nothing left to pay.');
      if (amount > outstanding) fail(`Only ₹${outstanding} is outstanding. Enter at most ₹${outstanding}.`);
      const paid = round((payment.paidAmount ?? 0) + amount);
      if (paid < floor) fail(`Pay at least ₹${floor}, the guaranteed pay and tips.`);
      const settled = paid >= payment.amount;
      const updated = await manager.update(WagePayment, { id, status: 'pending' }, {
        status: settled ? 'paid' : 'pending', method: dto.method, reference: dto.reference || null, paidAmount: paid,
        notes: dto.notes || payment.notes, paidOn: todayIst(),
      });
      if (!updated.affected) fail('This payment is already settled or cancelled.');
      const period = `${formatDate(payment.periodStart)} to ${formatDate(payment.periodEnd)}`;
      await notify(manager, payment.workerId, settled ? 'Wage paid' : 'Wage part paid',
        settled ? `₹${paid} for ${period}.` : `₹${amount} paid for ${period}; ₹${round(payment.amount - paid)} still outstanding.`,
        '/worker/earnings', settled ? `paid:${id}` : `part-paid:${id}:${paid}`);
    });
    return this.payments(farmerId);
  }

  async cancel(farmerId: number, id: number) {
    await this.db.transaction(async (manager) => {
      // Money already paid in part cannot be withdrawn by cancelling.
      const updated = await manager.update(WagePayment, { id, farmerId, status: 'pending', paidAmount: IsNull() }, { status: 'cancelled' });
      if (!updated.affected) fail('Only a pending payment with nothing paid can be cancelled.');
      await manager.delete(WageItem, { paymentId: id });
    });
    return this.payments(farmerId);
  }

  // ---- Farm money ----

  /** Every rupee once: typed entries, paid wages, supervision payments and bought stock. */
  async lines(farmerId: number): Promise<Line[]> {
    const rows = await this.db.query(`
      SELECT 'entry-' || id AS id, to_char(date, 'YYYY-MM-DD') AS date, kind, category, amount::float, coalesce(description, '') AS description, 'entry' AS source, plan_id AS "planId" FROM finance_entries WHERE farmer_id = $1
      UNION ALL SELECT 'wage-' || p.id, to_char(p.paid_on, 'YYYY-MM-DD'), 'expense', 'labour', p.paid_amount::float, 'Wages: ' || u.name, 'wage', NULL FROM wage_payments p JOIN users u ON u.id = p.worker_id WHERE p.farmer_id = $1 AND p.status IN ('paid', 'pending') AND p.paid_amount > 0
      UNION ALL SELECT 'supervision-' || id, to_char(completed_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD'), 'expense', 'supervision', amount::float, 'Supervision plan', 'supervision', NULL FROM payments WHERE farmer_id = $1 AND status = 'succeeded'
      UNION ALL SELECT 'refund-' || id, to_char(created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD'), 'expense', 'supervision', -amount::float, 'Refund: unused supervision months', 'refund', NULL FROM refunds WHERE farmer_id = $1
      UNION ALL SELECT 'stock-' || m.id, to_char(m.date, 'YYYY-MM-DD'), 'expense', CASE i.type WHEN 'seeds' THEN 'seeds' WHEN 'fertilizer' THEN 'fertilizer' WHEN 'equipment' THEN 'equipment' WHEN 'water' THEN 'water' ELSE 'others' END, m.cost::float, 'Stock: ' || i.name, 'stock', m.plan_id FROM stock_movements m JOIN inventory_items i ON i.id = m.item_id WHERE m.farmer_id = $1 AND m.cost > 0
      ORDER BY date DESC, id DESC`, [farmerId]);
    return rows;
  }

  async finance(farmerId: number, from?: string, to?: string) {
    const lines = (await this.lines(farmerId)).filter((l) => (!from || l.date >= from) && (!to || l.date <= to));
    const total = (list: Line[]) => round(list.reduce((sum, l) => sum + l.amount, 0));
    const of = (kind: string) => lines.filter((l) => l.kind === kind);
    const group = (list: Line[], key: (l: Line) => string) => [...new Set(list.map(key))].map((name) => ({ name, amount: total(list.filter((l) => key(l) === name)) }));
    const income = total(of('income'));
    const expenses = total(of('expense'));
    const plans = await this.db.manager.findBy(CropPlan, { farmerId });
    const [pending] = await this.db.query(`SELECT coalesce(sum(amount - coalesce(paid_amount, 0)), 0)::float AS amount, count(*)::int AS count FROM wage_payments WHERE farmer_id = $1 AND status = 'pending'`, [farmerId]);
    return {
      income, expenses, net: round(income - expenses), margin: income > 0 ? round(((income - expenses) / income) * 100) : null,
      incomeByCategory: group(of('income'), (l) => l.category), expensesByCategory: group(of('expense'), (l) => l.category),
      months: [...new Set(lines.map((l) => l.date.slice(0, 7)))].sort().reverse().map((month) => {
        const m = lines.filter((l) => l.date.startsWith(month));
        const i = total(m.filter((l) => l.kind === 'income'));
        const e = total(m.filter((l) => l.kind === 'expense'));
        return { month, income: i, expenses: e, net: round(i - e) };
      }),
      crops: plans.map((p) => {
        const mine = lines.filter((l) => l.planId === p.id);
        return { planId: p.id, name: `${p.cropName}, sown ${formatDate(p.sowingDate)}`, income: total(mine.filter((l) => l.kind === 'income')), expenses: total(mine.filter((l) => l.kind === 'expense')) };
      }),
      pendingWages: pending, lines, categories: { income: INCOME_CATEGORIES, expense: EXPENSE_CATEGORIES },
    };
  }

  async saveEntry(farmerId: number, dto: EntryDto, id?: number) {
    if (dto.date > todayIst()) fail('The date cannot be in the future.');
    if (dto.planId && !(await this.db.manager.existsBy(CropPlan, { id: dto.planId, farmerId }))) throw new NotFoundException('Crop plan not found');
    if (id && !(await this.db.manager.existsBy(FinanceEntry, { id, farmerId }))) throw new NotFoundException('Entry not found');
    await this.db.manager.save(FinanceEntry, { ...dto, ...(id && { id }), description: dto.description || null, planId: dto.planId ?? null, farmerId });
    return this.finance(farmerId);
  }

  async removeEntry(farmerId: number, id: number) {
    const done = await this.db.manager.delete(FinanceEntry, { id, farmerId });
    if (!done.affected) throw new NotFoundException('Entry not found');
    return this.finance(farmerId);
  }

}
