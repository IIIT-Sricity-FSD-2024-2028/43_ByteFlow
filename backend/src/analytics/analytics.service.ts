import { Injectable } from "@nestjs/common";
import { inMemoryStore } from "../common/data-store";
import { FinanceService } from "../finance/finance.service";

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
  constructor(private readonly financeService: FinanceService) {}

  async getReport(): Promise<AnalyticsReport> {
    const crops = inMemoryStore.crops || [];
    const tasks = inMemoryStore.tasks || [];
    const resources = inMemoryStore.resources || [];
    const issues = inMemoryStore.issues || [];
    const inspections = inMemoryStore.inspections || [];
    const suggestions = inMemoryStore.suggestions || [];

    const financeSummary = await this.financeService.getSummary();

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
