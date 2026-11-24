import { RatingEvaluationType } from "./entities/rating.enums";

export interface RatingParameterDefinition {
  key: string;
  label: string;
  /** Relative weight; all parameters default to 1 (a plain average). */
  weight: number;
}

export type RatingParameterMap = Record<
  RatingEvaluationType,
  RatingParameterDefinition[]
>;

const p = (key: string, label: string): RatingParameterDefinition => ({
  key,
  label,
  weight: 1,
});

/**
 * The canonical evaluation parameters. Admin configuration may override
 * labels/weights, but the keys are stable because submitted evaluations are
 * stored against them.
 */
export const DEFAULT_RATING_PARAMETERS: RatingParameterMap = {
  [RatingEvaluationType.FARMER_TO_SUPERVISOR]: [
    p("overallExperience", "Overall inspection experience"),
    p("behaviorProfessionalism", "Supervisor behavior and professionalism"),
    p("communicationSkills", "Communication skills"),
    p("technicalKnowledge", "Technical knowledge"),
    p("inspectionQuality", "Inspection quality"),
    p("punctuality", "Punctuality"),
    p("problemSolving", "Problem-solving ability"),
    p("recommendationQuality", "Quality of recommendations"),
    p("explanationClarity", "Clarity of explanations"),
    p("overallSatisfaction", "Overall satisfaction"),
  ],
  [RatingEvaluationType.SUPERVISOR_TO_FARMER]: [
    p("farmerBehavior", "Farmer's behavior"),
    p("cooperation", "Cooperation during inspection"),
    p("availabilityPunctuality", "Availability and punctuality"),
    p("willingnessToFollow", "Willingness to follow recommendations"),
    p("implementationOfPractices", "Implementation of suggested practices"),
    p("communicationResponsiveness", "Communication and responsiveness"),
    p("informationAccuracy", "Accuracy of information provided"),
    p("farmRecords", "Maintenance of farm records"),
    p("overallCooperation", "Overall cooperation"),
    p("overallAssessment", "Overall assessment"),
  ],
  [RatingEvaluationType.FARMER_TO_WORKER]: [
    p("workQuality", "Quality of work"),
    p("completionAccuracy", "Work completion accuracy"),
    p("punctuality", "Punctuality"),
    p("professionalBehavior", "Professional behavior"),
    p("communication", "Communication"),
    p("knowledgeSkills", "Knowledge and skills"),
    p("efficiency", "Efficiency"),
    p("followingInstructions", "Following instructions"),
    p("responsibility", "Responsibility"),
    p("overallSatisfaction", "Overall satisfaction"),
  ],
  [RatingEvaluationType.WORKER_TO_FARMER]: [
    p("farmerBehavior", "Farmer's behavior"),
    p("clarityInstructions", "Clarity of instructions"),
    p("timelyAvailability", "Timely availability"),
    p("cooperation", "Cooperation"),
    p("paymentReliability", "Payment reliability"),
    p("respectfulCommunication", "Respectful communication"),
    p("workingConditions", "Working conditions"),
    p("realisticExpectations", "Realistic expectations"),
    p("responsivenessIssues", "Responsiveness to issues"),
    p("overallExperience", "Overall working experience"),
  ],
};

export const RATING_PARAMETER_COUNT = 10;

/** Which role submits, and which role receives, each evaluation type. */
export const EVALUATION_TYPE_ROLES: Record<
  RatingEvaluationType,
  { evaluator: string; evaluated: string; target: "inspection" | "task" }
> = {
  [RatingEvaluationType.FARMER_TO_SUPERVISOR]: {
    evaluator: "Farmer",
    evaluated: "Supervisor",
    target: "inspection",
  },
  [RatingEvaluationType.SUPERVISOR_TO_FARMER]: {
    evaluator: "Supervisor",
    evaluated: "Farmer",
    target: "inspection",
  },
  [RatingEvaluationType.FARMER_TO_WORKER]: {
    evaluator: "Farmer",
    evaluated: "Worker",
    target: "task",
  },
  [RatingEvaluationType.WORKER_TO_FARMER]: {
    evaluator: "Worker",
    evaluated: "Farmer",
    target: "task",
  },
};
