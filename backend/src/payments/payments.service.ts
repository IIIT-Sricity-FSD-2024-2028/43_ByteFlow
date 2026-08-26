import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import * as QRCode from "qrcode";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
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
  amount: number;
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
  constructor(private readonly broadcastGateway: BroadcastGateway) {}

  /** The farmer's accepted supervisor allocation, if any. */
  private getAcceptedAllocation(farmerId: number) {
    return (inMemoryStore.supervisions || []).find(
      (s: any) =>
        Number(s.farmerId) === Number(farmerId) && s.status === "accepted",
    );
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
    const payment =
      payments.sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )[0] || null;

    return {
      allocationAccepted: true,
      hasPayment: !!payment,
      paymentStatus: payment?.status || "unpaid",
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
    }

    const qrPayload = this.buildUpiString(payment);
    const qrImage = await QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 1,
    });

    return {
      ...payment,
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

    payment.status = "paid";
    payment.paidAt = new Date().toISOString();

    const user = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(farmerId),
    );
    if (user) {
      user.paymentStatus = "paid";
    }

    await saveStore();
    this.broadcastGateway.broadcastPaymentChange("confirmed", payment);
    if (user) {
      this.broadcastGateway.broadcastUserChange("updated", user);
    }
    return payment;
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
}
