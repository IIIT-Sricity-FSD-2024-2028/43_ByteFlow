import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import * as QRCode from "qrcode";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { NotificationsService } from "../notifications/notifications.service";
import { UploadService } from "../upload/upload.service";
import {
  FARMOPS_UPI_ID,
  FARMOPS_COMPANY_NAME,
} from "../onboarding/onboarding.service";

export interface PaymentRecord {
  id: number;
  farmerId: number;
  supervisorId: number;
  planId: number;
  planCode: string;
  planTitle: string;
  amount: number; // Gross payment amount (100%)
  grossAmount: number; // Gross payment amount (100%)
  organizationAmount: number; // 10% Organization deduction/share
  supervisorAmount: number; // 90% Supervisor credit/share
  organizationDeduction: number; // 10% Organization deduction
  currency: string;
  status: "pending" | "paid";
  txnId: string;
  upiId: string;
  companyName: string;
  createdAt: string;
  paidAt: string | null;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly broadcastGateway: BroadcastGateway,
    private readonly notifications: NotificationsService,
    private readonly uploadService: UploadService,
  ) {}

  /** The farmer's accepted supervisor allocation, if any. */
  private getAcceptedAllocation(farmerId: number) {
    return (inMemoryStore.supervisions || []).find(
      (s: any) =>
        Number(s.farmerId) === Number(farmerId) && s.status === "accepted",
    );
  }

  /** Calculate organization (10%) and supervisor (90%) split */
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

  /** Enriches a raw payment object with distribution fields and related entities */
  enrichPayment(payment: any) {
    if (!payment) return null;
    const gross = Number(payment.grossAmount || payment.amount || 0);
    const dist = this.calculateDistribution(gross);

    const farmer = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(payment.farmerId),
    );
    const supervisor = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(payment.supervisorId),
    );
    const supervision = (inMemoryStore.supervisions || []).find(
      (s: any) =>
        Number(s.farmerId) === Number(payment.farmerId) &&
        Number(s.supervisorId) === Number(payment.supervisorId),
    );

    const farmerLocation = farmer?.farmerProfile?.location
      ? [
          farmer.farmerProfile.location.villageTown,
          farmer.farmerProfile.location.district,
          farmer.farmerProfile.location.state,
        ]
          .filter(Boolean)
          .join(", ")
      : farmer?.location || supervision?.farmerLocation || "N/A";

    const farmerType =
      farmer?.farmerProfile?.farmerType ||
      farmer?.farmerProfile?.landDetails?.ownershipType ||
      farmer?.farmerType ||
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
      supervisorEmail:
        supervisor?.email || supervision?.supervisorEmail || null,
      supervisorPhone:
        supervisor?.phone || supervision?.supervisorPhone || null,
      planTitle:
        payment.planTitle ||
        supervision?.planSnapshot?.title ||
        "Supervision Plan",
      planCode: payment.planCode || supervision?.planCode || "standard",
    };
  }

  async getStatusForFarmer(farmerId: number) {
    const allocation = this.getAcceptedAllocation(farmerId);
    const user = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(farmerId),
    );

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
    const payments = (inMemoryStore.payments || []).filter(
      (p: any) => Number(p.farmerId) === Number(farmerId),
    );
    const rawPayment =
      payments.sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0] || null;

    const payment = rawPayment ? this.enrichPayment(rawPayment) : null;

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

  /**
   * Begin a simulated payment for the farmer's accepted allocation.
   * Returns a pending payment record plus the dummy company QR payload so the
   * UI can render a scannable code for demonstration purposes only.
   */
  async initiate(farmerId: number) {
    const allocation = this.getAcceptedAllocation(farmerId);
    if (!allocation) {
      throw new BadRequestException(
        "No accepted supervisor allocation found. Please choose a supervisor, select a plan, and wait for approval before making a payment.",
      );
    }

    const amount = Number(
      allocation.totalPrice || allocation.planSnapshot?.price || 0,
    );
    const dist = this.calculateDistribution(amount);

    // Reuse an existing payment row for this farmer (pending or paid).
    let payment = (inMemoryStore.payments || []).find(
      (p: any) => Number(p.farmerId) === Number(farmerId),
    );

    if (!payment) {
      const now = new Date().toISOString();
      const txnId = `FARMOPS-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      payment = {
        id: getNextId("payments" as any),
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
        createdAt: now,
        paidAt: null,
      };
      inMemoryStore.payments.push(payment);
      await saveStore();
      this.broadcastGateway.broadcastPaymentChange("created", payment);
    } else {
      // Ensure distribution fields exist on the existing record
      if (
        payment.grossAmount === undefined ||
        payment.organizationAmount === undefined
      ) {
        Object.assign(payment, dist);
        await saveStore();
      }
    }

    const qrPayload = this.buildUpiString(payment);
    const qrImage = await QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
    });

    return {
      ...this.enrichPayment(payment),
      qrPayload,
      qrImage,
    };
  }

  /** Mark a simulated payment as Paid and unlock the farmer's features. */
  async confirm(paymentId: number, farmerId: number) {
    const payment = (inMemoryStore.payments || []).find(
      (p: any) => Number(p.id) === Number(paymentId),
    );
    if (!payment) {
      throw new NotFoundException(`Payment with ID ${paymentId} not found.`);
    }
    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new BadRequestException("This payment does not belong to you.");
    }

    const dist = this.calculateDistribution(payment.amount);
    payment.status = "paid";
    payment.paidAt = new Date().toISOString();
    payment.grossAmount = dist.grossAmount;
    payment.organizationAmount = dist.organizationAmount;
    payment.supervisorAmount = dist.supervisorAmount;
    payment.organizationDeduction = dist.organizationDeduction;

    const user = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(farmerId),
    );
    if (user) {
      user.paymentStatus = "paid";
    }

    await saveStore();
    const enriched = this.enrichPayment(payment);
    this.broadcastGateway.broadcastPaymentChange("confirmed", enriched);
    if (user) {
      this.broadcastGateway.broadcastUserChange("updated", user);
    }
    return enriched;
  }

  /** Get payments received by a supervisor */
  async getPaymentsForSupervisor(supervisorId: number) {
    const payments = (inMemoryStore.payments || []).filter(
      (p: any) => Number(p.supervisorId) === Number(supervisorId),
    );
    return payments
      .map((p: any) => this.enrichPayment(p))
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  /**
   * Get connected farmers for supervisor with their subscription plan & payment details.
   */
  async getSupervisorConnectedFarmers(supervisorId: number) {
    const acceptedSupervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) =>
        Number(s.supervisorId) === Number(supervisorId) &&
        s.status === "accepted",
    );

    const result = [];
    for (const sup of acceptedSupervisions) {
      const farmerUser = (inMemoryStore.users || []).find(
        (u: any) => Number(u.id) === Number(sup.farmerId),
      );
      const farmerCrops = (inMemoryStore.crops || []).filter(
        (c: any) => Number(c.createdBy) === Number(sup.farmerId),
      );

      const payments = (inMemoryStore.payments || []).filter(
        (p: any) => Number(p.farmerId) === Number(sup.farmerId),
      );
      const latestPayment =
        payments.sort(
          (a: any, b: any) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )[0] || null;

      const enrichedPayment = latestPayment
        ? this.enrichPayment(latestPayment)
        : null;
      const planGrossAmount = Number(
        sup.totalPrice || sup.planSnapshot?.price || 0,
      );
      const dist = this.calculateDistribution(planGrossAmount);

      const farmerLocation = farmerUser?.farmerProfile?.location
        ? [
            farmerUser.farmerProfile.location.villageTown,
            farmerUser.farmerProfile.location.district,
            farmerUser.farmerProfile.location.state,
          ]
            .filter(Boolean)
            .join(", ")
        : farmerUser?.location || sup.farmerLocation || "N/A";

      const farmerType =
        farmerUser?.farmerProfile?.farmerType ||
        farmerUser?.farmerProfile?.landDetails?.ownershipType ||
        farmerUser?.farmerType ||
        "Standard Farmer";

      result.push({
        supervisionId: sup.id,
        farmerId: sup.farmerId,
        farmerName:
          farmerUser?.name || sup.farmerName || `Farmer #${sup.farmerId}`,
        farmerEmail: farmerUser?.email || sup.farmerEmail || null,
        farmerPhone: farmerUser?.phone || sup.farmerPhone || null,
        farmerLocation,
        farmerType,
        farmDetails:
          farmerUser?.farmerProfile?.farmDetails ||
          farmerUser?.farmerProfile?.landDetails ||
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
        paymentAmount: enrichedPayment
          ? enrichedPayment.amount
          : planGrossAmount,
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
        cropsCount: farmerCrops.length,
      });
    }

    return result;
  }

  /**
   * Get all transactions across the system for Super Admin tracking
   */
  async getAllTransactions() {
    const payments = inMemoryStore.payments || [];
    return payments
      .map((p: any) => this.enrichPayment(p))
      .sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }

  /**
   * Get single transaction details by ID or TxnId for Super Admin
   */
  async getTransactionById(idOrTxnId: string | number) {
    const payments = inMemoryStore.payments || [];
    const payment = payments.find(
      (p: any) =>
        String(p.id) === String(idOrTxnId) ||
        String(p.txnId).toLowerCase() === String(idOrTxnId).toLowerCase(),
    );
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


  // ------------------------------------------------------------------
  // Payment proof upload + supervisor review (Feature 8)
  // ------------------------------------------------------------------

  async uploadProof(
    paymentId: number,
    farmerId: number,
    file: Express.Multer.File,
    transactionRef: string,
  ) {
    const payment: any = (inMemoryStore.payments || []).find(
      (p: any) => Number(p.id) === Number(paymentId),
    );
    if (!payment) throw new NotFoundException(`Payment with ID ${paymentId} not found.`);
    if (Number(payment.farmerId) !== Number(farmerId)) {
      throw new BadRequestException("This payment does not belong to you.");
    }
    if (!file || !file.path) {
      throw new BadRequestException("Attach a PNG or JPEG screenshot of the payment.");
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
    await saveStore();

    const farmer = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(farmerId),
    );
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
    const payment: any = (inMemoryStore.payments || []).find(
      (p: any) => Number(p.id) === Number(paymentId),
    );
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
      throw new BadRequestException("Only the supervisor or an admin can review payment proofs");
    }
    const payment: any = (inMemoryStore.payments || []).find(
      (p: any) => Number(p.id) === Number(paymentId),
    );
    if (!payment) throw new NotFoundException("Payment not found");
    if (role === "Supervisor" && Number(payment.supervisorId) !== Number(reviewerId)) {
      throw new BadRequestException("This payment belongs to another supervisor");
    }
    if (payment.proofStatus !== "submitted") {
      throw new BadRequestException(
        "This payment proof is not awaiting review (already reviewed or missing).",
      );
    }

    const cleanNotes = String(notes || "").trim().slice(0, 500);
    if (action === "confirm") {
      const dist = this.calculateDistribution(payment.amount);
      payment.status = "paid";
      payment.paidAt = new Date().toISOString();
      payment.grossAmount = dist.grossAmount;
      payment.organizationAmount = dist.organizationAmount;
      payment.supervisorAmount = dist.supervisorAmount;
      payment.organizationDeduction = dist.organizationDeduction;
      payment.proofStatus = "confirmed";
      // Mirror the demo confirm endpoint: onboarding reads the farmer's own
      // paymentStatus flag, not just the payment record.
      const paidFarmer: any = (inMemoryStore.users || []).find(
        (u: any) => Number(u.id) === Number(payment.farmerId),
      );
      if (paidFarmer) {
        paidFarmer.paymentStatus = "paid";
        paidFarmer.paymentConfirmedAt = payment.paidAt;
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
    await saveStore();

    await this.notifications.createForUsers([payment.farmerId], {
      type: action === "confirm" ? "payment_proof_confirmed" : "payment_proof_rejected",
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
    return (inMemoryStore.payments || [])
      .filter(
        (p: any) =>
          Number(p.supervisorId) === Number(supervisorId) &&
          p.proofStatus === "submitted",
      )
      .map((p: any) => {
        const farmer = (inMemoryStore.users || []).find(
          (u: any) => Number(u.id) === Number(p.farmerId),
        );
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
      });
  }

  async getPaymentForRequester(paymentId: number, requesterId: number, role: string) {
    const payment: any = (inMemoryStore.payments || []).find(
      (p: any) => Number(p.id) === Number(paymentId),
    );
    if (!payment) throw new NotFoundException("Payment not found");
    const allowed =
      (role === "Farmer" && Number(payment.farmerId) === Number(requesterId)) ||
      (role === "Supervisor" && Number(payment.supervisorId) === Number(requesterId)) ||
      /admin|superuser/i.test(String(role || ""));
    if (!allowed) {
      throw new BadRequestException("You cannot view this payment");
    }
    return this.enrichPayment(payment);
  }
}
