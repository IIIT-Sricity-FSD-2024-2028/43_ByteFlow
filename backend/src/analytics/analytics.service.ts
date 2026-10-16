import { Injectable } from "@nestjs/common";
import { FinanceService } from "../finance/finance.service";
import { UserRole } from "../common/enums/role.enum";
import { CropsRepository } from "../crops/crops.repository";
import { ResourcesRepository } from "../resources/resources.repository";
import { TasksRepository } from "../tasks/tasks.repository";
import { IssuesRepository } from "../issues/issues.repository";
import { InspectionsRepository } from "../inspections/inspections.repository";
import { SuggestionsRepository } from "../suggestions/suggestions.repository";

export interface AnalyticsReport {
  crops: any[];
  tasks: any[];
  resources: any[];
  issues: any[];
  inspections: any[];
  suggestions: any[];
  financeSummary: { revenue: number; expenses: any; netIncome: number };
  kpis: {
    cropCount: number;
    growingCropCount: number;
    avgCropHealth: number | null;
    taskTotal: number;
    taskCompleted: number;
    issueOpen: number;
    issueResolved: number;
    lowStockResources: number;
    revenue: number;
    totalExpenses: number;
    netIncome: number;
    profitMargin: number | null;
  };
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly financeService: FinanceService,
    private readonly cropsRepository: CropsRepository,
    private readonly resourcesRepository: ResourcesRepository,
    private readonly tasksRepository: TasksRepository,
    private readonly issuesRepository: IssuesRepository,
    private readonly inspectionsRepository: InspectionsRepository,
    private readonly suggestionsRepository: SuggestionsRepository,
  ) {}

  /**
   * Suggestions are owned per-farmer and authored per-supervisor, so mirror the
   * scoping the suggestions endpoints already enforce instead of leaking the
   * whole collection.
   */
  private async findScopedSuggestions(
    userId?: number,
    role?: UserRole,
  ): Promise<any[]> {
    if (!userId) return [];
    if (role === UserRole.FARMER) {
      return this.suggestionsRepository.findByFarmer(userId);
    }
    if (role === UserRole.SUPERVISOR) {
      return this.suggestionsRepository.findBySupervisor(userId);
    }
    return this.suggestionsRepository.findAll();
  }

  async getReport(userId?: number, role?: UserRole): Promise<AnalyticsReport> {
    // Reuse the same ownership rules as the individual resource endpoints so a
    // signed-in user only ever sees their own crops, resources, tasks, issues,
    // inspections and suggestions.
    const crops = await this.cropsRepository.findAll(userId, role);
    const tasks = await this.tasksRepository.findAll(userId, role);
    const resources = await this.resourcesRepository.findAll(userId, role);
    const issues = await this.issuesRepository.findAll(userId, role);
    const inspections = await this.inspectionsRepository.findAll(userId, role);
    const suggestions = await this.findScopedSuggestions(userId, role);

    const financeSummary = await this.financeService.getSummary(userId, role);

    const growingCrops = crops.filter(
      (c: any) => (c.status || "").toLowerCase() === "growing",
    );
    const avgCropHealth = crops.length
      ? Math.round(
          crops.reduce(
            (acc: number, c: any) => acc + (Number(c.health) || 0),
            0,
          ) / crops.length,
        )
      : null;

    const taskCompleted = tasks.filter(
      (t: any) => (t.status || "").toLowerCase() === "completed",
    ).length;
    const issueResolved = issues.filter(
      (i: any) => (i.status || "").toLowerCase() === "resolved",
    ).length;

    const lowStockResources = resources.filter(
      (r: any) => (r.status || "").toLowerCase() === "low",
    ).length;

    const totalExpenses = Object.values(
      financeSummary.expenses || {},
    ).reduce<number>((sum: number, val: any) => sum + (Number(val) || 0), 0);
    const profitMargin =
      financeSummary.revenue > 0
        ? Math.round((financeSummary.netIncome / financeSummary.revenue) * 100)
        : null;

    return {
      crops,
      tasks,
      resources,
      issues,
      inspections,
      suggestions,
      financeSummary,
      kpis: {
        cropCount: crops.length,
        growingCropCount: growingCrops.length,
        avgCropHealth,
        taskTotal: tasks.length,
        taskCompleted,
        issueOpen: issues.length - issueResolved,
        issueResolved,
        lowStockResources,
        revenue: financeSummary.revenue,
        totalExpenses,
        netIncome: financeSummary.netIncome,
        profitMargin,
      },
    };
  }
}
