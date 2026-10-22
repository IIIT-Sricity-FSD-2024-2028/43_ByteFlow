import { BadRequestException, Injectable } from "@nestjs/common";
import { FinanceRepository } from "./finance.repository";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { Finance } from "./entities/finance.entity";
import { assertMoney } from "../common/validation/domain-validation";
import { inMemoryStore } from "../common/data-store";

@Injectable()
export class FinanceService {
  constructor(private readonly financeRepository: FinanceRepository) {}

  async getFinance(userId?: number, role?: string): Promise<Finance | null> {
    if (role === "Supervisor") {
      const farmers = (inMemoryStore.users || []).filter(
        (u: any) => Number(u.assignedSupervisorId) === Number(userId),
      );
      if (farmers.length === 0) {
        return (
          inMemoryStore.finance?.find((f: any) => f.createdBy === userId) ||
          inMemoryStore.finance?.[0] ||
          null
        );
      }
      return (
        inMemoryStore.finance?.find(
          (f: any) => f.createdBy === farmers[0].id,
        ) ||
        inMemoryStore.finance?.find((f: any) => f.createdBy === userId) ||
        inMemoryStore.finance?.[0] ||
        null
      );
    }
    return this.financeRepository.find(userId);
  }

  async getSummary(userId?: number, role?: string): Promise<{
    revenue: number;
    expenses: any;
    netIncome: number;
    workerPayments: {
      totalPaid: number;
      thisMonthPaid: number;
      pendingCount: number;
    };
    supervisorPayments: {
      totalPaid: number;
      thisMonthPaid: number;
    };
  }> {
    const finance = await this.financeRepository.find(userId);
    const expenses = finance?.expenses || {};
    const totalExpenses = Object.values(expenses).reduce<number>(
      (sum, val) => sum + (Number(val) || 0),
      0,
    );
    const netIncome = Number(finance?.revenue || 0) - totalExpenses;

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      .toISOString()
      .split("T")[0];

    let farmerIds: number[] = [];
    if (role === "Supervisor") {
      farmerIds = (inMemoryStore.users || [])
        .filter((u: any) => Number(u.assignedSupervisorId) === Number(userId))
        .map((u: any) => Number(u.id));
    } else {
      farmerIds = [Number(userId)];
    }

    const workerPayments = (inMemoryStore.workerPayments || []).filter(
      (p: any) => farmerIds.includes(Number(p.farmerId)),
    );
    const paidWorkerPayments = workerPayments.filter(
      (p: any) => p.status === "paid",
    );
    const pendingWorkerPayments = workerPayments.filter(
      (p: any) => p.status === "pending",
    );
    const totalWorkerPaid = paidWorkerPayments.reduce(
      (sum: number, p: any) =>
        sum + Number(p.actualAmount || p.calculatedAmount),
      0,
    );
    const thisMonthWorkerPaid = paidWorkerPayments
      .filter((p: any) => p.paymentDate && p.paymentDate >= startOfMonth)
      .reduce(
        (sum: number, p: any) =>
          sum + Number(p.actualAmount || p.calculatedAmount),
        0,
      );

    const supervisorPayments = (inMemoryStore.payments || []).filter(
      (p: any) => farmerIds.includes(Number(p.farmerId)) && p.status === "paid",
    );
    const totalSupervisorPaid = supervisorPayments.reduce(
      (sum: number, p: any) => sum + Number(p.amount),
      0,
    );
    const thisMonthSupervisorPaid = supervisorPayments
      .filter((p: any) => p.paidAt && p.paidAt.split("T")[0] >= startOfMonth)
      .reduce((sum: number, p: any) => sum + Number(p.amount), 0);

    return {
      revenue: finance?.revenue || 0,
      expenses,
      netIncome,
      workerPayments: {
        totalPaid: totalWorkerPaid,
        thisMonthPaid: thisMonthWorkerPaid,
        pendingCount: pendingWorkerPayments.length,
      },
      supervisorPayments: {
        totalPaid: totalSupervisorPaid,
        thisMonthPaid: thisMonthSupervisorPaid,
      },
    };
  }

  async getTransactions(
    userId?: number,
    filter?: { type?: string; fromDate?: string; toDate?: string; role?: string },
  ): Promise<any[]> {
    const transactions: any[] = [];

    let farmerIds: number[] = [];
    if (filter?.role === "Supervisor") {
      farmerIds = (inMemoryStore.users || [])
        .filter((u: any) => Number(u.assignedSupervisorId) === Number(userId))
        .map((u: any) => Number(u.id));
    } else {
      farmerIds = [Number(userId)];
    }

    for (const farmerId of farmerIds) {
      const workerPayments = (inMemoryStore.workerPayments || []).filter(
        (p: any) => Number(p.farmerId) === farmerId,
      );
      for (const p of workerPayments) {
        if (filter?.type && filter.type !== "worker") continue;
        if (filter?.fromDate && p.paymentDate < filter.fromDate) continue;
        if (filter?.toDate && p.paymentDate > filter.toDate) continue;

        const worker = (inMemoryStore.users || []).find(
          (u: any) => Number(u.id) === Number(p.workerId),
        );

        transactions.push({
          id: p.id,
          type: "worker_wage",
          subtype: "Worker Wage",
          recipient: worker?.name || "Unknown Worker",
          recipientId: p.workerId,
          amount: Number(p.actualAmount || p.calculatedAmount),
          status: p.status,
          date: p.paymentDate || p.createdAt,
          periodStart: p.periodStart,
          periodEnd: p.periodEnd,
          paymentMethod: p.paymentMethod,
          transactionRef: p.transactionRef,
          notes: p.notes,
        });
      }

      const supervisorPayments = (inMemoryStore.payments || []).filter(
        (p: any) => Number(p.farmerId) === farmerId,
      );
      for (const p of supervisorPayments) {
        if (filter?.type && filter.type !== "supervisor") continue;
        if (filter?.fromDate && p.paidAt?.split("T")[0] < filter.fromDate)
          continue;
        if (filter?.toDate && p.paidAt?.split("T")[0] > filter.toDate) continue;

        const supervision = (inMemoryStore.supervisions || []).find(
          (s: any) =>
            Number(s.id) === Number(p.id) || s.supervisorId === p.supervisorId,
        );

        transactions.push({
          id: p.id,
          type: "supervisor_subscription",
          subtype: "Supervision Plan",
          recipient:
            supervision?.supervisorName || p.supervisorName || "Supervisor",
          recipientId: p.supervisorId,
          amount: Number(p.amount),
          status: p.status,
          date: p.paidAt || p.createdAt,
          planTitle: p.planTitle,
          transactionRef: p.txnId,
        });
      }
    }

    transactions.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    return transactions;
  }

  private validateFinancePayload(dto: any): void {
    assertMoney(dto.revenue, "Revenue", { min: 0 });
    if (dto.expenses !== undefined && dto.expenses !== null) {
      if (typeof dto.expenses !== "object" || Array.isArray(dto.expenses)) {
        throw new BadRequestException("expenses must be an object of category → amount");
      }
      for (const [category, value] of Object.entries(dto.expenses)) {
        assertMoney(value, `Expense '${category}'`, { min: 0 });
      }
    }
  }

  async saveFinance(dto: CreateFinanceDto, userId?: string): Promise<Finance> {
    this.validateFinancePayload(dto);
    return this.financeRepository.createOrUpdate(
      dto,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  async updateFinance(
    dto: UpdateFinanceDto,
    userId?: string,
  ): Promise<Finance> {
    this.validateFinancePayload(dto);
    return this.financeRepository.createOrUpdate(
      dto,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  async getExpenseCategories(): Promise<string[]> {
    const finance = await this.financeRepository.find();
    return (
      finance?.expenseCategories || [
        "labour",
        "fertilizer",
        "equipment",
        "seeds",
        "water",
        "others",
      ]
    );
  }

  async updateExpenseCategories(categories: string[]): Promise<Finance> {
    return this.financeRepository.updateCategories(categories);
  }
}
