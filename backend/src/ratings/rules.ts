// The original FarmOps rating rules: ten questions scored 1 to 10 move a 0–2000 score by a weighted
// step; falling under a threshold warns, and under a lower one records a penalty for review.
export type RatingType = 'farmer_to_supervisor' | 'supervisor_to_farmer' | 'farmer_to_worker' | 'worker_to_farmer';

export const TYPES: Record<RatingType, { evaluator: string; evaluated: string; target: 'task' | 'visit' }> = {
  farmer_to_supervisor: { evaluator: 'Farmer', evaluated: 'Supervisor', target: 'visit' },
  supervisor_to_farmer: { evaluator: 'Supervisor', evaluated: 'Farmer', target: 'visit' },
  farmer_to_worker: { evaluator: 'Farmer', evaluated: 'Worker', target: 'task' },
  worker_to_farmer: { evaluator: 'Worker', evaluated: 'Farmer', target: 'task' },
};

export const PARAMETERS: Record<RatingType, [string, string][]> = {
  farmer_to_supervisor: [
    ['overallExperience', 'Overall inspection experience'],
    ['behaviorProfessionalism', 'Supervisor behavior and professionalism'],
    ['communicationSkills', 'Communication skills'],
    ['technicalKnowledge', 'Technical knowledge'],
    ['inspectionQuality', 'Inspection quality'],
    ['punctuality', 'Punctuality'],
    ['problemSolving', 'Problem-solving ability'],
    ['recommendationQuality', 'Quality of recommendations'],
    ['explanationClarity', 'Clarity of explanations'],
    ['overallSatisfaction', 'Overall satisfaction'],
  ],
  supervisor_to_farmer: [
    ['farmerBehavior', "Farmer's behavior"],
    ['cooperation', 'Cooperation during inspection'],
    ['availabilityPunctuality', 'Availability and punctuality'],
    ['willingnessToFollow', 'Willingness to follow recommendations'],
    ['implementationOfPractices', 'Implementation of suggested practices'],
    ['communicationResponsiveness', 'Communication and responsiveness'],
    ['informationAccuracy', 'Accuracy of information provided'],
    ['farmRecords', 'Maintenance of farm records'],
    ['overallCooperation', 'Overall cooperation'],
    ['overallAssessment', 'Overall assessment'],
  ],
  farmer_to_worker: [
    ['workQuality', 'Quality of work'],
    ['completionAccuracy', 'Work completion accuracy'],
    ['punctuality', 'Punctuality'],
    ['professionalBehavior', 'Professional behavior'],
    ['communication', 'Communication'],
    ['knowledgeSkills', 'Knowledge and skills'],
    ['efficiency', 'Efficiency'],
    ['followingInstructions', 'Following instructions'],
    ['responsibility', 'Responsibility'],
    ['overallSatisfaction', 'Overall satisfaction'],
  ],
  worker_to_farmer: [
    ['farmerBehavior', "Farmer's behavior"],
    ['clarityInstructions', 'Clarity of instructions'],
    ['timelyAvailability', 'Timely availability'],
    ['cooperation', 'Cooperation'],
    ['paymentReliability', 'Payment reliability'],
    ['respectfulCommunication', 'Respectful communication'],
    ['workingConditions', 'Working conditions'],
    ['realisticExpectations', 'Realistic expectations'],
    ['responsivenessIssues', 'Responsiveness to issues'],
    ['overallExperience', 'Overall working experience'],
  ],
};

export interface RatingConfig {
  initialRating: number; minRating: number; maxRating: number; warningThreshold: number; severeThreshold: number;
  supervisorPenaltyAmount: number; farmerPenaltyAmount: number; workerPenaltyAmount: number; penaltyEnabled: boolean; recentWeight: number;
}
export const DEFAULT_CONFIG: RatingConfig = {
  initialRating: 1000, minRating: 0, maxRating: 2000, warningThreshold: 800, severeThreshold: 750,
  supervisorPenaltyAmount: 500, farmerPenaltyAmount: 300, workerPenaltyAmount: 200, penaltyEnabled: true, recentWeight: 0.15,
};

const round = (v: number) => Math.round(v * 100) / 100;

export function nextRating(previous: number, average: number, c: RatingConfig) {
  const target = c.minRating + (average / 10) * (c.maxRating - c.minRating);
  return round(Math.min(c.maxRating, Math.max(c.minRating, previous + c.recentWeight * (target - previous))));
}
export const penaltyFor = (role: string, c: RatingConfig) =>
  role === 'Supervisor' ? c.supervisorPenaltyAmount : role === 'Farmer' ? c.farmerPenaltyAmount : c.workerPenaltyAmount;
