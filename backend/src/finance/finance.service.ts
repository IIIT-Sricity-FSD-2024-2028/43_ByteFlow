import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { FinanceRepository } from "./finance.repository";
import { CreateFinanceDto, UpdateFinanceDto } from "./dto/finance.dto";
import { Finance } from "./entities/finance.entity";
import { assertMoney } from "../common/validation/domain-validation";
import { User } from "../users/entities/user.entity";
import { WorkerPayment } from "../worker-payments/entities/worker-payment.entity";
import { Payment } from "../payments/entities/payment.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";

@Injectable()
export class FinanceService {
  constructor(
    private readonly financeRepository: FinanceRepository,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(WorkerPayment)
    private readonly workerPayments: Repository<WorkerPayment>,
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
  ) {}

  private async supervisorFarmerIds(supervisorId: number): Promise<number[]> {
    const farmers = await this.users.find({
      where: { assignedSupervisorId: supervisorId },
      select: ["id"],
    });
    return farmers.map((f) => Number(f.id));
  }

  async getFinance(userId?: number, role?: string): Promise<Finance | null> {
    if (role === "Supervisor") {
      const farmers = await this.users.find({
        where: { assignedSupervisorId: userId },
        order: { id: "ASC" },
      });
      if (farmers.length > 0) {
        const finance = await this.financeRepository.find(Number(farmers[0].id));
        if (finance) return finance;
      }
      return (
        (await this.financeRepository.find(userId)) ||
        (await this.financeRepository.find())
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

    const farmerIds =
      role === "Supervisor"
        ? await this.supervisorFarmerIds(Number(userId))
        : [Number(userId)];

    const workerPayments = farmerIds.length
      ? await this.workerPayments.find({ where: { farmerId: In(farmerIds) } })
      : [];
    const paidWorkerPayments = workerPayments.filter((p) => p.status === "paid");
    const pendingWorkerPayments = workerPayments.filter(
      (p) => p.status === "pending",
    );
    const totalWorkerPaid = paidWorkerPayments.reduce(
      (sum, p) => sum + Number(p.actualAmount || p.calculatedAmount),
      0,
    );
    const thisMonthWorkerPaid = paidWorkerPayments
      .filter((p) => p.paymentDate && p.paymentDate >= startOfMonth)
      .reduce((sum, p) => sum + Number(p.actualAmount || p.calculatedAmount), 0);

    const supervisorPayments = farmerIds.length
      ? await this.payments.find({
          where: { farmerId: In(farmerIds), status: "paid" },
        })
      : [];
    const totalSupervisorPaid = supervisorPayments.reduce(
      (sum, p) => sum + Number(p.amount),
      0,
    );
    const thisMonthSupervisorPaid = supervisorPayments
      .filter((p) => {
        const paidAt = p.paidAt ? new Date(p.paidAt).toISOString().split("T")[0] : "";
        return paidAt >= startOfMonth;
      })
      .reduce((sum, p) => sum + Number(p.amount), 0);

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
    const farmerIds =
      filter?.role === "Supervisor"
        ? await this.supervisorFarmerIds(Number(userId))
        : [Number(userId)];

    if (!farmerIds.length) return [];

    const workerPayments = await this.workerPayments.find({
      where: { farmerId: In(farmerIds) },
      order: { createdAt: "DESC" },
    });
    const workerIds = [...new Set(workerPayments.map((p) => Number(p.workerId)))];
    const workers = workerIds.length
      ? await this.users.find({ where: { id: In(workerIds) } })
      : [];
    const workerById = new Map(workers.map((w) => [Number(w.id), w]));

    for (const p of workerPayments) {
      if (filter?.type && filter.type !== "worker") continue;
      if (filter?.fromDate && (p.paymentDate || "") < filter.fromDate) continue;
      if (filter?.toDate && (p.paymentDate || "") > filter.toDate) continue;
      const worker: any = workerById.get(Number(p.workerId));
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

    const supervisorPayments = await this.payments.find({
      where: { farmerId: In(farmerIds) },
      order: { createdAt: "DESC" },
    });
    const supervisions = await this.supervisions.find({
      where: { farmerId: In(farmerIds) },
    });
    for (const p of supervisorPayments) {
      if (filter?.type && filter.type !== "supervisor") continue;
      const paidDate = p.paidAt ? new Date(p.paidAt).toISOString().split("T")[0] : null;
      if (filter?.fromDate && paidDate && paidDate < filter.fromDate) continue;
      if (filter?.toDate && paidDate && paidDate > filter.toDate) continue;
      const supervision = supervisions.find(
        (s) => Number(s.supervisorId) === Number(p.supervisorId),
      );
      transactions.push({
        id: p.id,
        type: "supervisor_subscription",
        subtype: "Supervision Plan",
        recipient: supervision?.supervisorName || p.planTitle || "Supervisor",
        recipientId: p.supervisorId,
        amount: Number(p.amount),
        status: p.status,
        date: p.paidAt || p.createdAt,
        planTitle: p.planTitle,
        transactionRef: p.txnId,
      });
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
        throw new BadRequestException(
          "expenses must be an object of category → amount",
        );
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
