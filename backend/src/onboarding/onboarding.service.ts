import { Injectable, ForbiddenException } from "@nestjs/common";
import { inMemoryStore } from "../common/data-store";
import { PlansService } from "../plans/plans.service";

export const FARMOPS_UPI_ID = "farmops@demo";
export const FARMOPS_COMPANY_NAME = "FarmOps (Demo)";

export interface OnboardingStep {
  key:
    | "profile"
    | "chooseSupervisor"
    | "supervisorApproval"
    | "payment"
    | "farmAccess";
  label: string;
  completed: boolean;
}

export interface FarmerOnboarding {
  farmerId: number;
  farmerName: string | null;
  profileCompleted: boolean;
  hasRequestedSupervisor: boolean;
  allocationAccepted: boolean;
  paymentStatus: "paid" | "unpaid";
  locked: boolean;
  state:
    | "profile_incomplete"
    | "no_supervisor"
    | "request_pending"
    | "payment_pending"
    | "unlocked";
  message: string;
  supervisorName: string | null;
  planTitle: string | null;
  planPrice: number | null;
  steps: OnboardingStep[];
}

@Injectable()
export class OnboardingService {
  constructor(private readonly plansService: PlansService) {}

  /**
   * Determines whether a farmer is allowed to use the full set of farm
   * management features. The gate is purely database-derived:
   *   - an accepted supervisor allocation must exist, AND
   *   - the associated dummy payment must be marked Paid.
   */
  isFarmerLocked(farmerId: number): boolean {
    return this.getFarmerOnboarding(farmerId).locked;
  }

  getFarmerLockInfo(farmerId: number) {
    const onboarding = this.getFarmerOnboarding(farmerId);
    return {
      locked: onboarding.locked,
      state: onboarding.state,
      message: onboarding.message,
    };
  }

  getFarmerOnboarding(farmerId: number): FarmerOnboarding {
    return this.computeOnboarding(farmerId);
  }

  private computeOnboarding(farmerId: number): FarmerOnboarding {
    const user = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(farmerId),
    );

    const profileCompleted = !!user?.farmerProfileCompleted;

    const supervisions = (inMemoryStore.supervisions || []).filter(
      (s: any) => Number(s.farmerId) === Number(farmerId),
    );

    const hasRequestedSupervisor = supervisions.some(
      (s: any) => s.status === "pending" || s.status === "accepted",
    );

    const accepted = supervisions.find((s: any) => s.status === "accepted");
    const allocationAccepted = !!accepted;

    const paymentStatus: "paid" | "unpaid" =
      user?.paymentStatus === "paid" ? "paid" : "unpaid";

    const locked = !(allocationAccepted && paymentStatus === "paid");

    let state:
      | "profile_incomplete"
      | "no_supervisor"
      | "request_pending"
      | "payment_pending"
      | "unlocked" = "unlocked";
    let message = "";

    if (!profileCompleted) {
      state = "profile_incomplete";
      message = "Please complete your farmer profile first.";
    } else if (!hasRequestedSupervisor) {
      state = "no_supervisor";
      message = "Please choose a supervisor first to access this feature.";
    } else if (!allocationAccepted) {
      state = "request_pending";
      message = "Your supervisor request is pending approval.";
    } else if (paymentStatus !== "paid") {
      state = "payment_pending";
      message =
        "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.";
    } else {
      state = "unlocked";
      message = "";
    }

    const supervisorName =
      accepted?.supervisorName || user?.assignedSupervisorName || null;
    const planTitle = accepted?.planSnapshot?.title || null;
    const planPrice =
      accepted != null
        ? Number(accepted.totalPrice || accepted.planSnapshot?.price || 0)
        : null;

    const steps: OnboardingStep[] = [
      {
        key: "profile",
        label: "Complete Your Profile",
        completed: profileCompleted,
      },
      {
        key: "chooseSupervisor",
        label: "Choose a Supervisor & Plan",
        completed: hasRequestedSupervisor,
      },
      {
        key: "supervisorApproval",
        label: "Supervisor Approves Your Request",
        completed: allocationAccepted,
      },
      {
        key: "payment",
        label: "Complete Payment",
        completed: paymentStatus === "paid",
      },
      {
        key: "farmAccess",
        label: "Full Farm Access Unlocked",
        completed: !locked,
      },
    ];

    return {
      farmerId: Number(farmerId),
      farmerName: user?.name || null,
      profileCompleted,
      hasRequestedSupervisor,
      allocationAccepted,
      paymentStatus,
      locked,
      state,
      message,
      supervisorName,
      planTitle,
      planPrice,
      steps,
    };
  }
}
