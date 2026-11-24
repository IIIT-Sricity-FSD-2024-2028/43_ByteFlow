import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException, Optional, forwardRef } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, IsNull, Repository } from "typeorm";
import { UserRole } from "../common/enums/role.enum";
import { TaskStatus } from "../common/enums/task-status.enum";
import { ClockService } from "../common/clock/clock.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { NotificationsService } from "../notifications/notifications.service";
import { User } from "../users/entities/user.entity";
import { MAX_TASK_TIP, TaskTip } from "./entities/task-tip.entity";
import { Task, TaskWorker } from "./entities/task.entity";
import { checkedInWorkerIds } from "./worker-presence";

/**
 * Task board: a farmer creates a task, then announces it to all of their
 * workers; the first worker to claim it gets it (like a ride request). Once claimed, the
 * farmer can add a tip for that task, which goes into the worker's next wage.
 */
@Injectable()
export class TaskBoardService {
  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(TaskTip) private readonly tips: Repository<TaskTip>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(forwardRef(() => BroadcastGateway)) private readonly gateway: BroadcastGateway,
    private readonly notifications: NotificationsService,
    @Optional() private readonly clock?: ClockService,
  ) {}

  private today(): string {
    return this.clock?.today() ?? new Date().toISOString().slice(0, 10);
  }

  /** The farmer's workers who are checked in today and not checked out. */
  async checkedInWorkers(farmerId: number): Promise<User[]> {
    const present = await checkedInWorkerIds((sql, p) => this.ds.query(sql, p), farmerId, this.today());
    return (await this.workersOf(farmerId)).filter((w) => present.has(Number(w.id)));
  }

  private async isCheckedIn(workerId: number, farmerId: number): Promise<boolean> {
    const present = await checkedInWorkerIds((sql, p) => this.ds.query(sql, p), farmerId, this.today());
    return present.has(Number(workerId));
  }

  /** The farmer's workers: assigned to them (or created by them before assignment existed). */
  private workersOf(farmerId: number): Promise<User[]> {
    return this.users
      .createQueryBuilder("u")
      .where("u.role = :role", { role: UserRole.WORKER })
      .andWhere("(u.assigned_farmer_id = :farmerId OR (u.assigned_farmer_id IS NULL AND u.created_by = :farmerId))", { farmerId })
      .getMany();
  }

  private async farmerOf(workerId: number): Promise<number> {
    const worker = await this.users.findOne({ where: { id: workerId } });
    if (!worker) throw new NotFoundException("Worker not found.");
    const farmerId = worker.assignedFarmerId ?? worker.createdBy ?? null;
    if (!farmerId) throw new ForbiddenException("You are not working for a farmer yet.");
    return Number(farmerId);
  }

  private card(task: Task, extra: { claimedByName?: string | null; tip?: TaskTip | null } = {}) {
    return {
      id: task.id,
      title: task.title,
      description: task.description ?? null,
      deadline: task.deadline ?? null,
      location: task.location ?? null,
      priority: task.priority,
      status: task.status,
      announcedAt: task.announcedAt ?? null,
      claimedBy: task.claimedBy ?? null,
      claimedByName: extra.claimedByName ?? null,
      claimedAt: task.claimedAt ?? null,
      tip: extra.tip ? { amount: Number(extra.tip.amount), paid: extra.tip.paymentId !== null, paymentId: extra.tip.paymentId } : null,
    };
  }

  /**
   * Announces a task the farmer already created to all of their workers. Only
   * a pending task with no worker assigned can be announced; the single UPDATE
   * checks that, so a task cannot be announced twice or while assigned.
   */
  async announce(farmerId: number, taskId: number) {
    if (!(await this.workersOf(farmerId)).length) throw new BadRequestException("You have no workers to announce this task to.");
    // Only workers who are on duty now can take it, so at least one must be checked in.
    const workers = await this.checkedInWorkers(farmerId);
    if (!workers.length) {
      throw new BadRequestException("None of your workers is checked in today. At least one worker must be checked in to announce a task.");
    }
    const result = await this.ds.query(
      `UPDATE "tasks"
          SET "assignment_mode" = 'open', "announced_at" = now(), "acceptance_status" = 'not-required',
              "acceptance_deadline" = NULL, "current_workers" = 0, "updated_at" = now()
        WHERE "id" = $1 AND "created_by" = $2 AND "status" = 'pending'
          AND "assignment_mode" = 'direct' AND "claimed_by" IS NULL
          AND NOT EXISTS (SELECT 1 FROM "task_workers" tw WHERE tw."task_id" = "tasks"."id")
        RETURNING "id"`,
      [taskId, farmerId],
    );
    const rows = Array.isArray(result?.[0]) ? result[0] : result;
    if (!rows?.length) {
      const existing = await this.tasks.findOne({ where: { id: taskId } });
      if (!existing || Number(existing.createdBy) !== Number(farmerId)) throw new NotFoundException("Task not found.");
      if (existing.assignmentMode === "open") throw new ConflictException("This task is already announced.");
      if (existing.status !== TaskStatus.PENDING) throw new BadRequestException("Only a pending task can be announced.");
      throw new BadRequestException("This task is already assigned to a worker. Only an unassigned task can be announced.");
    }
    const task = await this.tasks.findOneByOrFail({ id: taskId });
    const card = this.card(task, { tip: await this.tips.findOne({ where: { taskId } }) });
    this.gateway.broadcastTaskChange("updated", { ...task, assignedWorkers: [] });
    const ids = workers.map((w) => Number(w.id));
    for (const id of ids) this.gateway.notifyUser(id, "task-board:announced", card);
    await this.notifications.createForUsers(ids, {
      type: "task_announced",
      title: "New task available",
      body: `${task.title}${task.deadline ? ` · due ${task.deadline}` : ""}. The first worker to take it gets it.`,
      link: "/worker/dashboard",
      dedupeKey: `task:${task.id}:announced`,
    });
    return { ...card, announcedTo: ids.length };
  }

  /** Open tasks of the worker's farmer (only while the worker is checked in), and the ones this worker claimed. */
  async workerBoard(workerId: number) {
    const farmerId = await this.farmerOf(workerId);
    const checkedIn = await this.isCheckedIn(workerId, farmerId);
    const [open, mine] = await Promise.all([
      checkedIn
        ? this.tasks.find({
            where: { createdBy: farmerId, assignmentMode: "open", claimedBy: IsNull(), status: TaskStatus.PENDING },
            order: { announcedAt: "DESC" },
          })
        : Promise.resolve([] as Task[]),
      this.tasks.find({ where: { assignmentMode: "open", claimedBy: workerId }, order: { claimedAt: "DESC" }, take: 20 }),
    ]);
    const ids = [...open, ...mine].map((t) => t.id);
    const tips = ids.length ? await this.tips.find({ where: { taskId: In(ids) } }) : [];
    const tipOf = (t: Task) => tips.find((x) => x.taskId === t.id) ?? null;
    return {
      farmerId,
      checkedIn,
      open: open.map((t) => this.card(t, { tip: tipOf(t) })),
      mine: mine.map((t) => this.card(t, { tip: tipOf(t) })),
    };
  }

  /**
   * First claim wins. The single UPDATE only matches while the task is still
   * unclaimed, so two workers pressing at the same moment cannot both get it.
   */
  async claim(workerId: number, taskId: number) {
    const farmerId = await this.farmerOf(workerId);
    if (!(await this.isCheckedIn(workerId, farmerId))) {
      throw new ForbiddenException("Check in first. Only workers who are checked in can take a task.");
    }
    const claimed = await this.ds.transaction(async (m) => {
      const result = await m.query(
        `UPDATE "tasks"
            SET "claimed_by" = $1, "claimed_at" = now(), "acceptance_status" = 'accepted',
                "current_workers" = 1, "updated_at" = now()
          WHERE "id" = $2 AND "created_by" = $3 AND "assignment_mode" = 'open'
            AND "claimed_by" IS NULL AND "status" = 'pending'
            AND NOT EXISTS (SELECT 1 FROM "task_workers" tw WHERE tw."task_id" = "tasks"."id")
          RETURNING "id"`,
        [workerId, taskId, farmerId],
      );
      const rows = Array.isArray(result?.[0]) ? result[0] : result;
      if (!rows?.length) return null;
      await m.getRepository(TaskWorker).insert({ taskId, workerId });
      // A tip set while the task was open now belongs to this worker.
      await m.query(`UPDATE "task_tips" SET "worker_id" = $1, "updated_at" = now() WHERE "task_id" = $2`, [workerId, taskId]);
      return m.getRepository(Task).findOneByOrFail({ id: taskId });
    });

    if (!claimed) {
      const task = await this.tasks.findOne({ where: { id: taskId } });
      if (!task || Number(task.createdBy) !== farmerId || task.assignmentMode !== "open") {
        throw new NotFoundException("This task is not on your farmer's task board.");
      }
      if (task.claimedBy) {
        throw new ConflictException(
          Number(task.claimedBy) === workerId ? "You already took this task." : "Another worker took this task first.",
        );
      }
      throw new BadRequestException("This task is no longer open.");
    }

    const worker = await this.users.findOne({ where: { id: workerId } });
    const tip = await this.tips.findOne({ where: { taskId } });
    const card = this.card(claimed, { claimedByName: worker?.name ?? null, tip });
    this.gateway.broadcastTaskChange("updated", { ...claimed, assignedWorkers: [workerId] });
    for (const w of await this.workersOf(farmerId)) {
      this.gateway.notifyUser(Number(w.id), "task-board:claimed", { id: claimed.id, claimedBy: workerId });
    }
    this.gateway.notifyUser(farmerId, "task-board:claimed", card);
    await this.notifications.createForUsers([farmerId], {
      type: "task_claimed",
      title: "Worker took your task",
      body: `${worker?.name || `Worker #${workerId}`} took "${claimed.title}". You can add a tip for it.`,
      link: "/farmer/tasks",
      dedupeKey: `task:${claimed.id}:claimed`,
    });
    return card;
  }

  /** The farmer's announced tasks: open ones, who took the others, and tips. */
  async farmerBoard(farmerId: number) {
    const rows = await this.tasks.find({ where: { createdBy: farmerId, assignmentMode: "open" }, order: { announcedAt: "DESC" }, take: 100 });
    const ids = rows.map((t) => t.id);
    const workerIds = [...new Set(rows.map((t) => t.claimedBy).filter(Boolean))] as number[];
    const tips: TaskTip[] = ids.length ? await this.tips.find({ where: { taskId: In(ids) } }) : [];
    const workers: User[] = workerIds.length ? await this.users.find({ where: { id: In(workerIds) } }) : [];
    const workerCount = (await this.workersOf(farmerId)).length;
    const checkedIn = await this.checkedInWorkers(farmerId);
    const names = new Map<number, string>(workers.map((w) => [Number(w.id), w.name] as [number, string]));
    return {
      workerCount,
      /** Workers checked in today: who can take an announced task, or be assigned one directly. */
      checkedInWorkers: checkedIn.map((w) => ({ id: Number(w.id), name: w.name })),
      maxTip: MAX_TASK_TIP,
      tasks: rows.map((t) =>
        this.card(t, { claimedByName: t.claimedBy ? names.get(Number(t.claimedBy)) ?? null : null, tip: tips.find((x) => x.taskId === t.id) ?? null }),
      ),
    };
  }

  /**
   * Sets the tip for one announced task (₹0–5000), before or after a worker
   * takes it; 0 removes it. A tip already in a wage payment cannot change.
   */
  async setTip(farmerId: number, taskId: number, amount: number) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0 || value > MAX_TASK_TIP) {
      throw new BadRequestException(`Tip must be between ₹0 and ₹${MAX_TASK_TIP}.`);
    }
    if (Math.round(value * 100) !== value * 100) throw new BadRequestException("Tip can have at most 2 decimals.");
    const task = await this.tasks.findOne({ where: { id: taskId } });
    if (!task || Number(task.createdBy) !== Number(farmerId)) throw new NotFoundException("Task not found.");
    if (task.assignmentMode !== "open") throw new BadRequestException("Announce the task first; tips are for announced tasks.");
    if (task.status === TaskStatus.CANCELLED) throw new BadRequestException("This task was cancelled.");

    const existing = await this.tips.findOne({ where: { taskId } });
    if (existing?.paymentId) throw new BadRequestException("This tip is already part of a wage payment and cannot be changed.");
    let tip: TaskTip | null = null;
    if (value === 0) {
      if (existing) await this.tips.delete({ id: existing.id });
    } else {
      tip = await this.tips.save({
        ...(existing ?? {}),
        taskId,
        farmerId,
        workerId: task.claimedBy ? Number(task.claimedBy) : null,
        amount: value,
        paymentId: null,
      } as TaskTip);
    }

    const worker = task.claimedBy ? await this.users.findOne({ where: { id: Number(task.claimedBy) } }) : null;
    const card = this.card(task, { claimedByName: worker?.name ?? null, tip });
    this.gateway.notifyUser(farmerId, "task-board:tip", card);
    if (!task.claimedBy) {
      // Still open: every worker's board shows the new tip.
      for (const w of await this.workersOf(farmerId)) this.gateway.notifyUser(Number(w.id), "task-board:tip", card);
      return card;
    }
    this.gateway.notifyUser(Number(task.claimedBy), "task-board:tip", card);
    if (value > 0) {
      await this.notifications.createForUsers([Number(task.claimedBy)], {
        type: "task_tip",
        title: "You got a tip",
        body: `₹${value.toLocaleString("en-IN")} tip for "${task.title}". It will be added to your next wage payment.`,
        link: "/worker/wages",
        dedupeKey: `task:${task.id}:tip:${value}`,
      });
    }
    return card;
  }
}
