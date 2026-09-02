import { Injectable } from "@nestjs/common";
import {
  WorkerPayment,
  WorkerPaymentStatus,
} from "./entities/worker-payment.entity";
import {
  CreateWorkerPaymentDto,
  CalculatePaymentDto,
  WorkerPaymentFilterDto,
} from "./dto/create-worker-payment.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";

@Injectable()
export class WorkerPaymentsRepository {
  async findById(id: number): Promise<WorkerPayment | null> {
    const payment = inMemoryStore.workerPayments?.find((p: any) => p.id === id);
    return payment || null;
  }

  async findByFarmer(farmerId: number): Promise<WorkerPayment[]> {
    return (inMemoryStore.workerPayments || []).filter(
      (p: any) => Number(p.farmerId) === Number(farmerId),
    );
  }

  async findByWorker(workerId: number): Promise<WorkerPayment[]> {
    return (inMemoryStore.workerPayments || []).filter(
      (p: any) => Number(p.workerId) === Number(workerId),
    );
  }

  async findByFarmerAndWorker(
    farmerId: number,
    workerId: number,
  ): Promise<WorkerPayment[]> {
    return (inMemoryStore.workerPayments || []).filter(
      (p: any) =>
        Number(p.farmerId) === Number(farmerId) &&
        Number(p.workerId) === Number(workerId),
    );
  }

  async findPending(farmerId: number): Promise<WorkerPayment[]> {
    return (inMemoryStore.workerPayments || []).filter(
      (p: any) =>
        Number(p.farmerId) === Number(farmerId) &&
        p.status === WorkerPaymentStatus.PENDING,
    );
  }

  async findByFilter(
    filter: WorkerPaymentFilterDto,
    farmerId: number,
  ): Promise<WorkerPayment[]> {
    let payments = await this.findByFarmer(farmerId);

    if (filter.workerId) {
      payments = payments.filter(
        (p: any) => Number(p.workerId) === Number(filter.workerId),
      );
    }

    if (filter.status) {
      payments = payments.filter((p: any) => p.status === filter.status);
    }

    if (filter.fromDate) {
      payments = payments.filter((p: any) => p.paymentDate >= filter.fromDate);
    }

    if (filter.toDate) {
      payments = payments.filter((p: any) => p.paymentDate <= filter.toDate);
    }

    return payments;
  }

  async findByPeriod(
    farmerId: number,
    workerId: number,
    periodStart: string,
    periodEnd: string,
  ): Promise<WorkerPayment | null> {
    const payments = (inMemoryStore.workerPayments || []).filter(
      (p: any) =>
        Number(p.farmerId) === Number(farmerId) &&
        Number(p.workerId) === Number(workerId) &&
        p.periodStart === periodStart &&
        p.periodEnd === periodEnd,
    );
    return payments.length > 0 ? payments[0] : null;
  }

  async create(
    dto: CreateWorkerPaymentDto,
    farmerId: number,
    calculatedAmount: number,
    attendanceDetails: any,
  ): Promise<WorkerPayment> {
    const payment: any = {
      id: getNextId("workerPayments"),
      farmerId: Number(farmerId),
      workerId: Number(dto.workerId),
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      wageRate: dto.overrideWageRate || 0,
      eligibleDays: dto.overrideEligibleDays || 0,
      totalHoursWorked: attendanceDetails?.totalHoursWorked || 0,
      calculatedAmount,
      actualAmount: null,
      status: WorkerPaymentStatus.PENDING,
      paymentDate: null,
      paymentMethod: null,
      transactionRef: null,
      notes: dto.notes || null,
      attendanceDetails,
      createdBy: Number(farmerId),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (!inMemoryStore.workerPayments) {
      inMemoryStore.workerPayments = [];
    }
    inMemoryStore.workerPayments.push(payment);
    await saveStore();
    return payment;
  }

  async updatePaymentMade(
    id: number,
    actualAmount: number,
    paymentMethod?: string,
    transactionRef?: string,
    notes?: string,
  ): Promise<WorkerPayment> {
    const index = inMemoryStore.workerPayments.findIndex(
      (p: any) => p.id === id,
    );
    if (index === -1) throw new Error("Worker payment not found");

    inMemoryStore.workerPayments[index] = {
      ...inMemoryStore.workerPayments[index],
      status: WorkerPaymentStatus.PAID,
      actualAmount,
      paymentDate: new Date().toISOString().split("T")[0],
      paymentMethod: paymentMethod || "cash",
      transactionRef: transactionRef || `WP-${Date.now()}`,
      notes: notes || inMemoryStore.workerPayments[index].notes,
      updatedAt: new Date(),
    };

    await saveStore();
    return inMemoryStore.workerPayments[index];
  }

  async updateStatus(
    id: number,
    status: WorkerPaymentStatus,
  ): Promise<WorkerPayment> {
    const index = inMemoryStore.workerPayments.findIndex(
      (p: any) => p.id === id,
    );
    if (index === -1) throw new Error("Worker payment not found");

    inMemoryStore.workerPayments[index].status = status;
    inMemoryStore.workerPayments[index].updatedAt = new Date();

    await saveStore();
    return inMemoryStore.workerPayments[index];
  }

  async getTotalPaidForFarmer(farmerId: number): Promise<number> {
    const payments = await this.findByFarmer(farmerId);
    return payments
      .filter((p: any) => p.status === WorkerPaymentStatus.PAID)
      .reduce(
        (sum: number, p: any) =>
          sum + Number(p.actualAmount || p.calculatedAmount),
        0,
      );
  }

  async getTotalPaidForWorker(
    farmerId: number,
    workerId: number,
  ): Promise<number> {
    const payments = await this.findByFarmerAndWorker(farmerId, workerId);
    return payments
      .filter((p: any) => p.status === WorkerPaymentStatus.PAID)
      .reduce(
        (sum: number, p: any) =>
          sum + Number(p.actualAmount || p.calculatedAmount),
        0,
      );
  }

  async getSummary(farmerId: number): Promise<{
    totalPaid: number;
    totalPending: number;
    totalWorkersPaid: number;
    totalTransactions: number;
    thisMonthPaid: number;
  }> {
    const payments = await this.findByFarmer(farmerId);
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
      .toISOString()
      .split("T")[0];

    const paidPayments = payments.filter(
      (p: any) => p.status === WorkerPaymentStatus.PAID,
    );
    const pendingPayments = payments.filter(
      (p: any) => p.status === WorkerPaymentStatus.PENDING,
    );

    const thisMonthPaid = paidPayments
      .filter((p: any) => p.paymentDate && p.paymentDate >= startOfMonth)
      .reduce(
        (sum: number, p: any) =>
          sum + Number(p.actualAmount || p.calculatedAmount),
        0,
      );

    return {
      totalPaid: paidPayments.reduce(
        (sum: number, p: any) =>
          sum + Number(p.actualAmount || p.calculatedAmount),
        0,
      ),
      totalPending: pendingPayments.reduce(
        (sum: number, p: any) => sum + Number(p.calculatedAmount),
        0,
      ),
      totalWorkersPaid: new Set(paidPayments.map((p: any) => p.workerId)).size,
      totalTransactions: paidPayments.length,
      thisMonthPaid,
    };
  }
}
