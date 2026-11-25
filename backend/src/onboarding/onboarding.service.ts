import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { PlansService } from "../plans/plans.service";
import { FarmLocationService } from "../farm-weather/farm-location.service";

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
  /** A confirmed farm coordinate pair exists — the discovery precondition. */
  farmLocationConfirmed: boolean;
  /** Coordinates of the confirmed farm, when there is one. */
  farmLocation: { latitude: number; longitude: number } | null;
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
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
    private readonly plansService: PlansService,
    private readonly farmLocations: FarmLocationService,
  ) {}

  /**
   * The gate is database-derived:
   *   - an accepted supervisor allocation must exist, AND
   *   - the associated demo payment must be marked Paid.
   */
  async isFarmerLocked(farmerId: number): Promise<boolean> {
    const onboarding = await this.getFarmerOnboarding(farmerId);
    return onboarding.locked;
  }

  async getFarmerLockInfo(farmerId: number): Promise<{
    locked: boolean;
    state: FarmerOnboarding["state"];
    message: string;
  }> {
    const onboarding = await this.getFarmerOnboarding(farmerId);
    return {
      locked: onboarding.locked,
      state: onboarding.state,
      message: onboarding.message,
    };
  }

  async getFarmerOnboarding(farmerId: number): Promise<FarmerOnboarding> {
    return this.computeOnboarding(farmerId);
  }

  private async computeOnboarding(
    farmerId: number,
  ): Promise<FarmerOnboarding> {
    const user = await this.users.findOne({ where: { id: farmerId } });
    const profileCompleted = !!user?.farmerProfileCompleted;
    const farmLocation = await this.farmLocations
      .getCoordinates(farmerId)
      .catch(() => null);
    const farmLocationConfirmed = farmLocation !== null;

    const supervisions = await this.supervisions.find({
      where: { farmerId },
      order: { createdAt: "DESC" },
    });

    const hasRequestedSupervisor = supervisions.some(
      (s) => s.status === "pending" || s.status === "accepted",
    );
    const accepted = supervisions.find((s) => s.status === "accepted");
    const allocationAccepted = !!accepted;
    const paymentStatus: "paid" | "unpaid" =
      user?.paymentStatus === "paid" ? "paid" : "unpaid";
    const locked = !(allocationAccepted && paymentStatus === "paid");

    let state: FarmerOnboarding["state"] = "unlocked";
    let message = "";
    // Onboarding order: the farm position comes first, because the 15 km
    // supervisor search is measured from it. A farmer who has not confirmed a
    // position is sent to location onboarding even if they previously chose a
    // supervisor under the old plan-page flow.
    const needsFarmLocation = !farmLocationConfirmed || !profileCompleted;
    if (needsFarmLocation && !allocationAccepted) {
      state = "profile_incomplete";
      message = farmLocationConfirmed
        ? "Add your farm details to continue."
        : "Set your farm location so supervisors within 15 km can be matched to you.";
    } else if (!hasRequestedSupervisor) {
      state = "no_supervisor";
      message = "Choose a supervisor near your farm to access this feature.";
    } else if (!allocationAccepted) {
      state = "request_pending";
      message = "Your supervisor request is pending approval.";
    } else if (paymentStatus !== "paid") {
      state = "payment_pending";
      message =
        "Your supervisor has accepted your request. Please complete the payment to unlock FarmOps features.";
    }

    const supervisorName =
      accepted?.supervisorName || (user as any)?.assignedSupervisorName || null;
    const planTitle = accepted?.planSnapshot?.title || null;
    const planPrice =
      accepted != null
        ? Number(accepted.totalPrice || accepted.planSnapshot?.price || 0)
        : null;

    const steps: OnboardingStep[] = [
      {
        key: "profile",
        label: "Add Your Farm Location",
        completed: profileCompleted && farmLocationConfirmed,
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
      farmLocationConfirmed,
      farmLocation: farmLocation
        ? { latitude: farmLocation.latitude, longitude: farmLocation.longitude }
        : null,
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
