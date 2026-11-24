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
import { NotificationsService } from "../notifications/notifications.service";
import { TaskTip } from "../tasks/entities/task-tip.entity";
import { isWorkerOfFarmer } from "../worker-farmer-requests/farmer-worker-ids";

interface UnpaidTip {
  id: number;
  taskId: number;
  title: string;
  amount: number;
  date: string;
}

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
    private readonly notifications: NotificationsService,
    @InjectRepository(TaskTip)
    private readonly tips: Repository<TaskTip>,
  ) {}

  /** Task tips from this farmer to this worker not yet in any payment (cancelled tasks excluded). */
  private async unpaidTips(farmerId: number, workerId: number): Promise<UnpaidTip[]> {
    const rows = await this.tips.query(
      `SELECT tip."id", tip."task_id" AS "taskId", t."title", tip."amount", tip."created_at" AS "createdAt"
         FROM "task_tips" tip
         JOIN "tasks" t ON t."id" = tip."task_id"
        WHERE tip."farmer_id" = $1 AND tip."worker_id" = $2 AND tip."payment_id" IS NULL
          AND tip."amount" > 0 AND t."status" <> 'cancelled'
        ORDER BY tip."created_at" ASC`,
      [farmerId, workerId],
    );
    return rows.map((r: any) => ({
      id: Number(r.id),
      taskId: Number(r.taskId),
      title: r.title,
      amount: Number(r.amount),
      date: new Date(r.createdAt).toISOString().slice(0, 10),
    }));
  }

  private hoursBetween(checkIn?: string, checkOut?: string): number {
    if (!checkIn || !checkOut) return 0;
    const parse = (value: string) => {
      const [hours, minutes, seconds = 0] = value.split(":").map(Number);
      return hours * 3600 + minutes * 60 + seconds;
    };
    let seconds = parse(checkOut) - parse(checkIn);
    if (seconds < 0) seconds += 24 * 60 * 60;
    return Math.round((seconds / 3600) * 100) / 100;
  }

  async calculatePayment(dto: CalculatePaymentDto, farmerId: number): Promise<any> {
    const worker = await this.users.findOne({ where: { id: dto.workerId, role: "Worker" as any } });
    if (!worker) throw new NotFoundException("Worker not found");
    const authorized = await isWorkerOfFarmer(this.users.manager, farmerId, dto.workerId);
    if (!authorized) {
      throw new ForbiddenException("This worker is not assigned to you");
    }

    const wageRecord = await this.wages.findOne({ where: { userId: dto.workerId }, order: { createdAt: "DESC" } });
    const configuredRates = [
      Number(worker.dailyWageRate),
      Number(wageRecord?.dailyRate),
      Number(wageRecord?.basicWage) / 30,
    ];
    const wageRate = configuredRates.find(
      (rate) => Number.isFinite(rate) && rate > 0,
    );
    if (wageRate === undefined) {
      throw new BadRequestException(
        "No valid wage rate is configured for this worker. Set a daily wage before calculating payment.",
      );
    }
    const paidPayments = await this.repository.findByFarmerAndWorker(farmerId, dto.workerId);
    const paidIds = new Set<string>();
    const legacyPaidRanges: Array<{ start: string; end: string }> = [];
    for (const payment of paidPayments) {
      if (payment.status !== WorkerPaymentStatus.PAID) continue;
      const ids = payment.attendanceDetails?.attendanceRecordIds;
      if (Array.isArray(ids)) ids.forEach((id: number | string) => paidIds.add(String(id)));
      else legacyPaidRanges.push({ start: String(payment.periodStart).slice(0, 10), end: String(payment.periodEnd).slice(0, 10) });
    }

    const query = this.attendance.createQueryBuilder("a")
      .where("a.user_id = :workerId", { workerId: dto.workerId })
      .andWhere("(a.farmer_id IS NULL OR a.farmer_id = :farmerId)", { farmerId })
      .andWhere("a.status = :status", { status: "approved" })
      .orderBy("a.date", "ASC");
    if (dto.periodStart) query.andWhere("a.date >= :periodStart", { periodStart: dto.periodStart });
    if (dto.periodEnd) query.andWhere("a.date <= :periodEnd", { periodEnd: dto.periodEnd });
    const allRecords = await query.getMany();
    const attendanceRecords = allRecords.filter((record) => {
      if (paidIds.has(String(record.id))) return false;
      const date = String(record.date).slice(0, 10);
      return !legacyPaidRanges.some((range) => date >= range.start && date <= range.end);
    }).map((record) => {
      const hours = Number(record.hoursWorked) > 0 ? Number(record.hoursWorked) : this.hoursBetween(record.checkIn, record.checkOut);
      return { ...record, hoursWorked: Math.round(hours * 100) / 100 };
    }).filter((record) => record.hoursWorked > 0);

    const eligibleDays = new Set(attendanceRecords.map((record) => String(record.date).slice(0, 10))).size;
    const totalHoursWorked = attendanceRecords.reduce((sum, record) => sum + record.hoursWorked, 0);
    const hourlyWageRate = wageRate / 8;
    const tips = await this.unpaidTips(farmerId, dto.workerId);
    const tipsAmount = Math.round(tips.reduce((sum, tip) => sum + tip.amount, 0) * 100) / 100;
    const hoursAmount = Math.round(totalHoursWorked * hourlyWageRate * 100) / 100;
    const calculatedAmount = Math.round((hoursAmount + tipsAmount) * 100) / 100;
    const dates = [
      ...attendanceRecords.map((record) => String(record.date).slice(0, 10)),
      ...tips.map((tip) => tip.date),
    ].sort();
    return {
      worker: { id: worker.id, name: worker.name, phone: worker.phone },
      wageRate,
      eligibleDays,
      totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
      attendanceRecords,
      attendanceDetails: {
        totalRecords: attendanceRecords.length,
        totalHoursWorked: Math.round(totalHoursWorked * 100) / 100,
        presentDays: eligibleDays,
        wageRateUsed: wageRate,
        hourlyWageRate,
        attendanceRecordIds: attendanceRecords.map((record) => record.id),
        hoursAmount,
        tipsAmount,
        tipIds: tips.map((tip) => tip.id),
        tips,
        calculation:
          `${hourlyWageRate.toFixed(2)}/hour x ${totalHoursWorked.toFixed(2)} hours` +
          (tipsAmount ? ` + ₹${tipsAmount.toFixed(2)} task tips` : ""),
      },
      hoursAmount,
      tipsAmount,
      tips,
      calculatedAmount,
      periodStart: dto.periodStart || dates[0] || null,
      periodEnd: dto.periodEnd || dates[dates.length - 1] || null,
    };
  }

  async createPayment(dto: CreateWorkerPaymentDto, farmerId: number): Promise<WorkerPayment> {
    const calculation = await this.calculatePayment({ workerId: dto.workerId, periodStart: dto.periodStart, periodEnd: dto.periodEnd }, farmerId);
    if ((!calculation.eligibleDays && !calculation.tipsAmount) || !calculation.periodStart || !calculation.periodEnd) {
      throw new BadRequestException("Worker has no unpaid, approved attendance hours or task tips. Cannot create a payment.");
    }
    const existingPayment = await this.repository.findByWorkerAndPeriod(dto.workerId, calculation.periodStart, calculation.periodEnd);
    if (existingPayment) {
      throw new BadRequestException(existingPayment.status === WorkerPaymentStatus.PAID
        ? "Payment for these attendance dates has already been processed."
        : "A pending payment already exists for these attendance dates.");
    }

    if (
      dto.overrideWageRate !== undefined &&
      (!Number.isFinite(Number(dto.overrideWageRate)) ||
        Number(dto.overrideWageRate) <= 0)
    ) {
      throw new BadRequestException("Override wage rate must be greater than zero.");
    }
    const wageRate = dto.overrideWageRate ?? calculation.wageRate;
    const hourlyWageRate = wageRate / 8;
    const hoursAmount = Math.round(calculation.totalHoursWorked * hourlyWageRate * 100) / 100;
    const calculatedAmount = Math.round((hoursAmount + calculation.tipsAmount) * 100) / 100;
    const attendanceDetails = { ...calculation.attendanceDetails, wageRateUsed: wageRate, hourlyWageRate, hoursAmount };
    try {
      const payment = await this.repository.create(
        { ...dto, periodStart: calculation.periodStart, periodEnd: calculation.periodEnd },
        farmerId,
        calculatedAmount,
        attendanceDetails,
        wageRate,
        calculation.eligibleDays,
      );
      // The tips are now part of this payment; they will not be counted again.
      if (calculation.tips.length) {
        await this.tips.query(
          `UPDATE "task_tips" SET "payment_id" = $1, "updated_at" = now() WHERE "id" = ANY($2::int[]) AND "payment_id" IS NULL`,
          [payment.id, calculation.tips.map((tip: UnpaidTip) => tip.id)],
        );
      }
      this.broadcastGateway.notifyRole("Farmer", "worker-payment:created", { action: "created", data: payment });
      await this.notifications.createForUsers([Number(payment.workerId)], {
        type: "wage_payment_created",
        title: "New wage payment pending",
        body: `₹${Number(calculatedAmount || 0).toLocaleString("en-IN")} for ${payment.periodStart} to ${payment.periodEnd} is awaiting confirmation.`,
        link: "/worker/wages",
        dedupeKey: `worker-payment:${payment.id}:created`,
      });
      return payment;
    } catch (err: any) {
      if (err?.driverError?.code === "23505") {
        throw new BadRequestException("A payment already exists for these attendance dates.");
      }
      throw err;
    }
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

    const actualAmount = dto.actualAmount ?? payment.calculatedAmount;

    const updatedPayment = await this.repository.updatePaymentMade(
      paymentId,
      actualAmount,
      dto.paymentMethod,
      dto.transactionRef,
      dto.notes,
    );

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:confirmed", { action: "confirmed", data: updatedPayment });
    this.broadcastGateway.notifyRole("Worker", "worker-payment:confirmed", { action: "confirmed", data: updatedPayment });

    await this.notifications.createForUsers([Number(updatedPayment.workerId)], {
      type: "wage_payment_paid",
      title: "Wage payment completed",
      body: `₹${Number(actualAmount || 0).toLocaleString("en-IN")} was marked paid for ${updatedPayment.periodStart} to ${updatedPayment.periodEnd}.`,
      link: "/worker/wages",
      dedupeKey: `worker-payment:${updatedPayment.id}:paid`,
    });

    this.broadcastGateway.notifyUser(updatedPayment.workerId, "worker-payment:confirmed", { action: "confirmed", data: updatedPayment });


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
    // Its tips go back to unpaid, for the next payment.
    await this.tips.query(`UPDATE "task_tips" SET "payment_id" = NULL, "updated_at" = now() WHERE "payment_id" = $1`, [paymentId]);

    this.broadcastGateway.notifyRole("Farmer", "worker-payment:cancelled", {
      action: "cancelled",
      data: updatedPayment,
    });
    await this.notifications.createForUsers([Number(updatedPayment.workerId)], {
      type: "wage_payment_cancelled",
      title: "Wage payment cancelled",
      body: `The payment for ${updatedPayment.periodStart} to ${updatedPayment.periodEnd} was cancelled.`,
      link: "/worker/wages",
      dedupeKey: `worker-payment:${updatedPayment.id}:cancelled`,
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

    if (!(await isWorkerOfFarmer(this.users.manager, farmerId, workerId))) {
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
