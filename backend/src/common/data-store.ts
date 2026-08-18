import { loadData, saveData } from "./data-file";
import * as bcrypt from "bcryptjs";

export function getSeedData() {
  return {
    farmers: [],
    users: [
      {
        id: 1,
        firstName: "Admin",
        lastName: "User",
        name: "Admin User",
        email: "admin@farmops.com",
        phone: "9876543210",
        password: "admin123",
        role: "Superuser",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 2,
        firstName: "Supervisor",
        lastName: "Raj",
        name: "Supervisor Raj",
        email: "supervisor@farmops.com",
        phone: "9876543211",
        password: "super123",
        role: "Supervisor",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 3,
        firstName: "Farmer",
        lastName: "John",
        name: "Farmer John",
        email: "farmer@farmops.com",
        phone: "9876543212",
        password: "farmer123",
        role: "Farmer",
        status: "active",
        assignedSupervisorId: 13,
        farmerProfileCompleted: false,
        farmerProfile: null,
        createdAt: new Date(),
      },
      {
        id: 4,
        firstName: "Worker",
        lastName: "Ramu",
        name: "Worker Ramu",
        phone: "9876543213",
        password: "worker123",
        role: "Worker",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 5,
        firstName: "Worker",
        lastName: "Priya",
        name: "Worker Priya",
        phone: "9876543214",
        password: "worker123",
        role: "Worker",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 13,
        firstName: "fafasdf",
        lastName: "fafasdf",
        name: "fafasdf fafasdf",
        email: "priya@gmail.com",
        phone: "9876543215",
        password: "super123",
        role: "Supervisor",
        status: "active",
        createdAt: new Date(),
      },
      {
        id: 32,
        firstName: "Aarav",
        lastName: "Patel",
        name: "Aarav Patel",
        email: "aarav.supervisor@gmail.com",
        phone: "9876501234",
        password: "Aarav@2026",
        role: "Supervisor",
        status: "active",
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

    plans: [
      {
        id: 1,
        supervisorId: 28,
        title: "Basic Crop Supervision",
        description: "Essential monthly crop monitoring, pest identification, and soil fertilizer guidance for small-to-medium farms.",
        services: ["Weekly Farming Advice", "Crop Health Monitoring", "Fertilizer Recommendations", "Pest & Disease Guidance", "1 Monthly On-Site Farm Visit"],
        targetCrops: ["Wheat", "Rice", "Maize", "Cotton"],
        duration: "3 Months",
        price: 2500,
        frequency: "Weekly advice & 1 monthly farm visit",
        limitations: "Max farm area 10 acres. Additional visits charged separately.",
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 2,
        supervisorId: 28,
        title: "Premium Full-Season Organic Package",
        description: "Comprehensive end-to-end supervision for organic farming including soil health restoration, drip irrigation setup, and bi-weekly site visits.",
        services: ["Bi-Weekly Farm Visits", "Organic Certification Guidance", "Custom Drip Irrigation Plan", "Yield Maximization Strategy", "Priority 24/7 Chat Support"],
        targetCrops: ["Vegetables", "Fruits", "Organic Wheat", "Pulses"],
        duration: "6 Months",
        price: 5500,
        frequency: "Bi-weekly visits & daily messaging support",
        limitations: "Covers up to 25 acres.",
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 3,
        supervisorId: 28,
        title: "Advanced Agronomy Oversight",
        description: "Expert agronomic advisory service focusing on soil analysis, precision farming, and sustainable crop rotation.",
        services: ["Soil Nutrient Analysis", "Precision Irrigation", "Integrated Pest Management", "Monthly Progress Reports"],
        targetCrops: ["Sugarcane", "Mustard", "Potato"],
        duration: "4 Months",
        price: 4000,
        frequency: "Weekly check-ins & 2 farm visits/month",
        limitations: "Standard service region only.",
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    ],

    supervisions: [],

     idCounters: {
       users: 32,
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
        plans: 3,
        supervisions: 0,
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
    const maxId = Math.max(...collection.map((item: any) => Number(item.id) || 0));
    if (inMemoryStore.idCounters[entity] <= maxId) {
      inMemoryStore.idCounters[entity] = maxId;
    }
  }
  return ++inMemoryStore.idCounters[entity];
}

export function getStoreForSave(): any {
  return JSON.parse(JSON.stringify(inMemoryStore));
}

export async function saveStore(): Promise<void> {
  await saveData(getStoreForSave());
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
     inMemoryStore.supervisorVerifications = loadedData.supervisorVerifications || [];
     inMemoryStore.plans = (loadedData.plans && loadedData.plans.length) ? loadedData.plans : getSeedData().plans;
     inMemoryStore.supervisions = loadedData.supervisions || [];
     inMemoryStore.idCounters = {
      ...getSeedData().idCounters,
      ...(loadedData.idCounters || {})
    };

    // Clean up any historical duplicate names in loaded users
    for (const u of inMemoryStore.users) {
      if (u.name) {
        const parts = u.name.trim().split(/\s+/).filter(Boolean);
        if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
          u.name = parts[0];
          u.firstName = parts[0];
          u.lastName = "";
        }
      }
    }
    console.log("📂 Data loaded from file");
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
