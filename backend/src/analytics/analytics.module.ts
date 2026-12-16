// Reports computed from the account's own records. Every figure is a query; nothing is estimated.
import { Controller, Get, Module } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { FarmOpsModule } from '../farm-ops/farm-ops.module';
import { MoneyService } from '../farm-ops/money.service';
import { CurrentUser, RequireRoles } from '../rbac/decorators';
import { Role } from '../rbac/roles';
import { todayIst } from '../crops/logic/dates';
import { inForce } from '../supervision/access';
import { supervisorShare } from '../supervision/plans';
import { User } from '../users/user.entity';

type Cell = string | number | null;
interface Report { facts: [string, Cell, ('money')?][]; tables: { title: string; columns: string[]; money?: number[]; bar?: number; rows: Cell[][] }[] }

@ApiTags('Analytics')
@ApiCookieAuth()
@RequireRoles(Role.Farmer, Role.Worker, Role.Supervisor)
@Controller('analytics')
export class AnalyticsController {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly money: MoneyService) {}

  private async rows(sql: string, id: number): Promise<Cell[][]> {
    return (await this.db.query(sql, [id])).map((r: object) => Object.values(r));
  }

  @Get()
  report(@CurrentUser() user: User): Promise<Report> {
    return user.role === 'Farmer' ? this.farmer(user.id) : user.role === 'Worker' ? this.worker(user.id) : this.supervisor(user.id);
  }

  private async farmer(id: number): Promise<Report> {
    const f = await this.money.finance(id);
    const [t] = await this.db.query(`SELECT count(*) FILTER (WHERE status = 'completed')::int AS done, count(*) FILTER (WHERE status = 'unfinished')::int AS missed,
      count(*) FILTER (WHERE status IN ('pending','in_progress','pending_review'))::int AS open FROM tasks WHERE farmer_id = $1 AND mode <> 'inspection'`, [id]);
    return {
      facts: [['Income', f.income, 'money'], ['Expenses', f.expenses, 'money'], ['Net', f.net, 'money'], ['Margin', f.margin === null ? null : `${f.margin}%`],
        ['Wages awaiting payment', f.pendingWages.amount, 'money'], ['Tasks completed', t.done], ['Tasks missed', t.missed], ['Tasks open', t.open]],
      tables: [
        { title: 'Yield history', columns: ['Harvested', 'Crop', 'Area', 'Area unit', 'Yield', 'Yield unit'], rows: await this.rows(
          `SELECT to_char(harvest_date, 'YYYY-MM-DD') AS d, crop_name, area::float, area_unit, actual_yield::float AS y, yield_unit FROM crop_history WHERE farmer_id = $1 ORDER BY harvest_date DESC`, id) },
        { title: 'Net by month', columns: ['Month', 'Income', 'Expenses', 'Net'], money: [1, 2, 3], rows: f.months.map((m) => [m.month, m.income, m.expenses, m.net]) },
        { title: 'Spending by category', columns: ['Category', 'Amount'], money: [1], bar: 1, rows: f.expensesByCategory.map((c) => [c.name, c.amount]) },
        { title: 'Crops', columns: ['Crop', 'Income', 'Expenses'], money: [1, 2], rows: f.crops.map((c) => [c.name, c.income, c.expenses]) },
        { title: 'Work by worker', columns: ['Worker', 'Approved days', 'Hours', 'Wages paid'], money: [3], bar: 2, rows: await this.rows(
          // Each column has its own alias: unaliased expressions both named "coalesce" and one overwrote the other.
          `SELECT u.name AS worker, count(DISTINCT a.date)::int AS days, coalesce(sum(a.hours), 0)::float AS hours,
             (SELECT coalesce(sum(paid_amount), 0)::float FROM wage_payments w WHERE w.farmer_id = $1 AND w.worker_id = u.id AND w.status IN ('paid', 'pending')) AS "wagesPaid"
           FROM attendance a JOIN users u ON u.id = a.worker_id WHERE a.farmer_id = $1 AND a.status = 'approved' GROUP BY u.id, u.name ORDER BY 3 DESC`, id) },
      ],
    };
  }

  private async worker(id: number): Promise<Report> {
    const [a] = await this.db.query(`SELECT count(DISTINCT date)::int AS days, coalesce(sum(hours), 0)::float AS hours FROM attendance WHERE worker_id = $1 AND status = 'approved'`, [id]);
    // Same rules as the earnings page: part-payments count as paid, and only the balance is still due.
    const [w] = await this.db.query(`SELECT coalesce(sum(paid_amount) FILTER (WHERE status IN ('paid', 'pending')), 0)::float AS paid, coalesce(sum(amount - coalesce(paid_amount, 0)) FILTER (WHERE status = 'pending'), 0)::float AS due FROM wage_payments WHERE worker_id = $1`, [id]);
    const [t] = await this.db.query(`SELECT count(*)::int AS done FROM tasks t JOIN task_assignments s ON s.task_id = t.id AND s.response = 'accepted' WHERE s.worker_id = $1 AND t.status = 'completed'`, [id]);
    return {
      facts: [['Approved days', a.days], ['Approved hours', a.hours], ['Paid to you', w.paid, 'money'], ['Awaiting payment', w.due, 'money'], ['Tasks completed', t.done]],
      tables: [
        { title: 'Hours by month', columns: ['Month', 'Days', 'Hours'], bar: 2, rows: await this.rows(
          `SELECT to_char(date, 'YYYY-MM') AS month, count(DISTINCT date)::int, sum(hours)::float FROM attendance WHERE worker_id = $1 AND status = 'approved' GROUP BY 1 ORDER BY 1 DESC`, id) },
        { title: 'Payments by month', columns: ['Month', 'Amount'], money: [1], bar: 1, rows: await this.rows(
          `SELECT to_char(paid_on, 'YYYY-MM') AS month, sum(paid_amount)::float FROM wage_payments WHERE worker_id = $1 AND status IN ('paid', 'pending') AND paid_on IS NOT NULL GROUP BY 1 ORDER BY 1 DESC`, id) },
      ],
    };
  }

  private async supervisor(id: number): Promise<Report> {
    const [v] = await this.db.query(`SELECT count(*) FILTER (WHERE status = 'completed')::int AS done, count(*) FILTER (WHERE status IN ('pending','accepted'))::int AS open FROM visit_requests WHERE supervisor_id = $1`, [id]);
    const [m] = await this.db.query(`SELECT coalesce((SELECT sum(p.amount) FROM payments p JOIN supervision_agreements a ON a.id = p.agreement_id WHERE a.supervisor_id = $1 AND p.status = 'succeeded'), 0)::float AS paid,
      coalesce((SELECT sum(r.amount) FROM refunds r JOIN supervision_agreements a ON a.id = r.agreement_id WHERE a.supervisor_id = $1), 0)::float AS refunded,
      (SELECT count(DISTINCT a.farmer_id)::int FROM supervision_agreements a WHERE a.supervisor_id = $1 AND ${inForce('a', '$2::date')}) AS farmers`, [id, todayIst()]);
    // Shares are rounded per agreement, as on the requests list, so this total matches those rows to the paisa.
    const nets = await this.db.query(`SELECT (p.amount - coalesce(r.amount, 0))::float AS net FROM payments p JOIN supervision_agreements a ON a.id = p.agreement_id
      LEFT JOIN refunds r ON r.agreement_id = a.id WHERE a.supervisor_id = $1 AND p.status = 'succeeded'`, [id]);
    const share = Math.round(nets.reduce((sum: number, r: { net: number }) => sum + supervisorShare(r.net), 0) * 100) / 100;
    return {
      facts: [['Farmers now', m.farmers], ['Visits completed', v.done], ['Visits open', v.open], ['Your share of plan fees', share, 'money'], ['Refunded to farmers', m.refunded, 'money']],
      tables: [
        { title: 'Crop plans by status', columns: ['Status', 'Plans'], bar: 1, rows: await this.rows(
          `SELECT replace(status, '_', ' ') AS status, count(*)::int FROM crop_plans WHERE supervisor_id = $1 AND status <> 'draft' GROUP BY 1 ORDER BY 2 DESC`, id) },
        { title: 'Agreements by month', columns: ['Month', 'Paid agreements', 'Fees before refunds'], money: [2], rows: await this.rows(
          `SELECT to_char(p.completed_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM') AS month, count(*)::int, sum(p.amount)::float FROM payments p JOIN supervision_agreements a ON a.id = p.agreement_id
           WHERE a.supervisor_id = $1 AND p.status = 'succeeded' GROUP BY 1 ORDER BY 1 DESC`, id) },
      ],
    };
  }
}

@Module({ imports: [FarmOpsModule], controllers: [AnalyticsController] })
export class AnalyticsModule {}
