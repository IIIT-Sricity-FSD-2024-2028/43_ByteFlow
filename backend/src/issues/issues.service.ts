import { Injectable, NotFoundException, Inject, forwardRef } from "@nestjs/common";
import {
  IssuesRepository,
  CreateIssueDto,
  UpdateIssueDto,
} from "./issues.repository";
import { Issue, IssueStatus, IssueCategory } from "./entities/issue.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Injectable()
export class IssuesService {
  constructor(
    private readonly repository: IssuesRepository,
    @Inject(forwardRef(() => BroadcastGateway))
    private readonly broadcastGateway: BroadcastGateway,
  ) {}

  async create(dto: CreateIssueDto, reporterId: number): Promise<Issue> {
    const issue = await this.repository.create(dto, reporterId);
    this.broadcastGateway.broadcastIssueChange('created', issue);
    return issue;
  }

  async getAll(): Promise<Issue[]> {
    return this.repository.findAll();
  }

  async getById(id: number): Promise<Issue> {
    const issue = await this.repository.findById(id);
    if (!issue) throw new NotFoundException(`Issue #${id} not found`);
    return issue;
  }

  async getByStatus(status: IssueStatus): Promise<Issue[]> {
    return this.repository.findByStatus(status);
  }

  async getByCategory(category: IssueCategory): Promise<Issue[]> {
    return this.repository.findByCategory(category);
  }

  async update(id: number, dto: UpdateIssueDto): Promise<Issue> {
    const issue = await this.repository.update(id, dto);
    this.broadcastGateway.broadcastIssueChange('updated', issue);
    return issue;
  }

  async updateStatus(id: number, status: IssueStatus, user: string): Promise<Issue> {
    const issue = await this.repository.updateStatus(id, status, user);
    this.broadcastGateway.broadcastIssueChange('updated', issue);
    return issue;
  }

  async delete(id: number): Promise<boolean> {
    const issue = await this.repository.findById(id);
    if (!issue) throw new NotFoundException(`Issue #${id} not found`);
    const result = await this.repository.delete(id);
    if (result) {
      this.broadcastGateway.broadcastIssueChange('deleted', { id });
    }
    return result;
  }
}