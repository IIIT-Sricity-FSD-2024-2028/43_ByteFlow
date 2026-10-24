import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { TasksService } from "../tasks/tasks.service";
import { IssuesService } from "../issues/issues.service";
import { InspectionsService } from "../inspections/inspections.service";
import { InspectionRequestService } from "../inspections/inspection-request.service";
import { FarmersService } from "../farmers/farmers.service";
import { SupervisionsService } from "../supervisions/supervisions.service";
import { WorkerFarmerRequestsService } from "../worker-farmer-requests/worker-farmer-requests.service";
import { TaskStatus, TaskPriority, Task } from "../tasks/entities/task.entity";
import { Issue, IssueStatus, IssueCategory } from "../issues/entities/issue.entity";
import { Inspection, InspectionStatus } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { User } from "../users/entities/user.entity";
import { Crop } from "../crops/entities/crop.entity";

@Injectable()
export class OperationsService {
  constructor(
    private readonly tasksService: TasksService,
    private readonly issuesService: IssuesService,
    private readonly inspectionsService: InspectionsService,
    private readonly inspectionRequestService: InspectionRequestService,
    private readonly farmersService: FarmersService,
    private readonly supervisionsService: SupervisionsService,
    private readonly workerFarmerRequestsService: WorkerFarmerRequestsService,
    @InjectRepository(Task)
    private readonly tasks: Repository<Task>,
    @InjectRepository(Issue)
    private readonly issues: Repository<Issue>,
    @InjectRepository(Inspection)
    private readonly inspections: Repository<Inspection>,
    @InjectRepository(InspectionRequest)
    private readonly inspectionRequests: Repository<InspectionRequest>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
    @InjectRepository(WorkerFarmerRequest)
    private readonly workerFarmerRequests: Repository<WorkerFarmerRequest>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Crop)
    private readonly crops: Repository<Crop>,
  ) {}

  async getStats() {
    const [tasks, issues, inspections, inspectionRequests, supervisions, workerFarmerRequests, farms] =
      await Promise.all([
        this.tasks.find(),
        this.issues.find(),
        this.inspections.find(),
        this.inspectionRequests.find(),
        this.supervisions.find(),
        this.workerFarmerRequests.find(),
        this.users.count({ where: { role: "Farmer" as any } }),
      ]);

    return {
      farms: { total: farms },
      tasks: {
        total: tasks.length,
        byStatus: {
          pending: tasks.filter((t) => t.status === TaskStatus.PENDING).length,
          inProgress: tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length,
          completed: tasks.filter((t) => t.status === TaskStatus.COMPLETED).length,
        },
      },
      issues: {
        total: issues.length,
        byStatus: {
          open: issues.filter((i) => i.status === IssueStatus.OPEN).length,
          inProgress: issues.filter((i) => i.status === IssueStatus.IN_PROGRESS).length,
          resolved: issues.filter((i) => i.status === IssueStatus.RESOLVED).length,
          closed: issues.filter((i) => i.status === IssueStatus.CLOSED).length,
        },
      },
      inspections: {
        total: inspections.length,
        byStatus: {
          draft: inspections.filter((i) => i.status === InspectionStatus.DRAFT).length,
          scheduled: inspections.filter((i) => i.status === InspectionStatus.SUBMITTED).length,
          completed: inspections.filter((i) => i.status === InspectionStatus.COMPLETED).length,
        },
      },
      requests: {
        inspectionRequests: {
          total: inspectionRequests.length,
          pending: inspectionRequests.filter((r) => r.status === ("pending" as any)).length,
        },
        supervisionRequests: {
          total: supervisions.length,
          pending: supervisions.filter((s) => s.status === "pending").length,
          accepted: supervisions.filter((s) => s.status === "accepted").length,
        },
        workerFarmerRequests: {
          total: workerFarmerRequests.length,
          pending: workerFarmerRequests.filter((r) => r.status === "pending").length,
          accepted: workerFarmerRequests.filter((r) => r.status === "accepted").length,
        },
      },
    };
  }

  async getFarms() {
    const [farmers, crops, tasks, issues] = await Promise.all([
      this.users.find({ where: { role: "Farmer" as any } }),
      this.crops.find(),
      this.tasks.find(),
      this.issues.find(),
    ]);

    const cropCount = new Map<number, number>();
    const taskCount = new Map<number, number>();
    const issueCount = new Map<number, number>();
    for (const c of crops) cropCount.set(Number(c.createdBy), (cropCount.get(Number(c.createdBy)) || 0) + 1);
    for (const t of tasks) taskCount.set(Number(t.createdBy), (taskCount.get(Number(t.createdBy)) || 0) + 1);
    for (const i of issues) issueCount.set(Number(i.reporterId), (issueCount.get(Number(i.reporterId)) || 0) + 1);

    return farmers.map((farmer: any) => ({
      id: farmer.id,
      name: farmer.name || `${farmer.firstName || ""} ${farmer.lastName || ""}`.trim(),
      email: farmer.email,
      phone: farmer.phone,
      status: farmer.status,
      location: farmer.farmerProfile?.location || null,
      assignedSupervisorId: farmer.assignedSupervisorId,
      assignedSupervisorName: farmer.assignedSupervisorName,
      cropsCount: cropCount.get(Number(farmer.id)) || 0,
      tasksCount: taskCount.get(Number(farmer.id)) || 0,
      issuesCount: issueCount.get(Number(farmer.id)) || 0,
      createdAt: farmer.createdAt,
    }));
  }

  async getTasks(filters: {
    status?: TaskStatus;
    priority?: TaskPriority;
    assignedWorker?: number;
    createdBy?: number;
  }) {
    let tasks = await this.tasksService.getAllTasks();
    if (filters.status) tasks = tasks.filter((t) => t.status === filters.status);
    if (filters.priority) tasks = tasks.filter((t) => t.priority === filters.priority);
    if (filters.assignedWorker) {
      tasks = tasks.filter((t: any) =>
        (t.assignedWorkers || []).map(Number).includes(Number(filters.assignedWorker)),
      );
    }
    if (filters.createdBy) {
      tasks = tasks.filter((t) => Number(t.createdBy) === Number(filters.createdBy));
    }

    const userIds = new Set<number>();
    for (const t of tasks) {
      if (t.createdBy) userIds.add(Number(t.createdBy));
      for (const w of (t as any).assignedWorkers || []) userIds.add(Number(w));
    }
    const users = userIds.size
      ? await this.users.find({ where: { id: In([...userIds]) } })
      : [];
    const byId = new Map(users.map((u) => [Number(u.id), u]));

    return tasks.map((task: any) => {
      const creator: any = byId.get(Number(task.createdBy));
      const assignees = (task.assignedWorkers || []).map((workerId: number) => {
        const worker: any = byId.get(Number(workerId));
        return worker
          ? {
              id: worker.id,
              name:
                worker.name ||
                `${worker.firstName || ""} ${worker.lastName || ""}`.trim(),
            }
          : { id: workerId, name: `User #${workerId}` };
      });
      return {
        ...task,
        creator: creator
          ? {
              id: creator.id,
              name:
                creator.name ||
                `${creator.firstName || ""} ${creator.lastName || ""}`.trim(),
            }
          : null,
        assignees,
      };
    });
  }

  async updateTaskStatus(id: number, status: TaskStatus, userId?: number) {
    return this.tasksService.updateTaskStatus(id, status, userId);
  }

  async getRequests() {
    const [inspectionRequests, supervisions, workerFarmerRequests] = await Promise.all([
      this.inspectionRequestService.getAll(),
      this.supervisions.find({ order: { createdAt: "DESC" } }),
      this.workerFarmerRequests.find({ order: { createdAt: "DESC" } }),
    ]);
    return {
      inspectionRequests: inspectionRequests.map((r: any) => ({ ...r, type: "inspection" })),
      supervisionRequests: supervisions.map((s: any) => ({ ...s, type: "supervision" })),
      workerFarmerRequests: workerFarmerRequests.map((r: any) => ({ ...r, type: "worker_farmer" })),
    };
  }

  async respondToRequest(
    id: number,
    response: {
      type: "inspection" | "supervision" | "worker_farmer";
      status: string;
      responseNotes?: string;
      rejectionReason?: string;
    },
    userId: number,
  ) {
    if (response.type === "inspection") {
      return this.inspectionRequestService.respond(
        id,
        { status: response.status as any, responseNote: response.responseNotes },
        userId,
      );
    }
    if (response.type === "supervision") {
      return this.supervisionsService.respondSupervisionRequest(id, userId, {
        status: response.status as "accepted" | "rejected",
        responseNotes: response.responseNotes,
        rejectionReason: response.rejectionReason,
      });
    }
    if (response.type === "worker_farmer") {
      return this.workerFarmerRequestsService.farmerRespondToRequest(id, userId, {
        status: response.status as any,
        rejectionReason: response.rejectionReason,
      });
    }
  }

  async getInspections(filters: {
    status?: InspectionStatus;
    farmId?: string;
    inspectorId?: number;
  }) {
    let inspections = await this.inspectionsService.getAll();
    if (filters.status) inspections = inspections.filter((i) => i.status === filters.status);
    if (filters.farmId) inspections = inspections.filter((i) => i.farmId === filters.farmId);
    if (filters.inspectorId) {
      inspections = inspections.filter((i) => Number(i.createdBy) === Number(filters.inspectorId));
    }
    return inspections;
  }

  async getIssues(filters: {
    status?: IssueStatus;
    priority?: string;
    category?: IssueCategory;
  }) {
    let issues = await this.issuesService.getAll();
    if (filters.status) issues = issues.filter((i) => i.status === filters.status);
    if (filters.priority) {
      issues = issues.filter(
        (i) => i.priority?.toLowerCase() === filters.priority?.toLowerCase(),
      );
    }
    if (filters.category) issues = issues.filter((i) => i.category === filters.category);
    return issues;
  }

  async updateIssueStatus(
    id: number,
    status: IssueStatus,
    userName: string,
    notes?: string,
  ) {
    return this.issuesService.updateStatus(id, status, userName, notes);
  }

  async getOperationsReport() {
    const [tasks, issues, inspections, inspectionRequests, supervisions, workerFarmerRequests, farms, workers, supervisors] =
      await Promise.all([
        this.tasks.find(),
        this.issues.find(),
        this.inspections.find(),
        this.inspectionRequests.find(),
        this.supervisions.find(),
        this.workerFarmerRequests.find(),
        this.users.count({ where: { role: "Farmer" as any } }),
        this.users.count({ where: { role: "Worker" as any } }),
        this.users.count({ where: { role: "Supervisor" as any } }),
      ]);

    const completedTasks = tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const resolvedIssues = issues.filter(
      (i) => i.status === IssueStatus.RESOLVED || i.status === IssueStatus.CLOSED,
    ).length;

    return {
      summary: {
        totalFarms: farms,
        totalWorkers: workers,
        totalSupervisors: supervisors,
        totalTasks: tasks.length,
        totalIssues: issues.length,
        totalInspections: inspections.length,
        totalInspectionRequests: inspectionRequests.length,
        totalSupervisions: supervisions.length,
        totalWorkerFarmerRequests: workerFarmerRequests.length,
      },
      performance: {
        taskCompletionRate:
          tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 100,
        issueResolutionRate:
          issues.length > 0 ? Math.round((resolvedIssues / issues.length) * 100) : 100,
        averageTasksPerFarm:
          farms > 0 ? Math.round((tasks.length / farms) * 10) / 10 : 0,
      },
      taskBreakdown: {
        byStatus: {
          pending: tasks.filter((t) => t.status === TaskStatus.PENDING).length,
          inProgress: tasks.filter((t) => t.status === TaskStatus.IN_PROGRESS).length,
          completed: completedTasks,
        },
        byPriority: {
          high: tasks.filter((t) => t.priority === "high").length,
          medium: tasks.filter((t) => t.priority === "medium").length,
          low: tasks.filter((t) => t.priority === "low").length,
        },
      },
      issueBreakdown: {
        byStatus: {
          open: issues.filter((i) => i.status === IssueStatus.OPEN).length,
          inProgress: issues.filter((i) => i.status === IssueStatus.IN_PROGRESS).length,
          resolved: issues.filter((i) => i.status === IssueStatus.RESOLVED).length,
          closed: issues.filter((i) => i.status === IssueStatus.CLOSED).length,
        },
        byCategory: this.getCategoryBreakdown(issues),
      },
      requestBreakdown: {
        inspectionRequests: {
          total: inspectionRequests.length,
          pending: inspectionRequests.filter((r) => r.status === ("pending" as any)).length,
          accepted: inspectionRequests.filter((r) => r.status === ("accepted" as any)).length,
          rejected: inspectionRequests.filter((r) => r.status === ("rejected" as any)).length,
        },
        supervisionRequests: {
          total: supervisions.length,
          pending: supervisions.filter((s) => s.status === "pending").length,
          accepted: supervisions.filter((s) => s.status === "accepted").length,
          rejected: supervisions.filter((s) => s.status === "rejected").length,
        },
        workerFarmerRequests: {
          total: workerFarmerRequests.length,
          pending: workerFarmerRequests.filter((r) => r.status === "pending").length,
          accepted: workerFarmerRequests.filter((r) => r.status === "accepted").length,
          rejected: workerFarmerRequests.filter((r) => r.status === "rejected").length,
        },
      },
      generatedAt: new Date().toISOString(),
    };
  }

  private getCategoryBreakdown(issues: any[]) {
    const breakdown: Record<string, number> = {};
    for (const issue of issues) {
      const category = issue.category || "other";
      breakdown[category] = (breakdown[category] || 0) + 1;
    }
    return breakdown;
  }
}
