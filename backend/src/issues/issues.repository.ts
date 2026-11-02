import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { Issue, IssueStatus, IssueCategory } from "./entities/issue.entity";
import { UserRole } from "../common/enums/role.enum";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";
import { User } from "../users/entities/user.entity";

@Injectable()
export class IssuesRepository {
  constructor(
    @InjectRepository(Issue)
    private readonly repository: Repository<Issue>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  private async enrich(issues: Issue[]): Promise<Issue[]> {
    if (!issues.length) return [];
    const ids = new Set<number>();
    for (const issue of issues) {
      if (issue.reporterId) ids.add(Number(issue.reporterId));
      if (issue.assigneeId) ids.add(Number(issue.assigneeId));
    }
    const users = ids.size
      ? await this.users.find({ where: { id: In([...ids]) } })
      : [];
    const byId = new Map(users.map((u) => [Number(u.id), u]));

    return issues.map((issue) => {
      const reporter: any = byId.get(Number(issue.reporterId));
      const assignee: any = issue.assigneeId
        ? byId.get(Number(issue.assigneeId))
        : null;
      return {
        ...issue,
        attachments: Array.isArray((issue as any).attachments)
          ? (issue as any).attachments
          : [],
        reporter: reporter
          ? {
              id: reporter.id,
              name:
                reporter.name ||
                `${reporter.firstName || ""} ${reporter.lastName || ""}`.trim(),
              role: reporter.role,
              email: reporter.email,
              phone: reporter.phone,
            }
          : {
              id: issue.reporterId,
              name: `User #${issue.reporterId}`,
              role: "Unknown",
            },
        assignee: assignee
          ? {
              id: assignee.id,
              name:
                assignee.name ||
                `${assignee.firstName || ""} ${assignee.lastName || ""}`.trim(),
              role: assignee.role,
              email: assignee.email,
              phone: assignee.phone,
            }
          : undefined,
      } as Issue;
    });
  }

  private async farmerWorkerIds(farmerId: number): Promise<number[]> {
    const workers = await this.users.find({
      where: [
        { assignedFarmerId: farmerId, role: UserRole.WORKER },
        { createdBy: farmerId, role: UserRole.WORKER },
      ],
      select: ["id"],
    });
    return workers.map((w) => Number(w.id));
  }

  async findAll(userId?: number, role?: UserRole): Promise<Issue[]> {
    const normalizedRole = (role || "").toLowerCase();
    let list: Issue[];
    if (
      !role ||
      normalizedRole === "admin" ||
      normalizedRole === "superuser" ||
      normalizedRole === "supervisor"
    ) {
      list = await this.repository.find({ order: { createdAt: "DESC" } });
    } else if (normalizedRole === "farmer" && userId) {
      const workerIds = await this.farmerWorkerIds(userId);
      const reporters = [userId, ...workerIds];
      list = await this.repository.find({
        where: { reporterId: In(reporters) },
        order: { createdAt: "DESC" },
      });
    } else if (userId) {
      list = await this.repository.find({
        where: { reporterId: userId },
        order: { createdAt: "DESC" },
      });
    } else {
      list = await this.repository.find({ order: { createdAt: "DESC" } });
    }
    return this.enrich(list);
  }

  async findPaged(
    userId: number | undefined,
    role: UserRole | undefined,
    opts: {
      page: number;
      limit: number;
      q?: string;
      status?: string;
      category?: string;
      from?: string;
      to?: string;
    },
  ): Promise<{ items: Issue[]; total: number; stats: Record<string, number> }> {
    const page = Math.max(1, Number(opts.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(opts.limit) || 20));
    const qb = this.repository.createQueryBuilder("i");
    const normalizedRole = (role || "").toLowerCase();
    if (
      role &&
      normalizedRole !== "admin" &&
      normalizedRole !== "superuser" &&
      normalizedRole !== "supervisor"
    ) {
      if (!userId) return { items: [], total: 0, stats: {} };
      if (normalizedRole === "farmer") {
        const workerIds = await this.farmerWorkerIds(userId);
        qb.where("i.reporter_id IN (:...reporters)", {
          reporters: [userId, ...workerIds],
        });
      } else {
        qb.where("i.reporter_id = :userId", { userId });
      }
    }
    if (opts.status) qb.andWhere("i.status = :status", { status: opts.status });
    if (opts.category) qb.andWhere("i.category = :category", { category: opts.category });
    if (opts.from) qb.andWhere("i.created_at >= :from", { from: opts.from });
    if (opts.to) qb.andWhere("i.created_at <= :to", { to: opts.to });
    if (opts.q) {
      qb.andWhere(
        "(i.title ILIKE :q OR i.description ILIKE :q OR i.location ILIKE :q)",
        { q: `%${opts.q}%` },
      );
    }
    const statsRows = await qb
      .clone()
      .select("i.status", "status")
      .addSelect("COUNT(*)", "count")
      .groupBy("i.status")
      .getRawMany();
    const stats: Record<string, number> = {};
    for (const row of statsRows) stats[row.status] = Number(row.count) || 0;
    const total = await qb.clone().getCount();
    const rows = await qb
      .orderBy("i.created_at", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();
    return { items: await this.enrich(rows), total, stats };
  }

  async findById(id: number): Promise<Issue | null> {
    const issue = await this.repository.findOne({ where: { id } });
    if (!issue) return null;
    return (await this.enrich([issue]))[0];
  }

  async findByStatus(
    status: IssueStatus,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue[]> {
    const issues = await this.repository.find({
      where: { status },
      order: { createdAt: "DESC" },
    });
    return this.enrich(await this.filterByOwnership(issues, userId, role));
  }

  async findByCategory(
    category: IssueCategory,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue[]> {
    const issues = await this.repository.find({
      where: { category },
      order: { createdAt: "DESC" },
    });
    return this.enrich(await this.filterByOwnership(issues, userId, role));
  }

  private async filterByOwnership(
    issues: Issue[],
    userId?: number,
    role?: UserRole,
  ): Promise<Issue[]> {
    const normalizedRole = (role || "").toLowerCase();
    if (
      !role ||
      normalizedRole === "admin" ||
      normalizedRole === "supervisor"
    ) {
      return issues;
    }
    if (normalizedRole === "farmer" && userId) {
      const workerIds = await this.farmerWorkerIds(userId);
      const reporters = new Set([Number(userId), ...workerIds.map(Number)]);
      return issues.filter((i) => reporters.has(Number(i.reporterId)));
    }
    if (userId) {
      return issues.filter((i) => Number(i.reporterId) === Number(userId));
    }
    return issues;
  }

  async create(dto: CreateIssueDto, reporterId: number = 1): Promise<Issue> {
    const reporter = await this.users.findOne({ where: { id: reporterId } });
    const reporterName = reporter
      ? reporter.name ||
        `${reporter.firstName || ""} ${reporter.lastName || ""}`.trim()
      : `User #${reporterId}`;

    const issue = this.repository.create({
      ...(dto as any),
      status: IssueStatus.OPEN,
      attachments: [],
      reporterId,
      history: [
        {
          date: new Date().toISOString(),
          action: "Complaint reported",
          user: reporterName,
        },
      ],
      reopenCount: 0,
      escalations: [],
    } as any) as unknown as Issue;
    const saved = await this.repository.save(issue);
    return (await this.enrich([saved]))[0];
  }

  async update(
    id: number,
    dto: UpdateIssueDto,
    adminUser?: string,
  ): Promise<Issue> {
    const existing = await this.repository.findOne({ where: { id } });
    if (!existing) throw new Error(`Issue #${id} not found`);
    const history = Array.isArray(existing.history) ? [...existing.history] : [];

    if (dto.status && dto.status !== existing.status) {
      history.push({
        date: new Date().toISOString(),
        action: `Status changed to ${dto.status}`,
        user: adminUser || "Admin",
        notes: dto.resolutionNotes,
      });
    }
    if (dto.assigneeId && dto.assigneeId !== existing.assigneeId) {
      const assignee = await this.users.findOne({
        where: { id: dto.assigneeId },
      });
      const assigneeName = assignee
        ? assignee.name || assignee.firstName
        : `Staff #${dto.assigneeId}`;
      history.push({
        date: new Date().toISOString(),
        action: `Assigned to ${assigneeName}`,
        user: adminUser || "Admin",
      });
    }

    Object.assign(existing, dto, { history });
    const saved = await this.repository.save(existing);
    return (await this.enrich([saved]))[0];
  }

  async updateStatus(
    id: number,
    status: IssueStatus,
    user: string,
    notes?: string,
  ): Promise<Issue> {
    const issue = await this.repository.findOne({ where: { id } });
    if (!issue) throw new Error(`Issue #${id} not found`);
    issue.status = status;
    if (notes) issue.resolutionNotes = notes;
    const history = Array.isArray(issue.history) ? [...issue.history] : [];
    history.push({
      date: new Date().toISOString(),
      action: `Status updated to ${status}`,
      user: user || "Admin",
      notes: notes || undefined,
    });
    issue.history = history;
    const saved = await this.repository.save(issue);
    return (await this.enrich([saved]))[0];
  }

  async assignIssue(
    id: number,
    assigneeId: number,
    user: string,
  ): Promise<Issue> {
    const issue = await this.repository.findOne({ where: { id } });
    if (!issue) throw new Error(`Issue #${id} not found`);
    issue.assigneeId = assigneeId;
    const assignee = await this.users.findOne({ where: { id: assigneeId } });
    const assigneeName = assignee
      ? assignee.name ||
        `${assignee.firstName || ""} ${assignee.lastName || ""}`.trim()
      : `Staff #${assigneeId}`;
    const history = Array.isArray(issue.history) ? [...issue.history] : [];
    history.push({
      date: new Date().toISOString(),
      action: `Assigned to ${assigneeName}`,
      user: user || "Admin",
    });
    issue.history = history;
    const saved = await this.repository.save(issue);
    return (await this.enrich([saved]))[0];
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }

  async getAdminStats(): Promise<{
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    closed: number;
    highPriority: number;
    mediumPriority: number;
    lowPriority: number;
    unassigned: number;
    resolutionRate: number;
    categoryBreakdown: Record<string, number>;
  }> {
    const issues = await this.repository.find();
    const total = issues.length;
    const countStatus = (s: string) =>
      issues.filter((i) => (i.status || "").toLowerCase() === s).length;
    const open = countStatus("open");
    const inProgress =
      countStatus("in-progress") + countStatus("in_progress");
    const resolved = countStatus("resolved");
    const closed = countStatus("closed");
    const highPriority =
      issues.filter((i) => (i.priority || "").toLowerCase() === "high").length;
    const mediumPriority =
      issues.filter((i) => (i.priority || "").toLowerCase() === "medium").length;
    const lowPriority =
      issues.filter((i) => (i.priority || "").toLowerCase() === "low").length;
    const unassigned = issues.filter(
      (i) =>
        !i.assigneeId &&
        ((i.status || "").toLowerCase() === "open" ||
          (i.status || "").toLowerCase() === "in-progress"),
    ).length;
    const resolutionRate =
      total > 0 ? Math.round(((resolved + closed) / total) * 100) : 100;
    const categoryBreakdown: Record<string, number> = {};
    for (const issue of issues) {
      const cat = issue.category || "other";
      categoryBreakdown[cat] = (categoryBreakdown[cat] || 0) + 1;
    }
    return {
      total,
      open,
      inProgress,
      resolved,
      closed,
      highPriority,
      mediumPriority,
      lowPriority,
      unassigned,
      resolutionRate,
      categoryBreakdown,
    };
  }

  /** Load a mutable entity; callers must persist with save(). */
  async getRaw(id: number): Promise<Issue | null> {
    return this.repository.findOne({ where: { id } });
  }

  async save(issue: Issue): Promise<Issue> {
    return this.repository.save(issue);
  }

  /** Append one attachment + a history entry. */
  async addAttachment(
    id: number,
    attachment: any,
    actorLabel: string,
  ): Promise<Issue> {
    const issue = await this.repository.findOne({ where: { id } });
    if (!issue) throw new Error(`Issue #${id} not found`);
    const attachments = Array.isArray(issue.attachments)
      ? [...issue.attachments]
      : [];
    attachments.push(attachment);
    issue.attachments = attachments;
    const history = Array.isArray(issue.history) ? [...issue.history] : [];
    history.push({
      date: attachment.uploadedAt,
      action: "Attachment added",
      user: actorLabel,
      notes: attachment.originalName,
    });
    issue.history = history;
    const saved = await this.repository.save(issue);
    return (await this.enrich([saved]))[0];
  }

  async enrichIssue(issue: Issue): Promise<Issue> {
    return (await this.enrich([issue]))[0];
  }
}
