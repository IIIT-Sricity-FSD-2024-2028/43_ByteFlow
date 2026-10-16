/**
 * Local fallback warnings for the Farmer Warnings & Alerts module.
 *
 * No backend endpoint currently feeds this module, so every date (created /
 * updated / history) and every relative date embedded in the description is
 * calculated from the current date each time the data is built. Nothing here
 * hardcodes a calendar year.
 */
import {
  dateFromNow,
  formatDayMonth,
  formatMonthDayYear,
  timestampFromNow,
} from './warningDates';

export function buildFallbackWarnings(now = new Date()) {
  const at = (days = 0, hours = 0) => dateFromNow(days, hours, now);
  const ts = (days = 0, hours = 0) => timestampFromNow(days, hours, now);

  const rainOn = formatDayMonth(at(1));
  const windOn = formatDayMonth(at(2));
  const harvestOn = formatMonthDayYear(at(3));
  const taskDueOn = formatMonthDayYear(at(2));

  return [
    {
      id: 1,
      title: 'Heavy Rain Expected',
      desc: `Expected rainfall: 45mm on ${rainOn}`,
      priority: 'high',
      category: 'Weather Alert',
      source: 'weather',
      status: 'active',
      location: 'Field A, Block 1',
      createdAt: ts(-1, -2),
      updatedAt: ts(-1, -2),
      history: [
        { action: 'Weather warning generated', user: 'System', date: ts(-1, -2) },
      ],
      actions: [
        'Secure loose farm equipment and materials',
        'Clear drainage systems',
        'Delay fertilizer application',
        'Inspect crop covers and protective structures',
        'Move livestock to higher ground',
        'Stock emergency supplies',
      ],
    },
    {
      id: 2,
      title: 'Strong Winds Expected',
      desc: `Wind speeds up to 65 km/h on ${windOn}`,
      priority: 'high',
      category: 'Weather Alert',
      source: 'weather',
      status: 'active',
      location: 'Field A, Block 1',
      createdAt: ts(-1, -1),
      updatedAt: ts(-1, -1),
      history: [
        { action: 'Weather warning generated', user: 'System', date: ts(-1, -1) },
      ],
      actions: [
        'Secure greenhouse structures',
        'Tie down loose tarps and covers',
        'Check tree branches near crops',
        'Prepare windbreaks',
        'Move lightweight equipment indoors',
      ],
    },
    {
      id: 3,
      title: 'Urea Stock Low',
      desc: 'Only 2 bags left (threshold: 5)',
      priority: 'medium',
      category: 'Resource Management',
      source: 'module',
      status: 'active',
      location: 'Storage Shed 1',
      createdAt: ts(-1, -6),
      updatedAt: ts(0, -1),
      history: [
        { action: 'Low stock detected', user: 'System', date: ts(-1, -6) },
        { action: 'Threshold updated', user: 'Farmer', date: ts(0, -1) },
      ],
      actions: [
        'Contact suppliers for Urea order',
        'Check alternative fertilizer availability',
        'Review application schedule',
        'Compare supplier prices',
        'Assess current crop nutrient needs',
      ],
    },
    {
      id: 4,
      title: 'Wheat Harvest Due Soon',
      desc: `Harvest in 3 days (${harvestOn})`,
      priority: 'medium',
      category: 'Crop Timeline',
      source: 'module',
      status: 'active',
      location: 'Field B',
      createdAt: ts(-2, 0),
      updatedAt: ts(-1, -1),
      history: [
        { action: 'Harvest date approaching', user: 'System', date: ts(-2, 0) },
      ],
      actions: [
        'Prepare harvesting equipment',
        'Arrange labor for harvest',
        'Check weather forecast',
        'Prepare storage facilities',
        'Coordinate with buyers',
      ],
    },
    {
      id: 5,
      title: 'Task Due Soon: Irrigation',
      desc: `Due in 2 days (${taskDueOn})`,
      priority: 'medium',
      category: 'Worker Management',
      source: 'module',
      status: 'active',
      location: 'Field C',
      createdAt: ts(-1, -4),
      updatedAt: ts(-1, -4),
      history: [
        { action: 'Task created', user: 'Farmer', date: ts(-1, -4) },
      ],
      actions: [
        'Check irrigation system status',
        'Assign worker to irrigation duty',
        'Verify water source availability',
        'Monitor soil moisture levels',
      ],
    },
    {
      id: 6,
      title: 'DAP Fertilizer Out of Stock',
      desc: 'Quantity: 0 kg',
      priority: 'high',
      category: 'Resource Management',
      source: 'module',
      status: 'active',
      location: 'Storage Shed 2',
      createdAt: ts(-1, 2),
      updatedAt: ts(0, -2),
      history: [
        { action: 'Stock depleted', user: 'System', date: ts(-1, 2) },
        { action: 'Reorder requested', user: 'Farmer', date: ts(0, -2) },
      ],
      actions: [
        'Contact suppliers for DAP order',
        'Check alternative fertilizer availability',
        'Review application schedule',
        'Assess current crop nutrient needs',
        'Compare supplier prices',
      ],
    },
    {
      id: 7,
      title: 'Worker Attendance Pending',
      desc: '3 worker(s) with pending check-in/check-out today',
      priority: 'medium',
      category: 'Attendance',
      source: 'module',
      status: 'active',
      location: 'Main Farm',
      createdAt: ts(-1, -5),
      updatedAt: ts(-1, -5),
      history: [
        { action: 'Attendance check triggered', user: 'System', date: ts(-1, -5) },
      ],
      actions: [
        'Contact pending workers',
        'Verify attendance records',
        'Follow up with supervisors',
      ],
    },
    {
      id: 8,
      title: 'Leave Requests Awaiting Approval',
      desc: '2 leave request(s) pending',
      priority: 'low',
      category: 'Leave Management',
      source: 'module',
      status: 'active',
      location: 'Farm Office',
      createdAt: ts(-1, -2),
      updatedAt: ts(-1, -2),
      history: [
        { action: 'Leave requests submitted', user: 'Workers', date: ts(-1, -2) },
      ],
      actions: [
        'Review leave requests',
        'Check staffing requirements',
        'Approve or reject requests',
        'Notify workers of decision',
      ],
    },
    {
      id: 9,
      title: 'Pending Inspection Requests',
      desc: '1 inspection request(s) awaiting response',
      priority: 'medium',
      category: 'Inspections',
      source: 'module',
      status: 'active',
      location: 'Field D',
      createdAt: ts(-1, -3),
      updatedAt: ts(0, -1),
      history: [
        { action: 'Inspection requested', user: 'Farmer', date: ts(-1, -3) },
        { action: 'Supervisor notified', user: 'System', date: ts(0, -1) },
      ],
      actions: [
        'Contact supervisor for update',
        'Prepare field for inspection',
        'Review previous inspection notes',
      ],
    },
  ];
}
