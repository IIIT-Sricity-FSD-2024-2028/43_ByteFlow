/**
 * ByteFlow API Client for React Frontend
 * Connects to NestJS Backend API with local fallback
 */

const getApiBase = () => {
  if (typeof window !== 'undefined') {
    if (window.BYTEFLOW_API_BASE) return window.BYTEFLOW_API_BASE;
    if (window.location.port === '5173') {
      return 'http://localhost:3000/api';
    }
    const origin = window.location.origin;
    if (origin && origin !== 'null' && !origin.startsWith('file:')) {
      return `${origin}/api`;
    }
  }
  return 'http://localhost:3000/api';
};

const API_BASE_URL = getApiBase();

class ApiClient {
  constructor() {
    this._getCache = new Map();
    this.baseUrl = API_BASE_URL;
  }

  getRole() {
    if (typeof window === 'undefined') return 'Farmer';
    return localStorage.getItem('userRole') || 'Farmer';
  }

  getUserId() {
    if (typeof window === 'undefined') return '1';
    return localStorage.getItem('userId') || '1';
  }

  getUserName() {
    if (typeof window === 'undefined') return 'Farmer';
    return localStorage.getItem('userName') || 'Farmer';
  }

  async request(endpoint, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-role': this.getRole(),
          'x-user-id': this.getUserId(),
          ...(token && { Authorization: `Bearer ${token}` }),
          ...options.headers,
        },
      });

      clearTimeout(timeoutId);

      const raw = await res.text();
      let data = {};
      if (raw) {
        try {
          data = JSON.parse(raw);
        } catch {
          data = {};
        }
      }

      if (res.ok && (data.success || data.data !== undefined || Array.isArray(data))) {
        return data.data !== undefined ? data.data : data;
      }

      if (res.ok) {
        return data;
      }

      throw new Error(data.message || `API error ${res.status}`);
    } catch (err) {
      console.warn(`[ApiClient] Request failed for ${endpoint}:`, err.message);
      throw err;
    }
  }

  // ---- CROP APIS ----
  async getCrops() {
    try {
      return await this.request('/crops');
    } catch {
      return this._getDefaultCrops();
    }
  }

  async getCrop(id) {
    try {
      return await this.request(`/crops/${id}`);
    } catch {
      const list = this._getDefaultCrops();
      return list.find((c) => String(c.id) === String(id)) || list[0];
    }
  }

  async createCrop(data) {
    try {
      return await this.request('/crops', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      const current = this._getDefaultCrops();
      const newCrop = { ...data, id: Date.now() };
      return newCrop;
    }
  }

  async updateCrop(id, data) {
    return await this.request(`/crops/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }).catch(() => data);
  }

  async deleteCrop(id) {
    return await this.request(`/crops/${id}`, {
      method: 'DELETE',
    }).catch(() => ({ success: true }));
  }

  async requestCropTimeline(cropId) {
    return await this.request(`/crops/${cropId}/timeline/request`, {
      method: 'POST',
    }).catch(() => ({ success: true }));
  }

  // ---- TASK APIS ----
  async getTasks() {
    try {
      return await this.request('/tasks');
    } catch {
      return this._getDefaultTasks();
    }
  }

  async createTask(data) {
    return await this.request('/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    }).catch(() => ({ ...data, id: Date.now() }));
  }

  async updateTask(id, data) {
    return await this.request(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }).catch(() => data);
  }

  async deleteTask(id) {
    return await this.request(`/tasks/${id}`, {
      method: 'DELETE',
    }).catch(() => ({ success: true }));
  }

  // ---- ATTENDANCE & LEAVES ----
  async getUsers() {
    try {
      return await this.request('/users');
    } catch {
      return [
        { id: 101, name: 'Ramesh Kumar', role: 'Worker', phone: '+91 98765 43210' },
        { id: 102, name: 'Suresh Patel', role: 'Worker', phone: '+91 98765 43211' },
        { id: 103, name: 'Sunita Devi', role: 'Worker', phone: '+91 98765 43212' },
        { id: 104, name: 'Amit Singh', role: 'Worker', phone: '+91 98765 43213' },
      ];
    }
  }

  async getAttendanceByDate(date) {
    try {
      return await this.request(`/attendance/date/${date}`);
    } catch {
      return [
        { userId: 101, status: 'present', checkIn: '08:00 AM', checkOut: '05:00 PM', hours: 8, date },
        { userId: 102, status: 'present', checkIn: '08:15 AM', checkOut: '05:15 PM', hours: 8, date },
        { userId: 103, status: 'absent', checkIn: '-', checkOut: '-', hours: 0, date },
        { userId: 104, status: 'present', checkIn: '08:30 AM', checkOut: '-', hours: 4, date },
      ];
    }
  }

  async getPendingLeaves() {
    try {
      return await this.request('/leaves/pending');
    } catch {
      return [
        {
          id: 1,
          userName: 'Sunita Devi',
          leaveType: 'Sick Leave',
          startDate: '2026-10-12',
          endDate: '2026-10-14',
          reason: 'Severe fever and doctor consultation',
        },
      ];
    }
  }

  async approveLeave(id) {
    return await this.request(`/leaves/${id}/approve`, { method: 'PUT' }).catch(() => ({ success: true }));
  }

  async rejectLeave(id) {
    return await this.request(`/leaves/${id}/reject`, { method: 'PUT' }).catch(() => ({ success: true }));
  }

  // ---- ISSUES APIS ----
  async getIssues() {
    try {
      return await this.request('/issues');
    } catch {
      return this._getDefaultIssues();
    }
  }

  async createIssue(data) {
    return await this.request('/issues', {
      method: 'POST',
      body: JSON.stringify(data),
    }).catch(() => ({ ...data, id: Date.now() }));
  }

  async updateIssueStatus(id, { status, note }) {
    return await this.request(`/issues/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    }).catch(() => ({ success: true }));
  }

  // ---- SUPERVISOR APIS ----
  async discoverSupervisors(filters = {}) {
    const params = new URLSearchParams();
    if (filters.crop) params.append('crop', filters.crop);
    if (filters.experience) params.append('experience', filters.experience);
    const query = params.toString() ? `?${params.toString()}` : '';

    try {
      return await this.request(`/supervisions/discover${query}`);
    } catch {
      return this._getDefaultSupervisors();
    }
  }

  async getMySupervisionStatus() {
    try {
      return await this.request('/supervisions/my-status');
    } catch {
      return {
        assigned: {
          supervisorId: 2,
          supervisorName: 'Dr. Rajesh Sharma',
          planName: 'Comprehensive Farm Advisory',
          contact: '+91 94140 12345',
        },
      };
    }
  }

  async requestInspection(data) {
    return await this.request('/inspections/request', {
      method: 'POST',
      body: JSON.stringify(data),
    }).catch(() => ({ success: true }));
  }

  async getSuggestionsByFarmer(farmerId) {
    try {
      return await this.request(`/messages/suggestions/farmer/${farmerId}`);
    } catch {
      return [
        {
          id: 1,
          supervisorName: 'Dr. Rajesh Sharma',
          title: 'Irrigation Scheduling for Wheat',
          message: 'Begin crown root irrigation on Field 2 within the next 48 hours to ensure optimal tillering.',
          date: '2026-10-11',
        },
        {
          id: 2,
          supervisorName: 'Dr. Rajesh Sharma',
          title: 'Fertilizer Application Warning',
          message: 'Apply Urea top-dressing strictly after soil moisture stabilizes post-irrigation.',
          date: '2026-10-09',
        },
      ];
    }
  }

  // ---- FINANCE APIS ----
  async getFinanceSummary() {
    try {
      return await this.request('/finance/summary');
    } catch {
      return {
        revenue: 285000,
        expenses: {
          seeds: 18000,
          fertilizer: 32000,
          labour: 45000,
          equipment: 15000,
          water: 12000,
          others: 9000,
        },
        workerPayments: {
          totalPaid: 45000,
          thisMonthPaid: 15000,
          pendingCount: 2,
        },
        supervisorPayments: {
          totalPaid: 12000,
          thisMonthPaid: 3000,
        },
      };
    }
  }

  async getFinance() {
    try {
      return await this.request('/finance');
    } catch {
      return {
        expenses: {
          seeds: 18000,
          fertilizer: 32000,
          labour: 45000,
          equipment: 15000,
          water: 12000,
          others: 9000,
        },
      };
    }
  }

  async getFinancialTransactions() {
    try {
      return await this.request('/finance/transactions');
    } catch {
      return [
        { id: 'TX-101', date: '2026-10-10', type: 'Worker Payment', recipient: 'Ramesh Kumar (Field Sowing)', amount: 4500, status: 'paid', category: 'worker' },
        { id: 'TX-102', date: '2026-10-08', type: 'Supervisor Fee', recipient: 'Dr. Rajesh Sharma (Monthly Retainer)', amount: 3000, status: 'paid', category: 'supervisor' },
        { id: 'TX-103', date: '2026-10-05', type: 'Worker Payment', recipient: 'Suresh Patel (Tractor Prep)', amount: 5000, status: 'paid', category: 'worker' },
        { id: 'TX-104', date: '2026-10-01', type: 'Fertilizer Purchase', recipient: 'Kisan Agro Supplies (DAP 50kg)', amount: 13500, status: 'paid', category: 'expense' },
        { id: 'TX-105', date: '2026-09-28', type: 'Crop Sale Advance', recipient: 'APMC Mandi Yard (Wheat Lot 1)', amount: 85000, status: 'received', category: 'income' },
      ];
    }
  }

  // ---- DEFAULTS FOR RESILIENT STANDALONE TESTING ----
  _getDefaultCrops() {
    return [
      {
        id: 1,
        name: 'Wheat',
        cropName: 'Wheat',
        area: 12.5,
        status: 'growing',
        sowingDate: '2026-10-01',
        harvestDate: '2027-03-15',
        timelineStatus: 'confirmed',
        timelineConfirmedAt: '2026-10-02',
        timeline: [
          { type: 'sowing', title: 'Land Preparation & Sowing', date: '2026-10-01', description: 'Deep ploughing followed by seed drilling with DAP.', status: 'completed' },
          { type: 'irrigation', title: 'Crown Root Irrigation', date: '2026-10-22', description: 'Crucial first irrigation 21 days after sowing.', status: 'upcoming' },
          { type: 'fertilization', title: 'First Urea Application', date: '2026-11-05', description: 'Apply 45kg urea per acre alongside soil dampness.', status: 'upcoming' },
          { type: 'pest', title: 'Weed Control Spray', date: '2026-11-20', description: 'Spray recommended herbicide for broad-leaf weeds.', status: 'upcoming' },
          { type: 'harvesting', title: 'Grain Harvest & Threshing', date: '2027-03-15', description: 'Harvest when moisture is below 12%.', status: 'upcoming' },
        ],
      },
      {
        id: 2,
        name: 'Rice',
        cropName: 'Rice',
        area: 8.0,
        status: 'ready',
        sowingDate: '2026-06-15',
        harvestDate: '2026-10-20',
        timelineStatus: 'confirmed',
        timelineConfirmedAt: '2026-06-18',
        timeline: [
          { type: 'sowing', title: 'Nursery Bed Preparation', date: '2026-06-15', description: 'Wet nursery bed seeding.', status: 'completed' },
          { type: 'sowing', title: 'Transplantation', date: '2026-07-10', description: 'Puddle transplantation into main flooded field.', status: 'completed' },
          { type: 'irrigation', title: 'Intermittent Aeration', date: '2026-08-15', description: 'Drain standing water for 48 hours for root vigor.', status: 'completed' },
          { type: 'harvesting', title: 'Maturity & Combine Harvest', date: '2026-10-20', description: 'Harvest ripe golden paddy stalks.', status: 'upcoming' },
        ],
      },
      {
        id: 3,
        name: 'Corn',
        cropName: 'Corn',
        area: 5.0,
        status: 'growing',
        sowingDate: '2026-08-01',
        harvestDate: '2026-11-25',
        timelineStatus: 'pending',
        timeline: [],
      },
      {
        id: 4,
        name: 'Tomatoes',
        cropName: 'Tomatoes',
        area: 2.5,
        status: 'growing',
        sowingDate: '2026-09-10',
        harvestDate: '2026-12-10',
        timelineStatus: 'requested',
        timeline: [],
      },
    ];
  }

  _getDefaultTasks() {
    return [
      {
        id: 1,
        title: 'Plow Field A & Harrowing',
        description: 'Prepare northern plot for upcoming rabi wheat sowing',
        detailedDescription: 'Perform cross ploughing using tractor cultivator and remove crop residues.',
        status: 'in-progress',
        priority: 'high',
        fieldSize: '5 acres',
        distance: '1.2 km',
        duration: '6 hrs',
        deadline: '2026-10-15',
        deadlineTime: '17:00',
        assignedWorkers: ['Ramesh Kumar', 'Amit Singh'],
        currentWorkers: 2,
        totalWorkers: 2,
        equipment: ['Tractor', 'Cultivator'],
      },
      {
        id: 2,
        title: 'Check Drip Irrigation Lines',
        description: 'Flush drip laterals and inspect pressure drippers in Tomato patch',
        detailedDescription: 'Run pump at 2.5 bar, verify uniform emitter discharge, replace clogged nozzles.',
        status: 'pending',
        priority: 'medium',
        fieldSize: '2.5 acres',
        distance: '400 m',
        duration: '3 hrs',
        deadline: '2026-10-14',
        deadlineTime: '14:00',
        assignedWorkers: ['Suresh Patel'],
        currentWorkers: 1,
        totalWorkers: 1,
        equipment: ['Pressure Gauge', 'Flush Valves'],
      },
      {
        id: 3,
        title: 'Apply Zinc Sulphate to Nursery',
        description: 'Soil amendment for zinc deficiency prophylaxis in rice beds',
        detailedDescription: 'Broadcast 10kg/acre zinc sulphate mixed with sand evenly over wet soil.',
        status: 'completed',
        priority: 'medium',
        fieldSize: '1 acre',
        distance: '300 m',
        duration: '2 hrs',
        deadline: '2026-10-09',
        deadlineTime: '11:00',
        assignedWorkers: ['Sunita Devi'],
        currentWorkers: 1,
        totalWorkers: 1,
        equipment: ['Spreader'],
      },
      {
        id: 4,
        title: 'Fence Repair Southern Boundary',
        description: 'Mend barbed wire perimeter to prevent stray livestock entry',
        detailedDescription: 'Replace 4 broken eucalyptus fence posts and retension 3 strands of wire.',
        status: 'in-progress',
        priority: 'high',
        fieldSize: '150 meters',
        distance: '800 m',
        duration: '4 hrs',
        deadline: '2026-10-13',
        deadlineTime: '18:00',
        assignedWorkers: ['Ramesh Kumar'],
        currentWorkers: 1,
        totalWorkers: 2,
        equipment: ['Wire Strainer', 'Pliers'],
      },
    ];
  }

  _getDefaultIssues() {
    return [
      {
        id: 1,
        title: 'Main Borewell Submersible Tripping',
        status: 'open',
        category: 'water',
        priority: 'high',
        location: 'Tube Well #2 (North-East Field)',
        reportedBy: 'Ramesh Kumar',
        date: '2026-10-11',
        createdAt: '2026-10-11',
        description: 'Pump trips the 16A circuit breaker after 15 minutes of continuous operation. Phase voltage appears low.',
        assignedTo: 'Electrician Team',
        timeline: [
          { action: 'Issue reported by worker', date: '2026-10-11', user: 'Ramesh Kumar' },
          { action: 'Tagged High Priority by Farmer', date: '2026-10-11', user: 'Farmer' },
        ],
      },
      {
        id: 2,
        title: 'Drip Lateral Leakage near valve 4',
        status: 'in-progress',
        category: 'infrastructure',
        priority: 'medium',
        location: 'Tomato Polyhouse Plot',
        reportedBy: 'Suresh Patel',
        date: '2026-10-10',
        createdAt: '2026-10-10',
        description: '16mm poly-pipe ruptured beneath mulch sheet, causing localized puddle and water wastage.',
        assignedTo: 'Suresh Patel',
        timeline: [
          { action: 'Issue reported', date: '2026-10-10', user: 'Suresh Patel' },
          { action: 'Status moved to In-Progress with joiner coupling assigned', date: '2026-10-11', user: 'Farmer' },
        ],
      },
      {
        id: 3,
        title: 'Aphid Infestation on Early Mustard Seedlings',
        status: 'resolved',
        category: 'pest',
        priority: 'medium',
        location: 'Plot 4 Boundary',
        reportedBy: 'Sunita Devi',
        date: '2026-10-06',
        createdAt: '2026-10-06',
        description: 'Clusters of green aphids noticed on tender leaf margins.',
        assignedTo: 'Field Supervisor',
        timeline: [
          { action: 'Reported', date: '2026-10-06', user: 'Sunita Devi' },
          { action: 'Neem oil spray executed', date: '2026-10-07', user: 'Supervisor' },
          { action: 'Marked Resolved after field inspection', date: '2026-10-08', user: 'Farmer' },
        ],
      },
    ];
  }

  _getDefaultSupervisors() {
    return [
      {
        id: 1,
        name: 'Dr. Rajesh Sharma',
        qualification: 'M.Sc. Agronomy (PAU), Ph.D. Soil Science',
        experience: '12 years',
        rating: 4.9,
        reviewsCount: 38,
        serviceArea: 'Karnal & Kurukshetra District',
        expertise: 'wheat, rice, pulses, soil nutrition',
        isFullyBooked: false,
        activeFarmers: 7,
        maxFarmers: 9,
        bio: 'Senior agronomist specializing in cereal crop rotations, balanced soil chemistry, and precision fertigation.',
        plans: [
          { title: 'Standard Seasonal Oversight', price: '₹2,500/mo', services: ['Weekly farm visit', 'Digital timeline scheduling', 'Pest scouting'] },
          { title: 'Comprehensive Agronomy Care', price: '₹4,000/mo', services: ['Bi-weekly visits', 'Soil testing lab audit', 'Unlimited priority chat'] },
        ],
      },
      {
        id: 2,
        name: 'Er. Meenakshi Verma',
        qualification: 'B.Tech Agricultural Engineering (IIT Kharagpur)',
        experience: '8 years',
        rating: 4.8,
        reviewsCount: 29,
        serviceArea: 'Ambala & Yamunanagar',
        expertise: 'vegetables, sugarcane, drip automation',
        isFullyBooked: false,
        activeFarmers: 5,
        maxFarmers: 9,
        bio: 'Expert in protected cultivation, drip fertigation design, and organic IPM solutions for high-value vegetables.',
        plans: [
          { title: 'Vegetable Farm Monitoring', price: '₹3,000/mo', services: ['Drip audit', 'Fertigation prescription', 'Bi-weekly visit'] },
        ],
      },
      {
        id: 3,
        name: 'Dr. Harpreet Singh Sandhu',
        qualification: 'Ph.D. Plant Pathology (IARI New Delhi)',
        experience: '15 years',
        rating: 4.95,
        reviewsCount: 54,
        serviceArea: 'Ludhiana & Fatehgarh Sahib',
        expertise: 'wheat, cotton, maize, disease diagnostics',
        isFullyBooked: true,
        activeFarmers: 9,
        maxFarmers: 9,
        bio: 'Renowned expert in fungal blight prevention, rust resistance, and IPM in wheat and cotton.',
        plans: [
          { title: 'Premier Pathologist Plan', price: '₹5,000/mo', services: ['Microscopic disease assay', 'Weekly inspection'] },
        ],
      },
      {
        id: 4,
        name: 'Smt. Kavita Patil',
        qualification: 'M.Sc. Horticulture',
        experience: '6 years',
        rating: 4.7,
        reviewsCount: 21,
        serviceArea: 'Panipat & Sonipat',
        expertise: 'fruits, vegetables, polyhouse',
        isFullyBooked: false,
        activeFarmers: 4,
        maxFarmers: 9,
        bio: 'Specialist in orchard management, pruning, and polyhouse micro-climate control.',
        plans: [
          { title: 'Horticulture Advisory', price: '₹2,800/mo', services: ['Canopy management advice', 'Spray calendar'] },
        ],
      },
    ];
  }
}

export const api = new ApiClient();
export default api;
