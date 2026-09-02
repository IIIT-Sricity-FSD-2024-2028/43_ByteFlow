import { Injectable } from "@nestjs/common";
import { TasksService } from "../tasks/tasks.service";
import { IssuesService } from "../issues/issues.service";
import { InspectionsService } from "../inspections/inspections.service";
import { InspectionRequestService } from "../inspections/inspection-request.service";
import { FarmersService } from "../farmers/farmers.service";
import { SupervisionsService } from "../supervisions/supervisions.service";
import { WorkerFarmerRequestsService } from "../worker-farmer-requests/worker-farmer-requests.service";
import { inMemoryStore } from "../common/data-store";
import { TaskStatus, TaskPriority } from "../tasks/entities/task.entity";
import { IssueStatus, IssueCategory } from "../issues/entities/issue.entity";
import { InspectionStatus } from "../inspections/entities/inspection.entity";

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
  ) {}

  async getStats() {
    const tasks = inMemoryStore.tasks || [];
    const issues = inMemoryStore.issues || [];
    const inspections = inMemoryStore.inspections || [];
    const inspectionRequests = inMemoryStore.inspectionRequests || [];
    const supervisions = inMemoryStore.supervisions || [];
    const workerFarmerRequests = inMemoryStore.workerFarmerRequests || [];
    const users = inMemoryStore.users || [];
    const farms = users.filter((u: any) => u.role === "Farmer");

    const tasksByStatus = {
      pending: tasks.filter((t: any) => t.status === TaskStatus.PENDING).length,
      inProgress: tasks.filter((t: any) => t.status === TaskStatus.IN_PROGRESS)
        .length,
      completed: tasks.filter((t: any) => t.status === TaskStatus.COMPLETED)
        .length,
    };

    const issuesByStatus = {
      open: issues.filter((i: any) => i.status === IssueStatus.OPEN).length,
      inProgress: issues.filter(
        (i: any) => i.status === IssueStatus.IN_PROGRESS,
      ).length,
      resolved: issues.filter((i: any) => i.status === IssueStatus.RESOLVED)
        .length,
      closed: issues.filter((i: any) => i.status === IssueStatus.CLOSED).length,
    };

    const inspectionsByStatus = {
      draft: inspections.filter((i: any) => i.status === InspectionStatus.DRAFT)
        .length,
      scheduled: inspections.filter(
        (i: any) => i.status === InspectionStatus.SUBMITTED,
      ).length,
      completed: inspections.filter(
        (i: any) => i.status === InspectionStatus.COMPLETED,
      ).length,
    };

    return {
      farms: {
        total: farms.length,
      },
      tasks: {
        total: tasks.length,
        byStatus: tasksByStatus,
      },
      issues: {
        total: issues.length,
        byStatus: issuesByStatus,
      },
      inspections: {
        total: inspections.length,
        byStatus: inspectionsByStatus,
      },
      requests: {
        inspectionRequests: {
          total: inspectionRequests.length,
          pending: inspectionRequests.filter((r: any) => r.status === "pending")
            .length,
        },
        supervisionRequests: {
          total: supervisions.length,
          pending: supervisions.filter((s: any) => s.status === "pending")
            .length,
          accepted: supervisions.filter((s: any) => s.status === "accepted")
            .length,
        },
        workerFarmerRequests: {
          total: workerFarmerRequests.length,
          pending: workerFarmerRequests.filter(
            (r: any) => r.status === "pending",
          ).length,
          accepted: workerFarmerRequests.filter(
            (r: any) => r.status === "accepted",
          ).length,
        },
      },
    };
  }

  async getFarms() {
    const users = inMemoryStore.users || [];
    const farmers = users.filter((u: any) => u.role === "Farmer");

    return farmers.map((farmer: any) => {
      const crops = (inMemoryStore.crops || []).filter(
        (c: any) => c.createdBy === farmer.id,
      );
      const tasks = (inMemoryStore.tasks || []).filter(
        (t: any) => t.createdBy === farmer.id,
      );
      const issues = (inMemoryStore.issues || []).filter(
        (i: any) => i.reporterId === farmer.id,
      );

      return {
        id: farmer.id,
        name:
          farmer.name ||
          `${farmer.firstName || ""} ${farmer.lastName || ""}`.trim(),
        email: farmer.email,
        phone: farmer.phone,
        status: farmer.status,
        location: farmer.farmerProfile?.location || null,
        assignedSupervisorId: farmer.assignedSupervisorId,
        assignedSupervisorName: farmer.assignedSupervisorName,
        cropsCount: crops.length,
        tasksCount: tasks.length,
        issuesCount: issues.length,
        createdAt: farmer.createdAt,
      };
    });
  }

  async getTasks(filters: {
    status?: TaskStatus;
    priority?: TaskPriority;
    assignedWorker?: number;
    createdBy?: number;
  }) {
    let tasks = inMemoryStore.tasks || [];

    if (filters.status) {
      tasks = tasks.filter((t: any) => t.status === filters.status);
    }
    if (filters.priority) {
      tasks = tasks.filter((t: any) => t.priority === filters.priority);
    }
    if (filters.assignedWorker) {
      tasks = tasks.filter((t: any) =>
        t.assignedWorkers?.includes(filters.assignedWorker),
      );
    }
    if (filters.createdBy) {
      tasks = tasks.filter((t: any) => t.createdBy === filters.createdBy);
    }

    return tasks.map((task: any) => {
      const creator = inMemoryStore.users.find(
        (u: any) => u.id === task.createdBy,
      );
      const assignees = (task.assignedWorkers || []).map((workerId: number) => {
        const worker = inMemoryStore.users.find((u: any) => u.id === workerId);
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
    const inspectionRequests = await this.inspectionRequestService.getAll();
    const supervisions = inMemoryStore.supervisions || [];
    const workerFarmerRequests = inMemoryStore.workerFarmerRequests || [];

    return {
      inspectionRequests: inspectionRequests.map((r: any) => ({
        ...r,
        type: "inspection",
      })),
      supervisionRequests: supervisions.map((s: any) => ({
        ...s,
        type: "supervision",
      })),
      workerFarmerRequests: workerFarmerRequests.map((r: any) => ({
        ...r,
        type: "worker_farmer",
      })),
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
        {
          status: response.status as any,
          responseNote: response.responseNotes,
        },
        userId,
      );
    } else if (response.type === "supervision") {
      return this.supervisionsService.respondSupervisionRequest(id, userId, {
        status: response.status as "accepted" | "rejected",
        responseNotes: response.responseNotes,
        rejectionReason: response.rejectionReason,
      });
    } else if (response.type === "worker_farmer") {
      return this.workerFarmerRequestsService.farmerRespondToRequest(
        id,
        userId,
        {
          status: response.status as any,
          rejectionReason: response.rejectionReason,
        },
      );
    }
  }

  async getInspections(filters: {
    status?: InspectionStatus;
    farmId?: string;
    inspectorId?: number;
  }) {
    let inspections = inMemoryStore.inspections || [];

    if (filters.status) {
      inspections = inspections.filter((i: any) => i.status === filters.status);
    }
    if (filters.farmId) {
      inspections = inspections.filter((i: any) => i.farmId === filters.farmId);
    }
    if (filters.inspectorId) {
      inspections = inspections.filter(
        (i: any) => i.inspectorId === filters.inspectorId,
      );
    }

    return inspections;
  }

  async getIssues(filters: {
    status?: IssueStatus;
    priority?: string;
    category?: IssueCategory;
  }) {
    let issues = inMemoryStore.issues || [];

    if (filters.status) {
      issues = issues.filter((i: any) => i.status === filters.status);
    }
    if (filters.priority) {
      issues = issues.filter(
        (i: any) =>
          i.priority?.toLowerCase() === filters.priority?.toLowerCase(),
      );
    }
    if (filters.category) {
      issues = issues.filter((i: any) => i.category === filters.category);
    }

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
    const tasks = inMemoryStore.tasks || [];
    const issues = inMemoryStore.issues || [];
    const inspections = inMemoryStore.inspections || [];
    const inspectionRequests = inMemoryStore.inspectionRequests || [];
    const supervisions = inMemoryStore.supervisions || [];
    const workerFarmerRequests = inMemoryStore.workerFarmerRequests || [];
    const users = inMemoryStore.users || [];

    const farms = users.filter((u: any) => u.role === "Farmer");
    const workers = users.filter((u: any) => u.role === "Worker");
    const supervisors = users.filter((u: any) => u.role === "Supervisor");

    const completedTasks = tasks.filter(
      (t: any) => t.status === TaskStatus.COMPLETED,
    ).length;
    const resolvedIssues = issues.filter(
      (i: any) =>
        i.status === IssueStatus.RESOLVED || i.status === IssueStatus.CLOSED,
    ).length;

    return {
      summary: {
        totalFarms: farms.length,
        totalWorkers: workers.length,
        totalSupervisors: supervisors.length,
        totalTasks: tasks.length,
        totalIssues: issues.length,
        totalInspections: inspections.length,
        totalInspectionRequests: inspectionRequests.length,
        totalSupervisions: supervisions.length,
        totalWorkerFarmerRequests: workerFarmerRequests.length,
      },
      performance: {
        taskCompletionRate:
          tasks.length > 0
            ? Math.round((completedTasks / tasks.length) * 100)
            : 100,
        issueResolutionRate:
          issues.length > 0
            ? Math.round((resolvedIssues / issues.length) * 100)
            : 100,
        averageTasksPerFarm:
          farms.length > 0
            ? Math.round((tasks.length / farms.length) * 10) / 10
            : 0,
      },
      taskBreakdown: {
        byStatus: {
          pending: tasks.filter((t: any) => t.status === TaskStatus.PENDING)
            .length,
          inProgress: tasks.filter(
            (t: any) => t.status === TaskStatus.IN_PROGRESS,
          ).length,
          completed: completedTasks,
        },
        byPriority: {
          high: tasks.filter((t: any) => t.priority === "high").length,
          medium: tasks.filter((t: any) => t.priority === "medium").length,
          low: tasks.filter((t: any) => t.priority === "low").length,
        },
      },
      issueBreakdown: {
        byStatus: {
          open: issues.filter((i: any) => i.status === IssueStatus.OPEN).length,
          inProgress: issues.filter(
            (i: any) => i.status === IssueStatus.IN_PROGRESS,
          ).length,
          resolved: issues.filter((i: any) => i.status === IssueStatus.RESOLVED)
            .length,
          closed: issues.filter((i: any) => i.status === IssueStatus.CLOSED)
            .length,
        },
        byCategory: this.getCategoryBreakdown(issues),
      },
      requestBreakdown: {
        inspectionRequests: {
          total: inspectionRequests.length,
          pending: inspectionRequests.filter((r: any) => r.status === "pending")
            .length,
          accepted: inspectionRequests.filter(
            (r: any) => r.status === "accepted",
          ).length,
          rejected: inspectionRequests.filter(
            (r: any) => r.status === "rejected",
          ).length,
        },
        supervisionRequests: {
          total: supervisions.length,
          pending: supervisions.filter((s: any) => s.status === "pending")
            .length,
          accepted: supervisions.filter((s: any) => s.status === "accepted")
            .length,
          rejected: supervisions.filter((s: any) => s.status === "rejected")
            .length,
        },
        workerFarmerRequests: {
          total: workerFarmerRequests.length,
          pending: workerFarmerRequests.filter(
            (r: any) => r.status === "pending",
          ).length,
          accepted: workerFarmerRequests.filter(
            (r: any) => r.status === "accepted",
          ).length,
          rejected: workerFarmerRequests.filter(
            (r: any) => r.status === "rejected",
          ).length,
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
