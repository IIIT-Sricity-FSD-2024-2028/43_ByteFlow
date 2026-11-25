export const STATUS_LABEL = {
  draft: 'Draft',
  pending_supervisor: 'Pending Supervisor Approval',
  changes_requested: 'Changes Requested from Farmer',
  pending_farmer: 'Pending Farmer Acceptance',
  revision_requested: 'Revision Requested',
  cancellation_requested: 'Cancellation Requested',
  active: 'Active',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUS_TONE = {
  draft: 'muted',
  pending_supervisor: 'info',
  changes_requested: 'warn',
  pending_farmer: 'info',
  revision_requested: 'warn',
  cancellation_requested: 'warn',
  active: 'good',
  completed: 'good',
  cancelled: 'muted',
};

export const EVENT_LABEL = {
  created: 'Plan created',
  edited: 'Farmer edited the plan',
  submitted: 'Submitted to supervisor',
  resubmitted: 'Resubmitted to supervisor',
  changes_requested: 'Supervisor requested changes',
  approved: 'Supervisor approved and sent the timeline',
  edited_and_sent: 'Supervisor edited and sent the timeline',
  revision_requested: 'Farmer requested timeline changes',
  withdrawn: 'Farmer withdrew the plan',
  modification_declined: 'Supervisor declined the modification request',
  cancellation_requested: 'Farmer requested cancellation',
  cancellation_approved: 'Supervisor approved cancellation',
  cancellation_declined: 'Supervisor declined cancellation',
  accepted: 'Farmer accepted the timeline',
  completed: 'Crop cycle completed',
  cancelled: 'Plan cancelled',
};

export const VERSION_KIND = {
  generated: 'Generated',
  supervisor_edit: 'Supervisor edit',
  supervisor_approved: 'Supervisor approved',
};

export const AREA_UNITS = ['Acres', 'Hectares', 'Gunta', 'Cents', 'Bigha'];

export const money = (n) => (n === null || n === undefined || n === '' ? '—' : `₹${Number(n).toLocaleString('en-IN')}`);

// Icon tile for a crop, matched on the crop's id or name (the 50-crop calendar).
const CROP_ICONS = [
  [/rice|paddy|wheat|barley|oats|millet|bajra|ragi|jowar|sorghum/, '🌾'],
  [/maize|corn/, '🌽'],
  [/groundnut|peanut/, '🥜'],
  [/gram|pea|bean|lentil|chickpea|cowpea|soybean|moth/, '🫘'],
  [/sunflower/, '🌻'],
  [/mustard|safflower|niger|sesame|linseed|castor/, '🌼'],
  [/cotton|jute|tobacco/, '🌿'],
  [/sugarcane/, '🎋'],
  [/potato/, '🥔'],
  [/onion/, '🧅'],
  [/tomato/, '🍅'],
  [/brinjal|eggplant/, '🍆'],
  [/cabbage|cauliflower/, '🥬'],
  [/carrot|radish/, '🥕'],
  [/cucumber|gourd|okra/, '🥒'],
  [/watermelon/, '🍉'],
  [/muskmelon|melon/, '🍈'],
  [/pumpkin/, '🎃'],
  [/chilli|chili/, '🌶️'],
  [/turmeric/, '🫚'],
];

export function cropIcon(idOrName) {
  const key = String(idOrName || '').toLowerCase();
  return CROP_ICONS.find(([pattern]) => pattern.test(key))?.[1] || '🌱';
}
