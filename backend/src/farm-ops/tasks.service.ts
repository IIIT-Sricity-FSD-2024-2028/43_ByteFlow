// Tasks on crop-plan activities: assignment, acceptance, work, review. And the issues that hold them.
import { Injectable, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Between, DataSource, EntityManager, In, LessThan, Not } from 'typeorm';
import { CropPlan, PlanVersion, Progress } from '../crops/crops.entity';
import { addDays, formatDate, todayIst } from '../crops/logic/dates';
import { notify } from '../crops/notices';
import { pairs, supervisedFarmers, supervisorOf } from '../crops/supervising';
import { farmAccess } from '../supervision/access';
import { settle } from '../supervision/lifecycle';
import { User } from '../users/user.entity';
import { activeStaff, fail, myJob, names, once } from './common';
import { IssueDto, ProgressDto, ReviewDto, StartDto, TaskDto } from './dto';
import { Assignment, Attachment, Attendance, Issue, IssueEvent, Task } from './farm-ops.entity';


const OPEN = ['pending', 'in_progress', 'pending_review'];
const LIVE_PLAN = ['active', 'pending_farmer', 'revision_requested', 'cancellation_requested'];
const ACCEPT_MINUTES = 10;
export const REOPENS_BEFORE_ESCALATION = 2;

@Injectable()
export class TasksService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  onModuleInit() {
    if (process.env.NODE_ENV !== 'test') this.timer = setInterval(() => void this.sweep().catch(() => {}), 60_000).unref();
  }
  onModuleDestroy() { clearInterval(this.timer); }

  /** Lapses unanswered assignments, marks missed deadlines and sends due-date reminders. Also runs before tasks are read. */
  async sweep() {
    const m = this.db.manager;
    await this.db.transaction(settle);
    for (const task of await m.findBy(Task, { status: In(['pending', 'in_progress']), mode: Not('inspection'), deadline: Between(todayIst(), addDays(todayIst(), 1)) })) {
      for (const a of await m.findBy(Assignment, { taskId: task.id, response: 'accepted' })) {
        await notify(m, a.workerId, 'Task due soon', `"${task.title}" is due by ${formatDate(task.deadline)}.`, '/worker/tasks', `due:${task.id}`);
      }
    }
    for (const a of await m.findBy(Assignment, { response: 'awaiting', respondBy: LessThan(new Date()) })) {
      const done = await m.update(Assignment, { id: a.id, response: 'awaiting' }, { response: 'expired' });
      const task = await m.findOneByOrFail(Task, { id: a.taskId });
      if (done.affected) await notify(m, task.farmerId, 'A worker did not accept a task', `"${task.title}" was not accepted within ${ACCEPT_MINUTES} minutes.`, '/farmer/tasks', `expired:${a.id}:${a.respondBy!.getTime()}`);
    }
    for (const task of await m.findBy(Task, { status: In(['pending', 'in_progress']), mode: Not('inspection'), deadline: LessThan(todayIst()) })) {
      await m.update(Task, task.id, { status: 'unfinished' });
      await notify(m, task.farmerId, 'Task unfinished', `"${task.title}" passed its deadline.`, '/farmer/tasks', `unfinished:${task.id}`);
      for (const a of await m.findBy(Assignment, { taskId: task.id })) await notify(m, a.workerId, 'Task unfinished', `"${task.title}" passed its deadline.`, '/worker/tasks', `unfinished:${task.id}`);
    }
  }

  /** The accepted activities a farmer's tasks can be made from. */
  async activities(farmerId: number) {
    const plans = (await this.db.manager.findBy(CropPlan, { farmerId, status: In(LIVE_PLAN) })).filter((p) => p.acceptedVersionId);
    if (!plans.length) return [];
    const [versions, progress, tasks] = await Promise.all([
      this.db.manager.findBy(PlanVersion, { id: In(plans.map((p) => p.acceptedVersionId!)) }),
      this.db.manager.findBy(Progress, { planId: In(plans.map((p) => p.id)) }),
      this.db.manager.findBy(Task, { farmerId, status: In(OPEN) }),
    ]);
    return plans.map((p) => ({
      planId: p.id, cropName: p.cropName,
      activities: versions.find((v) => v.id === p.acceptedVersionId)!.activities
        .filter((a) => !progress.some((r) => r.planId === p.id && r.activityId === a.id && r.actualEnd) && !tasks.some((t) => t.planId === p.id && t.activityId === a.id))
        .map((a) => ({ id: a.id, title: a.title, start: a.start, end: a.end })),
    }));
  }

  private async views(tasks: Task[]) {
    if (!tasks.length) return [];
    const ids = tasks.map((t) => t.id);
    const [assignments, issues, plans] = await Promise.all([
      this.db.manager.find(Assignment, { where: { taskId: In(ids) }, order: { id: 'ASC' } }),
      this.db.manager.findBy(Issue, { taskId: In(ids), status: Not('closed') }),
      this.db.manager.findBy(CropPlan, { id: In(tasks.flatMap((t) => t.planId ?? [])) }),
    ]);
    const visits = await this.db.query(`SELECT v.id, u.name FROM visit_requests v JOIN users u ON u.id = v.supervisor_id WHERE v.id = ANY($1)`, [tasks.flatMap((t) => t.inspectionRequestId ?? [])]);
    const people = await names(this.db.manager, [...assignments.map((a) => a.workerId), ...tasks.map((t) => t.farmerId)]);
    return tasks.map((t) => {
      const hold = issues.find((i) => i.taskId === t.id);
      return {
        ...t, cropName: plans.find((p) => p.id === t.planId)?.cropName ?? null, farmerName: people.get(t.farmerId)!.name,
        supervisorName: visits.find((v: any) => v.id === t.inspectionRequestId)?.name ?? null,
        workers: assignments.filter((a) => a.taskId === t.id).map((a) => ({ id: a.workerId, name: people.get(a.workerId)!.name, response: a.response, respondBy: a.respondBy })),
        hold: hold ? { id: hold.id, title: hold.title, status: hold.status } : null,
      };
    });
  }

  async farmerTasks(farmerId: number) {
    await this.sweep();
    return this.views(await this.db.manager.find(Task, { where: { farmerId }, order: { deadline: 'DESC', id: 'DESC' }, take: 200 }));
  }

  async workerTasks(workerId: number) {
    await this.sweep();
    const mine = await this.db.manager.findBy(Assignment, { workerId });
    const own = mine.filter((a) => a.response === 'accepted' || a.response === 'awaiting');
    const tasks = own.length ? await this.db.manager.find(Task, { where: { id: In(own.map((a) => a.taskId)) }, order: { deadline: 'DESC' } }) : [];
    const job = await this.db.manager.query('SELECT farmer_id AS id FROM employments WHERE worker_id = $1 AND ended_at IS NULL', [workerId]);
    // Announced work nobody has taken yet.
    const board = job.length ? await this.db.manager.query(`SELECT t.id FROM tasks t WHERE t.farmer_id = $1 AND t.mode = 'open' AND t.status = 'pending'
      AND NOT EXISTS (SELECT 1 FROM task_assignments a WHERE a.task_id = t.id)`, [job[0].id]) : [];
    return {
      tasks: await this.views(tasks),
      board: await this.views(board.length ? await this.db.manager.findBy(Task, { id: In(board.map((b: any) => b.id)) }) : []),
    };
  }

  private async onDuty(manager: EntityManager, farmerId: number) {
    const rows = await manager.findBy(Attendance, { farmerId, date: todayIst(), status: In(['pending_checkin', 'present']) });
    return new Set(rows.map((r) => r.workerId));
  }

  private async giveTo(manager: EntityManager, task: Task, workerIds: number[]) {
    const staff = await activeStaff(manager, task.farmerId);
    const present = await this.onDuty(manager, task.farmerId);
    const existing = await manager.findBy(Assignment, { taskId: task.id });
    const people = await names(manager, workerIds);
    for (const workerId of workerIds) {
      const job = staff.find((j) => j.workerId === workerId) ?? fail('You can only assign tasks to your own workers.');
      const had = existing.find((a) => a.workerId === workerId);
      if (had && (had.response === 'accepted' || had.response === 'awaiting')) continue;
      if (!present.has(workerId)) fail(`${people.get(workerId)?.name} is not checked in today. Assign only workers who are checked in.`);
      await manager.save(Assignment, { ...(had && { id: had.id }), taskId: task.id, workerId, employmentId: job!.id, response: 'awaiting', respondBy: new Date(Date.now() + ACCEPT_MINUTES * 60_000) });
      await notify(manager, workerId, 'New task assigned', `${task.title}, due ${formatDate(task.deadline)}. Accept within ${ACCEPT_MINUTES} minutes.`, '/worker/tasks');
    }
  }

  async create(farmerId: number, dto: TaskDto) {
    const group = (await this.activities(farmerId)).find((p) => p.planId === dto.planId);
    const plan = await this.db.manager.findOneBy(CropPlan, { id: dto.planId, farmerId });
    if (!plan || !group) fail('Choose an activity from one of your accepted crop timelines.');
    if (!group!.activities.some((a) => a.id === dto.activityId)) fail('That activity is completed, already has an open task, or is not in the timeline.');
    const all = (await this.db.manager.findOneByOrFail(PlanVersion, { id: plan!.acceptedVersionId! })).activities;
    const first = all.map((a) => a.start).filter(Boolean).sort()[0];
    const last = all.map((a) => a.end ?? a.start).filter(Boolean).sort().at(-1);
    if (dto.deadline < todayIst()) fail('The deadline is in the past.');
    if ((first && dto.deadline < first) || (last && dto.deadline > last)) fail(`The deadline must fall within the crop plan (${formatDate(first!)} to ${formatDate(last!)}).`);
    const { workerIds, tip, ...fields } = dto;
    if (dto.mode === 'open') {
      const staff = await activeStaff(this.db.manager, farmerId);
      const present = await this.onDuty(this.db.manager, farmerId);
      if (!staff.some((j) => present.has(j.workerId))) fail('At least one of your workers must be checked in to announce a task.');
    }
    await this.db.transaction(async (manager) => {
      const task = await once(manager.save(Task, { ...fields, tip: dto.mode === 'open' ? tip ?? 0 : 0, farmerId, status: 'pending' }), 'This activity already has an open task.');
      if (dto.mode === 'direct' && workerIds?.length) await this.giveTo(manager, task, workerIds);
      if (dto.mode === 'open') {
        for (const job of await activeStaff(manager, farmerId)) await notify(manager, job.workerId, 'Task open to take', `${task.title}${task.tip ? `, tip ₹${task.tip}` : ''}.`, '/worker/tasks');
      }
    });
    return this.farmerTasks(farmerId);
  }

  private async owned(farmerId: number, id: number) {
    await this.sweep();
    const task = await this.db.manager.findOneBy(Task, { id, farmerId });
    if (!task) throw new NotFoundException('Task not found');
    return task;
  }

  async assign(farmerId: number, id: number, workerIds: number[]) {
    const task = await this.owned(farmerId, id);
    if (task.mode === 'inspection') fail('The supervisor handles inspection tasks.');
    if (task.status !== 'pending') fail('Only a pending task can be assigned.');
    await this.db.transaction(async (manager) => {
      await manager.update(Task, id, { mode: 'direct', tip: 0 });
      await this.giveTo(manager, task, workerIds);
    });
    return this.farmerTasks(farmerId);
  }

  async setTip(farmerId: number, id: number, tip: number) {
    const task = await this.owned(farmerId, id);
    if (task.mode !== 'open') fail('Tips are for announced tasks.');
    if (task.status === 'cancelled' || task.status === 'unfinished') fail('This task is closed.');
    if (await this.db.manager.query(`SELECT 1 FROM wage_items WHERE kind = 'tip' AND ref_id = $1`, [id]).then((r) => r.length)) fail('This tip is already in a wage payment.');
    await this.db.manager.update(Task, id, { tip });
    return this.farmerTasks(farmerId);
  }

  async cancel(farmerId: number, id: number) {
    const task = await this.owned(farmerId, id);
    if (task.mode === 'inspection') fail('An inspection task closes with the visit report.');
    if (!OPEN.includes(task.status) && task.status !== 'unfinished') fail('This task cannot be cancelled.');
    await this.db.transaction(async (manager) => {
      await manager.update(Task, id, { status: 'cancelled' });
      for (const a of await manager.findBy(Assignment, { taskId: id })) await notify(manager, a.workerId, 'Task cancelled', `"${task.title}" was cancelled.`, '/worker/tasks', `cancelled:${id}`);
    });
    return this.farmerTasks(farmerId);
  }

  async claim(worker: User, id: number) {
    await this.sweep();
    const job = await myJob(this.db.manager, worker.id);
    if ((await farmAccess(this.db.manager, job.farmerId)) !== 'full') fail('This farm’s supervision term has ended, so new work is paused.');
    if (!(await this.onDuty(this.db.manager, job.farmerId)).has(worker.id)) fail('Check in first. Only workers who are checked in can take a task.');
    await this.db.transaction(async (manager) => {
      const task = await manager.findOne(Task, { where: { id, farmerId: job.farmerId, mode: 'open', status: 'pending' }, lock: { mode: 'pessimistic_write' } });
      if (!task) throw new NotFoundException('This task is not on your farmer’s task board.');
      if (await manager.existsBy(Assignment, { taskId: id })) fail('Another worker took this task first.');
      await manager.save(Assignment, { taskId: id, workerId: worker.id, employmentId: job.id, response: 'accepted' });
      await notify(manager, job.farmerId, 'Task taken', `${worker.name} took "${task.title}".`, '/farmer/tasks');
    });
    return this.workerTasks(worker.id);
  }

  /** The worker's own part in a task, under their current employment. */
  private async mine(workerId: number, id: number) {
    await this.sweep();
    const job = await myJob(this.db.manager, workerId);
    const assignment = await this.db.manager.findOneBy(Assignment, { taskId: id, workerId, employmentId: job.id });
    if (!assignment) throw new NotFoundException('Task not found');
    return { assignment, task: await this.db.manager.findOneByOrFail(Task, { id }), job };
  }

  private async notHeld(id: number) {
    const hold = await this.db.manager.findOneBy(Issue, { taskId: id, status: Not('closed') });
    if (hold) fail(`This task is on hold until the issue "${hold.title}" is resolved and you confirm the fix.`);
  }

  async answer(worker: User, id: number, accept: boolean) {
    const { assignment, task } = await this.mine(worker.id, id);
    if (assignment.response !== 'awaiting' || task.status === 'cancelled') fail('This assignment is no longer waiting for your answer.');
    await this.db.transaction(async (manager) => {
      await manager.update(Assignment, assignment.id, { response: accept ? 'accepted' : 'declined', respondBy: null });
      await notify(manager, task.farmerId, accept ? 'Task accepted' : 'Task declined', `${worker.name}: "${task.title}".`, '/farmer/tasks');
    });
    return this.workerTasks(worker.id);
  }

  async start(worker: User, id: number, dto: StartDto) {
    const { assignment, task } = await this.mine(worker.id, id);
    if (assignment.response !== 'accepted') fail('Accept this assignment before starting the task.');
    if (task.status !== 'pending') fail('Only a pending task can be started.');
    if ((await farmAccess(this.db.manager, task.farmerId)) !== 'full') fail('This farm’s supervision term has ended, so new work is paused.');
    await this.notHeld(id);
    await this.db.manager.update(Task, id, { status: 'in_progress', startedAt: new Date(), startLocation: dto.location });
    return this.workerTasks(worker.id);
  }

  async progress(worker: User, id: number, dto: ProgressDto) {
    const { assignment, task } = await this.mine(worker.id, id);
    if (assignment.response !== 'accepted' || task.status !== 'in_progress') fail('Start the task before reporting progress.');
    await this.notHeld(id);
    if (dto.submit && dto.progress !== 100) fail('Save progress at 100% before marking it done.');
    await this.db.transaction(async (manager) => {
      await manager.update(Task, id, { progress: dto.progress, ...(dto.submit && { status: 'pending_review', note: dto.note || null, submittedAt: new Date() }) });
      if (dto.submit) await notify(manager, task.farmerId, 'Work ready to check', `${worker.name} finished "${task.title}".`, '/farmer/tasks');
    });
    return this.workerTasks(worker.id);
  }

  async review(farmerId: number, id: number, dto: ReviewDto) {
    const task = await this.owned(farmerId, id);
    if (task.status !== 'pending_review') fail('This task is not waiting for inspection.');
    if (dto.decision === 'send-back' && !dto.note) fail('Tell the worker what still needs doing.');
    const approved = dto.decision === 'approve';
    await this.db.transaction(async (manager) => {
      const updated = await manager.update(Task, { id, status: 'pending_review' }, { status: approved ? 'completed' : 'in_progress', reviewNote: dto.note || null, reviewedAt: new Date(), ...(!approved && { progress: 90 }) });
      if (!updated.affected) fail('This task has already been reviewed.');
      const assignments = await manager.findBy(Assignment, { taskId: id, response: 'accepted' });
      if (approved) {
        for (const a of assignments) {
          const [job] = await manager.query('SELECT daily_wage::float AS wage FROM employments WHERE id = $1', [a.employmentId]);
          await manager.update(Assignment, a.id, { dailyWage: job.wage });
        }
        await this.completeActivity(manager, task);
      }
      for (const a of assignments) await notify(manager, a.workerId, approved ? 'Work approved' : 'Work sent back', `"${task.title}".${dto.note ? ' ' + dto.note : ''}`, '/worker/tasks');
    });
    return this.farmerTasks(farmerId);
  }

  // An approved task completes its crop activity, once the activity's window has opened.
  private async completeActivity(manager: EntityManager, task: Task) {
    const plan = await manager.findOneBy(CropPlan, { id: task.planId! });
    const activityId = task.activityId!;
    if (!plan?.acceptedVersionId || !LIVE_PLAN.includes(plan.status)) return;
    const activity = (await manager.findOneByOrFail(PlanVersion, { id: plan.acceptedVersionId })).activities.find((a) => a.id === activityId);
    const today = todayIst();
    if (!activity || (activity.start && activity.start > today)) return;
    const row = await manager.findOneBy(Progress, { planId: plan.id, activityId });
    if (row?.actualEnd) return;
    await manager.save(Progress, { ...row, planId: plan.id, activityId, actualStart: row?.actualStart ?? (task.startedAt ? todayIst(task.startedAt) : today), actualEnd: today, completedAt: new Date() });
  }

  // ---- Issues ----

  private async event(manager: EntityManager, issueId: number, action: string, user: User, note?: string | null) {
    await manager.save(IssueEvent, { issueId, action, actorName: user.name, actorRole: user.role, note: note || null });
  }

  async report(user: User, dto: IssueDto) {
    const worker = user.role === 'Worker';
    const farmerId = worker ? (await myJob(this.db.manager, user.id)).farmerId : user.id;
    if (dto.taskId) {
      if (!worker) fail('Only a worker on the task can report an issue that holds it.');
      const { task } = await this.mine(user.id, dto.taskId);
      if (!['pending', 'in_progress'].includes(task.status)) fail('This task is already finished.');
    }
    const id = await this.db.transaction(async (manager) => {
      const issue = await manager.save(Issue, { ...dto, taskId: dto.taskId ?? null, location: dto.location || null, reporterId: user.id, reporterRole: user.role, farmerId, status: 'open' });
      await this.event(manager, issue.id, 'reported', user);
      if (worker) await notify(manager, farmerId, `Worker reported: ${issue.title}`, issue.description, '/farmer/tasks/issues');
      await notify(manager, await supervisorOf(manager, farmerId), `New issue: ${issue.title}`, `${user.name}: ${issue.description}`, '/supervisor/issues');
      return issue.id;
    });
    return this.issue(user, id);
  }

  private async issueViews(issues: Issue[]) {
    if (!issues.length) return [];
    const ids = issues.map((i) => i.id);
    const [events, photos, tasks, people, inForce] = await Promise.all([
      this.db.manager.find(IssueEvent, { where: { issueId: In(ids) }, order: { id: 'ASC' } }),
      this.db.manager.find(Attachment, { where: { ownerType: 'issue', ownerId: In(ids) }, order: { id: 'ASC' } }),
      this.db.manager.findBy(Task, { id: In(issues.map((i) => i.taskId ?? 0)) }),
      names(this.db.manager, issues.flatMap((i) => [i.reporterId, i.farmerId])),
      pairs(this.db.manager),
    ]);
    const supervised = new Set(inForce.map((p) => p.farmerId));
    return issues.map((i) => ({
      ...i, reporterName: people.get(i.reporterId)!.name, farmerName: people.get(i.farmerId)!.name,
      taskTitle: tasks.find((t) => t.id === i.taskId)?.title ?? null,
      // No supervisor in force: operations staff are the only handlers, so the screens offer them the actions.
      unsupervised: !supervised.has(i.farmerId),
      events: events.filter((e) => e.issueId === i.id), photos: photos.filter((p) => p.ownerId === i.id),
    }));
  }

  async issues(user: User) {
    const find = (where: object) => this.db.manager.find(Issue, { where, order: { id: 'DESC' }, take: 200 });
    if (user.role === 'Worker') return this.issueViews(await find({ reporterId: user.id }));
    if (user.role === 'Farmer') return this.issueViews(await find({ farmerId: user.id }));
    if (user.role === 'Supervisor') {
      return this.issueViews(await find({ farmerId: In(await supervisedFarmers(this.db.manager, user.id)) }));
    }
    return this.issueViews(await find({}));
  }

  /** Anyone who may see an issue; others are told it does not exist. */
  async issue(user: User, id: number) {
    const found = (await this.issues(user)).find((i) => i.id === id);
    if (!found) throw new NotFoundException('Issue not found');
    return found;
  }

  async actOnIssue(user: User, id: number, action: string, note?: string) {
    const issue = await this.issue(user, id);
    const reporter = issue.reporterId === user.id;
    const staff = user.role === 'OperationsAdmin' || user.role === 'Superuser';
    // The farmer handles a worker's issue; the supervisor handles the farmer's own. Staff handle escalations and farms with no supervisor.
    const handler = !reporter && (user.role === 'Farmer' || user.role === 'Supervisor' || (staff && (issue.escalation !== null || issue.unsupervised)));
    const open = ['open', 'in_progress', 'escalated'].includes(issue.status);
    const rules: Record<string, [boolean, Partial<Issue>, string]> = {
      start: [handler && issue.status === 'open', { status: 'in_progress' }, 'work started'],
      resolve: [handler && open, { status: 'resolved', ...(issue.escalation && { escalation: 'resolved' }) }, 'resolved'],
      close: [reporter && issue.status === 'resolved', { status: 'closed' }, 'confirmed fixed'],
      reopen: [reporter && issue.status === 'resolved', { status: 'open', reopenCount: issue.reopenCount + 1 }, 'reopened'],
      escalate: [reporter && issue.reopenCount >= REOPENS_BEFORE_ESCALATION && ['open', 'in_progress'].includes(issue.status), { status: 'escalated', escalation: 'open' }, 'escalated'],
      acknowledge: [(user.role === 'Supervisor' || staff) && issue.escalation === 'open', { escalation: 'acknowledged' }, 'escalation acknowledged'],
    };
    const rule = rules[action];
    if (!rule?.[0]) fail('That action is not available on this issue.');
    if (['resolve', 'reopen', 'escalate'].includes(action) && !note) fail('Add a short note.');
    await this.db.transaction(async (manager) => {
      await manager.update(Issue, id, rule[1]);
      await this.event(manager, id, rule[2], user, note);
      const link = issue.reporterRole === 'Worker' ? '/worker/issues' : '/farmer/tasks/issues';
      if (!reporter) await notify(manager, issue.reporterId, `Issue ${rule[2]}: ${issue.title}`, note || 'Open your issues to see it.', link);
      else await notify(manager, issue.reporterRole === 'Worker' ? issue.farmerId : await supervisorOf(manager, issue.farmerId), `Issue ${rule[2]}: ${issue.title}`, note || `${user.name} updated it.`, issue.reporterRole === 'Worker' ? '/farmer/tasks/issues' : '/supervisor/issues');
      if (action === 'escalate') {
        await notify(manager, await supervisorOf(manager, issue.farmerId), `Escalated: ${issue.title}`, note!, '/supervisor/issues');
        for (const admin of await manager.findBy(User, { role: In(['OperationsAdmin', 'Superuser']) as any })) await notify(manager, admin.id, `Escalated: ${issue.title}`, note!, '/staff/operations');
      }
    });
    return this.issue(user, id);
  }

}
