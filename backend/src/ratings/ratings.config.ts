import { DEFAULT_RATING_PARAMETERS, RatingParameterMap } from "./rating-parameters";

export interface RatingNotificationTemplates {
  warning: Record<string, string>;
  severe: Record<string, string>;
}

export interface RatingConfigValues {
  initialRating: number;
  minRating: number;
  maxRating: number;
  warningThreshold: number;
  severeThreshold: number;
  supervisorPenaltyAmount: number;
  farmerPenaltyAmount: number;
  workerPenaltyAmount: number;
  penaltyEnabled: boolean;
  /** EWMA smoothing factor: 0 < recentWeight <= 1. Higher = recent evaluations matter more. */
  recentWeight: number;
  notificationTemplates: RatingNotificationTemplates;
  parameterDefinitions: RatingParameterMap;
}

export const DEFAULT_RATING_CONFIG: RatingConfigValues = {
  initialRating: 1000,
  minRating: 0,
  maxRating: 2000,
  warningThreshold: 800,
  severeThreshold: 750,
  supervisorPenaltyAmount: 500,
  farmerPenaltyAmount: 300,
  workerPenaltyAmount: 200,
  penaltyEnabled: true,
  recentWeight: 0.15,
  notificationTemplates: {
    warning: {
      Supervisor:
        "Your performance rating has fallen below {{threshold}}. Please improve your inspection quality, professionalism, and service standards. Further declines may result in a payment deduction, subject to the applicable policy.",
      Farmer:
        "Your cooperation rating has fallen below {{threshold}}. Please improve your cooperation, communication, and adherence to recommendations. Further declines may result in additional charges, subject to the applicable policy.",
      Worker:
        "Your work rating has fallen below {{threshold}}. Please improve your work quality, punctuality, and professionalism. Further declines may result in a payment deduction, subject to the applicable policy.",
    },
    severe: {
      Supervisor:
        "Your rating has fallen below {{threshold}}. A penalty of ₹{{amount}} has been assessed according to the applicable performance policy.",
      Farmer:
        "Your rating has fallen below {{threshold}}. An additional charge of ₹{{amount}} has been assessed according to the applicable cooperation policy.",
      Worker:
        "Your rating has fallen below {{threshold}}. A penalty of ₹{{amount}} has been assessed according to the applicable performance policy.",
    },
  },
  parameterDefinitions: DEFAULT_RATING_PARAMETERS,
};

/** Penalty amount configured for a role. */
export function penaltyAmountForRole(
  config: RatingConfigValues,
  role: string,
): number {
  if (role === "Supervisor") return Number(config.supervisorPenaltyAmount) || 0;
  if (role === "Farmer") return Number(config.farmerPenaltyAmount) || 0;
  if (role === "Worker") return Number(config.workerPenaltyAmount) || 0;
  return 0;
}

export function renderTemplate(
  template: string | undefined,
  vars: Record<string, string | number>,
): string {
  if (!template) return "";
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, key) =>
    vars[key] !== undefined ? String(vars[key]) : "",
  );
}
