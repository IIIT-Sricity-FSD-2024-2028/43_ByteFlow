import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import * as QRCode from "qrcode";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { NotificationsService } from "../notifications/notifications.service";
import { UploadService } from "../upload/upload.service";
import {
  FARMOPS_UPI_ID,
  FARMOPS_COMPANY_NAME,
} from "../onboarding/onboarding.service";
import { Payment } from "./entities/payment.entity";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Crop } from "../crops/entities/crop.entity";

export interface PaymentRecord {
  id: number;
  farmerId: number;
  supervisorId: number;
  planId: number;
  planCode: string;
  planTitle: string;
  amount: number;
  grossAmount: number;
  organizationAmount: number;
  supervisorAmount: number;
  organizationDeduction: number;
  currency: string;
  status: "pending" | "paid";
  txnId: string;
  upiId: string;
  companyName: string;
  createdAt: Date | string;
  paidAt: Date | string | null;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly broadcastGateway: BroadcastGateway,
    private readonly notifications: NotificationsService,
    private readonly uploadService: UploadService,
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
    @InjectRepository(Crop)
    private readonly crops: Repository<Crop>,
    private readonly dataSource: DataSource,
  ) {}

  private async getAcceptedAllocation(farmerId: number) {
    return this.supervisions.findOne({
      where: { farmerId, status: "accepted" as any },
      order: { createdAt: "DESC" },
    });
  }

  private calculateDistribution(grossAmount: number) {
    const gross = Number(grossAmount) || 0;
    const orgAmount = Math.round(gross * 0.1 * 100) / 100;
    const supAmount = Math.round((gross - orgAmount) * 100) / 100;
    return {
      grossAmount: gross,
      organizationAmount: orgAmount,
      supervisorAmount: supAmount,
      organizationDeduction: orgAmount,
    };
  }

  async enrichPayment(payment: any) {
    if (!payment) return null;
    const gross = Number(payment.grossAmount || payment.amount || 0);
    const dist = this.calculateDistribution(gross);

    const [farmer, supervisor, supervision] = await Promise.all([
      this.users.findOne({ where: { id: payment.farmerId } }),
      this.users.findOne({ where: { id: payment.supervisorId } }),
      this.supervisions.findOne({
        where: {
          farmerId: payment.farmerId,
          supervisorId: payment.supervisorId,
        },
        order: { createdAt: "DESC" },
      }),
    ]);

    const farmerLocation = (farmer as any)?.farmerProfile?.location
      ? [
          (farmer as any).farmerProfile.location.villageTown,
          (farmer as any).farmerProfile.location.district,
          (farmer as any).farmerProfile.location.state,
        ]
          .filter(Boolean)
          .join(", ")
      : supervision?.farmerLocation || "N/A";

    const farmerType =
      (farmer as any)?.farmerProfile?.farmerType ||
      (farmer as any)?.farmerProfile?.landDetails?.ownershipType ||
      (farmer as any)?.farmerType ||
      "Standard Farmer";

    return {
      ...payment,
      amount: gross,
      grossAmount: gross,
      organizationAmount:
        payment.organizationAmount !== undefined
          ? Number(payment.organizationAmount)
          : dist.organizationAmount,
      supervisorAmount:
        payment.supervisorAmount !== undefined
          ? Number(payment.supervisorAmount)
          : dist.supervisorAmount,
      organizationDeduction:
        payment.organizationDeduction !== undefined
          ? Number(payment.organizationDeduction)
          : dist.organizationDeduction,
      farmerName:
        farmer?.name ||
        `${farmer?.firstName || ""} ${farmer?.lastName || ""}`.trim() ||
        supervision?.farmerName ||
        `Farmer #${payment.farmerId}`,
      farmerEmail: farmer?.email || supervision?.farmerEmail || null,
      farmerPhone: farmer?.phone || supervision?.farmerPhone || null,
      farmerLocation,
      farmerType,
      supervisorName:
        supervisor?.name ||
        `${supervisor?.firstName || ""} ${supervisor?.lastName || ""}`.trim() ||
        supervision?.supervisorName ||
        `Supervisor #${payment.supervisorId}`,
      supervisorEmail: supervisor?.email || supervision?.supervisorEmail || null,
      supervisorPhone: supervisor?.phone || supervision?.supervisorPhone || null,
      planTitle:
        payment.planTitle ||
        supervision?.planSnapshot?.title ||
        "Supervision Plan",
      planCode: payment.planCode || supervision?.planCode || "standard",
    };
  }

  async getStatusForFarmer(farmerId: number) {
    const allocation = await this.getAcceptedAllocation(farmerId);
    const user = await this.users.findOne({ where: { id: farmerId } });

    if (!allocation) {
      return {
        allocationAccepted: false,
        hasPayment: false,
        paymentStatus: user?.paymentStatus === "paid" ? "paid" : "unpaid",
        amount: null,
        planTitle: null,
        supervisorName: null,
        payment: null,
      };
    }

    const amount = Number(
      allocation.totalPrice || allocation.planSnapshot?.price || 0,
    );
    const rawPayment = await this.payments.findOne({
      where: { farmerId },
      order: { createdAt: "DESC" },
    });
    const payment = rawPayment ? await this.enrichPayment(rawPayment) : null;

    return {
      allocationAccepted: true,
      hasPayment: !!payment,
      paymentStatus: payment?.status || user?.paymentStatus || "unpaid",
      amount,
      planTitle: allocation.planSnapshot?.title || null,
      supervisorName: allocation.supervisorName || null,
      payment,
    };
  }

  async initiate(farmerId: number) {
    const allocation = await this.getAcceptedAllocation(farmerId);
    if (!allocation) {
      throw new BadRequestException(
        "No accepted supervisor allocation found. Please choose a supervisor, select a plan, and wait for approval before making a payment.",
      );
    }

    const amount = Number(
      allocation.totalPrice || allocation.planSnapshot?.price || 0,
    );
    const dist = this.calculateDistribution(amount);

    let payment = await this.payments.findOne({ where: { farmerId } });
    if (!payment) {
      const txnId = `FARMOPS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      payment = this.payments.create({
        farmerId: Number(farmerId),
        supervisorId: Number(allocation.supervisorId),
        planId: Number(allocation.planId),
        planCode: allocation.planCode,
        planTitle: allocation.planSnapshot?.title || "Supervision Plan",
        amount,
        grossAmount: dist.grossAmount,
        organizationAmount: dist.organizationAmount,
        supervisorAmount: dist.supervisorAmount,
        organizationDeduction: dist.organizationDeduction,
        currency: "INR",
        status: "pending",
        txnId,
        upiId: FARMOPS_UPI_ID,
        companyName: FARMOPS_COMPANY_NAME,
        paidAt: null,
      } as any) as unknown as Payment;
      payment = await this.payments.save(payment);
      this.broadcastGateway.broadcastPaymentChange("created", payment);
    } else if (
      payment.grossAmount === undefined ||
      payment.organizationAmount === undefined
    ) {
      Object.assign(payment, dist);
      payment = await this.payments.save(payment);
    }

    const qrPayload = this.buildUpiString(payment);
    const qrImage = await QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
    });

    return {
      ...(await this.enrichPayment(payment)),
      qrPayload,
      qrImage,
    };
  }

  async confirm(paymentId: number, farmerId: number) {
    const result = await this.dataSource.transaction(async (manager) => {
      const payments = manager.getRepository(Payment);
      const payment = await payments.findOne({ where: { id: paymentId } });
      if (!payment) {
        throw new NotFoundException(`Payment with ID ${paymentId} not found.`);
      }
      if (Number(payment.farmerId) !== Number(farmerId)) {
        throw new BadRequestException("This payment does not belong to you.");
      }
      if (payment.status === "paid") {
        throw new BadRequestException("This payment has already been completed.");
      }

      const dist = this.calculateDistribution(payment.amount);
      payment.status = "paid";
      payment.paidAt = new Date();
      payment.grossAmount = dist.grossAmount;
      payment.organizationAmount = dist.organizationAmount;
      payment.supervisorAmount = dist.supervisorAmount;
      payment.organizationDeduction = dist.organizationDeduction;

      const users = manager.getRepository(User);
      const user = await users.findOne({ where: { id: farmerId } });
      if (user) {
        user.paymentStatus = "paid";
        user.paymentConfirmedAt = new Date();
        await users.save(user);
      }
      return { payment: await payments.save(payment), user };
    });

    const enriched = await this.enrichPayment(result.payment);
    this.broadcastGateway.broadcastPaymentChange("confirmed", enriched);
    if (result.user) {
      this.broadcastGateway.broadcastUserChange("updated", result.user);
    }
    return enriched;
  }

  async getPaymentsForSupervisor(supervisorId: number) {
    const payments = await this.payments.find({
      where: { supervisorId },
      order: { createdAt: "DESC" },
    });
    return Promise.all(payments.map((p) => this.enrichPayment(p)));
  }

  async getSupervisorConnectedFarmers(supervisorId: number) {
    const acceptedSupervisions = await this.supervisions.find({
      where: { supervisorId, status: "accepted" as any },
      order: { createdAt: "DESC" },
    });

    const result = [];
    for (const sup of acceptedSupervisions) {
      const farmerUser = await this.users.findOne({
        where: { id: sup.farmerId },
      });
      const cropsCount = await this.crops.count({
        where: { createdBy: sup.farmerId },
      });
      const latestPayment = await this.payments.findOne({
        where: { farmerId: sup.farmerId },
        order: { createdAt: "DESC" },
      });
      const enrichedPayment = latestPayment
        ? await this.enrichPayment(latestPayment)
        : null;
      const planGrossAmount = Number(
        sup.totalPrice || sup.planSnapshot?.price || 0,
      );
      const dist = this.calculateDistribution(planGrossAmount);

      const farmerLocation = (farmerUser as any)?.farmerProfile?.location
        ? [
            (farmerUser as any).farmerProfile.location.villageTown,
            (farmerUser as any).farmerProfile.location.district,
            (farmerUser as any).farmerProfile.location.state,
          ]
            .filter(Boolean)
            .join(", ")
        : sup.farmerLocation || "N/A";

      const farmerType =
        (farmerUser as any)?.farmerProfile?.farmerType ||
        (farmerUser as any)?.farmerProfile?.landDetails?.ownershipType ||
        (farmerUser as any)?.farmerType ||
        "Standard Farmer";

      result.push({
        supervisionId: sup.id,
        farmerId: sup.farmerId,
        farmerName: farmerUser?.name || sup.farmerName || `Farmer #${sup.farmerId}`,
        farmerEmail: farmerUser?.email || sup.farmerEmail || null,
        farmerPhone: farmerUser?.phone || sup.farmerPhone || null,
        farmerLocation,
        farmerType,
        farmDetails:
          (farmerUser as any)?.farmerProfile?.farmDetails ||
          (farmerUser as any)?.farmerProfile?.landDetails ||
          null,
        planId: sup.planId,
        planCode: sup.planCode,
        planTitle: sup.planSnapshot?.title || "Supervision Plan",
        planDuration: sup.planSnapshot?.duration || "3 Months",
        planFrequency: sup.planSnapshot?.frequency || "Weekly",
        planServices: sup.planSnapshot?.services || [],
        planPrice: planGrossAmount,
        startDate: sup.startDate || sup.requestedStartDate || null,
        endDate: sup.endDate || null,
        billingCycle: sup.billingCycle || "monthly",
        status: sup.status,
        paymentStatus:
          enrichedPayment?.status || farmerUser?.paymentStatus || "unpaid",
        paymentAmount: enrichedPayment ? enrichedPayment.amount : planGrossAmount,
        grossAmount: enrichedPayment
          ? enrichedPayment.grossAmount
          : dist.grossAmount,
        supervisorAmount: enrichedPayment
          ? enrichedPayment.supervisorAmount
          : dist.supervisorAmount,
        organizationAmount: enrichedPayment
          ? enrichedPayment.organizationAmount
          : dist.organizationAmount,
        organizationDeduction: enrichedPayment
          ? enrichedPayment.organizationDeduction
          : dist.organizationDeduction,
        txnId: enrichedPayment?.txnId || null,
        paidAt: enrichedPayment?.paidAt || null,
        createdAt: enrichedPayment?.createdAt || sup.createdAt,
        cropsCount,
      });
    }
    return result;
  }

  async getAllTransactions() {
    const payments = await this.payments.find({ order: { createdAt: "DESC" } });
    return Promise.all(payments.map((p) => this.enrichPayment(p)));
  }

  async getTransactionById(idOrTxnId: string | number) {
    const payment = /^\d+$/.test(String(idOrTxnId))
      ? await this.payments.findOne({ where: { id: Number(idOrTxnId) } })
      : await this.payments.findOne({ where: { txnId: String(idOrTxnId) } });
    if (!payment) {
      throw new NotFoundException(`Transaction ${idOrTxnId} not found`);
    }
    return this.enrichPayment(payment);
  }

  private buildUpiString(payment: any): string {
    const params = new URLSearchParams({
      pa: payment.upiId,
      pn: payment.companyName,
      am: String(payment.amount),
      tn: `FarmOps Supervision - ${payment.planTitle || "Plan"}`,
      cu: "INR",
    });
    return `upi://pay?${params.toString()}`;
  }

  async uploadProof(
    paymentId: number,
    farmerId: number,
    file: Express.Multer.File,
    transactionRef: string,
  ) {
    const payment = await this.payments.findOne({ where: { id: paymentId } });
    if (!payment) {
      throw new NotFoundException(`Payment with ID ${paymentId} not found.`);
    }
    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new BadRequestException("This payment does not belong to you.");
    }
    if (!file || !file.path) {
      throw new BadRequestException(
        "Attach a PNG or JPEG screenshot of the payment.",
      );
    }
    const ref = String(transactionRef || "").trim();
    if (ref.length < 4 || ref.length > 64) {
      throw new BadRequestException(
        "Transaction reference must be between 4 and 64 characters",
      );
    }
    if (!/^[A-Za-z0-9._\-]+$/.test(ref)) {
      throw new BadRequestException(
        "Transaction reference may contain letters, numbers, dot, dash and underscore only",
      );
    }
    if (payment.proofStatus === "submitted") {
      throw new BadRequestException(
        "A payment proof is already awaiting supervisor review.",
      );
    }

    const meta = this.uploadService.storePaymentProof(file);
    payment.proof = {
      ...meta,
      transactionRef: ref,
      uploadedBy: Number(farmerId),
      uploadedAt: new Date().toISOString(),
    };
    payment.proofStatus = "submitted";
    payment.proofReview = null;
    await this.payments.save(payment);

    const farmer = await this.users.findOne({ where: { id: farmerId } });
    await this.notifications.createForUsers([payment.supervisorId], {
      type: "payment_proof_submitted",
      title: `Payment proof submitted by ${farmer?.name || "a farmer"}`,
      body: `Reference ${ref} · ₹${Number(payment.amount || 0).toLocaleString("en-IN")}`,
      link: "/supervisor/payment-proofs",
    });

    return this.enrichPayment(payment);
  }

  async getProofFile(
    paymentId: number,
    requesterId: number,
    role: string,
  ): Promise<{ path: string; mimetype: string; originalName: string }> {
    const payment = await this.payments.findOne({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException("Payment not found");
    if (!payment.proof?.filename) {
      throw new NotFoundException("No payment proof uploaded for this payment");
    }

    const isFarmer =
      role === "Farmer" && Number(payment.farmerId) === Number(requesterId);
    const isSupervisor =
      role === "Supervisor" && Number(payment.supervisorId) === Number(requesterId);
    const isAdmin = /admin|superuser/i.test(String(role || ""));
    if (!isFarmer && !isSupervisor && !isAdmin) {
      throw new BadRequestException("You cannot view this payment proof");
    }

    const full = this.uploadService.resolvePaymentProof(payment.proof.filename);
    if (!full) throw new NotFoundException("Payment proof file is missing");
    return {
      path: full,
      mimetype: payment.proof.mimetype,
      originalName: payment.proof.originalName,
    };
  }

  async reviewProof(
    paymentId: number,
    reviewerId: number,
    role: string,
    action: "confirm" | "reject",
    notes?: string,
  ) {
    if (role !== "Supervisor" && !/admin|superuser/i.test(String(role || ""))) {
      throw new BadRequestException(
        "Only the supervisor or an admin can review payment proofs",
      );
    }

    const cleanNotes = String(notes || "").trim().slice(0, 500);
    const { payment } = await this.dataSource.transaction(async (manager) => {
      const payments = manager.getRepository(Payment);
      const payment = await payments.findOne({ where: { id: paymentId } });
      if (!payment) throw new NotFoundException("Payment not found");
      if (
        role === "Supervisor" &&
        Number(payment.supervisorId) !== Number(reviewerId)
      ) {
        throw new BadRequestException(
          "This payment belongs to another supervisor",
        );
      }
      if (payment.proofStatus !== "submitted") {
        throw new BadRequestException(
          "This payment proof is not awaiting review (already reviewed or missing).",
        );
      }

      if (action === "confirm") {
        const dist = this.calculateDistribution(payment.amount);
        payment.status = "paid";
        payment.paidAt = new Date();
        payment.grossAmount = dist.grossAmount;
        payment.organizationAmount = dist.organizationAmount;
        payment.supervisorAmount = dist.supervisorAmount;
        payment.organizationDeduction = dist.organizationDeduction;
        payment.proofStatus = "confirmed";
        const users = manager.getRepository(User);
        const paidFarmer = await users.findOne({
          where: { id: payment.farmerId },
        });
        if (paidFarmer) {
          paidFarmer.paymentStatus = "paid";
          paidFarmer.paymentConfirmedAt = payment.paidAt;
          await users.save(paidFarmer);
        }
      } else {
        payment.proofStatus = "rejected";
        payment.status = "pending";
      }
      payment.proofReview = {
        reviewedBy: Number(reviewerId),
        role,
        action,
        notes: cleanNotes || null,
        at: new Date().toISOString(),
      };
      return { payment: await payments.save(payment) };
    });

    await this.notifications.createForUsers([payment.farmerId], {
      type:
        action === "confirm"
          ? "payment_proof_confirmed"
          : "payment_proof_rejected",
      title:
        action === "confirm"
          ? "Payment proof confirmed by your supervisor"
          : "Payment proof rejected by your supervisor",
      body:
        cleanNotes ||
        (action === "confirm"
          ? "Your subscription payment has been verified and the farm is unlocked."
          : "Please re-check the transaction reference and upload the proof again."),
      link: "/farmer/payment",
    });

    return this.enrichPayment(payment);
  }

  async listProofInbox(supervisorId: number) {
    const payments = await this.payments.find({
      where: { supervisorId, proofStatus: "submitted" as any },
      order: { createdAt: "DESC" },
    });
    return Promise.all(
      payments.map(async (p) => {
        const farmer = await this.users.findOne({ where: { id: p.farmerId } });
        return {
          id: p.id,
          farmerId: p.farmerId,
          farmerName: farmer?.name || `Farmer #${p.farmerId}`,
          amount: p.amount,
          planTitle: p.planTitle,
          transactionRef: p.proof?.transactionRef,
          uploadedAt: p.proof?.uploadedAt,
          proofStatus: p.proofStatus,
          filename: p.proof?.filename,
        };
      }),
    );
  }

  async getPaymentForRequester(
    paymentId: number,
    requesterId: number,
    role: string,
  ) {
    const payment = await this.payments.findOne({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException("Payment not found");
    const allowed =
      (role === "Farmer" && Number(payment.farmerId) === Number(requesterId)) ||
      (role === "Supervisor" &&
        Number(payment.supervisorId) === Number(requesterId)) ||
      /admin|superuser/i.test(String(role || ""));
    if (!allowed) {
      throw new BadRequestException("You cannot view this payment");
    }
    return this.enrichPayment(payment);
  }
}
