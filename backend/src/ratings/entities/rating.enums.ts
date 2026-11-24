export enum RatingEvaluationType {
  FARMER_TO_SUPERVISOR = "farmer_to_supervisor",
  SUPERVISOR_TO_FARMER = "supervisor_to_farmer",
  FARMER_TO_WORKER = "farmer_to_worker",
  WORKER_TO_FARMER = "worker_to_farmer",
}

export enum EvaluationStatus {
  SUBMITTED = "submitted",
  VOIDED = "voided",
}

export enum PenaltyStatus {
  ASSESSED = "assessed",
  UNDER_REVIEW = "under_review",
  WAIVED = "waived",
  RESOLVED = "resolved",
}

export enum PenaltyPaymentStatus {
  UNPAID = "unpaid",
  PENDING = "pending",
  PAID = "paid",
  WAIVED = "waived",
}

/** Default starting rating for Farmer, Supervisor and Worker profiles. */
export const DEFAULT_INITIAL_RATING = 1000;
