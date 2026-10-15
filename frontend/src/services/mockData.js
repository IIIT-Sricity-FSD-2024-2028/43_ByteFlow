/**
 * ByteFlow offline mock data layer.
 *
 * The frontend is self-contained: when no backend is present (e.g. a standalone
 * demo run `npm run dev` without the API server), this module stands in for every
 * endpoint. It keeps the exact response shapes the React pages expect, so all
 * pages render with realistic seed data and mutations stay consistent in-memory.
 */

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

const users = [
  { id: 1, name: 'Ramesh Kumar', email: 'ramesh@demo.local', role: 'Worker', status: 'active', phone: '9876543210', assignedFarmerId: 101 },
  { id: 2, name: 'Sita Devi', email: 'sita@demo.local', role: 'Farmer', status: 'active', phone: '9876543220', farmerProfileCompleted: true, farmerId: 100 },
  { id: 3, name: 'Mahesh Patel', email: 'mahesh@demo.local', role: 'Supervisor', status: 'active', phone: '9876543230' },
  { id: 4, name: 'Priya Admin', email: 'priya@demo.local', role: 'Admin', status: 'active', phone: '9876543240' },
  { id: 5, name: 'Gopal Verma', email: 'gopal@demo.local', role: 'Worker', status: 'active', phone: '9876543250', assignedFarmerId: 101 },
  { id: 6, name: 'Kavita Sharma', email: 'kavita@demo.local', role: 'Farmer', status: 'inactive', phone: '9876543260' },
];

const farmers = [
  {
    id: 100,
    name: 'Sita Devi',
    email: 'sita@demo.local',
    phone: '9876543220',
    farmerId: 100,
    farmerProfileCompleted: true,
    address: 'Green Valley, Punjab',
    farmName: 'Green Valley Farm',
    farmSize: 12,
    crops: ['Wheat', 'Corn'],
  },
];

const crops = [
  { id: 1, name: 'Wheat', field: 'North Field', season: 'Rabi', health: 'Good', status: 'growing', timelineStatus: 'requested', sowingDate: '2025-10-01', farmerId: 100 },
  { id: 2, name: 'Corn', field: 'South Field', season: 'Kharif', health: 'Needs water', status: 'growing', timelineStatus: 'confirmed', sowingDate: '2025-06-15', farmerId: 100 },
  { id: 3, name: 'Rice', field: 'East Field', season: 'Kharif', health: 'Good', status: 'harvested', timelineStatus: 'confirmed', sowingDate: '2025-06-10', farmerId: 100 },
];

const tasks = [
  {
    id: 201,
    title: 'Apply fertilizer to North Field',
    description: 'Apply 50kg Urea to the wheat crop in North Field. Spray early morning.',
    status: 'in-progress',
    priority: 'high',
    location: 'North Field',
    distance: '300m',
    deadlineTime: 'Due today 5:00 PM',
    deadline: '2025-10-12T17:00:00',
    currentWorkers: 2,
    totalWorkers: 3,
    assignedWorkerId: 1,
    createdBy: 3,
  },
  {
    id: 202,
    title: 'Harvest corn in South Field',
    description: 'Harvest mature corn plants and transport to storage shed.',
    status: 'pending',
    priority: 'medium',
    location: 'South Field',
    distance: '450m',
    deadlineTime: 'Due today 4:30 PM',
    deadline: '2025-10-12T16:30:00',
    currentWorkers: 1,
    totalWorkers: 2,
    assignedWorkerId: 1,
    createdBy: 2,
  },
  {
    id: 203,
    title: 'Repair irrigation pipe leak',
    description: 'Fix the drip line leak near plot 7.',
    status: 'completed',
    priority: 'high',
    location: 'Plot 7',
    distance: '150m',
    deadlineTime: 'Completed',
    deadline: '2025-10-10T17:00:00',
    currentWorkers: 1,
    totalWorkers: 1,
    assignedWorkerId: 1,
    createdBy: 2,
  },
  {
    id: 204,
    title: 'Weed East Field',
    description: 'Manual weeding of rice saplings.',
    status: 'pending',
    priority: 'low',
    location: 'East Field',
    distance: '600m',
    deadlineTime: 'Tomorrow 6:00 AM',
    deadline: '2025-10-13T06:00:00',
    currentWorkers: 0,
    totalWorkers: 2,
    assignedWorkerId: 1,
    createdBy: 2,
  },
  {
    id: 205,
    title: 'Check soil moisture levels',
    description: 'Take moisture readings at 5 points and report.',
    status: 'in-progress',
    priority: 'medium',
    location: 'West Field',
    distance: '200m',
    deadlineTime: 'Due today 3:00 PM',
    deadline: '2025-10-12T15:00:00',
    currentWorkers: 1,
    totalWorkers: 1,
    assignedWorkerId: 5,
    createdBy: 2,
  },
  {
    id: 301,
    title: 'Farm Inspection',
    description: 'Farmer: Sita Devi | Farm: Green Valley Farm | Inspection Date: 2025-10-10',
    status: 'pending',
    priority: 'high',
    deadline: '2025-10-12T17:00:00',
    deadlineTime: 'Due today 5:00 PM',
    createdBy: 3,
  },
  {
    id: 302,
    title: 'Follow up on soil test',
    description: 'Soil testing overdue - follow up with lab.',
    status: 'in-progress',
    priority: 'medium',
    deadline: '2025-10-12T17:00:00',
    deadlineTime: 'Due today 5:00 PM',
    createdBy: 3,
  },
];

const issues = [
  { id: 1, title: 'Irrigation system failure', category: 'Irrigation', priority: 'high', status: 'open', description: 'The main drip line in North Field has burst.', location: 'North Field, Plot 7', reporterName: 'Sita Devi', reporterRole: 'Farmer', reporterId: 100, reporter: { name: 'Sita Devi', role: 'Farmer', email: 'sita@demo.local', phone: '9876543220' }, createdAt: '2025-10-09T10:30:00', resolutionNotes: '' },
  { id: 2, title: 'Pest outbreak in corn', category: 'Pest Control', priority: 'high', status: 'in-progress', description: 'Corn crop shows signs of fall armyworm.', location: 'South Field', reporterName: 'Ramesh Kumar', reporterRole: 'Worker', reporterId: 1, reporter: { name: 'Ramesh Kumar', role: 'Worker', email: 'ramesh@demo.local', phone: '9876543210' }, assigneeName: 'Mahesh Patel', assigneeId: 3, assignee: { name: 'Mahesh Patel', role: 'Supervisor' }, createdAt: '2025-10-08T09:00:00', resolutionNotes: '' },
  { id: 3, title: 'Fertilizer delivery delayed', category: 'Supply', priority: 'medium', status: 'open', description: 'Urea shipment for North Field still not delivered.', location: 'Store', reporterName: 'Sita Devi', reporterRole: 'Farmer', reporterId: 100, reporter: { name: 'Sita Devi', role: 'Farmer' }, createdAt: '2025-10-10T11:00:00', resolutionNotes: '' },
  { id: 4, title: 'Tractor engine trouble', category: 'Equipment', priority: 'low', status: 'resolved', description: 'Tractor 3 won\'t start. Likely battery issue.', location: 'Equipment Shed', reporterName: 'Gopal Verma', reporterRole: 'Worker', reporterId: 5, reporter: { name: 'Gopal Verma', role: 'Worker' }, assigneeName: 'Ramesh Kumar', assigneeId: 1, createdAt: '2025-09-28T08:00:00', resolutionNotes: 'Replaced battery; tractor running.' },
  { id: 5, title: 'Seed quality concern', category: 'Supply', priority: 'medium', status: 'open', description: 'Wheat seed lot looks damaged.', location: 'Seed Storage', reporterName: 'Kavita Sharma', reporterRole: 'Farmer', reporterId: 6, reporter: { name: 'Kavita Sharma', role: 'Farmer' }, createdAt: '2025-10-11T14:20:00', resolutionNotes: '' },
  { id: 6, title: 'Drainage blocking after rain', category: 'Infrastructure', priority: 'high', status: 'closed', description: 'Waterlogging near East Field drain.', location: 'East Field', reporterName: 'Sita Devi', reporterRole: 'Farmer', reporterId: 100, reporter: { name: 'Sita Devi', role: 'Farmer' }, assigneeName: 'Gopal Verma', assigneeId: 5, createdAt: '2025-09-20T09:00:00', resolutionNotes: 'Cleared drain and verified flow.' },
  { id: 7, title: 'Pesticide stock low', category: 'Pest Control', priority: 'medium', status: 'in-progress', description: 'Need refill on neem oil.', location: 'Store', reporterName: 'Ramesh Kumar', reporterRole: 'Worker', reporterId: 1, reporter: { name: 'Ramesh Kumar', role: 'Worker' }, assigneeName: 'Mahesh Patel', assigneeId: 3, createdAt: '2025-10-10T12:00:00', resolutionNotes: '' },
];

const pendingApprovals = [
  { id: 8, name: 'Anil Farmer', email: 'anil@demo.local', role: 'Farmer', phone: '9876543270', registeredAt: '2025-10-11T10:00:00' },
  { id: 9, name: 'Babita Worker', email: 'babita@demo.local', role: 'Worker', phone: '9876543280', registeredAt: '2025-10-11T14:00:00' },
  { id: 10, name: 'Chandra Supervisor', email: 'chandra@demo.local', role: 'Supervisor', phone: '9876543290', registeredAt: '2025-10-12T08:30:00' },
];

const pendingSupervisors = [
  {
    userId: 11,
    user: { name: 'Dhanraj Supervisor', email: 'dhanraj@demo.local', phone: '9876543300' },
    education: 'B.Sc. Agriculture',
    experience: '8 years',
    certifications: ['Integrated Pest Management', 'Soil Health Management'],
    documentsSubmitted: ['ID Proof', 'Experience Certificate'],
    registeredAt: '2025-10-09T11:00:00',
  },
  {
    userId: 12,
    user: { name: 'Esha Supervisor', email: 'esha@demo.local', phone: '9876543310' },
    education: 'M.Sc. Horticulture',
    experience: '5 years',
    certifications: ['Drip Irrigation'],
    documentsSubmitted: ['ID Proof'],
    registeredAt: '2025-10-10T13:00:00',
  },
];

const wages = [
  { id: 1, userId: 1, month: 'Oct 2025', status: 'paid', paymentStatus: 'paid', totalAmount: 36000, amount: 36000, dailyRate: 450, daysWorked: 24, workingDays: 24, createdAt: '2025-10-31T10:00:00', paymentDate: '2025-10-31' },
  { id: 2, userId: 1, month: 'Sep 2025', status: 'paid', paymentStatus: 'paid', totalAmount: 34000, amount: 34000, dailyRate: 450, daysWorked: 22, workingDays: 22, createdAt: '2025-09-30T10:00:00', paymentDate: '2025-09-30' },
  { id: 3, userId: 1, month: 'Aug 2025', status: 'pending', paymentStatus: 'pending', totalAmount: 32000, amount: 32000, dailyRate: 450, daysWorked: 20, workingDays: 20, createdAt: '2025-08-31T10:00:00', paymentDate: null },
  { id: 4, userId: 1, month: 'Jul 2025', status: 'paid', paymentStatus: 'paid', totalAmount: 30000, amount: 30000, dailyRate: 450, daysWorked: 20, workingDays: 20, createdAt: '2025-07-31T10:00:00', paymentDate: '2025-07-31' },
];

const financeSummary = {
  data: {
    revenue: 210000,
    subscriptions: 160000,
    productSales: 50000,
    netIncome: 142000,
    expenses: {
      payroll: 80000,
      seedFertilizer: 25000,
      equipment: 10000,
      transport: 8000,
      total: 123000,
    },
  },
};

const farmersOverview = {
  supervisorId: 3,
  totalFarmers: 3,
  activeCrops: 2,
  pendingInspections: 1,
  completedThisMonth: 3,
  farmers: [
    { id: 101, name: 'Green Valley Farm', ownerName: 'Sita Devi', status: 'active', lastInspection: '2025-09-20', fieldSize: 12 },
    { id: 102, name: 'Sunrise Farm', ownerName: 'Ramesh Kumar', status: 'needs-inspection', lastInspection: null, fieldSize: 8 },
    { id: 103, name: 'Riverbend Acres', ownerName: 'Mohan Lal', status: 'active', lastInspection: null, fieldSize: 15 },
  ],
};

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

const ROLE_IDS = { Worker: 1, Supervisor: 2, Farmer: 100, Admin: 4 };

function titleCase(text) {
  const t = String(text).trim();
  if (!t) return 'Demo User';
  return (t.includes(' ') ? t : t.charAt(0).toUpperCase() + t.slice(1).toLowerCase())
    .replace(/[^\w\s]/g, '')
    .trim();
}

// Demo accounts listed on the login pages map to the REAL seeded user ids/roles
// so a mock-login session is interchangeable with a real one against the running
// backend (previously fake ids like Farmer=100 fell through to 401s and the
// global handler bounced the user back to /login).
const SEEDED_DEMO_ACCOUNTS = {
  '9876543215': { id: 7, role: 'Worker', name: 'Worker' },
  'farmer@farmops.com': { id: 6, role: 'Farmer', name: 'Farmer John' },
  'supervisor@farmops.com': { id: 9, role: 'Supervisor', name: 'Supervisor' },
  'superadmin@farmops.com': { id: 1, role: 'Superuser', name: 'Super Admin' },
  'opsadmin@farmops.com': { id: 2, role: 'OperationsAdmin', name: 'Operations Admin' },
  'techadmin@farmops.com': { id: 4, role: 'TechnicalAdmin', name: 'Tech Admin' },
  'verifyadmin@farmops.com': { id: 3, role: 'SupervisorVerificationAdmin', name: 'Verification Admin' },
  'master@farmops.com': { id: 5, role: 'MasterAdmin', name: 'Master Admin' },
};

/** Build a deterministic demo user for a given role + identifier. */
export function buildMockUser(role, identifier = 'demo') {
  const text = String(identifier || 'demo').trim();
  const seeded = SEEDED_DEMO_ACCOUNTS[text.toLowerCase()];
  if (seeded) {
    return {
      id: seeded.id,
      name: seeded.name,
      email: text.includes('@') ? text : `${text.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}@byteflow.local`,
      role: seeded.role,
      status: 'active',
      phone: '98765432' + String(Math.abs(hashCode(text)) % 10000).padStart(4, '0'),
      farmerProfileCompleted: true,
      assignedFarmerId: seeded.role === 'Worker' ? 6 : undefined,
      workingHours: 40,
    };
  }
  const isEmail = text.includes('@');
  const local = isEmail ? text.split('@')[0] : text;
  const name = titleCase(local) || `${titleCase(role)} User`;
  const email = isEmail ? text : `${local.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || role.toLowerCase()}@byteflow.local`;

  let status = 'active';
  if (role === 'Supervisor' || role === 'Admin') status = 'active';
  if (role === 'Farmer') status = 'active';
  if (role === 'Worker') status = 'active';

  return {
    id: ROLE_IDS[role] != null ? ROLE_IDS[role] : (role === 'Worker' ? 1 : 4),
    name,
    email,
    role,
    status,
    phone: '98765432' + String(Math.abs(hashCode(identifier)) % 10000).padStart(4, '0'),
    farmerProfileCompleted: true,
    assignedFarmerId: role === 'Worker' ? 101 : undefined,
    workingHours: 40,
  };
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return h;
}

/** Keyword-based role guess for the unified login page. */
export function demoRoleForIdentifier(identifier = '') {
  const t = String(identifier || '').toLowerCase();
  if (/farmer|farm/.test(t)) return 'Farmer';
  if (/supervisor|supervis/.test(t)) return 'Supervisor';
  if (/admin|superuser|master|operations|technical|verification/.test(t)) return 'Admin';
  return 'Worker';
}

// ---------------------------------------------------------------------------
// Date-aware attendance generator (current month)
// ---------------------------------------------------------------------------

function pad(n) {
  return String(n).padStart(2, '0');
}

function generateAttendance(workerId) {
  // Only the demo worker (id 1) has attendance history.
  if (workerId == null || Number(workerId) !== 1) return [];

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed
  const today = now.getDate();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const records = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${pad(month + 1)}-${pad(d)}`;
    const isWeekend = new Date(year, month, d).getDay() === 0;
    let record = { userId: Number(workerId), date: dateStr, day: d, checkIn: null, checkOut: null, status: 'pending', hours: 0 };

    if (isWeekend) {
      record = { ...record, status: 'weekend', note: 'Weekly Holiday' };
    } else if (d < today) {
      // A couple of demo absent days.
      if (d === 5 || d === 12) {
        record = { ...record, status: 'absent', note: 'Absent' };
      } else {
        record = { ...record, status: 'present', checkIn: '09:00', checkOut: '17:30', hours: 8 };
      }
    } else if (d === today) {
      record = { ...record, status: 'present', checkIn: '09:00', checkOut: null, hours: 8 };
    } else {
      record = { ...record, status: 'future', note: 'Scheduled shift' };
    }
    records.push(record);
  }
  return records;
}

// ---------------------------------------------------------------------------
// In-memory store (mutated by writes so re-fetches stay consistent)
// ---------------------------------------------------------------------------

export const mockStore = {
  users,
  farmers,
  crops,
  tasks: [...tasks],
  issues: [...issues],
  pendingApprovals: [...pendingApprovals],
  pendingSupervisors: [...pendingSupervisors],
  wages,
  leaves: [],
  inspections: [],
  plans: [],
  supervisions: [],
};

function findUser(id) {
  return mockStore.users.find((u) => String(u.id) === String(id));
}

// ---------------------------------------------------------------------------
// Route resolver used by apiClient.request
// ---------------------------------------------------------------------------

function parseBody(options) {
  if (options && options.body !== undefined) {
    if (typeof options.body === 'string') {
      try {
        return JSON.parse(options.body);
      } catch {
        return {};
      }
    }
    return options.body;
  }
  return undefined;
}

function idParam(path) {
  const match = path.match(/\/(\d+)(?=\/|$)/);
  return match ? match[1] : null;
}

export function requestMock(endpoint, options = {}) {
  const full = String(endpoint || '');
  const [path, query = ''] = full.split('?');
  const method = (options.method || 'GET').toUpperCase();
  const body = parseBody(options);
  const q = new URLSearchParams(query);

  // --- USERS ---
  if (path === '/users') return mockStore.users;
  if (path === '/users/stats') return { totalUsers: mockStore.users.length, activeWorkers: mockStore.users.filter((u) => u.role === 'Worker' && u.status === 'active').length, totalFarmers: mockStore.users.filter((u) => u.role === 'Farmer').length, activeSupervisors: mockStore.users.filter((u) => u.role === 'Supervisor').length, administrators: mockStore.users.filter((u) => u.role === 'Admin').length };
  if (path === '/users/pending-approvals') return mockStore.pendingApprovals;
  if (path === '/users/farmers/overview') return farmersOverview;
  if (/^\/users\/role\//.test(path)) {
    const role = path.split('/')[3];
    return mockStore.users.filter((u) => u.role === role);
  }
  if (/^\/users\/search\/query/.test(path)) {
    const term = (q.get('q') || '').toLowerCase();
    if (!term) return mockStore.users;
    return mockStore.users.filter((u) => (u.name || '').toLowerCase().includes(term) || (u.email || '').toLowerCase().includes(term) || (u.phone || '').includes(term));
  }
  if (/^\/users\/\d+/.test(path)) {
    const id = idParam(path);
    const user = findUser(id);
    if (method === 'PATCH') {
      if (user) {
        if (path.includes('/approve')) {
          mockStore.pendingApprovals = mockStore.pendingApprovals.filter((a) => String(a.id) !== id);
        }
        if (path.includes('/reject')) {
          mockStore.pendingApprovals = mockStore.pendingApprovals.filter((a) => String(a.id) !== id);
        }
      }
      return user || { id, status: 'updated' };
    }
    if (method === 'DELETE') {
      mockStore.pendingApprovals = mockStore.pendingApprovals.filter((a) => String(a.id) !== id);
      mockStore.users = mockStore.users.filter((u) => String(u.id) !== id);
      return { success: true };
    }
    return user;
  }

  // --- FARMERS ---
  if (path === '/farmers') return mockStore.farmers;
  if (/^\/farmers\/\d+/.test(path)) return findFarmer(path);

  // --- ADMIN ACCOUNTS ---
  if (path === '/admin/accounts') return mockStore.users.filter((u) => u.role === 'Admin');
  if (/^\/admin\/accounts\/\d+/.test(path)) {
    const id = idParam(path);
    if (method === 'DELETE') return { success: true };
    const admin = findUser(id);
    return admin;
  }

  // --- VERIFICATIONS ---
  if (path === '/verifications/supervisors/pending') return mockStore.pendingSupervisors;
  if (/^\/verifications\/supervisors\/\d+\/approve/.test(path)) {
    const id = idParam(path);
    const record = mockStore.pendingSupervisors.find((s) => String(s.userId) === id);
    if (record) {
      mockStore.pendingSupervisors = mockStore.pendingSupervisors.filter((s) => String(s.userId) !== id);
      mockStore.users.push({ id: Number(id), ...record.user, role: 'Supervisor', status: 'VERIFIED' });
    }
    return { success: true };
  }
  if (/^\/verifications\/supervisors\/\d+\/reject/.test(path)) {
    const id = idParam(path);
    mockStore.pendingSupervisors = mockStore.pendingSupervisors.filter((s) => String(s.userId) !== id);
    mockStore.pendingApprovals = mockStore.pendingApprovals.filter((a) => String(a.id) !== id);
    return { success: true, rejected: true, reason: body && body.rejectionReason };
  }

  // --- TASKS ---
  if (path === '/tasks') {
    if (method === 'POST') {
      const created = { id: Date.now(), ...(body || {}), status: 'pending' };
      mockStore.tasks.push(created);
      return created;
    }
    return mockStore.tasks;
  }
  if (/^\/tasks\/\d+/.test(path)) {
    const id = idParam(path);
    if (method === 'DELETE') {
      mockStore.tasks = mockStore.tasks.filter((t) => String(t.id) !== id);
      return { success: true };
    }
    if (method === 'PATCH' && path.includes('/status')) {
      const t = mockStore.tasks.find((x) => String(x.id) === id);
      if (t) t.status = (body && body.status) || 'completed';
      return t || { id };
    }
    const t = mockStore.tasks.find((x) => String(x.id) === id);
    return t || { id };
  }
  if (/^\/tasks\/worker\/\d+/.test(path)) return mockStore.tasks.filter((t) => String(t.assignedWorkerId) === idParam(path));

  // --- CROPS ---
  if (path === '/crops') return mockStore.crops;
  if (/^\/crops\/\d+/.test(path)) return mockStore.crops.find((c) => String(c.id) === idParam(path)) || {};

  // --- ISSUES / COMPLAINTS ---
  if (path === '/issues') {
    if (method === 'POST') {
      const created = { id: Date.now(), ...(body || {}), status: (body && body.status) || 'open', createdAt: new Date().toISOString() };
      mockStore.issues.push(created);
      return created;
    }
    return mockStore.issues;
  }
  if (path === '/issues/stats/overview') return computeComplaintStats();
  if (/^\/issues\/\d+/.test(path)) {
    const id = idParam(path);
    const issue = mockStore.issues.find((i) => String(i.id) === id);
    if (method === 'PATCH') {
      if (issue) {
        if (path.includes('/status') && body) {
          issue.status = body.status || issue.status;
          if (body.resolutionNotes !== undefined) issue.resolutionNotes = body.resolutionNotes || issue.resolutionNotes;
        }
        if (path.includes('/assign') && body) {
          issue.assigneeId = body.assigneeId;
        }
      }
      return issue || { id };
    }
    if (method === 'DELETE') {
      mockStore.issues = mockStore.issues.filter((i) => String(i.id) !== id);
      return { success: true };
    }
    return issue || { id };
  }

  // --- ATTENDANCE ---
  if (/^\/attendance\/user\/\d+/.test(path)) return generateAttendance(idParam(path));
  if (path === '/attendance/check-in') return { success: true, checkedIn: true };
  if (path.includes('/attendance/check-out')) return { success: true, checkedOut: true };
  if (path.includes('/attendance/approve') || path.includes('/attendance/reject')) return { success: true };

  // --- WAGES ---
  if (/^\/wages\/\d+/.test(path)) return mockStore.wages.filter((w) => String(w.userId) === idParam(path));
  if (path === '/wages/calculate') return { totalAmount: 36000, netPay: 32000 };
  if (/^\/wages\/\d+\/paid/.test(path)) return { success: true, paid: true };

  // --- LEAVES ---
  if (path === '/leaves') {
    if (method === 'POST') {
      const created = { id: Date.now(), ...(body || {}), status: 'pending', appliedAt: new Date().toISOString() };
      return created;
    }
    return mockStore.leaves || [];
  }
  if (/^\/leaves\/\d+/.test(path)) return { success: true };
  if (path === '/leaves/pending/all') return [];

  // --- FINANCE ---
  if (path === '/finance/summary') return financeSummary;
  if (path === '/finance') return { data: financeSummary.data };
  if (path === '/finance/transactions') return [];

  // --- WORKER PAYMENTS ---
  if (path === '/worker-payments/my-payments') return mockStore.wages;
  if (path === '/worker-payments/summary') return { total: mockStore.wages.reduce((s, w) => s + (w.totalAmount || 0), 0), pending: mockStore.wages.filter((w) => (w.paymentStatus || w.status) === 'pending').reduce((s, w) => s + (w.totalAmount || 0), 0) };
  if (path === '/worker-payments/pending') return mockStore.wages.filter((w) => (w.paymentStatus || w.status) === 'pending');
  if (/^\/worker-payments\/worker\/\d+/.test(path)) return mockStore.wages.filter((w) => String(w.userId) === idParam(path));

  // --- INSPECTIONS / INSPECTION REQUESTS ---
  if (path === '/inspections/requests/all') return [];
  if (path === '/inspections/requests' && method === 'POST') return { id: Date.now(), ...(body || {}), status: 'pending' };
  if (/^\/inspections\/requests\/\d+/.test(path)) return { success: true };
  if (/^\/inspections/.test(path)) return mockStore.inspections || [];

  // --- SUPERVISIONS ---
  if (/^\/supervisions\/discover/.test(path)) return [];
  if (/^\/supervisions\/\d+\/(respond|cancel)/.test(path)) return { success: true };
  if (/^\/supervisions/.test(path)) return mockStore.supervisions || [];

  // --- PLANS ---
  if (/^\/plans\/supervisor\/\d+/.test(path)) return mockStore.plans || [];
  if (/^\/plans\/supervisor\/\d+\/capacity/.test(path)) return { capacity: 10, allocated: 3 };
  if (/^\/plans\//.test(path)) return mockStore.plans || [];
  if (path === '/plans/system') return mockStore.plans || [];

  // --- MESSAGES / NOTIFICATIONS ---
  if (/^\/messages/.test(path)) return [];

  // --- PERMISSIONS ---
  if (path === '/permissions/matrix') return [];
  if (path === '/permissions/modules') return [];
  if (path === '/permissions/roles') return [];
  if (/^\/permissions\/role\/\w+/.test(path)) return [];
  if (/^\/permissions\/check/.test(path)) return { allowed: true };
  if (/^\/permissions\/user\/\d+/.test(path)) return [];
  if (/\benum\b/.test(path)) return [];

  // --- TECHNICAL ERRORS / PRESENCE / OTHERS ---
  if (path === '/presence/online') return [];
  if (/^\/technical-errors/.test(path)) return [];
  if (/^\/onboarding/.test(path)) return { status: 'not_started' };
  if (/^\/payments/.test(path)) return [];
  if (/^\/resources/.test(path)) return [];
  if (/^\/agribazaar/.test(path)) return [];
  if (/^\/worker-farmer-requests/.test(path)) return [];
  if (/^\/suggestions/.test(path) && method === 'POST') return { id: Date.now(), ...(body || {}) };

  // --- fallback ---
  if (method === 'GET') return [];
  return { success: true, ...(body || {}) };
}

function findFarmer(path) {
  const id = idParam(path);
  return mockStore.farmers.find((f) => String(f.id) === String(id) || String(f.farmerId) === String(id)) || {};
}

function computeComplaintStats() {
  const byStatus = (s) => mockStore.issues.filter((i) => (i.status || '').toLowerCase() === s).length;
  const byPriority = (p) => mockStore.issues.filter((i) => (i.priority || '').toLowerCase() === p).length;
  const resolved = byStatus('resolved') + byStatus('closed');
  return {
    total: mockStore.issues.length,
    open: byStatus('open'),
    inProgress: byStatus('in-progress') + byStatus('in_progress'),
    resolved: byStatus('resolved'),
    closed: byStatus('closed'),
    highPriority: byPriority('high'),
    mediumPriority: byPriority('medium'),
    lowPriority: byPriority('low'),
    assignmentRate: 92,
    resolutionRate: Math.round((resolved / (mockStore.issues.length || 1)) * 100),
  };
}
