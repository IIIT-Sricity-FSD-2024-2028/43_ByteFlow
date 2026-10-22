import { Injectable } from "@nestjs/common";
import { Issue, IssueStatus, IssueCategory } from "./entities/issue.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UserRole } from "../common/enums/role.enum";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";

@Injectable()
export class IssuesRepository {
  private enrichIssue(issue: Issue): Issue {
    if (!issue) return issue;
    const users = inMemoryStore.users || [];
    const reporter = users.find((u) => u.id === issue.reporterId);
    const assignee = issue.assigneeId
      ? users.find((u) => u.id === issue.assigneeId)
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
    };
  }

  async findAll(userId?: number, role?: UserRole): Promise<Issue[]> {
    let list: Issue[] = [];
    const normalizedRole = (role || "").toLowerCase();
    if (
      !role ||
      normalizedRole === "admin" ||
      normalizedRole === "supervisor" ||
      normalizedRole === "admin"
    ) {
      list = [...inMemoryStore.issues];
    } else if (normalizedRole === "farmer" && userId) {
      const farmersWorkers = inMemoryStore.users.filter(
        (u) =>
          (u.assignedFarmerId === userId || u.createdBy === userId) &&
          u.role === "Worker",
      );
      const workerIds = farmersWorkers.map((w) => w.id);
      list = inMemoryStore.issues.filter(
        (i) => i.reporterId === userId || workerIds.includes(i.reporterId),
      );
    } else if (userId) {
      list = inMemoryStore.issues.filter((i) => i.reporterId === userId);
    } else {
      list = [...inMemoryStore.issues];
    }

    return list.map((i) => this.enrichIssue(i));
  }

  async findById(id: number): Promise<Issue | null> {
    const raw = inMemoryStore.issues.find((i) => i.id === id);
    if (!raw) return null;
    return this.enrichIssue(raw);
  }

  async findByStatus(
    status: IssueStatus,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue[]> {
    const issues = inMemoryStore.issues.filter((i) => i.status === status);
    const filtered = this.filterByOwnership(issues, userId, role);
    return filtered.map((i) => this.enrichIssue(i));
  }

  async findByCategory(
    category: IssueCategory,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue[]> {
    const issues = inMemoryStore.issues.filter((i) => i.category === category);
    const filtered = this.filterByOwnership(issues, userId, role);
    return filtered.map((i) => this.enrichIssue(i));
  }

  private filterByOwnership(
    issues: Issue[],
    userId?: number,
    role?: UserRole,
  ): Issue[] {
    const normalizedRole = (role || "").toLowerCase();
    if (
      !role ||
      normalizedRole === "admin" ||
      normalizedRole === "supervisor" ||
      normalizedRole === "admin"
    )
      return issues;
    if (normalizedRole === "farmer" && userId) {
      const farmersWorkers = inMemoryStore.users.filter(
        (u) =>
          (u.assignedFarmerId === userId || u.createdBy === userId) &&
          u.role === "Worker",
      );
      const workerIds = farmersWorkers.map((w) => w.id);
      return issues.filter(
        (i) => i.reporterId === userId || workerIds.includes(i.reporterId),
      );
    }
    if (userId) {
      return issues.filter((i) => i.reporterId === userId);
    }
    return issues;
  }

  async create(dto: CreateIssueDto, reporterId: number = 1): Promise<Issue> {
    const id = getNextId("issues");
    const users = inMemoryStore.users || [];
    const reporter = users.find((u) => u.id === reporterId);
    const reporterName = reporter
      ? reporter.name ||
        `${reporter.firstName || ""} ${reporter.lastName || ""}`.trim()
      : `User #${reporterId}`;

    const issue: any = {
      id,
      ...dto,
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
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    inMemoryStore.issues.push(issue);
    await saveStore();
    return this.enrichIssue(issue);
  }

  async update(
    id: number,
    dto: UpdateIssueDto,
    adminUser?: string,
  ): Promise<Issue> {
    const index = inMemoryStore.issues.findIndex((i) => i.id === id);
    if (index === -1) throw new Error(`Issue #${id} not found`);

    const existing = inMemoryStore.issues[index];
    if (!existing.history) existing.history = [];

    if (dto.status && dto.status !== existing.status) {
      existing.history.push({
        date: new Date().toISOString(),
        action: `Status changed to ${dto.status}`,
        user: adminUser || "Admin",
        notes: dto.resolutionNotes,
      });
    }

    if (dto.assigneeId && dto.assigneeId !== existing.assigneeId) {
      const assignee = (inMemoryStore.users || []).find(
        (u) => u.id === dto.assigneeId,
      );
      const assigneeName = assignee
        ? assignee.name || assignee.firstName
        : `Staff #${dto.assigneeId}`;
      existing.history.push({
        date: new Date().toISOString(),
        action: `Assigned to ${assigneeName}`,
        user: adminUser || "Admin",
      });
    }

    inMemoryStore.issues[index] = {
      ...existing,
      ...dto,
      updatedAt: new Date(),
    };
    await saveStore();
    return this.enrichIssue(inMemoryStore.issues[index]);
  }

  async updateStatus(
    id: number,
    status: IssueStatus,
    user: string,
    notes?: string,
  ): Promise<Issue> {
    const index = inMemoryStore.issues.findIndex((i) => i.id === id);
    if (index === -1) throw new Error(`Issue #${id} not found`);

    const issue = inMemoryStore.issues[index];
    issue.status = status;
    if (notes) {
      issue.resolutionNotes = notes;
    }
    if (!issue.history) issue.history = [];
    issue.history.push({
      date: new Date().toISOString(),
      action: `Status updated to ${status}`,
      user: user || "Admin",
      notes: notes || undefined,
    });
    issue.updatedAt = new Date();
    await saveStore();
    return this.enrichIssue(issue);
  }

  async assignIssue(
    id: number,
    assigneeId: number,
    user: string,
  ): Promise<Issue> {
    const index = inMemoryStore.issues.findIndex((i) => i.id === id);
    if (index === -1) throw new Error(`Issue #${id} not found`);

    const issue = inMemoryStore.issues[index];
    issue.assigneeId = assigneeId;
    const assignee = (inMemoryStore.users || []).find(
      (u) => u.id === assigneeId,
    );
    const assigneeName = assignee
      ? assignee.name ||
        `${assignee.firstName || ""} ${assignee.lastName || ""}`.trim()
      : `Staff #${assigneeId}`;

    if (!issue.history) issue.history = [];
    issue.history.push({
      date: new Date().toISOString(),
      action: `Assigned to ${assigneeName}`,
      user: user || "Admin",
    });
    issue.updatedAt = new Date();
    await saveStore();
    return this.enrichIssue(issue);
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.issues.findIndex((i) => i.id === id);
    if (index === -1) return false;
    inMemoryStore.issues.splice(index, 1);
    await saveStore();
    return true;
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
    const issues = inMemoryStore.issues || [];
    const total = issues.length;
    const open = issues.filter(
      (i) => (i.status || "").toLowerCase() === "open",
    ).length;
    const inProgress = issues.filter(
      (i) =>
        (i.status || "").toLowerCase() === "in-progress" ||
        (i.status || "").toLowerCase() === "in_progress",
    ).length;
    const resolved = issues.filter(
      (i) => (i.status || "").toLowerCase() === "resolved",
    ).length;
    const closed = issues.filter(
      (i) => (i.status || "").toLowerCase() === "closed",
    ).length;

    const highPriority = issues.filter(
      (i) => (i.priority || "").toLowerCase() === "high",
    ).length;
    const mediumPriority = issues.filter(
      (i) => (i.priority || "").toLowerCase() === "medium",
    ).length;
    const lowPriority = issues.filter(
      (i) => (i.priority || "").toLowerCase() === "low",
    ).length;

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

  async getRaw(id: number): Promise<any> {
    return (inMemoryStore.issues || []).find((i: any) => i.id === id);
  }

  /** Append one attachment + a history entry (Feature 3). */
  async addAttachment(id: number, attachment: any, actorLabel: string): Promise<Issue> {
    const index = inMemoryStore.issues.findIndex((i) => i.id === id);
    if (index === -1) throw new Error(`Issue #${id} not found`);
    const existing: any = inMemoryStore.issues[index];
    if (!Array.isArray(existing.attachments)) existing.attachments = [];
    existing.attachments.push(attachment);
    if (!existing.history) existing.history = [];
    existing.history.push({
      date: attachment.uploadedAt,
      action: "Attachment added",
      user: actorLabel,
      notes: attachment.originalName,
    });
    existing.updatedAt = new Date();
    await saveStore();
    return this.enrichIssue(existing);
  }
}
