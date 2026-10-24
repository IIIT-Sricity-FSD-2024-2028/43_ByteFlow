import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  WorkerPayment,
  WorkerPaymentStatus,
} from "./entities/worker-payment.entity";
import {
  CreateWorkerPaymentDto,
  CalculatePaymentDto,
  WorkerPaymentFilterDto,
} from "./dto/create-worker-payment.dto";

@Injectable()
export class WorkerPaymentsRepository {
  constructor(
    @InjectRepository(WorkerPayment)
    private readonly repository: Repository<WorkerPayment>,
  ) {}

  async findById(id: number): Promise<WorkerPayment | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByFarmer(farmerId: number): Promise<WorkerPayment[]> {
    return this.repository.find({
      where: { farmerId },
      order: { createdAt: "DESC" },
    });
  }

  async findByWorker(workerId: number): Promise<WorkerPayment[]> {
    return this.repository.find({
      where: { workerId },
      order: { createdAt: "DESC" },
    });
  }

  async findByFarmerAndWorker(
    farmerId: number,
    workerId: number,
  ): Promise<WorkerPayment[]> {
    return this.repository.find({
      where: { farmerId, workerId },
      order: { createdAt: "DESC" },
    });
  }

  async findPending(farmerId: number): Promise<WorkerPayment[]> {
    return this.repository.find({
      where: { farmerId, status: WorkerPaymentStatus.PENDING },
      order: { createdAt: "DESC" },
    });
  }

  async findByFilter(
    filter: WorkerPaymentFilterDto,
    farmerId: number,
  ): Promise<WorkerPayment[]> {
    const qb = this.repository
      .createQueryBuilder("p")
      .where("p.farmer_id = :farmerId", { farmerId });
    if (filter.workerId) {
      qb.andWhere("p.worker_id = :workerId", { workerId: filter.workerId });
    }
    if (filter.status) {
      qb.andWhere("p.status = :status", { status: filter.status });
    }
    if (filter.fromDate) {
      qb.andWhere("p.payment_date >= :fromDate", { fromDate: filter.fromDate });
    }
    if (filter.toDate) {
      qb.andWhere("p.payment_date <= :toDate", { toDate: filter.toDate });
    }
    return qb.orderBy("p.created_at", "DESC").getMany();
  }

  async findByPeriod(
    farmerId: number,
    workerId: number,
    periodStart: string,
    periodEnd: string,
  ): Promise<WorkerPayment | null> {
    return this.repository.findOne({
      where: { farmerId, workerId, periodStart, periodEnd },
      order: { createdAt: "DESC" },
    });
  }

  async findByWorkerAndPeriod(
    workerId: number,
    periodStart: string,
    periodEnd: string,
  ): Promise<WorkerPayment | null> {
    return this.repository
      .createQueryBuilder("p")
      .where("p.worker_id = :workerId", { workerId })
      .andWhere("p.period_start = :periodStart", { periodStart })
      .andWhere("p.period_end = :periodEnd", { periodEnd })
      .andWhere("p.status IN (:...statuses)", {
        statuses: [WorkerPaymentStatus.PENDING, WorkerPaymentStatus.PAID],
      })
      .orderBy("p.created_at", "DESC")
      .getOne();
  }

  async create(
    dto: CreateWorkerPaymentDto,
    farmerId: number,
    calculatedAmount: number,
    attendanceDetails: any,
    wageRate: number,
    eligibleDays: number,
  ): Promise<WorkerPayment> {
    const payment = this.repository.create({
      farmerId: Number(farmerId),
      workerId: Number(dto.workerId),
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      wageRate,
      eligibleDays,
      totalHoursWorked: Number(attendanceDetails?.totalHoursWorked || 0),
      calculatedAmount,
      actualAmount: null,
      status: WorkerPaymentStatus.PENDING,
      paymentDate: null,
      paymentMethod: null,
      transactionRef: null,
      notes: dto.notes || null,
      attendanceDetails,
      createdBy: Number(farmerId),
    });
    return this.repository.save(payment);
  }

  async updatePaymentMade(
    id: number,
    actualAmount: number,
    paymentMethod?: string,
    transactionRef?: string,
    notes?: string,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findOne({ where: { id } });
    if (!payment) throw new Error("Worker payment not found");
    payment.status = WorkerPaymentStatus.PAID;
    payment.actualAmount = actualAmount;
    payment.paymentDate = new Date().toISOString().split("T")[0];
    payment.paymentMethod = paymentMethod || "cash";
    payment.transactionRef = transactionRef || `WP-${Date.now()}`;
    payment.notes = notes || payment.notes;
    return this.repository.save(payment);
  }

  async updateStatus(
    id: number,
    status: WorkerPaymentStatus,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findOne({ where: { id } });
    if (!payment) throw new Error("Worker payment not found");
    payment.status = status;
    return this.repository.save(payment);
  }

  async getTotalPaidForFarmer(farmerId: number): Promise<number> {
    const row = await this.repository
      .createQueryBuilder("p")
      .select("COALESCE(SUM(COALESCE(p.actual_amount, p.calculated_amount)), 0)", "total")
      .where("p.farmer_id = :farmerId AND p.status = :status", {
        farmerId,
        status: WorkerPaymentStatus.PAID,
      })
      .getRawOne();
    return Number(row?.total || 0);
  }

  async getTotalPaidForWorker(
    farmerId: number,
    workerId: number,
  ): Promise<number> {
    const row = await this.repository
      .createQueryBuilder("p")
      .select("COALESCE(SUM(COALESCE(p.actual_amount, p.calculated_amount)), 0)", "total")
      .where(
        "p.farmer_id = :farmerId AND p.worker_id = :workerId AND p.status = :status",
        { farmerId, workerId, status: WorkerPaymentStatus.PAID },
      )
      .getRawOne();
    return Number(row?.total || 0);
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
      (p) => p.status === WorkerPaymentStatus.PAID,
    );
    const pendingPayments = payments.filter(
      (p) => p.status === WorkerPaymentStatus.PENDING,
    );

    const thisMonthPaid = paidPayments
      .filter((p) => p.paymentDate && p.paymentDate >= startOfMonth)
      .reduce(
        (sum, p) => sum + Number(p.actualAmount || p.calculatedAmount),
        0,
      );

    return {
      totalPaid: paidPayments.reduce(
        (sum, p) => sum + Number(p.actualAmount || p.calculatedAmount),
        0,
      ),
      totalPending: pendingPayments.reduce(
        (sum, p) => sum + Number(p.calculatedAmount),
        0,
      ),
      totalWorkersPaid: new Set(paidPayments.map((p) => p.workerId)).size,
      totalTransactions: paidPayments.length,
      thisMonthPaid,
    };
  }
}
