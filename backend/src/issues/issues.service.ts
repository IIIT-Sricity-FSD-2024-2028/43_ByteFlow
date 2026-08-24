import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from "@nestjs/common";
import { IssuesRepository } from "./issues.repository";
import { CreateIssueDto } from "./dto/create-issue.dto";
import { UpdateIssueDto } from "./dto/update-issue.dto";
import { Issue, IssueStatus, IssueCategory } from "./entities/issue.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UserRole } from "../common/enums/role.enum";

@Injectable()
export class IssuesService {
  constructor(
    private readonly repository: IssuesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async create(dto: CreateIssueDto, reporterId: number): Promise<Issue> {
    const issue = await this.repository.create(dto, reporterId);
    this.broadcastGateway.broadcastIssueChange("created", issue);
    return issue;
  }

  async getAll(userId?: number, role?: UserRole): Promise<Issue[]> {
    return this.repository.findAll(userId, role);
  }

  async getById(id: number, userId?: number, role?: UserRole): Promise<Issue> {
    const issue = await this.repository.findById(id);
    if (!issue) throw new NotFoundException(`Issue #${id} not found`);

    if (role === UserRole.FARMER && userId) {
      const canView = issue.reporterId === userId;
      if (!canView) {
        throw new ForbiddenException("You can only view your own issues");
      }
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
    if (role && role !== UserRole.SUPERUSER && role !== UserRole.SUPERVISOR) {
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

    if (
      role !== UserRole.SUPERUSER &&
      role !== UserRole.SUPERVISOR &&
      existingIssue.reporterId !== userId
    ) {
      throw new ForbiddenException("You can only update your own issues");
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

    if (
      role !== UserRole.SUPERUSER &&
      role !== UserRole.SUPERVISOR &&
      existingIssue.reporterId !== userId
    ) {
      throw new ForbiddenException("You can only update your own issues");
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

    if (role !== UserRole.SUPERUSER && role !== UserRole.SUPERVISOR) {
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
      role !== UserRole.SUPERUSER &&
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
}
