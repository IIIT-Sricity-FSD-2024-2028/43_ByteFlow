import { DataSource } from "typeorm";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";
import { Notification } from "../notifications/entities/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { User } from "../users/entities/user.entity";
import { SupportAttachment } from "./entities/support-attachment.entity";
import { SupportCategory } from "./entities/support-category.entity";
import { SupportFeedback } from "./entities/support-feedback.entity";
import { SupportKbArticle } from "./entities/support-kb-article.entity";
import { SupportMessage } from "./entities/support-message.entity";
import { SupportSettings } from "./entities/support-settings.entity";
import { SupportSlaPolicy } from "./entities/support-sla-policy.entity";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SupportTicketHistory } from "./entities/support-ticket-history.entity";
import { SupportAccessService } from "./support.access";
import { SupportAdminService } from "./support-admin.service";
import { SupportAgentService } from "./support-agent.service";
import { SupportAttachmentsService } from "./support-attachments.service";
import { SupportConfigService } from "./support-config.service";
import { SupportKbService } from "./support-kb.service";
import { SupportNotificationsService } from "./support-notifications.service";
import { SupportSlaService } from "./support-sla.service";
import { SupportTicketsService } from "./support-tickets.service";
import { SupportRepos } from "./support.providers";

export interface GatewayCall {
  kind: "user" | "role";
  target: number | string;
  event: string;
  data: any;
}

export interface GatewayStub {
  calls: GatewayCall[];
  notifyUser(userId: number, event: string, data: any): void;
  notifyRole(role: string, event: string, data: any): void;
}

export interface SupportTestContext {
  ds: DataSource;
  repos: SupportRepos;
  gateway: GatewayStub;
  notifications: SupportNotificationsService;
  access: SupportAccessService;
  config: SupportConfigService;
  sla: SupportSlaService;
  attachments: SupportAttachmentsService;
  tickets: SupportTicketsService;
  agent: SupportAgentService;
  admin: SupportAdminService;
  kb: SupportKbService;
  uploadsDir: string;
  users: {
    farmerA: User;
    farmerB: User;
    supervisor: User;
    agentA: User;
    agentB: User;
    superuser: User;
    admin: User;
  };
  cleanup(): Promise<void>;
}

export function gatewayStub(): GatewayStub {
  const calls: GatewayCall[] = [];
  return {
    calls,
    notifyUser(userId: number, event: string, data: any) {
      calls.push({ kind: "user", target: userId, event, data });
    },
    notifyRole(role: string, event: string, data: any) {
      calls.push({ kind: "role", target: role, event, data });
    },
  };
}

async function makeUser(
  ds: DataSource,
  input: { name: string; email: string; role: string; status?: string },
): Promise<User> {
  const repo = ds.getRepository(User);
  return repo.save(
    repo.create({
      name: input.name,
      firstName: input.name.split(" ")[0],
      email: input.email,
      phone: null,
      role: input.role as any,
      status: input.status || "active",
      isActive: true,
      tokenVersion: 1,
    } as any) as unknown as User,
  );
}

/** Re-seeds the rows the migration normally inserts (TRUNCATE wipes them). */
export async function seedSupportBasics(ds: DataSource): Promise<void> {
  const categories: Array<[string, number, boolean]> = [
    ["Account & Login", 1, true],
    ["Verification", 2, true],
    ["Worker Management", 3, true],
    ["Task Management", 4, true],
    ["Attendance", 5, true],
    ["Wages & Payments", 6, true],
    ["Reports & Analytics", 7, true],
    ["Technical Problems", 8, true],
    ["Other", 9, true],
    ["Retired Category", 10, false],
  ];
  for (const [name, order, active] of categories) {
    await ds.query(
      `INSERT INTO support_categories (name, display_order, is_active)
       VALUES ($1, $2, $3) ON CONFLICT (name) DO NOTHING`,
      [name, order, active],
    );
  }
  await ds.query(
    `INSERT INTO support_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`,
  );
  const policies: Array<[string, number, number, boolean]> = [
    ["URGENT", 60, 480, false],
    ["HIGH", 240, 1440, false],
    ["MEDIUM", 480, 4320, true],
    ["LOW", 1440, 7200, true],
  ];
  for (const [priority, first, resolution, business] of policies) {
    await ds.query(
      `INSERT INTO support_sla_policies
         (priority, first_response_minutes, resolution_minutes, use_business_hours)
       VALUES ($1, $2, $3, $4) ON CONFLICT (priority) DO NOTHING`,
      [priority, first, resolution, business],
    );
  }
}

/**
 * Builds the support services against the real PostgreSQL test database
 * (TEST_DATABASE_URL → byteflow_care_test) with real repositories and the real
 * NotificationsService; only the socket gateway is stubbed.
 */
export async function createSupportTestContext(): Promise<SupportTestContext> {
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), "support-uploads-"));
  process.env.SUPPORT_UPLOADS_DIR = uploadsDir;

  const ds = createTestDataSource();
  await ds.initialize();
  await resetTestDatabase(ds);
  await seedSupportBasics(ds);

  const repos: SupportRepos = {
    dataSource: ds,
    users: ds.getRepository(User) as any,
    tickets: ds.getRepository(SupportTicket) as any,
    messages: ds.getRepository(SupportMessage) as any,
    attachments: ds.getRepository(SupportAttachment) as any,
    history: ds.getRepository(SupportTicketHistory) as any,
    feedback: ds.getRepository(SupportFeedback) as any,
    categories: ds.getRepository(SupportCategory) as any,
    policies: ds.getRepository(SupportSlaPolicy) as any,
    settings: ds.getRepository(SupportSettings) as any,
    articles: ds.getRepository(SupportKbArticle) as any,
  };

  const gateway = gatewayStub();
  const notificationsService = new NotificationsService(
    ds.getRepository(Notification),
    ds.getRepository(User),
  );
  const access = new SupportAccessService(repos);
  const config = new SupportConfigService(repos);
  const notifications = new SupportNotificationsService(
    repos,
    notificationsService,
    gateway as any,
  );
  const sla = new SupportSlaService(repos, config, notifications);
  const attachments = new SupportAttachmentsService(repos, access);
  const tickets = new SupportTicketsService(
    repos,
    access,
    config,
    sla,
    notifications,
    attachments,
  );
  const agent = new SupportAgentService(
    repos,
    access,
    tickets,
    attachments,
    notifications,
  );
  const admin = new SupportAdminService(repos, access, tickets, agent, notifications);
  const kb = new SupportKbService(repos);

  const users = {
    farmerA: await makeUser(ds, {
      name: "Farmer A",
      email: "farmer.a@test.local",
      role: "Farmer",
    }),
    farmerB: await makeUser(ds, {
      name: "Farmer B",
      email: "farmer.b@test.local",
      role: "Farmer",
    }),
    supervisor: await makeUser(ds, {
      name: "Supervisor One",
      email: "supervisor@test.local",
      role: "Supervisor",
    }),
    agentA: await makeUser(ds, {
      name: "Agent A",
      email: "agent.a@test.local",
      role: "CustomerCareAgent",
    }),
    agentB: await makeUser(ds, {
      name: "Agent B",
      email: "agent.b@test.local",
      role: "CustomerCareAgent",
    }),
    superuser: await makeUser(ds, {
      name: "Super User",
      email: "superuser@test.local",
      role: "Superuser",
    }),
    admin: await makeUser(ds, {
      name: "Admin One",
      email: "admin1@test.local",
      role: "Admin1",
    }),
  };

  return {
    ds,
    repos,
    gateway,
    notifications,
    access,
    config,
    sla,
    attachments,
    tickets,
    agent,
    admin,
    kb,
    uploadsDir,
    users,
    async cleanup() {
      await ds.destroy();
      fs.rmSync(uploadsDir, { recursive: true, force: true });
    },
  };
}

export const actor = (user: User, role?: string) => ({
  userId: Number(user.id),
  role: role || String(user.role),
});

export function pngBuffer(): Buffer {
  return Buffer.from(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082",
    "hex",
  );
}

export function fakeFile(
  overrides: Partial<{
    originalname: string;
    mimetype: string;
    size: number;
    buffer: Buffer;
  }> = {},
): Express.Multer.File {
  const buffer = overrides.buffer ?? pngBuffer();
  return {
    originalname: overrides.originalname ?? "screenshot.png",
    mimetype: overrides.mimetype ?? "image/png",
    size: overrides.size ?? buffer.length,
    buffer,
    fieldname: "file",
    encoding: "7bit",
    destination: "",
    filename: "",
    path: "",
    stream: undefined as any,
  } as unknown as Express.Multer.File;
}
