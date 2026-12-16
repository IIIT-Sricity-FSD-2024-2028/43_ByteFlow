// The three fixed FarmOps plans (original system-plans.ts, prices per the decision register).
export const PLANS = [
  {
    code: 'standard', title: 'Standard', months: 3, price: 2500, visitsPerMonth: 1,
    frequency: 'Weekly advice and 1 farm visit a month',
    description: 'Essential crop supervision: monthly crop monitoring, pest identification and fertilizer guidance for small to medium farms.',
    services: ['Weekly farming advice', 'Crop health monitoring', 'Fertilizer recommendations', 'Pest and disease guidance', '1 on-site farm visit a month'],
    targetCrops: ['Wheat', 'Rice', 'Maize', 'Cotton'],
    limitations: 'Suitable for farms up to 10 acres.',
  },
  {
    code: 'advanced', title: 'Advanced', months: 4, price: 4000, visitsPerMonth: 2,
    frequency: 'Weekly check-ins and 2 farm visits a month',
    description: 'Agronomic advice focused on soil nutrient analysis, precision farming, integrated pest management and crop rotation.',
    services: ['Soil nutrient analysis', 'Precision irrigation', 'Integrated pest management', 'Monthly progress reports', 'Bi-weekly farm visits'],
    targetCrops: ['Sugarcane', 'Mustard', 'Potato', 'Vegetables'],
    limitations: 'Available within the standard service region only.',
  },
  {
    code: 'premium', title: 'Premium', months: 6, price: 5500, visitsPerMonth: 2,
    frequency: 'Bi-weekly visits and daily messaging support',
    description: 'End-to-end supervision including soil health restoration, irrigation planning, yield maximisation and priority support.',
    services: ['Bi-weekly farm visits', 'Organic certification guidance', 'Custom drip irrigation plan', 'Yield maximisation strategy', 'Priority chat support'],
    targetCrops: ['Vegetables', 'Fruits', 'Organic wheat', 'Pulses'],
    limitations: 'Suitable for farms up to 25 acres.',
  },
];
export const PLAN_CODES = PLANS.map((p) => p.code);
export const SEATS_PER_PLAN = 3;
export const REQUEST_TTL_DAYS = 7;
// FarmOps keeps 10% of each subscription; the supervisor's share is the rest.
export const PLATFORM_SHARE = 0.1;
// One definition for every screen: the supervisor's share of fees paid minus refunds.
export const supervisorShare = (net: number) => Math.round(net * (1 - PLATFORM_SHARE) * 100) / 100;
