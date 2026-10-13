/**
 * ByteFlow shared constants — values copied from the original frontend_V0 pages.
 */

// All roles used across the original app (login, guards, permissions).
export const ROLES = [
  'Farmer',
  'Worker',
  'Supervisor',
  'Superuser',
  'Admin',
  'Admin3',
  'MasterAdmin',
  'TechnicalAdmin',
  'SupervisorVerificationAdmin',
  'OperationsAdmin',
];

// A supervisor counts as verified when status is VERIFIED or active
// (mirrors the api-client.js route guard + admin dashboards).
export const SUPERVISOR_VERIFIED_STATUSES = ['VERIFIED', 'active'];
export const isSupervisorVerified = (status) => SUPERVISOR_VERIFIED_STATUSES.includes(status);

// Max farmers per supervisor across all plans (find-supervisors).
export const SUPERVISOR_MAX_CAPACITY = 9;

// Farmer → Supervisor payment split (90% supervisor, 10% organization).
export const SUPERVISOR_SHARE = 0.9;
export const ORGANIZATION_SHARE = 0.1;

// Soil types (farm-details + plan-new-crop selects).
export const SOIL_TYPES = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Clay', 'Loamy', 'Peaty'];
export const SOIL_TYPES_WITH_LABELS = [
  { value: 'Alluvial', label: 'Alluvial' },
  { value: 'Black', label: 'Black (Regur)' },
  { value: 'Red', label: 'Red Soil' },
  { value: 'Laterite', label: 'Laterite' },
  { value: 'Sandy', label: 'Sandy' },
  { value: 'Clay', label: 'Clay' },
  { value: 'Loamy', label: 'Loamy' },
  { value: 'Peaty', label: 'Peaty' },
];

// Irrigation / water-supply options (farm-details + plan-new-crop selects).
export const IRRIGATION_TYPES = ['Drip', 'Sprinkler', 'Flood', 'Rain-fed'];
export const WATER_SUPPLY_OPTIONS = [
  'Canal',
  'Borewell',
  'Well',
  'Rain-fed',
  'Drip Irrigation',
  'Pond / Tank',
  'Other',
];

// Crop health statuses (farmer-dashboard).
export const CROP_HEALTH_STATUSES = ['good', 'fair', 'poor'];
export const DEFAULT_CROP_HEALTH = 85;

// Supervisor services fallback (shown when a supervisor lists no services).
export const DEFAULT_SUPERVISOR_SERVICES = [
  'Crop Planning',
  'Pest Management',
  'Irrigation Advisory',
  'Soil Testing Guidance',
];

// Upload limits (supervisor-verification).
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MAX_UPLOAD_LABEL = '15MB';
export const ALLOWED_DOC_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.doc', '.docx'];
export const ALLOWED_PHOTO_EXTENSIONS = ['.png', '.jpg', '.jpeg'];
export const DOC_ACCEPT = '.pdf,.png,.jpg,.jpeg,.doc,.docx';

// Crop timeline event types (supervisor-crop-timelines + crop-timeline-view).
export const TIMELINE_EVENT_TYPES = [
  'sowing',
  'irrigation',
  'fertilizing',
  'weeding',
  'pest-control',
  'harvesting',
];

// Suggested-timeline day offsets from sowing date (supervisor-crop-timelines buildSuggestedTimeline).
export const TIMELINE_SUGGESTED_OFFSETS = {
  firstIrrigation: 15,
  fertilizer1: 20,
  weeding: 30,
  secondIrrigation: 40,
  pestControl: 50,
  fertilizer2: 60,
  thirdIrrigation: 75,
  harvesting: 90,
};

export const SEASONS = ['Kharif', 'Rabi', 'Zaid'];

export default {
  ROLES,
  SUPERVISOR_VERIFIED_STATUSES,
  isSupervisorVerified,
  SUPERVISOR_MAX_CAPACITY,
  SUPERVISOR_SHARE,
  ORGANIZATION_SHARE,
  SOIL_TYPES,
  IRRIGATION_TYPES,
  WATER_SUPPLY_OPTIONS,
  CROP_HEALTH_STATUSES,
  DEFAULT_SUPERVISOR_SERVICES,
  MAX_UPLOAD_BYTES,
  ALLOWED_DOC_EXTENSIONS,
  ALLOWED_PHOTO_EXTENSIONS,
  TIMELINE_EVENT_TYPES,
  TIMELINE_SUGGESTED_OFFSETS,
};
