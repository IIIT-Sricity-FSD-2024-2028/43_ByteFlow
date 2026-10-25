import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { IssuesRepository } from "./issues.repository";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";
import { Issue, IssueStatus, IssueCategory } from "./entities/issue.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { UploadService } from "../upload/upload.service";
import { NotificationsService } from "../notifications/notifications.service";

@Injectable()
export class IssuesService {
  constructor(
    private readonly repository: IssuesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
    private readonly uploadService: UploadService,
    private readonly notifications: NotificationsService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async create(dto: CreateIssueDto, reporterId: number): Promise<Issue> {
    const issue = await this.repository.create(dto, reporterId);
    this.broadcastGateway.broadcastIssueChange("created", issue);
    return issue;
  }

  async getAll(userId?: number, role?: UserRole): Promise<Issue[]> {
    return this.repository.findAll(userId, role);
  }

  /**
   * The reporter, or the farmer whose worker reported it. Matches what
   * IssuesRepository.findAll already shows a farmer in their issue list.
   */
  private async canManageIssue(issue: Issue, userId?: number, role?: UserRole): Promise<boolean> {
    if (role === UserRole.ADMIN || role === UserRole.SUPERVISOR) return true;
    if (!userId) return false;
    if (Number(issue.reporterId) === Number(userId)) return true;
    if (role !== UserRole.FARMER) return false;
    const reporter = await this.users.findOne({
      where: { id: Number(issue.reporterId) },
    });
    return (
      reporter?.role === "Worker" &&
      (Number(reporter.assignedFarmerId) === Number(userId) ||
        Number(reporter.createdBy) === Number(userId))
    );
  }

  async getById(id: number, userId?: number, role?: UserRole): Promise<Issue> {
    const issue = await this.repository.findById(id);
    if (!issue) throw new NotFoundException(`Issue #${id} not found`);

    if (role === UserRole.FARMER && userId && !(await this.canManageIssue(issue, userId, role))) {
      throw new ForbiddenException("You can only view your own or your workers' issues");
    }

    return issue;
  }

  async getByStatus(
    status: IssueStatus,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue[]> {
    return this.repository.findByStatus(status, userId, role);
  }

  async getByCategory(
    category: IssueCategory,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue[]> {
    return this.repository.findByCategory(category, userId, role);
  }

  async getAdminStats(userId?: number, role?: UserRole) {
    if (role && role !== UserRole.ADMIN && role !== UserRole.SUPERVISOR) {
      throw new ForbiddenException(
        "Only administrators and supervisors can view complaint statistics",
      );
    }
    return this.repository.getAdminStats();
  }

  async update(
    id: number,
    dto: UpdateIssueDto,
    userId?: number,
    role?: UserRole,
    userName?: string,
  ): Promise<Issue> {
    const existingIssue = await this.repository.findById(id);
    if (!existingIssue) throw new NotFoundException(`Issue #${id} not found`);

    if (!(await this.canManageIssue(existingIssue, userId, role))) {
      throw new ForbiddenException("You can only update your own or your workers' issues");
    }

    const issue = await this.repository.update(id, dto, userName || "Admin");
    this.broadcastGateway.broadcastIssueChange("updated", issue);
    return issue;
  }

  async updateStatus(
    id: number,
    status: IssueStatus,
    user: string,
    notes?: string,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue> {
    const existingIssue = await this.repository.findById(id);
    if (!existingIssue) throw new NotFoundException(`Issue #${id} not found`);

    if (!(await this.canManageIssue(existingIssue, userId, role))) {
      throw new ForbiddenException("You can only update your own or your workers' issues");
    }

    const issue = await this.repository.updateStatus(id, status, user, notes);
    this.broadcastGateway.broadcastIssueChange("updated", issue);
    return issue;
  }

  async assign(
    id: number,
    assigneeId: number,
    user: string,
    userId?: number,
    role?: UserRole,
  ): Promise<Issue> {
    const existingIssue = await this.repository.findById(id);
    if (!existingIssue) throw new NotFoundException(`Issue #${id} not found`);

    if (role !== UserRole.ADMIN && role !== UserRole.SUPERVISOR) {
      throw new ForbiddenException(
        "Only administrators and supervisors can assign complaints",
      );
    }

    const issue = await this.repository.assignIssue(id, assigneeId, user);
    this.broadcastGateway.broadcastIssueChange("updated", issue);
    return issue;
  }

  async delete(id: number, userId?: number, role?: UserRole): Promise<boolean> {
    const existingIssue = await this.repository.findById(id);
    if (!existingIssue) throw new NotFoundException(`Issue #${id} not found`);

    if (
      role !== UserRole.ADMIN &&
      role !== UserRole.FARMER &&
      existingIssue.reporterId !== userId
    ) {
      throw new ForbiddenException("You can only delete your own issues");
    }

    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastIssueChange("deleted", { id });
    }
    return result;
  }

  // ------------------------------------------------------------------
  // Photo attachments (Feature 3)
  // ------------------------------------------------------------------

  /** Attach a validated photo to an issue from the reporter/assignee or staff. */
  async addAttachment(
    issueId: number,
    file: Express.Multer.File,
    userId: number,
    role?: UserRole,
  ) {
    const issue: any = await this.repository.getRaw(issueId);
    if (!issue) throw new NotFoundException(`Issue #${issueId} not found`);
    if (!file || !file.path) {
      throw new BadRequestException("Attach a PNG or JPEG image");
    }

    const isStaff = role === UserRole.ADMIN || role === UserRole.SUPERVISOR;
    const isParticipant =
      Number(issue.reporterId) === Number(userId) ||
      Number(issue.assigneeId) === Number(userId);
    if (!isStaff && !isParticipant) {
      throw new ForbiddenException(
        "You can only attach photos to issues you reported or were assigned",
      );
    }

    const meta = this.uploadService.storeIssueAttachment(file);
    const attachment = {
      ...meta,
      uploadedBy: Number(userId) || 0,
      uploadedAt: new Date().toISOString(),
    };
    const actorLabel = `User #${userId || "unknown"}`;
    const updated = await this.repository.addAttachment(
      issueId,
      attachment,
      actorLabel,
    );
    this.broadcastGateway.broadcastIssueChange("updated", updated);
    return { message: "Attachment uploaded", attachment, issue: updated };
  }

  /** Resolve an attachment path after enforcing issue-level visibility. */
  async getAttachmentFile(
    issueId: number,
    filename: string,
    userId?: number,
    role?: UserRole,
  ): Promise<{ path: string; mimetype: string; originalName: string }> {
    const issue: any = await this.repository.getRaw(issueId);
    if (!issue) throw new NotFoundException(`Issue #${issueId} not found`);

    // Farmers see farm issues in the list view, so they may view its photos;
    // workers are limited to issues they reported or were assigned.
    const canView =
      role === UserRole.ADMIN ||
      role === UserRole.SUPERVISOR ||
      role === UserRole.FARMER ||
      Number(issue.reporterId) === Number(userId) ||
      Number(issue.assigneeId) === Number(userId);
    if (!canView) {
      throw new ForbiddenException("You cannot view this attachment");
    }

    const meta = (issue.attachments || []).find(
      (a: any) => a.filename === filename,
    );
    if (!meta) throw new NotFoundException("Attachment not found");

    const full = this.uploadService.resolveIssueAttachment(filename);
    if (!full) throw new NotFoundException("Attachment file is missing");
    return { path: full, mimetype: meta.mimetype, originalName: meta.originalName };
  }


  // ------------------------------------------------------------------
  // Reopen + escalation (Feature 4)
  // ------------------------------------------------------------------

  private static escalationThreshold(): number {
    const value = Number(process.env.ISSUE_ESCALATION_THRESHOLD || 2);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 2;
  }

  /** Reopen a resolved/closed issue at the reporter's request (reason required). */
  async reopen(
    issueId: number,
    userId: number,
    role: UserRole | undefined,
    reason: string,
  ): Promise<Issue> {
    const issue: any = await this.repository.getRaw(issueId);
    if (!issue) throw new NotFoundException(`Issue #${issueId} not found`);

    const isStaff = role === UserRole.ADMIN || role === UserRole.SUPERVISOR;
    if (Number(issue.reporterId) !== Number(userId) && !isStaff) {
      throw new ForbiddenException("Only the reporter can reopen this issue");
    }
    if (![IssueStatus.RESOLVED, IssueStatus.CLOSED].includes(issue.status)) {
      throw new BadRequestException(
        "Only resolved or closed issues can be reopened",
      );
    }
    const cleanReason = String(reason || "").trim();
    if (cleanReason.length < 10) {
      throw new BadRequestException(
        "Provide a reason of at least 10 characters explaining why the issue is unresolved",
      );
    }
    if (cleanReason.length > 500) {
      throw new BadRequestException("Reopen reason must be 500 characters or fewer");
    }

    issue.status = IssueStatus.OPEN;
    issue.reopenCount = Number(issue.reopenCount || 0) + 1;
    if (!Array.isArray(issue.history)) issue.history = [];
    issue.history.push({
      date: new Date().toISOString(),
      action: `Reopened by reporter (${issue.reopenCount})`,
      user: `User #${userId}`,
      notes: cleanReason,
    });
    issue.updatedAt = new Date();
    await this.repository.save(issue);
    this.broadcastGateway.broadcastIssueChange("updated", issue);

    const notification = {
      type: "issue_reopened",
      title: `Issue reopened: ${issue.title}`,
      body: cleanReason,
      link: "/supervisor/issues",
    };
    if (issue.assigneeId) {
      await this.notifications.createForUsers([issue.assigneeId], notification);
    }
    await this.notifications.createForRole("Supervisor", notification);
    return this.repository.enrichIssue(issue);
  }

  /** Escalate after repeated reopens (threshold) to supervisors/admins. */
  async escalate(
    issueId: number,
    userId: number,
    role: UserRole | undefined,
    reason?: string,
  ): Promise<Issue> {
    const issue: any = await this.repository.getRaw(issueId);
    if (!issue) throw new NotFoundException(`Issue #${issueId} not found`);

    const isStaff = role === UserRole.ADMIN || role === UserRole.SUPERVISOR;
    if (Number(issue.reporterId) !== Number(userId) && !isStaff) {
      throw new ForbiddenException("Only the reporter can escalate this issue");
    }
    if (issue.status === IssueStatus.ESCALATED) {
      throw new BadRequestException("This issue is already escalated");
    }
    const threshold = IssuesService.escalationThreshold();
    const reopens = Number(issue.reopenCount || 0);
    if (reopens < threshold && !isStaff) {
      throw new BadRequestException(
        `An issue can be escalated after it has been reopened ${threshold} times`,
      );
    }

    const cleanReason = String(reason || "").trim().slice(0, 500);
    if (!Array.isArray(issue.escalations)) issue.escalations = [];
    const escalation = {
      id: issue.escalations.length + 1,
      reason: cleanReason,
      by: Number(userId),
      at: new Date().toISOString(),
      status: "open" as const,
      acknowledgedBy: null,
      resolvedBy: null,
      resolutionNotes: null,
    };
    issue.escalations.push(escalation);
    issue.status = IssueStatus.ESCALATED;
    if (!Array.isArray(issue.history)) issue.history = [];
    issue.history.push({
      date: escalation.at,
      action: "Complaint escalated to supervisor/admin",
      user: `User #${userId}`,
      notes: cleanReason || `Escalated after ${reopens} reopen(s)`,
    });
    issue.updatedAt = new Date();
    await this.repository.save(issue);
    this.broadcastGateway.broadcastIssueChange("updated", issue);

    const notification = {
      type: "issue_escalated",
      title: `Complaint escalated: ${issue.title}`,
      body: cleanReason || `Reopened ${reopens} times`,
      link: "/supervisor/issues",
    };
    await this.notifications.createForRole("Supervisor", notification);
    await this.notifications.createForRole("Admin", notification);
    await this.notifications.createForRole("Superuser", notification);

    return this.repository.enrichIssue(issue);
  }

  /** Supervisor/admin acknowledges or resolves the latest escalation. */
  async respondToEscalation(
    issueId: number,
    actorId: number,
    role: UserRole | undefined,
    action: "acknowledge" | "resolve",
    notes?: string,
  ): Promise<Issue> {
    if (role !== UserRole.ADMIN && role !== UserRole.SUPERVISOR) {
      throw new ForbiddenException("Only supervisors or admins can handle escalations");
    }
    const issue: any = await this.repository.getRaw(issueId);
    if (!issue) throw new NotFoundException(`Issue #${issueId} not found`);
    const openEscalations = (issue.escalations || []).filter(
      (e: any) => e.status === "open" || e.status === "acknowledged",
    );
    const escalation = openEscalations[openEscalations.length - 1];
    if (!escalation) throw new NotFoundException("No open escalation on this issue");

    const cleanNotes = String(notes || "").trim().slice(0, 500);
    if (action === "acknowledge") {
      escalation.status = "acknowledged";
      escalation.acknowledgedBy = Number(actorId);
      issue.history.push({
        date: new Date().toISOString(),
        action: "Escalation acknowledged",
        user: `User #${actorId}`,
        notes: cleanNotes || undefined,
      });
      await this.notifications.createForUsers([issue.reporterId], {
        type: "issue_escalation_acknowledged",
        title: `Your complaint is being reviewed: ${issue.title}`,
        body: cleanNotes || "A supervisor has acknowledged your escalated complaint.",
        link: "/farmer/issues",
      });
    } else {
      escalation.status = "resolved";
      escalation.resolvedBy = Number(actorId);
      escalation.resolutionNotes = cleanNotes || null;
      issue.status = IssueStatus.RESOLVED;
      issue.history.push({
        date: new Date().toISOString(),
        action: "Escalation resolved",
        user: `User #${actorId}`,
        notes: cleanNotes || undefined,
      });
      await this.notifications.createForUsers([issue.reporterId], {
        type: "issue_escalation_resolved",
        title: `Complaint resolved: ${issue.title}`,
        body: cleanNotes || "Your escalated complaint has been resolved.",
        link: "/farmer/issues",
      });
    }
    issue.updatedAt = new Date();
    await this.repository.save(issue);
    this.broadcastGateway.broadcastIssueChange("updated", issue);
    return this.repository.enrichIssue(issue);
  }
}
