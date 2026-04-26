import { Injectable } from "@nestjs/common";
import { Issue, IssueStatus, IssuePriority, IssueCategory } from "./entities/issue.entity";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

export interface CreateIssueDto {
  title: string;
  description: string;
  category: IssueCategory;
  priority: IssuePriority;
  location?: string;
}

export interface UpdateIssueDto {
  title?: string;
  description?: string;
  category?: IssueCategory;
  priority?: IssuePriority;
  location?: string;
  assigneeId?: number;
}

@Injectable()
export class IssuesRepository {

  async findAll(): Promise<Issue[]> {
    return [...inMemoryStore.issues];
  }

  async findById(id: number): Promise<Issue | null> {
    return inMemoryStore.issues.find(i => i.id === id) || null;
  }

  async findByStatus(status: IssueStatus): Promise<Issue[]> {
    return inMemoryStore.issues.filter(i => i.status === status);
  }

  async findByCategory(category: IssueCategory): Promise<Issue[]> {
    return inMemoryStore.issues.filter(i => i.category === category);
  }

  async create(dto: CreateIssueDto, reporterId: number = 1): Promise<Issue> {
    const id = getNextId('issues');
    const issue: any = {
      id,
      ...dto,
      status: IssueStatus.OPEN,
      reporterId,
      history: [{ date: new Date().toISOString(), action: "Issue reported", user: `User ${reporterId}` }],
      createdAt: new Date(),
    };
    inMemoryStore.issues.push(issue);
    await saveStore();
    return issue;
  }

  async update(id: number, dto: UpdateIssueDto): Promise<Issue> {
    const index = inMemoryStore.issues.findIndex(i => i.id === id);
    if (index === -1) throw new Error(`Issue #${id} not found`);

    inMemoryStore.issues[index] = { ...inMemoryStore.issues[index], ...dto };
    await saveStore();
    return inMemoryStore.issues[index];
  }

  async updateStatus(id: number, status: IssueStatus, user: string): Promise<Issue> {
    const index = inMemoryStore.issues.findIndex(i => i.id === id);
    if (index === -1) throw new Error(`Issue #${id} not found`);

    const issue = inMemoryStore.issues[index];
    issue.status = status;
    issue.history.push({
      date: new Date().toISOString(),
      action: `Status changed to ${status}`,
      user,
    });
    await saveStore();
    return issue;
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.issues.findIndex(i => i.id === id);
    if (index === -1) return false;
    inMemoryStore.issues.splice(index, 1);
    await saveStore();
    return true;
  }
}