import { loadData, saveData } from "./data-file";
import * as bcrypt from "bcryptjs";
import {
  buildSupervisorPlanId,
  getSystemPlanByCode,
  normalizePlanCode,
} from "../plans/system-plans";

export function getSeedData() {
  return {
    farmers: [],
    users: [
      {
        id: 1,
        firstName: "Super",
        lastName: "Admin",
        name: "Super Admin",
        email: "superadmin@farmops.com",
        phone: "9876543210",
        password: "superadmin123",
        role: "Superuser",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 2,
        firstName: "Operations",
        lastName: "Admin",
        name: "Operations Admin",
        email: "opsadmin@farmops.com",
        phone: "9876543211",
        password: "opsadmin123",
        role: "OperationsAdmin",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 3,
        firstName: "Verification",
        lastName: "Admin",
        name: "Verification Admin",
        email: "verifyadmin@farmops.com",
        phone: "9876543212",
        password: "verifyadmin123",
        role: "SupervisorVerificationAdmin",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 4,
        firstName: "Tech",
        lastName: "Admin",
        name: "Tech Admin",
        email: "techadmin@farmops.com",
        phone: "9876543213",
        password: "techadmin123",
        role: "TechnicalAdmin",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 5,
        firstName: "Master",
        lastName: "Admin",
        name: "Master Admin",
        email: "master@farmops.com",
        phone: "",
        password: "masteradmin",
        role: "MasterAdmin",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 6,
        firstName: "Farmer",
        lastName: "John",
        name: "Farmer John",
        email: "farmer@farmops.com",
        phone: "9876543214",
        password: "farmer123",
        role: "Farmer",
        status: "active",
        farmerProfileCompleted: false,
        farmerProfile: null,
        createdAt: new Date(),
      },
      {
        id: 7,
        firstName: "Worker",
        lastName: "Ramu",
        name: "Worker Ramu",
        phone: "9876543215",
        password: "worker123",
        role: "Worker",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 8,
        firstName: "Worker",
        lastName: "Priya",
        name: "Worker Priya",
        phone: "9876543216",
        password: "worker123",
        role: "Worker",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 9,
        firstName: "Supervisor",
        lastName: "Kumar",
        name: "Supervisor Kumar",
        email: "supervisor@farmops.com",
        phone: "9876543217",
        password: "supervisor123",
        role: "Supervisor",
        status: "PENDING_VERIFICATION",
        createdAt: new Date(),
      },
    ],
    crops: [
      {
        id: 1,
        name: "Wheat",
        variety: "HD-2967",
        area: 15,
        season: "Rabi",
        status: "growing",
        health: 85,
        sowingDate: "2025-11-15",
        harvestDate: "2026-04-20",
        field: "Field A",
        soilType: "Alluvial",
        irrigationType: "Drip",
        createdBy: 1,
        createdAt: new Date(),
      },
      {
        id: 2,
        name: "Rice",
        variety: "Basmati 1121",
        area: 20,
        season: "Kharif",
        status: "harvested",
        health: 100,
        sowingDate: "2025-06-01",
        harvestDate: "2025-10-15",
        field: "Field B",
        soilType: "Alluvial",
        irrigationType: "Flood",
        createdBy: 1,
        createdAt: new Date(),
      },
    ],
    tasks: [
      {
        id: 1,
        title: "Plow Field A",
        description:
          "Prepare the western section of Field A for sowing spring crops",
        status: "in-progress",
        priority: "high",
        location: "Field A",
        deadlineTime: "6:00 PM",
        deadline: "2026-04-25",
        createdBy: 2,
        createdAt: new Date(),
      },
      {
        id: 2,
        title: "Irrigate Field B",
        description: "Set up drip irrigation for Field B",
        status: "pending",
        priority: "medium",
        location: "Field B",
        deadlineTime: "8:00 PM",
        deadline: "2026-04-26",
        createdBy: 2,
        createdAt: new Date(),
      },
      {
        id: 3,
        title: "Fertilizer Application",
        description: "Apply urea fertilizer to wheat crop",
        status: "pending",
        priority: "high",
        location: "Field A",
        deadlineTime: "10:00 AM",
        deadline: "2026-04-27",
        createdBy: 3,
        createdAt: new Date(),
      },
    ],
    resources: [
      {
        id: 1,
        name: "Urea Fertilizer",
        type: "fertilizer",
        quantity: 500,
        unit: "kg",
        threshold: 100,
        status: "good",
        createdBy: 1,
        createdAt: new Date(),
      },
      {
        id: 2,
        name: "DAP Fertilizer",
        type: "fertilizer",
        quantity: 300,
        unit: "kg",
        threshold: 100,
        status: "good",
        createdBy: 1,
        createdAt: new Date(),
      },
      {
        id: 3,
        name: "Imidacloprid",
        type: "pesticide",
        quantity: 50,
        unit: "liters",
        threshold: 20,
        status: "good",
        createdBy: 1,
        createdAt: new Date(),
      },
      {
        id: 4,
        name: "Glyphosate",
        type: "pesticide",
        quantity: 30,
        unit: "liters",
        threshold: 20,
        status: "low",
        createdBy: 1,
        createdAt: new Date(),
      },
      {
        id: 5,
        name: "Wheat Seeds",
        type: "seeds",
        quantity: 200,
        unit: "kg",
        threshold: 50,
        status: "good",
        createdBy: 1,
        createdAt: new Date(),
      },
    ],
    issues: [
      {
        id: 1,
        title: "Pest infestation in Field A",
        description: "Signs of pest attack observed in wheat crop",
        category: "crop",
        priority: "High",
        status: "open",
        reporterId: 4,
        createdAt: new Date(),
      },
      {
        id: 2,
        title: "Water logging in Field B",
        description: "Excess water accumulation after heavy rain",
        category: "water",
        priority: "Medium",
        status: "resolved",
        reporterId: 3,
        createdAt: new Date(),
      },
    ],
    attendance: [
      {
        id: 1,
        userId: 4,
        date: new Date().toISOString().split("T")[0],
        checkIn: "09:00",
        checkOut: "17:00",
        status: "present",
        createdAt: new Date(),
      },
      {
        id: 2,
        userId: 5,
        date: new Date().toISOString().split("T")[0],
        checkIn: "09:15",
        checkOut: "17:30",
        status: "present",
        createdAt: new Date(),
      },
    ],
    wages: [
      {
        id: 1,
        userId: 4,
        month: "April",
        year: 2026,
        basicWage: 15000,
        bonus: 2000,
        deductions: 500,
        netWage: 16500,
        status: "paid",
        createdAt: new Date(),
      },
      {
        id: 2,
        userId: 5,
        month: "April",
        year: 2026,
        basicWage: 12000,
        bonus: 1500,
        deductions: 300,
        netWage: 13200,
        status: "paid",
        createdAt: new Date(),
      },
    ],
    leaves: [
      {
        id: 1,
        userId: 4,
        leaveType: "Sick",
        startDate: "2026-04-20",
        endDate: "2026-04-22",
        status: "approved",
        reason: "Medical emergency",
        createdAt: new Date(),
      },
    ],

    inspections: [
      {
        id: 1,
        cropId: 1,
        inspectorId: 2,
        date: "2026-04-15",
        status: "completed",
        findings: "Crop health is good, no major issues",
        createdAt: new Date(),
      },
    ],

    suggestions: [],

    inspectionRequests: [],

    messages: [],

    finance: [
      {
        id: 1,
        revenue: 244000,
        expenses: {
          labour: 45000,
          fertilizer: 22000,
          equipment: 18000,
          seeds: 15000,
          water: 8000,
          others: 12000,
        },
        expenseCategories: [
          "labour",
          "fertilizer",
          "equipment",
          "seeds",
          "water",
          "others",
        ],
        createdBy: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],

    supervisorVerifications: [],

    // NOTE: Supervision plans are NOT stored per-supervisor.
    // The three FarmOps plans are a fixed system configuration defined in
    // `src/plans/system-plans.ts` and are composed on demand for every
    // approved supervisor. There is intentionally no `plans` collection.

    supervisions: [],

    // Dummy demonstration payment records (no real money / gateway).
    // Stores the farmer's simulated payment against an accepted allocation.
    payments: [],

    // Worker wage payments made by farmers to their workers
    workerPayments: [],

    technicalErrors: [],

    securityEvents: [],

    systemErrors: [],

    // Operational incidents managed by the Operational Admin. These are
    // platform/incident-management records (e.g. "task assignment service
    // failing") - deliberately separate from worker tasks or farm issues.
    incidents: [],

    // Operational alerts auto-generated from real system signals (repeated
    // failures, critical errors). Deduplicated by an alert signature.
    alerts: [],

    // Audit log entries recorded for admin actions (shown in the Super
    // Admin dashboard's Audit Logs page). Persisted with the rest of the store.
    adminAuditLogs: [],

    idCounters: {
      users: 9,
      farmers: 0,
      crops: 2,
      tasks: 3,
      resources: 5,
      issues: 2,
      attendance: 2,
      wages: 2,
      leaves: 1,
      inspections: 1,
      inspectionRequests: 0,
      suggestions: 0,
      messages: 0,
      supervisorVerifications: 0,
      supervisions: 0,
      payments: 0,
      workerPayments: 0,
      technicalErrors: 0,
      securityEvents: 0,
      systemErrors: 0,
      incidents: 0,
      alerts: 0,
    },
  };
}

const seedData = getSeedData();

export const inMemoryStore: any = { ...seedData };

export function getNextId(
  entity: keyof typeof inMemoryStore.idCounters,
): number {
  if (inMemoryStore.idCounters[entity] === undefined) {
    inMemoryStore.idCounters[entity] = 0;
  }
  const collection = inMemoryStore[entity];
  if (Array.isArray(collection) && collection.length > 0) {
    const maxId = Math.max(
      ...collection.map((item: any) => Number(item.id) || 0),
    );
    if (inMemoryStore.idCounters[entity] <= maxId) {
      inMemoryStore.idCounters[entity] = maxId;
    }
  }
  return ++inMemoryStore.idCounters[entity];
}

export function getStoreForSave(): any {
  const snapshot = JSON.parse(JSON.stringify(inMemoryStore));
  // Supervisor-authored plans no longer exist; never persist them again.
  delete snapshot.plans;
  delete snapshot.legacyPlans;
  if (snapshot.idCounters) delete snapshot.idCounters.plans;
  return snapshot;
}

// ponytail: debounce rapid writes — one write in flight, others mark dirty
let savePending = false;
let saveDirty = false;

export async function saveStore(): Promise<void> {
  if (savePending) {
    saveDirty = true;
    return;
  }
  savePending = true;
  try {
    await saveData(getStoreForSave());
  } finally {
    savePending = false;
    if (saveDirty) {
      saveDirty = false;
      await saveData(getStoreForSave());
    }
  }
}

/**
 * One-time migration from supervisor-authored plans to the three fixed
 * FarmOps system plans.
 *
 * Historical `supervisions` rows referenced a row in the old `plans`
 * collection. Each of those rows is remapped onto the closest system plan
 * (by code/title) and its `planId` is re-encoded as
 * `supervisorId * 10 + planNumber` so capacity counting keeps working.
 */
function migrateLegacyPlans(loadedData: any): boolean {
  const legacyPlans: any[] = Array.isArray(loadedData?.plans)
    ? loadedData.plans
    : [];
  let changed = false;

  const legacyPlanById = new Map<number, any>();
  for (const plan of legacyPlans) {
    legacyPlanById.set(Number(plan.id), plan);
  }

  for (const supervision of inMemoryStore.supervisions as any[]) {
    if (!supervision) continue;

    const legacyPlan = legacyPlanById.get(Number(supervision.planId));
    const supervisorId =
      Number(supervision.supervisorId) || Number(legacyPlan?.supervisorId) || 0;

    const code =
      normalizePlanCode(supervision.planCode) ??
      normalizePlanCode(supervision.planSnapshot?.code) ??
      normalizePlanCode(legacyPlan?.title) ??
      normalizePlanCode(supervision.planSnapshot?.title) ??
      "standard";

    const template = getSystemPlanByCode(code);
    if (!template || !supervisorId) continue;

    const expectedPlanId = buildSupervisorPlanId(
      supervisorId,
      template.planNumber,
    );

    if (
      supervision.planCode !== template.code ||
      Number(supervision.planId) !== expectedPlanId ||
      Number(supervision.planNumber) !== template.planNumber ||
      Number(supervision.supervisorId) !== supervisorId
    ) {
      changed = true;
    }

    supervision.supervisorId = supervisorId;
    supervision.planCode = template.code;
    supervision.planNumber = template.planNumber;
    supervision.planId = expectedPlanId;
    supervision.planSnapshot = {
      id: expectedPlanId,
      code: template.code,
      planNumber: template.planNumber,
      title: template.title,
      description: template.description,
      services: [...template.services],
      targetCrops: [...template.targetCrops],
      duration: template.duration,
      price: template.price,
      frequency: template.frequency,
      limitations: template.limitations,
    };
  }

  // Re-point active plan references stored on farmer records.
  for (const user of inMemoryStore.users as any[]) {
    if (!user?.activePlanId) continue;

    const active = (inMemoryStore.supervisions as any[]).find(
      (s) => Number(s.farmerId) === Number(user.id) && s.status === "accepted",
    );
    if (active) {
      if (
        user.activePlanId !== active.planId ||
        user.activePlanCode !== active.planCode
      ) {
        changed = true;
      }
      user.activePlanId = active.planId;
      user.activePlanCode = active.planCode;
      user.activePlanTitle = active.planSnapshot?.title || null;
    } else {
      delete user.activePlanId;
      delete user.activePlanCode;
      delete user.activePlanTitle;
      changed = true;
    }
  }

  // Drop stale assignments that point at a supervisor who no longer exists.
  for (const user of inMemoryStore.users as any[]) {
    if (!user?.assignedSupervisorId) continue;
    const exists = (inMemoryStore.users as any[]).some(
      (u) =>
        Number(u.id) === Number(user.assignedSupervisorId) &&
        u.role === "Supervisor",
    );
    if (!exists) {
      delete user.assignedSupervisorId;
      changed = true;
    }
  }

  if (legacyPlans.length > 0) changed = true;

  return changed;
}

export async function initStore(): Promise<void> {
  const loadedData = await loadData();
  if (loadedData) {
    inMemoryStore.farmers = loadedData.farmers || [];
    inMemoryStore.users = loadedData.users || [];
    inMemoryStore.crops = loadedData.crops || [];
    inMemoryStore.tasks = loadedData.tasks || [];
    inMemoryStore.resources = loadedData.resources || [];
    inMemoryStore.issues = loadedData.issues || [];
    inMemoryStore.attendance = loadedData.attendance || [];
    inMemoryStore.wages = loadedData.wages || [];
    inMemoryStore.leaves = loadedData.leaves || [];
    inMemoryStore.inspections = loadedData.inspections || [];
    inMemoryStore.inspectionRequests = loadedData.inspectionRequests || [];
    inMemoryStore.suggestions = loadedData.suggestions || [];
    inMemoryStore.messages = loadedData.messages || [];
    inMemoryStore.finance = loadedData.finance || [];
    inMemoryStore.supervisorVerifications =
      loadedData.supervisorVerifications || [];
    inMemoryStore.supervisions = loadedData.supervisions || [];
    inMemoryStore.payments = loadedData.payments || [];
    inMemoryStore.workerPayments = loadedData.workerPayments || [];
    inMemoryStore.rolePermissions = loadedData.rolePermissions || [];
    inMemoryStore.userPermissions = loadedData.userPermissions || [];
    inMemoryStore.technicalErrors = loadedData.technicalErrors || [];
    inMemoryStore.securityEvents = loadedData.securityEvents || [];
    inMemoryStore.systemErrors = loadedData.systemErrors || [];
    inMemoryStore.incidents = loadedData.incidents || [];
    inMemoryStore.alerts = loadedData.alerts || [];
    inMemoryStore.adminAuditLogs = loadedData.adminAuditLogs || [];
    inMemoryStore.idCounters = {
      ...getSeedData().idCounters,
      ...(loadedData.idCounters || {}),
    };

    // Supervisor-authored plans are obsolete - the catalog is system-owned.
    delete inMemoryStore.plans;
    delete inMemoryStore.idCounters.plans;

    // Clean up any historical duplicate names in loaded users
    for (const u of inMemoryStore.users) {
      if (u.name) {
        const parts = u.name.trim().split(/\s+/).filter(Boolean);
        if (
          parts.length === 2 &&
          parts[0].toLowerCase() === parts[1].toLowerCase()
        ) {
          u.name = parts[0];
          u.firstName = parts[0];
          u.lastName = "";
        }
      }
    }

    // Hash any plaintext passwords found in an existing data file
    // (e.g. from manual edits or tooling that rewrote the store).
    let hashedAny = false;
    for (const user of inMemoryStore.users) {
      if (
        user.password &&
        !user.password.startsWith("$2a$") &&
        !user.password.startsWith("$2b$")
      ) {
        const plaintext = user.password;
        user.password = bcrypt.hashSync(plaintext, 10);
        // Verify the hash works by comparing back
        if (!bcrypt.compareSync(plaintext, user.password)) {
          console.error(
            `Password hash verification failed for user ${user.id}`,
          );
        }
        hashedAny = true;
      }
    }

    // Ensure seed admin users always exist, even when loaded from a
    // data file that was created without them (e.g. a different seed
    // set or manual edits).  Missing admins are injected with their
    // default passwords so login pages keep working.
    const seedUsers = getSeedData().users;
    const ADMIN_SEED_IDS = [1, 2, 3, 4, 5]; // Super, Ops, Verify, Tech, Master
    let addedAdmins = false;
    for (const seedUser of seedUsers) {
      if (!ADMIN_SEED_IDS.includes(seedUser.id)) continue;
      const exists = (inMemoryStore.users as any[]).some(
        (u) =>
          u.email && u.email.toLowerCase() === seedUser.email.toLowerCase(),
      );
      if (!exists) {
        (inMemoryStore.users as any[]).push({
          ...seedUser,
          id: getNextId("users"),
          password: bcrypt.hashSync(seedUser.password, 10),
        });
        addedAdmins = true;
        console.log(`👤 Injected missing seed admin: ${seedUser.email}`);
      }
    }

    const migrated = migrateLegacyPlans(loadedData);
    console.log("📂 Data loaded from file");
    if (hashedAny || migrated || addedAdmins) {
      await saveStore();
      if (addedAdmins) {
        console.log("👤 Seed admin users ensured in data store");
      }
      if (migrated) {
        console.log(
          "🔄 Migrated supervision records to the three predefined FarmOps system plans",
        );
      }
    }
  } else {
    // Hash seed user passwords before saving
    for (const user of inMemoryStore.users) {
      if (
        user.password &&
        !user.password.startsWith("$2a$") &&
        !user.password.startsWith("$2b$")
      ) {
        user.password = bcrypt.hashSync(user.password, 10);
      }
    }
    await saveStore();
    console.log(
      "📂 Seed data initialized with hashed passwords and saved to file",
    );
  }
}
