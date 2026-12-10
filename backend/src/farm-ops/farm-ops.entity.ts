// Records of work on a farm. Every record names its farmer, and workforce records their employment.
import { Column, CreateDateColumn, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { numeric } from '../common/place.entity';

const money = { type: 'numeric' as const, precision: 12, scale: 2, transformer: numeric };
const int = (name: string) => ({ name, type: 'int' as const });
const maybeInt = (name: string) => ({ name, type: 'int' as const, nullable: true });
const text = (length: number) => ({ type: 'varchar' as const, length });
const maybeText = (length: number, name?: string) => ({ ...(name && { name }), type: 'varchar' as const, length, nullable: true });
const at = (name: string) => ({ name, type: 'timestamptz' as const, nullable: true });

@Entity('employment_requests')
@Index(['farmerId', 'workerId'], { unique: true, where: `status = 'pending'` })
export class HireRequest {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('farmer_id')) farmerId: number;
  @Column(int('worker_id')) workerId: number;
  @Column(text(12)) direction: 'invitation' | 'application';
  @Column({ ...money, name: 'daily_wage', nullable: true }) dailyWage: number | null;
  @Column(maybeText(500)) message: string | null;
  @Column(text(12)) status: string;
  @Column(maybeText(500)) reason: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @Column(at('responded_at')) respondedAt: Date | null;
}

/** One worker works for one farmer at a time; the database holds that rule. */
@Entity('employments')
@Index('UQ_employments_active_worker', ['workerId'], { unique: true, where: 'ended_at IS NULL' })
export class Employment {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('farmer_id')) farmerId: number;
  @Column(int('worker_id')) workerId: number;
  @Column({ ...money, name: 'daily_wage' }) dailyWage: number;
  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' }) startedAt: Date;
  @Column(at('ended_at')) endedAt: Date | null;
  @Column(maybeText(10, 'ended_by')) endedBy: string | null;
  @Column(maybeText(500, 'end_reason')) endReason: string | null;
}

@Entity('employment_events')
export class EmploymentEvent {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('employment_id')) employmentId: number;
  @Column(text(20)) action: string;
  @Column(maybeText(500)) detail: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('attendance_points')
export class AttendancePoint {
  @PrimaryColumn(int('farmer_id')) farmerId: number;
  @Column({ type: 'numeric', precision: 9, scale: 6, transformer: numeric }) latitude: number;
  @Column({ type: 'numeric', precision: 9, scale: 6, transformer: numeric }) longitude: number;
  @Column(int('radius_meters')) radiusMeters: number;
}

@Entity('attendance')
@Index(['workerId', 'date'], { unique: true, where: `status IN ('pending_checkin', 'present')` })
export class Attendance {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('employment_id')) employmentId: number;
  @Column(int('farmer_id')) farmerId: number;
  @Column(int('worker_id')) workerId: number;
  @Column({ type: 'date' }) date: string;
  @Column({ name: 'check_in', type: 'timestamptz' }) checkIn: Date;
  @Column(at('check_out')) checkOut: Date | null;
  @Column(text(20)) status: string;
  @Column({ type: 'numeric', precision: 6, scale: 2, default: 0, transformer: numeric }) hours: number;
  // The wage rate when the day was worked, so later changes do not rewrite it.
  @Column({ ...money, name: 'daily_wage' }) dailyWage: number;
  @Column({ type: 'jsonb' }) verification: { status: string; message: string; distanceMeters?: number; accuracyMeters?: number };
}

@Entity('leaves')
@Index(['workerId'])
export class Leave {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('employment_id')) employmentId: number;
  @Column(int('farmer_id')) farmerId: number;
  @Column(int('worker_id')) workerId: number;
  @Column(text(20)) type: string;
  @Column({ name: 'start_date', type: 'date' }) startDate: string;
  @Column({ name: 'end_date', type: 'date' }) endDate: string;
  @Column(int('days')) days: number;
  @Column(text(500)) reason: string;
  @Column(text(12)) status: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @Column(at('decided_at')) decidedAt: Date | null;
}

@Entity('tasks')
@Index('UQ_tasks_inspection_request', ['inspectionRequestId'], { unique: true, where: 'inspection_request_id IS NOT NULL' })
@Index(['planId', 'activityId'], { unique: true, where: `status IN ('pending', 'in_progress', 'pending_review')` })
export class Task {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column(int('farmer_id')) farmerId: number;
  // Empty for an inspection task, which comes from a visit request instead of a crop activity.
  @Column(maybeInt('plan_id')) planId: number | null;
  @Column(maybeText(60, 'activity_id')) activityId: string | null;
  @Column(maybeInt('inspection_request_id')) inspectionRequestId: number | null;
  @Column(text(120)) title: string;
  @Column(maybeText(2000)) description: string | null;
  @Column(text(20)) status: string;
  @Column(text(10)) priority: string;
  @Column({ type: 'date' }) deadline: string;
  @Column({ name: 'estimated_hours', type: 'numeric', precision: 6, scale: 2, transformer: numeric }) estimatedHours: number;
  @Column(maybeText(200)) location: string | null;
  @Column(maybeText(200)) equipment: string | null;
  // "direct": the farmer chose the workers. "open": announced, first checked-in worker takes it.
  // "inspection": the supervisor's own task for an accepted visit.
  @Column(text(10)) mode: 'direct' | 'open' | 'inspection';
  @Column({ ...money, default: 0 }) tip: number;
  @Column({ type: 'smallint', default: 0 }) progress: number;
  @Column(at('started_at')) startedAt: Date | null;
  @Column({ name: 'start_location', type: 'jsonb', nullable: true }) startLocation: object | null;
  @Column(maybeText(1000)) note: string | null;
  @Column(at('submitted_at')) submittedAt: Date | null;
  @Column(at('reviewed_at')) reviewedAt: Date | null;
  @Column(maybeText(1000, 'review_note')) reviewNote: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('task_assignments')
@Index(['taskId', 'workerId'], { unique: true })
export class Assignment {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('task_id')) taskId: number;
  @Column(int('worker_id')) workerId: number;
  @Column(int('employment_id')) employmentId: number;
  @Column(text(10)) response: string;
  @Column(at('respond_by')) respondBy: Date | null;
  // The rate when the work was approved.
  @Column({ ...money, name: 'daily_wage', nullable: true }) dailyWage: number | null;
}

@Entity('issues')
export class Issue {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column(int('reporter_id')) reporterId: number;
  @Column({ name: 'reporter_role', ...text(10) }) reporterRole: string;
  @Index() @Column(int('farmer_id')) farmerId: number;
  @Column(maybeInt('task_id')) taskId: number | null;
  @Column(text(20)) category: string;
  @Column(text(10)) priority: string;
  @Column(text(120)) title: string;
  @Column(text(2000)) description: string;
  @Column(maybeText(200)) location: string | null;
  @Column(text(12)) status: string;
  @Column({ name: 'reopen_count', type: 'int', default: 0 }) reopenCount: number;
  // "open" until a supervisor or Operations acknowledges or resolves it.
  @Column(maybeText(14)) escalation: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

@Entity('issue_events')
export class IssueEvent {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('issue_id')) issueId: number;
  @Column(text(40)) action: string;
  @Column({ name: 'actor_name', ...text(120) }) actorName: string;
  @Column({ name: 'actor_role', ...text(30) }) actorRole: string;
  @Column(maybeText(1000)) note: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** Photo evidence on an issue or a visit report. */
@Entity('attachments')
@Index(['ownerType', 'ownerId'])
export class Attachment {
  @PrimaryGeneratedColumn() id: number;
  @Column({ name: 'owner_type', ...text(10) }) ownerType: 'issue' | 'report';
  @Column(int('owner_id')) ownerId: number;
  @Column(text(150)) name: string;
  @Column(text(20)) mime: string;
  @Column(int('size')) size: number;
  @Column({ type: 'bytea', select: false }) data: Buffer;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('inventory_items')
export class Item {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column(int('farmer_id')) farmerId: number;
  @Column(text(120)) name: string;
  @Column(text(12)) type: string;
  @Column(text(20)) unit: string;
  @Column({ ...money, default: 0 }) quantity: number;
  @Column({ ...money, default: 0 }) threshold: number;
  @Column(maybeText(120)) location: string | null;
  @Column(maybeText(500)) notes: string | null;
  // Reference fields for fertilizers and pesticides (brand, dosage, interval and so on).
  @Column({ type: 'jsonb', default: () => `'{}'::jsonb` }) details: Record<string, string>;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('stock_movements')
export class Movement {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column(int('item_id')) itemId: number;
  @Column(int('farmer_id')) farmerId: number;
  @Column(text(8)) kind: 'add' | 'use' | 'correct';
  @Column(money) quantity: number;
  @Column({ ...money, nullable: true }) cost: number | null;
  @Column({ type: 'date' }) date: string;
  @Column(maybeText(500)) note: string | null;
  @Column(maybeInt('task_id')) taskId: number | null;
  @Column(maybeInt('plan_id')) planId: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('visit_requests')
@Index(['farmerId', 'preferredDate'], { unique: true, where: `status = 'pending'` })
export class VisitRequest {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('farmer_id')) farmerId: number;
  @Column(int('supervisor_id')) supervisorId: number;
  @Column(text(12)) type: string;
  @Column({ name: 'preferred_date', type: 'date' }) preferredDate: string;
  @Column(maybeText(2000)) message: string | null;
  @Column(text(12)) status: string;
  @Column({ name: 'scheduled_date', type: 'date', nullable: true }) scheduledDate: string | null;
  @Column(maybeText(1000, 'response_note')) responseNote: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('visit_reports')
@Index(['requestId'], { unique: true, where: 'request_id IS NOT NULL' })
export class VisitReport {
  @PrimaryGeneratedColumn() id: number;
  @Column(maybeInt('request_id')) requestId: number | null;
  @Index() @Column(int('farmer_id')) farmerId: number;
  @Column(int('supervisor_id')) supervisorId: number;
  @Column({ name: 'inspection_date', type: 'date' }) inspectionDate: string;
  @Column(text(40)) type: string;
  @Column({ type: 'smallint', default: 0 }) score: number;
  @Column(maybeText(4000)) observations: string | null;
  @Column(maybeText(4000)) recommendations: string | null;
  @Column({ type: 'text', array: true, default: () => `'{}'` }) compliance: string[];
  @Column({ name: 'follow_up_date', type: 'date', nullable: true }) followUpDate: string | null;
  @Column(maybeText(10)) priority: string | null;
  @Column(text(10)) status: 'draft' | 'submitted';
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

@Entity('wage_payments')
export class WagePayment {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column(int('farmer_id')) farmerId: number;
  @Index() @Column(int('worker_id')) workerId: number;
  @Column(int('employment_id')) employmentId: number;
  @Column({ name: 'period_start', type: 'date' }) periodStart: string;
  @Column({ name: 'period_end', type: 'date' }) periodEnd: string;
  @Column(money) calculated: number;
  @Column(money) amount: number;
  @Column({ ...money, name: 'paid_amount', nullable: true }) paidAmount: number | null;
  @Column(text(10)) status: 'pending' | 'paid' | 'cancelled';
  // The inputs and sums as they were, so a slip can always be reproduced.
  @Column({ type: 'jsonb' }) breakdown: Record<string, any>;
  @Column(maybeText(40)) method: string | null;
  @Column(maybeText(80)) reference: string | null;
  @Column(maybeText(500)) notes: string | null;
  @Column({ name: 'paid_on', type: 'date', nullable: true }) paidOn: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** What a payment covers. The unique index stops anything being paid twice. */
@Entity('wage_items')
@Index(['kind', 'refId', 'workerId'], { unique: true })
export class WageItem {
  @PrimaryGeneratedColumn() id: number;
  @Column(int('payment_id')) paymentId: number;
  @Column(text(10)) kind: 'attendance' | 'task' | 'tip';
  @Column(int('ref_id')) refId: number;
  @Column(int('worker_id')) workerId: number;
}

@Entity('finance_entries')
export class FinanceEntry {
  @PrimaryGeneratedColumn() id: number;
  @Index() @Column(int('farmer_id')) farmerId: number;
  @Column(text(7)) kind: 'income' | 'expense';
  @Column(text(40)) category: string;
  @Column(money) amount: number;
  @Column({ type: 'date' }) date: string;
  @Column(maybeText(300)) description: string | null;
  @Column(maybeInt('plan_id')) planId: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}

/** A state's wage rule from a given date, entered by a Super Admin from an official source. */
@Entity('wage_rules')
@Index('wage_rule_state_date', { synchronize: false })
export class WageRule {
  @PrimaryGeneratedColumn() id: number;
  @Column(text(80)) state: string;
  @Column({ name: 'effective_from', type: 'date' }) effectiveFrom: string;
  @Column({ ...money, name: 'minimum_daily_wage', nullable: true }) minimumDailyWage: number | null;
  @Column({ name: 'daily_hours', type: 'numeric', precision: 4, scale: 2, nullable: true, transformer: numeric }) dailyHours: number | null;
  @Column({ name: 'weekly_hours', type: 'numeric', precision: 5, scale: 2, nullable: true, transformer: numeric }) weeklyHours: number | null;
  @Column({ name: 'overtime_multiplier', type: 'numeric', precision: 4, scale: 2, nullable: true, transformer: numeric }) overtimeMultiplier: number | null;
  @Column(text(300)) source: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
