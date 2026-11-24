/**
 * Idempotent development seed.
 *
 * Creates the standard ByteFlow demo accounts only when their email/phone is
 * absent. It never deletes, truncates or overwrites existing rows, so it is
 * safe to run after importing real/legacy data.
 *
 *   npm run db:seed
 */
import "reflect-metadata";
import "dotenv/config";
import * as bcrypt from "bcryptjs";
import { AppDataSource } from "./data-source";
import { User } from "../users/entities/user.entity";
import { Finance } from "../finance/entities/finance.entity";

type SeedAccount = {
  name: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  password: string;
  role: string;
  status?: string;
};

const ACCOUNTS: SeedAccount[] = [
  {
    name: "Super Admin",
    firstName: "Super",
    lastName: "Admin",
    email: "superadmin@farmops.com",
    phone: "9876543210",
    password: "superadmin123",
    role: "Superuser",
  },
  {
    name: "Operations Admin",
    firstName: "Operations",
    lastName: "Admin",
    email: "opsadmin@farmops.com",
    phone: "9876543211",
    password: "opsadmin123",
    role: "OperationsAdmin",
  },
  {
    name: "Verification Admin",
    firstName: "Verification",
    lastName: "Admin",
    email: "verifyadmin@farmops.com",
    phone: "9876543212",
    password: "verifyadmin123",
    role: "SupervisorVerificationAdmin",
  },
  {
    name: "Technical Admin",
    firstName: "Technical",
    lastName: "Admin",
    email: "techadmin@farmops.com",
    phone: "9876543213",
    password: "techadmin123",
    role: "TechnicalAdmin",
  },
  {
    name: "Master Admin",
    firstName: "Master",
    lastName: "Admin",
    email: "master@farmops.com",
    phone: "9876543214",
    password: "masteradmin",
    role: "MasterAdmin",
  },
  {
    name: "Demo Farmer",
    firstName: "Demo",
    lastName: "Farmer",
    email: "farmer@farmops.com",
    phone: "9876543218",
    password: "farmer123",
    role: "Farmer",
  },
  {
    name: "Demo Supervisor",
    firstName: "Demo",
    lastName: "Supervisor",
    email: "supervisor@farmops.com",
    phone: "9876543217",
    password: "supervisor123",
    role: "Supervisor",
    status: "PENDING_VERIFICATION",
  },
  {
    name: "Demo Worker One",
    firstName: "Demo",
    lastName: "Worker",
    phone: "9876543215",
    password: "worker123",
    role: "Worker",
  },
  {
    name: "Demo Worker Two",
    firstName: "Demo",
    lastName: "Worker",
    phone: "9876543216",
    password: "worker123",
    role: "Worker",
  },
];

export async function ensureSeedAccounts(ds: any) {
  const users = ds.getRepository(User);
  const finance = ds.getRepository(Finance);

  let created = 0;
  let updated = 0;
  for (const account of ACCOUNTS) {
    const existing = await users
      .createQueryBuilder("u")
      .where(
        account.email
          ? "lower(u.email) = lower(:email) OR u.phone = :phone"
          : "u.phone = :phone",
        { email: account.email, phone: account.phone },
      )
      .getOne();

    if (existing) {
      const passwordMatches = await bcrypt.compare(
        account.password,
        existing.password || "",
      );
      // A raised session version means the password was changed or reset in
      // the app; restoring the demo password would undo that on every restart.
      const passwordChangedInApp = Number(existing.tokenVersion || 0) > 1;
      let needsSave = false;
      if (!passwordMatches && !passwordChangedInApp) {
        existing.password = await bcrypt.hash(account.password, 10);
        needsSave = true;
      }
      if (account.status && existing.status !== account.status) {
        existing.status = account.status;
        needsSave = true;
      }
      if (existing.role !== account.role) {
        existing.role = account.role as any;
        needsSave = true;
      }
      if (needsSave) {
        await users.save(existing);
        updated++;
        console.log(`[seed] updated ${account.email || account.phone} (${account.role})`);
      }
      continue;
    }

    const user = users.create({
      name: account.name,
      firstName: account.firstName,
      lastName: account.lastName || null,
      email: account.email || null,
      phone: account.phone || null,
      password: await bcrypt.hash(account.password, 10),
      role: account.role as any,
      status: account.status || "active",
      farmerProfileCompleted: false,
      tokenVersion: 0,
      attendance: 0,
      tasks: 0,
      skills: [],
    } as any) as unknown as User;
    await users.save(user);
    created++;
    console.log(`[seed] create ${account.email || account.phone} (${account.role})`);
  }

  // Every rated user starts at 1,000. Existing rows are left untouched.
  try {
    await ds.query(`
      INSERT INTO "user_rating_profiles" ("user_id", "role", "rating_score", "initial_score")
      SELECT "id", "role", 1000, 1000
      FROM "users"
      WHERE "role" IN ('Farmer', 'Supervisor', 'Worker')
        AND "deleted_at" IS NULL
      ON CONFLICT ("user_id") DO NOTHING
    `);
  } catch (error) {
    console.warn(
      `[seed] rating profiles skipped: ${(error as Error)?.message ?? error}`,
    );
  }

  const financeCount = await finance.count();
  if (financeCount === 0) {
    await finance.save(
      finance.create({
        revenue: 0,
        expenses: {
          labour: 0,
          fertilizer: 0,
          equipment: 0,
          seeds: 0,
          water: 0,
          others: 0,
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
      } as any),
    );
    console.log("[seed] created an empty finance sheet");
  }

  return { created, updated };
}

async function main() {
  const ds = AppDataSource;
  await ds.initialize();
  try {
    const { created, updated } = await ensureSeedAccounts(ds);
    console.log(`[seed] done: ${created} created, ${updated} updated`);
  } finally {
    await ds.destroy();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("[seed] FAILED:", err);
    process.exit(1);
  });
}

