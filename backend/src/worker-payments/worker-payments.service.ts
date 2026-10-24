import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { WorkerPaymentsRepository } from "./worker-payments.repository";
import {
  CreateWorkerPaymentDto,
  CalculatePaymentDto,
  ConfirmPaymentDto,
  WorkerPaymentFilterDto,
} from "./dto/create-worker-payment.dto";
import {
  WorkerPayment,
  WorkerPaymentStatus,
} from "./entities/worker-payment.entity";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { PdfService } from "../common/pdf/pdf.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { User } from "../users/entities/user.entity";
import { Wage } from "../wages/entities/wage.entity";
import { Attendance } from "../attendance/entities/attendance.entity";

@Injectable()
export class WorkerPaymentsService {
  constructor(
    private readonly repository: WorkerPaymentsRepository,
    private readonly broadcastGateway: BroadcastGateway,
    private readonly pdf: PdfService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Wage)
    private readonly wages: Repository<Wage>,
    @InjectRepository(Attendance)
    private readonly attendance: Repository<Attendance>,
  ) {}

  async calculatePayment(
    dto: CalculatePaymentDto,
    farmerId: number,
  ): Promise<{
    worker: any;
    wageRate: number;
    eligibleDays: number;
    totalHoursWorked: number;
    attendanceRecords: any[];
    attendanceDetails: any;
    calculatedAmount: number;
    periodStart: string;
    periodEnd: string;
  }> {
    const worker = await this.users.findOne({
      where: { id: dto.workerId, role: "Worker" as any },
    });

    if (!worker) {
      throw new NotFoundException("Worker not found");
    }

    if (Number(worker.assignedFarmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This worker is not assigned to you");
    }

    const wageRecord = await this.wages.findOne({
      where: { userId: dto.workerId },
      order: { createdAt: "DESC" },
    });

    // Rate resolution: explicit per-worker rate → legacy wage row → ₹500/day.
    const wageRate =
      Number(worker.dailyWageRate) ||
      Number(wageRecord?.dailyRate) ||
      (Number(wageRecord?.basicWage) ? Number(wageRecord?.basicWage) / 30 : 0) ||
      500;

    // Only accepted attendance counts: "present" or "approved".
    const attendanceRecords = await this.attendance
      .createQueryBuilder("a")
      .where("a.user_id = :workerId", { workerId: dto.workerId })
      .andWhere("a.date >= :periodStart AND a.date <= :periodEnd", {
        periodStart: dto.periodStart,
        periodEnd: dto.periodEnd,
      })
      .andWhere("(a.farmer_id IS NULL OR a.farmer_id = :farmerId)", { farmerId })
      .andWhere("a.status IN ('present','approved')")
      .orderBy("a.date", "ASC")
      .getMany();

    const eligibleDays = attendanceRecords.length;

    // Each accepted day = 8 hours (fixed per business requirement)
    const HOURS_PER_DAY = 8;
    const totalHoursWorked = eligibleDays * HOURS_PER_DAY;

    // Payment = wage rate (per day) × eligible days
    const calculatedAmount = wageRate * eligibleDays;

    const attendanceDetails = {
      totalRecords: attendanceRecords.length,
      totalHoursWorked,
      presentDays: eligibleDays,
      wageRateUsed: wageRate,
      hoursPerDay: HOURS_PER_DAY,
      calculation: `${wageRate}/day × ${eligibleDays} days = ₹${calculatedAmount}`,
    };

    return {
      worker: {
        id: worker.id,
        name: worker.name,
        phone: worker.phone,
      },
      wageRate,
      eligibleDays,
      totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
      attendanceRecords,
      attendanceDetails,
      calculatedAmount,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
    };
  }

  async createPayment(
    dto: CreateWorkerPaymentDto,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const existingPayment = await this.repository.findByWorkerAndPeriod(
      dto.workerId,
      dto.periodStart,
      dto.periodEnd,
    );

    if (existingPayment) {
      if (existingPayment.status === WorkerPaymentStatus.PAID) {
        throw new BadRequestException(
          `Payment for this period (${dto.periodStart} to ${dto.periodEnd}) has already been processed. Please check the payment history.`,
        );
      }
      if (existingPayment.status === WorkerPaymentStatus.PENDING) {
        throw new BadRequestException(
          `A pending payment already exists for this worker and period. Please complete or cancel it first.`,
        );
      }
    }

    const calculation = await this.calculatePayment(
      {
        workerId: dto.workerId,
        periodStart: dto.periodStart,
        periodEnd: dto.periodEnd,
      },
      farmerId,
    );

    if (calculation.eligibleDays === 0) {
      throw new BadRequestException(
        "Worker has no eligible attendance days for the selected period. Cannot create a payment.",
      );
    }

    const wageRate = dto.overrideWageRate || calculation.wageRate;
    const eligibleDays = dto.overrideEligibleDays || calculation.eligibleDays;
    const calculatedAmount = wageRate * eligibleDays;

    const attendanceDetails = {
      ...calculation.attendanceDetails,
      overrideWageRate: dto.overrideWageRate,
      overrideEligibleDays: dto.overrideEligibleDays,
    };

    let payment: WorkerPayment;
    try {
      payment = await this.repository.create(
        dto,
        farmerId,
        calculatedAmount,
        attendanceDetails,
        wageRate,
        eligibleDays,
      );
    } catch (err: any) {
      if (err?.driverError?.code === "23505") {
        throw new BadRequestException(
          "A pending or paid payment already exists for this worker and period.",
        );
      }
      throw err;
    }

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:created", {
      action: "created",
      data: payment,
    });

    return payment;
  }

  async confirmPayment(
    paymentId: number,
    dto: ConfirmPaymentDto,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findById(paymentId);

    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This payment does not belong to you");
    }

    if (payment.status === WorkerPaymentStatus.PAID) {
      throw new BadRequestException("This payment has already been completed");
    }

    if (payment.status === WorkerPaymentStatus.CANCELLED) {
      throw new BadRequestException(
        "This payment has been cancelled and cannot be processed",
      );
    }

    const actualAmount = dto.actualAmount || payment.calculatedAmount;

    const updatedPayment = await this.repository.updatePaymentMade(
      paymentId,
      actualAmount,
      dto.paymentMethod,
      dto.transactionRef,
      dto.notes,
    );

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:confirmed", {
      action: "confirmed",
      data: updatedPayment,
    });

    return updatedPayment;
  }

  async cancelPayment(
    paymentId: number,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findById(paymentId);

    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This payment does not belong to you");
    }

    if (payment.status === WorkerPaymentStatus.PAID) {
      throw new BadRequestException(
        "Cannot cancel a payment that has already been completed",
      );
    }

    const updatedPayment = await this.repository.updateStatus(
      paymentId,
      WorkerPaymentStatus.CANCELLED,
    );

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:cancelled", {
      action: "cancelled",
      data: updatedPayment,
    });

    return updatedPayment;
  }

  async getPayment(
    paymentId: number,
    farmerId: number,
  ): Promise<WorkerPayment> {
    const payment = await this.repository.findById(paymentId);

    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This payment does not belong to you");
    }

    return payment;
  }

  async getPaymentsByFarmer(
    farmerId: number,
    filter?: WorkerPaymentFilterDto,
  ): Promise<WorkerPayment[]> {
    if (filter) {
      return this.repository.findByFilter(filter, farmerId);
    }
    return this.repository.findByFarmer(farmerId);
  }

  async getPaymentsByWorker(
    farmerId: number,
    workerId: number,
  ): Promise<WorkerPayment[]> {
    const worker = await this.users.findOne({
      where: { id: workerId, role: "Worker" as any },
    });

    if (!worker) {
      throw new NotFoundException("Worker not found");
    }

    if (Number(worker.assignedFarmerId) !== Number(farmerId)) {
      throw new ForbiddenException("This worker is not assigned to you");
    }

    return this.repository.findByFarmerAndWorker(farmerId, workerId);
  }

  async getWorkerOwnPayments(workerId: number): Promise<WorkerPayment[]> {
    return this.repository.findByWorker(workerId);
  }

  async getPendingPayments(farmerId: number): Promise<WorkerPayment[]> {
    return this.repository.findPending(farmerId);
  }

  async getSummary(farmerId: number): Promise<{
    totalPaid: number;
    totalPending: number;
    totalWorkersPaid: number;
    totalTransactions: number;
    thisMonthPaid: number;
    recentPayments: WorkerPayment[];
  }> {
    const summary = await this.repository.getSummary(farmerId);
    const allPayments = await this.repository.findByFarmer(farmerId);
    const recentPayments = allPayments
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 10);

    return {
      ...summary,
      recentPayments,
    };
  }


  /**
   * Build a wage-slip PDF (Feature 5). Access is limited to the worker it
   * belongs to, the farmer who paid it, and admin roles.
   */
  async wageSlip(
    paymentId: number,
    requesterId: number,
    role: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const payment: any = await this.repository.findById(paymentId);
    if (!payment) {
      throw new NotFoundException("Payment not found");
    }

    const isWorker =
      role === "Worker" && Number(payment.workerId) === Number(requesterId);
    const isFarmer =
      role === "Farmer" && Number(payment.farmerId) === Number(requesterId);
    const isAdmin = /admin|superuser|supervisor/i.test(String(role || ""));
    if (!isWorker && !isFarmer && !isAdmin) {
      throw new ForbiddenException("You cannot download this wage slip");
    }

    const worker: any = await this.users.findOne({
      where: { id: payment.workerId },
    });
    const farmer: any = await this.users.findOne({
      where: { id: payment.farmerId },
    });

    const buffer = await this.pdf.wageSlip({
      payment,
      workerName: worker?.name || `Worker #${payment.workerId}`,
      workerEmail: worker?.email,
      workerPhone: worker?.phone,
      farmerName: farmer?.name || `Farmer #${payment.farmerId}`,
      farmName: farmer?.farmerProfile?.farmName,
    });

    return {
      buffer,
      filename: `ByteFlow-wage-slip-${payment.id}.pdf`,
    };
  }
}
