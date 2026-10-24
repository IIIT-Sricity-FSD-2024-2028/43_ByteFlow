/**
 * Legacy JSON → PostgreSQL importer.
 *
 * Safety properties:
 *  - never modifies or deletes the source JSON
 *  - runs in a single transaction
 *  - preserves ids and inserts with ON CONFLICT DO NOTHING semantics
 *    (existing rows are counted as skipped, never overwritten unless --overwrite)
 *  - invalid / orphaned rows go to migration_quarantine with a reason
 *  - every raw payload is retained in migration_archive
 *  - rerunning is idempotent
 *
 * Usage:
 *   npm run db:import -- --file data/byteflow-data.json --dry-run
 *   npm run db:import -- --file data/byteflow-data.json --confirm
 *   npm run db:import -- --file data/byteflow-data.json --confirm --overwrite
 */
import "reflect-metadata";
import "dotenv/config";
import * as fs from "fs";
import * as path from "path";
import * as bcrypt from "bcryptjs";
import { DataSource, EntityManager, ObjectLiteral } from "typeorm";
import { buildDataSourceOptions } from "./data-source";
import { ALL_ENTITIES } from "./entities";
import { User } from "../users/entities/user.entity";
import { Farmer } from "../farmers/entities/farmer.entity";
import { Crop } from "../crops/entities/crop.entity";
import { Task, TaskWorker } from "../tasks/entities/task.entity";
import { Attendance } from "../attendance/entities/attendance.entity";
import { Wage } from "../wages/entities/wage.entity";
import { Leave } from "../leaves/entities/leave.entity";
import { Resource } from "../resources/entities/resource.entity";
import { Issue } from "../issues/entities/issue.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Suggestion } from "../suggestions/entities/suggestion.entity";
import { WorkerPayment } from "../worker-payments/entities/worker-payment.entity";
import { Message } from "../messages/entities/message.entity";
import { Finance } from "../finance/entities/finance.entity";
import { SecurityEvent } from "../security-events/entities/security-event.entity";
import { TechnicalError } from "../technical-errors/entities/technical-error.entity";
import { OperationalAlert } from "../operations/entities/operational-alert.entity";
import { OperationalIncident } from "../operations/entities/operational-incident.entity";
import { SystemError } from "../operations/entities/system-error.entity";
import { RolePermission, UserPermission } from "../permissions/entities/permission.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Payment } from "../payments/entities/payment.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { AdminAuditLog } from "../admin/entities/admin-audit-log.entity";
import { Escalation } from "../admin/entities/escalation.entity";
import { VerificationAuditLog } from "../verification-admin/entities/verification-audit-log.entity";
import { SystemLogRecord } from "../common/logging/entities/system-log.entity";
import { SystemEventRecord } from "../common/logging/entities/system-event.entity";
import { ApiHealthRecord } from "../common/logging/entities/api-health-record.entity";
import { MigrationArchive } from "./entities/migration-archive.entity";
import { MigrationQuarantine } from "./entities/migration-quarantine.entity";

type Cli = {
  file: string;
  dryRun: boolean;
  confirm: boolean;
  overwrite: boolean;
  reportPath: string;
};

function parseArgs(): Cli {
  const args = process.argv.slice(2);
  const get = (name: string, fallback?: string) => {
    const i = args.indexOf(name);
    if (i === -1) return fallback;
    return args[i + 1] ?? fallback;
  };
  const has = (name: string) => args.includes(name);
  return {
    file: get("--file", path.join(process.cwd(), "data", "byteflow-data.json")),
    dryRun: has("--dry-run"),
    confirm: has("--confirm"),
    overwrite: has("--overwrite"),
    reportPath: get(
      "--report",
      path.join(process.cwd(), "data", "migration-report.json"),
    ),
  };
}

// Insert order respects foreign keys.
const COLLECTIONS: Array<{ key: string; entity: any; table: string; idType?: "serial" | "string" }> = [
  { key: "users", entity: User, table: "users" },
  { key: "farmers", entity: Farmer, table: "farmers" },
  { key: "rolePermissions", entity: RolePermission, table: "role_permissions" },
  { key: "userPermissions", entity: UserPermission, table: "user_permissions" },
  { key: "finance", entity: Finance, table: "finance" },
  { key: "resources", entity: Resource, table: "resources" },
  { key: "crops", entity: Crop, table: "crops" },
  { key: "inspectionRequests", entity: InspectionRequest, table: "inspection_requests" },
  { key: "tasks", entity: Task, table: "tasks" },
  { key: "attendance", entity: Attendance, table: "attendance" },
  { key: "wages", entity: Wage, table: "wages" },
  { key: "leaves", entity: Leave, table: "leaves" },
  { key: "issues", entity: Issue, table: "issues" },
  { key: "inspections", entity: Inspection, table: "inspections" },
  { key: "suggestions", entity: Suggestion, table: "suggestions" },
  { key: "workerPayments", entity: WorkerPayment, table: "worker_payments" },
  { key: "messages", entity: Message, table: "messages" },
  { key: "incidents", entity: OperationalIncident, table: "incidents" },
  { key: "alerts", entity: OperationalAlert, table: "alerts" },
  { key: "systemErrors", entity: SystemError, table: "system_errors" },
  { key: "technicalErrors", entity: TechnicalError, table: "technical_errors" },
  { key: "securityEvents", entity: SecurityEvent, table: "security_events" },
  { key: "payments", entity: Payment, table: "payments" },
  { key: "supervisions", entity: Supervision, table: "supervisions" },
  { key: "notifications", entity: Notification, table: "notifications" },
  { key: "workerFarmerRequests", entity: WorkerFarmerRequest, table: "worker_farmer_requests" },
  { key: "supervisorVerifications", entity: SupervisorVerification, table: "supervisor_verifications" },
  { key: "adminAuditLogs", entity: AdminAuditLog, table: "admin_audit_logs", idType: "string" },
  { key: "escalations", entity: Escalation, table: "escalations" },
  { key: "verificationAuditLog", entity: VerificationAuditLog, table: "verification_audit_log" },
  { key: "systemLogs", entity: SystemLogRecord, table: "system_logs" },
  { key: "systemEvents", entity: SystemEventRecord, table: "system_events" },
  { key: "apiHealthRecords", entity: ApiHealthRecord, table: "api_health_records" },
];

const NUM = (v: any): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const INT = (v: any): number | null => {
  const n = NUM(v);
  return n === null ? null : Math.trunc(n);
};
const STR = (v: any): string | null =>
  v === undefined || v === null ? null : String(v);
const ARR = (v: any): any[] => {
  if (Array.isArray(v)) return v;
  if (v === undefined || v === null || v === "") return [];
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* comma separated */
    }
    return v.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
};
const DATE = (v: any): Date | null => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const BOOL = (v: any): boolean | null =>
  v === undefined || v === null ? null : Boolean(v);

function normalizeUser(raw: any, stats: any): any {
  let password = raw.password ?? null;
  if (password && !/^\$2[aby]\$/.test(password)) {
    password = bcrypt.hashSync(String(password), 10);
    stats.rehashedPasswords++;
  }
  const name = STR(raw.name) || [raw.firstName, raw.lastName].filter(Boolean).join(" ") || `User ${raw.id}`;
  return {
    id: INT(raw.id),
    name,
    firstName: STR(raw.firstName) || name.split(" ")[0] || name,
    lastName: STR(raw.lastName),
    phone: STR(raw.phone),
    email: STR(raw.email),
    password,
    role: STR(raw.role) || "Worker",
    field: STR(raw.field ?? raw.assignedLocation),
    assignedSupervisorId: INT(raw.assignedSupervisorId),
    assignedFarmerId: INT(raw.assignedFarmerId),
    assignedSupervisorName: STR(raw.assignedSupervisorName),
    status: STR(raw.status) || "active",
    attendance: INT(raw.attendance) ?? 0,
    tasks: INT(raw.tasks) ?? 0,
    joinedDate: STR(raw.joinedDate),
    createdBy: INT(raw.createdBy),
    jobTitle: STR(raw.jobTitle),
    skills: ARR(raw.skills),
    farmerProfileCompleted: Boolean(raw.farmerProfileCompleted),
    farmerProfile: raw.farmerProfile ?? null,
    attendanceLocation: raw.attendanceLocation ?? null,
    dailyWageRate: NUM(raw.dailyWageRate),
    lastInspection: STR(raw.lastInspection),
    tokenVersion: INT(raw.tokenVersion) ?? 0,
    paymentStatus: STR(raw.paymentStatus),
    paymentConfirmedAt: DATE(raw.paymentConfirmedAt),
    isActive: BOOL(raw.isActive),
    isAvailable: BOOL(raw.isAvailable),
    isVerified: BOOL(raw.isVerified),
    approvedByAdmin: BOOL(raw.approvedByAdmin),
    approvedAt: DATE(raw.approvedAt),
    rejectionReason: STR(raw.rejectionReason),
    certifications: raw.certifications ?? null,
    verificationDocuments: raw.verificationDocuments ?? null,
    activePlanId: INT(raw.activePlanId),
    activePlanCode: STR(raw.activePlanCode),
    activePlanTitle: STR(raw.activePlanTitle),
    resetTokenHash: STR(raw.resetTokenHash),
    resetToken: STR(raw.resetToken),
    resetExpiry: DATE(raw.resetExpiry),
    resetAttempts: INT(raw.resetAttempts),
    resetSentAt: DATE(raw.resetSentAt),
    deletedAt: DATE(raw.deletedAt),
    createdAt: DATE(raw.createdAt) || new Date(),
    updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
  };
}

function normalizeCrop(raw: any): any {
  return {
    id: INT(raw.id),
    name: STR(raw.name ?? raw.cropName) || `Crop ${raw.id}`,
    variety: STR(raw.variety),
    area: NUM(raw.area) ?? 0,
    field: STR(raw.field ?? raw.fieldLocation),
    season: STR(raw.season),
    sowingDate: STR(raw.sowingDate ?? raw.plantingDate),
    harvestDate: STR(raw.harvestDate),
    status: STR(raw.status) || "growing",
    health: INT(raw.health) ?? 0,
    irrigationType: STR(raw.irrigationType),
    soilType: STR(raw.soilType),
    estimatedBudget: NUM(raw.estimatedBudget) ?? 0,
    expectedYield: NUM(raw.expectedYield) ?? 0,
    notes: STR(raw.notes),
    createdBy: INT(raw.createdBy) ?? 1,
    assignedSupervisorId: INT(raw.assignedSupervisorId),
    activities: raw.activities ?? null,
    timeline: raw.timeline ?? null,
    timelineStatus: STR(raw.timelineStatus),
    timelineConfirmedBy: INT(raw.timelineConfirmedBy),
    timelineConfirmedAt: STR(raw.timelineConfirmedAt),
    createdAt: DATE(raw.createdAt) || new Date(),
    updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
  };
}

function normalizeTask(raw: any): any {
  const workers = ARR(raw.assignedWorkers);
  const workerId = INT(raw.workerId);
  if (workerId && !workers.map(Number).includes(workerId)) workers.push(workerId);
  return {
    id: INT(raw.id),
    title: STR(raw.title ?? raw.taskName) || `Task ${raw.id}`,
    description: STR(raw.description ?? raw.desc ?? raw.shortDesc ?? raw.instructions),
    detailedDescription: STR(raw.detailedDescription),
    status: STR(raw.status) || "pending",
    priority: STR(raw.priority) || "medium",
    deadline: STR(raw.deadline ?? raw.dueDate),
    deadlineTime: STR(raw.deadlineTime),
    location: STR(raw.location ?? raw.field),
    fieldSize: STR(raw.fieldSize),
    distance: STR(raw.distance),
    duration: STR(raw.duration),
    currentWorkers: INT(raw.currentWorkers) ?? workers.length,
    totalWorkers: INT(raw.totalWorkers) ?? Math.max(workers.length, 1),
    equipment: ARR(raw.equipment),
    createdBy: INT(raw.createdBy) ?? 1,
    cropId: INT(raw.cropId),
    inspectionRequestId: INT(raw.inspectionRequestId),
    progress: INT(raw.progress) ?? 0,
    createdAt: DATE(raw.createdAt) || new Date(),
    updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
    __workers: workers.map(Number).filter((n) => Number.isFinite(n) && n > 0),
  };
}

function normalizeInspection(raw: any, farmerIds: Set<number>): any {
  const farmerId = INT(raw.farmerId) ?? INT(raw.farmId);
  return {
    id: INT(raw.id),
    farmName: STR(raw.farmName) || `Legacy inspection ${raw.id}`,
    farmId: STR(raw.farmId),
    farmerId: farmerId && farmerIds.has(farmerId) ? farmerId : null,
    inspectionDate: STR(raw.inspectionDate ?? raw.date),
    inspectorName: STR(raw.inspectorName),
    score: INT(raw.score) ?? 0,
    status: STR(raw.status) || "draft",
    weather: STR(raw.weather),
    inspectionType: STR(raw.inspectionType),
    complianceItems: ARR(raw.complianceItems),
    observations: STR(raw.observations ?? raw.findings),
    recommendations: STR(raw.recommendations),
    followUpRequired: STR(raw.followUpRequired) || "no",
    followUpDate: STR(raw.followUpDate),
    priority: STR(raw.priority),
    submittedAt: STR(raw.submittedAt),
    cropId: INT(raw.cropId),
    attachments: ARR(raw.attachments),
    createdBy: INT(raw.createdBy ?? raw.inspectorId),
    createdAt: DATE(raw.createdAt) || new Date(),
    updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
  };
}

async function main() {
  const cli = parseArgs();
  if (!fs.existsSync(cli.file)) {
    throw new Error(`JSON data file not found: ${cli.file}`);
  }
  if (!cli.dryRun && !cli.confirm) {
    throw new Error("Refusing to import without --confirm (use --dry-run to preview).");
  }

  const raw = JSON.parse(fs.readFileSync(cli.file, "utf8"));
  const ds: DataSource = new DataSource(buildDataSourceOptions());
  await ds.initialize();
  console.log(`[import] source: ${cli.file}`);
  console.log(`[import] target: ${(process.env.DATABASE_URL || "").replace(/:[^:@]*@/, ":***@")}`);

  const report: any = {
    startedAt: new Date().toISOString(),
    source: cli.file,
    mode: cli.dryRun ? "dry-run" : cli.overwrite ? "overwrite" : "insert-only",
    collections: {},
    totals: { read: 0, inserted: 0, skipped: 0, quarantined: 0, archived: 0, rehashedPasswords: 0 },
  };

  const qr = ds.createQueryRunner();
  await qr.connect();
  await qr.startTransaction();
  const manager = qr.manager;

  try {
    const existingUserIds = new Set(
      (await manager.query(`SELECT id FROM users`)).map((r: any) => Number(r.id)),
    );
    const userIds = new Set<number>([
      ...existingUserIds,
      ...(raw.users || []).map((u: any) => Number(u.id)).filter((n: number) => Number.isFinite(n)),
    ]);
    const farmerIds = new Set<number>(
      (raw.users || []).filter((u: any) => u.role === "Farmer").map((u: any) => Number(u.id)),
    );

    for (const spec of COLLECTIONS) {
      const records: any[] = Array.isArray(raw[spec.key]) ? raw[spec.key] : [];
      const stats = {
        read: records.length,
        inserted: 0,
        skipped: 0,
        quarantined: 0,
        archived: 0,
      };
      report.collections[spec.key] = stats;
      report.totals.read += records.length;

      if (records.length === 0) continue;
      console.log(`[import] ${spec.key}: ${records.length} read`);

      // Archive raw payloads once per collection (idempotent on rerun).
      const archivedCount = await manager.query(
        `SELECT count(*)::int AS c FROM migration_archive WHERE collection = $1`,
        [spec.key],
      );
      if (!cli.dryRun && Number(archivedCount[0]?.c || 0) === 0) {
        for (let i = 0; i < records.length; i += 500) {
          const chunk = records.slice(i, i + 500);
          await manager.insert(
            MigrationArchive,
            chunk.map((r) => ({
              collection: spec.key,
              recordId: r?.id === undefined ? null : String(r.id),
              payload: r,
            })),
          );
          stats.archived += chunk.length;
          report.totals.archived += chunk.length;
        }
      }

      const rows: any[] = [];
      const seenUnique = new Map<string, Set<string>>();
      const quarantine = (record: any, reason: string) => {
        stats.quarantined++;
        report.totals.quarantined++;
        if (!cli.dryRun) {
          pendingQuarantine.push({
            collection: spec.key,
            recordId: record?.id === undefined ? null : String(record.id),
            reason,
            payload: record,
          });
        }
      };

      for (const record of records) {
        if (!record || typeof record !== "object") {
          quarantine(record, "not an object");
          continue;
        }
        const duplicate = detectDuplicate(spec.key, record, seenUnique);
        if (duplicate) {
          quarantine(record, duplicate);
          continue;
        }
        let row: any;
        try {
          row = normalizeRecord(spec.key, record, { userIds, farmerIds }, report);
        } catch (err: any) {
          quarantine(record, `normalize: ${err.message}`);
          continue;
        }
        if (!row) {
          quarantine(record, "missing id");
          continue;
        }
        const fkError = validateForeignKeys(spec.key, row, userIds);
        if (fkError) {
          quarantine(record, fkError);
          continue;
        }
        rows.push(row);
      }

      if (cli.dryRun) {
        stats.inserted = rows.length;
        report.totals.inserted += rows.length;
        continue;
      }

      const columns = manager.connection.getMetadata(spec.entity).columns;
      const clean = rows.map((r) => {
        const out: any = {};
        for (const c of columns) out[c.propertyName] = r[c.propertyName] === undefined ? null : r[c.propertyName];
        return out;
      });

      let toInsert = clean;
      if (!cli.overwrite) {
        const existingIds = await existingIdSet(manager, spec);
        toInsert = clean.filter((r) => !existingIds.has(String(r.id)));
        stats.skipped = clean.length - toInsert.length;
        report.totals.skipped += stats.skipped;
      }

      // Natural-key de-duplication for tables without meaningful id reuse.
      if (spec.key === "rolePermissions") {
        const existing = await manager.query(`SELECT role, module, action FROM role_permissions`);
        const keys = new Set(existing.map((r: any) => `${r.role}|${r.module}|${r.action}`));
        const before = toInsert.length;
        toInsert = toInsert.filter((r) => !keys.has(`${r.role}|${r.module}|${r.action}`));
        stats.skipped += before - toInsert.length;
        report.totals.skipped += before - toInsert.length;
      }
      if (spec.key === "userPermissions") {
        const existing = await manager.query(`SELECT user_id, module, action FROM user_permissions`);
        const keys = new Set(existing.map((r: any) => `${r.user_id}|${r.module}|${r.action}`));
        const before = toInsert.length;
        toInsert = toInsert.filter((r) => !keys.has(`${r.userId}|${r.module}|${r.action}`));
        stats.skipped += before - toInsert.length;
        report.totals.skipped += before - toInsert.length;
      }

      if (toInsert.length > 0) {
        for (let i = 0; i < toInsert.length; i += 500) {
          const chunk = toInsert.slice(i, i + 500);
          const inserted = await rawInsert(manager, spec.table, columns, chunk, cli.overwrite);
          stats.inserted += inserted;
          stats.skipped += chunk.length - inserted;
          report.totals.inserted += inserted;
          report.totals.skipped += chunk.length - inserted;
        }
      }

      // Task → worker join rows (derived, not a legacy collection).
      if (spec.key === "tasks" && !cli.dryRun) {
        const taskRows = rows.filter((r) => Array.isArray(r.__workers) && r.__workers.length);
        for (const t of taskRows) {
          const workers = t.__workers.filter((id: number) => userIds.has(Number(id)));
          for (const workerId of workers) {
            await manager
              .createQueryBuilder()
              .insert()
              .into(TaskWorker)
              .values({ taskId: t.id, workerId })
              .orIgnore()
              .execute();
          }
        }
      }

      console.log(
        `[import] ${spec.key}: inserted ${stats.inserted}, skipped ${stats.skipped}, quarantined ${stats.quarantined}`,
      );
    }

    // Flush quarantine rows collected across collections.
    if (!cli.dryRun && pendingQuarantine.length) {
      const existingQ = await manager.query(
        `SELECT collection, record_id, reason FROM migration_quarantine`,
      );
      const qKeys = new Set(
        existingQ.map((q: any) => `${q.collection}|${q.record_id}|${q.reason}`),
      );
      const newQ = pendingQuarantine.filter(
        (q) => !qKeys.has(`${q.collection}|${q.recordId}|${q.reason}`),
      );
      for (let i = 0; i < newQ.length; i += 500) {
        await manager.insert(MigrationQuarantine, newQ.slice(i, i + 500));
      }
    }

    if (!cli.dryRun) {
      // Reset sequences so new inserts do not collide with imported ids.
      const serialTables = COLLECTIONS.filter((c) => c.idType !== "string").map((c) => c.table);
      for (const table of serialTables) {
        const hasId = await manager.query(
          `SELECT 1 FROM information_schema.columns WHERE table_name=$1 AND column_name='id'`,
          [table],
        );
        if (!hasId.length) continue;
        await manager.query(
          `SELECT setval(pg_get_serial_sequence($1, 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM "${table}"), 1), 1), (SELECT MAX(id) FROM "${table}") IS NOT NULL)`,
          [table],
        );
      }
    }

    if (cli.dryRun) {
      await qr.rollbackTransaction();
    } else {
      await qr.commitTransaction();
    }
  } catch (err) {
    await qr.rollbackTransaction();
    throw err;
  } finally {
    await qr.release();
    await ds.destroy();
  }

  report.finishedAt = new Date().toISOString();
  fs.mkdirSync(path.dirname(cli.reportPath), { recursive: true });
  fs.writeFileSync(cli.reportPath, JSON.stringify(report, null, 2));
  console.log(`[import] report: ${cli.reportPath}`);
  console.table(
    Object.fromEntries(
      Object.entries(report.collections).map(([k, v]: any) => [
        k,
        { read: v.read, inserted: v.inserted, skipped: v.skipped, quarantined: v.quarantined },
      ]),
    ),
  );
  console.log(`[import] totals: ${JSON.stringify(report.totals)}`);
}

async function existingIdSet(manager: EntityManager, spec: { table: string }): Promise<Set<string>> {
  const rows = await manager.query(`SELECT id FROM "${spec.table}"`);
  return new Set(rows.map((r: any) => String(r.id)));
}

/**
 * Raw INSERT so imported ids are preserved. TypeORM's insert builder omits
 * generated primary keys, which would silently renumber every record.
 */
async function rawInsert(
  manager: EntityManager,
  table: string,
  columns: any[],
  rows: any[],
  overwrite: boolean,
): Promise<number> {
  if (!rows.length) return 0;
  const names = columns.map((c) => `"${c.databaseName}"`).join(", ");
  const params: any[] = [];
  const tuples = rows.map((row) => {
    const placeholders = columns.map((c) => {
      let value = row[c.propertyName];
      if (value === undefined) value = null;
      if (value !== null && (c.type === "jsonb" || c.type === "json")) {
        value = JSON.stringify(value);
      }
      params.push(value);
      return `$${params.length}`;
    });
    return `(${placeholders.join(", ")})`;
  });

  let sql = `INSERT INTO "${table}" (${names}) VALUES ${tuples.join(", ")}`;
  if (overwrite) {
    const updates = columns
      .filter((c) => !c.isPrimary)
      .map((c) => `"${c.databaseName}" = EXCLUDED."${c.databaseName}"`)
      .join(", ");
    sql += ` ON CONFLICT ("id") DO UPDATE SET ${updates}`;
  } else {
    sql += ` ON CONFLICT DO NOTHING`;
  }
  sql += ` RETURNING "id"`;
  const result = await manager.query(sql, params);
  return Array.isArray(result) ? result.length : 0;
}

function detectDuplicate(
  collection: string,
  record: any,
  seen: Map<string, Set<string>>,
): string | null {
  const checks: Array<{ label: string; key: string | null }> = [];
  const s = (v: any) => (v === undefined || v === null || v === "" ? null : String(v));
  switch (collection) {
    case "users":
      checks.push({ label: "email", key: record.email ? `email:${String(record.email).toLowerCase()}` : null });
      checks.push({ label: "phone", key: record.phone ? `phone:${String(record.phone)}` : null });
      break;
    case "alerts":
      checks.push({ label: "alertId", key: s(record.alertId) });
      break;
    case "systemErrors":
      checks.push({ label: "errorId", key: s(record.errorId) });
      break;
    case "payments":
      checks.push({ label: "txnId", key: s(record.txnId) });
      checks.push({ label: "farmerId", key: s(record.farmerId) });
      break;
    case "supervisorVerifications":
      checks.push({ label: "userId", key: s(record.userId) });
      break;
    case "adminAuditLogs":
      checks.push({ label: "id", key: s(record.id) });
      break;
    case "rolePermissions":
      checks.push({
        label: "roleModuleAction",
        key: record.role && record.module && record.action
          ? `${record.role}|${record.module}|${record.action}`
          : null,
      });
      break;
    case "userPermissions":
      checks.push({
        label: "userModuleAction",
        key: record.userId && record.module && record.action
          ? `${record.userId}|${record.module}|${record.action}`
          : null,
      });
      break;
    case "attendance":
      if (["pending_checkin", "present", "pending_checkout"].includes(record.status || "pending_checkin")) {
        checks.push({ label: "activeSession", key: record.userId && record.date ? `${record.userId}|${record.date}` : null });
      }
      break;
    case "supervisions":
      if (record.status === "accepted") checks.push({ label: "acceptedFarmer", key: s(record.farmerId) });
      break;
    case "workerPayments":
      if (["pending", "paid"].includes(record.status || "pending")) {
        checks.push({
          label: "activePeriod",
          key: record.workerId && record.periodStart && record.periodEnd
            ? `${record.workerId}|${record.periodStart}|${record.periodEnd}`
            : null,
        });
      }
      break;
    case "workerFarmerRequests":
      if (["pending", "accepted"].includes(record.status || "pending")) {
        checks.push({ label: "activeWorker", key: s(record.workerId) });
      }
      break;
    case "escalations":
      checks.push({ label: "signature", key: s(record.signature) });
      break;
    default:
      break;
  }
  for (const check of checks) {
    if (!check.key) continue;
    let set = seen.get(check.label);
    if (!set) {
      set = new Set();
      seen.set(check.label, set);
    }
    if (set.has(check.key)) return `duplicate:${check.label}=${check.key}`;
    set.add(check.key);
  }
  return null;
}

function normalizeRecord(
  collection: string,
  raw: any,
  ctx: { userIds: Set<number>; farmerIds: Set<number> },
  report: any,
): any {
  switch (collection) {
    case "users":
      return normalizeUser(raw, report.totals);
    case "farmers":
      return {
        id: INT(raw.id),
        name: STR(raw.name) || `Farmer ${raw.id}`,
        phone: STR(raw.phone),
        location: STR(raw.location),
        land_area: STR(raw.land_area),
        land_ownership: STR(raw.land_ownership),
        soil_type: STR(raw.soil_type),
        water_source: STR(raw.water_source),
        past_crop: STR(raw.past_crop),
        land_problem: STR(raw.land_problem),
        subscription: raw.subscription ?? null,
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "rolePermissions":
    case "userPermissions":
      return {
        ...raw,
        id: INT(raw.id),
        enabled: Boolean(raw.enabled),
        userId: INT(raw.userId),
        grantedBy: INT(raw.grantedBy),
        expiresAt: DATE(raw.expiresAt),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "finance":
      return {
        id: INT(raw.id) ?? 1,
        revenue: NUM(raw.revenue) ?? 0,
        expenses: raw.expenses ?? {},
        expenseCategories: ARR(raw.expenseCategories),
        createdBy: INT(raw.createdBy),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "resources":
      return {
        id: INT(raw.id),
        name: STR(raw.name) || `Resource ${raw.id}`,
        type: STR(raw.type) || "other",
        quantity: NUM(raw.quantity) ?? 0,
        unit: STR(raw.unit) || "units",
        threshold: NUM(raw.threshold) ?? 0,
        location: STR(raw.location),
        notes: STR(raw.notes),
        status: STR(raw.status) || "good",
        brand: STR(raw.brand),
        targetPests: STR(raw.targetPests),
        suitableCrops: STR(raw.suitableCrops),
        modeOfAction: STR(raw.modeOfAction),
        dosage: STR(raw.dosage),
        preHarvestInterval: STR(raw.preHarvestInterval),
        residualEffect: STR(raw.residualEffect),
        nutrientContent: STR(raw.nutrientContent),
        applicationMethod: STR(raw.applicationMethod),
        timing: STR(raw.timing),
        cropsStage: STR(raw.cropsStage),
        effectiveness: NUM(raw.effectiveness),
        createdBy: INT(raw.createdBy),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "crops":
      return normalizeCrop(raw);
    case "inspectionRequests":
      return {
        id: INT(raw.id),
        farmerId: INT(raw.farmerId),
        farmerName: STR(raw.farmerName) || `Farmer ${raw.farmerId}`,
        supervisorId: INT(raw.supervisorId),
        requestType: STR(raw.requestType) || "inspection",
        status: STR(raw.status) || "pending",
        message: STR(raw.message),
        preferredDate: STR(raw.preferredDate),
        farmName: STR(raw.farmName),
        farmId: STR(raw.farmId),
        respondedBy: INT(raw.respondedBy),
        respondedAt: DATE(raw.respondedAt),
        responseNote: STR(raw.responseNote),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "tasks":
      return normalizeTask(raw);
    case "attendance":
      return {
        id: INT(raw.id),
        userId: INT(raw.userId),
        farmerId: INT(raw.farmerId),
        date: STR(raw.date) || (DATE(raw.createdAt)?.toISOString().slice(0, 10) ?? ""),
        checkIn: STR(raw.checkIn),
        checkOut: STR(raw.checkOut),
        status: STR(raw.status) || "pending_checkin",
        hoursWorked: NUM(raw.hoursWorked) ?? 0,
        checkInLocation: raw.checkInLocation ?? null,
        locationVerification: raw.locationVerification ?? null,
        createdAt: DATE(raw.createdAt) || new Date(),
      };
    case "wages":
      return {
        id: INT(raw.id),
        userId: INT(raw.userId),
        month: STR(raw.month) || "Unknown",
        year: INT(raw.year),
        hoursWorked: NUM(raw.hoursWorked) ?? 0,
        dailyRate: NUM(raw.dailyRate) ?? (NUM(raw.basicWage) ? NUM(raw.basicWage) / 30 : 0),
        totalAmount: NUM(raw.totalAmount) ?? NUM(raw.netWage) ?? 0,
        paymentStatus: STR(raw.paymentStatus) || (raw.status === "paid" ? "paid" : "pending"),
        paymentDate: STR(raw.paymentDate),
        basicWage: NUM(raw.basicWage),
        bonus: NUM(raw.bonus),
        deductions: NUM(raw.deductions),
        netWage: NUM(raw.netWage),
        status: STR(raw.status),
        createdBy: INT(raw.createdBy),
        createdAt: DATE(raw.createdAt) || new Date(),
      };
    case "leaves":
      return {
        id: INT(raw.id),
        userId: INT(raw.userId),
        leaveType: STR(raw.leaveType) || "annual",
        startDate: STR(raw.startDate) || "",
        endDate: STR(raw.endDate) || "",
        totalDays:
          INT(raw.totalDays) ??
          (raw.startDate && raw.endDate
            ? Math.ceil((new Date(raw.endDate).getTime() - new Date(raw.startDate).getTime()) / 86400000) + 1
            : 1),
        reason: STR(raw.reason),
        status: STR(raw.status) || "pending",
        approverId: INT(raw.approverId),
        approvedAt: DATE(raw.approvedAt),
        createdAt: DATE(raw.createdAt) || new Date(),
      };
    case "issues":
      return {
        id: INT(raw.id),
        title: STR(raw.title) || `Issue ${raw.id}`,
        description: STR(raw.description),
        category: STR(raw.category) || "other",
        priority: STR(raw.priority) || "Medium",
        status: STR(raw.status) || "open",
        location: STR(raw.location),
        reporterId: INT(raw.reporterId) ?? 1,
        assigneeId: INT(raw.assigneeId),
        resolutionNotes: STR(raw.resolutionNotes),
        history: ARR(raw.history),
        attachments: ARR(raw.attachments),
        reopenCount: INT(raw.reopenCount) ?? 0,
        escalations: ARR(raw.escalations),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "inspections":
      return normalizeInspection(raw, ctx.farmerIds);
    case "suggestions":
      return {
        id: INT(raw.id),
        farmerId: INT(raw.farmerId),
        farmerName: STR(raw.farmerName) || "",
        supervisorId: INT(raw.supervisorId),
        message: STR(raw.message) || "",
        subject: STR(raw.subject),
        status: STR(raw.status) || "pending",
        responseNote: STR(raw.responseNote),
        respondedBy: INT(raw.respondedBy),
        respondedAt: DATE(raw.respondedAt),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "workerPayments":
      return {
        ...raw,
        id: INT(raw.id),
        farmerId: INT(raw.farmerId),
        workerId: INT(raw.workerId),
        wageRate: NUM(raw.wageRate) ?? 0,
        eligibleDays: INT(raw.eligibleDays) ?? 0,
        totalHoursWorked: NUM(raw.totalHoursWorked) ?? 0,
        calculatedAmount: NUM(raw.calculatedAmount) ?? 0,
        actualAmount: NUM(raw.actualAmount),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "messages":
      return {
        id: INT(raw.id),
        senderId: INT(raw.senderId),
        receiverId: INT(raw.receiverId),
        content: STR(raw.content) || "",
        timestamp: DATE(raw.timestamp) || new Date(),
        isRead: Boolean(raw.isRead),
        createdAt: DATE(raw.createdAt) || DATE(raw.timestamp) || new Date(),
      };
    case "incidents":
      return {
        ...raw,
        id: INT(raw.id),
        notes: ARR(raw.notes),
        timeline: ARR(raw.timeline),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
        resolvedAt: DATE(raw.resolvedAt),
      };
    case "alerts":
      return {
        ...raw,
        id: INT(raw.id),
        occurrenceCount: INT(raw.occurrenceCount) ?? 1,
        firstSeenAt: DATE(raw.firstSeenAt) || new Date(),
        lastSeenAt: DATE(raw.lastSeenAt) || new Date(),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "systemErrors":
      return {
        ...raw,
        id: INT(raw.id),
        statusCode: INT(raw.statusCode),
        notes: ARR(raw.notes),
        statusHistory: ARR(raw.statusHistory),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "technicalErrors":
      return {
        ...raw,
        id: INT(raw.id),
        timestamp: DATE(raw.timestamp) || new Date(),
        statusCode: INT(raw.statusCode) ?? 500,
        adminNotes: ARR(raw.adminNotes),
        createdAt: DATE(raw.createdAt) || DATE(raw.timestamp) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "securityEvents":
      return {
        ...raw,
        id: INT(raw.id),
        timestamp: DATE(raw.timestamp) || new Date(),
        statusCode: INT(raw.statusCode),
        userId: STR(raw.userId),
      };
    case "payments":
      return {
        ...raw,
        id: INT(raw.id),
        farmerId: INT(raw.farmerId),
        supervisorId: INT(raw.supervisorId),
        planId: INT(raw.planId),
        amount: NUM(raw.amount) ?? 0,
        grossAmount: NUM(raw.grossAmount),
        organizationAmount: NUM(raw.organizationAmount),
        supervisorAmount: NUM(raw.supervisorAmount),
        organizationDeduction: NUM(raw.organizationDeduction),
        proof: raw.proof ?? null,
        proofReview: raw.proofReview ?? null,
        createdAt: DATE(raw.createdAt) || new Date(),
        paidAt: DATE(raw.paidAt),
      };
    case "supervisions":
      return {
        ...raw,
        id: INT(raw.id),
        farmerId: INT(raw.farmerId),
        supervisorId: INT(raw.supervisorId),
        planId: INT(raw.planId),
        planNumber: INT(raw.planNumber),
        planSnapshot: raw.planSnapshot ?? null,
        farmSizeMultiplier: NUM(raw.farmSizeMultiplier),
        calculatedPrice: NUM(raw.calculatedPrice),
        totalPrice: NUM(raw.totalPrice),
        respondedAt: DATE(raw.respondedAt),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "notifications":
      return {
        ...raw,
        id: INT(raw.id),
        userId: INT(raw.userId),
        read: Boolean(raw.read),
        createdAt: DATE(raw.createdAt) || new Date(),
      };
    case "workerFarmerRequests":
      return {
        ...raw,
        id: INT(raw.id),
        workerId: INT(raw.workerId),
        farmerId: INT(raw.farmerId),
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "supervisorVerifications":
      return {
        ...raw,
        id: INT(raw.id),
        userId: INT(raw.userId),
        documents: ARR(raw.documents),
        certifications: ARR(raw.certifications),
        education: raw.education ?? null,
        experience: raw.experience ?? null,
        createdAt: DATE(raw.createdAt) || new Date(),
        updatedAt: DATE(raw.updatedAt) || DATE(raw.createdAt) || new Date(),
      };
    case "adminAuditLogs":
      return {
        ...raw,
        id: STR(raw.id) || `audit_legacy_${Math.random().toString(36).slice(2, 10)}`,
        actorId: INT(raw.actorId),
        metadata: raw.metadata ?? null,
        timestamp: DATE(raw.timestamp) || new Date(),
      };
    case "escalations":
      return {
        ...raw,
        id: INT(raw.id),
        createdAt: DATE(raw.createdAt) || new Date(),
        resolvedAt: DATE(raw.resolvedAt),
      };
    case "verificationAuditLog":
      return {
        ...raw,
        id: INT(raw.id),
        timestamp: DATE(raw.timestamp) || new Date(),
      };
    case "systemLogs":
      return {
        ...raw,
        id: INT(raw.id),
        timestamp: DATE(raw.timestamp) || new Date(),
        httpStatus: INT(raw.httpStatus),
        userId: INT(raw.userId),
        metadata: raw.metadata ?? null,
      };
    case "systemEvents":
      return {
        ...raw,
        id: INT(raw.id),
        timestamp: DATE(raw.timestamp) || new Date(),
        metadata: raw.metadata ?? null,
      };
    case "apiHealthRecords":
      return {
        ...raw,
        id: INT(raw.id),
        timestamp: DATE(raw.timestamp) || new Date(),
        httpStatus: INT(raw.httpStatus) ?? 0,
        responseTimeMs: INT(raw.responseTimeMs) ?? 0,
      };
    default:
      return { ...raw, id: INT(raw.id) };
  }
}

function validateForeignKeys(collection: string, row: any, userIds: Set<number>): string | null {
  if (!row.id && row.id !== 0) return "missing id";
  const mustUser = (field: string) => {
    const v = row[field];
    if (v === null || v === undefined) return null;
    if (!userIds.has(Number(v))) return `orphan:${field}=${v} (no such user)`;
    return null;
  };
  switch (collection) {
    case "crops":
      return mustUser("createdBy");
    case "tasks":
      return mustUser("createdBy");
    case "attendance":
      return mustUser("userId");
    case "wages":
      return mustUser("userId");
    case "leaves":
      return mustUser("userId");
    case "issues":
      return mustUser("reporterId");
    case "inspectionRequests":
      return mustUser("farmerId") || mustUser("supervisorId");
    case "workerPayments":
      return mustUser("farmerId") || mustUser("workerId");
    case "messages":
      return mustUser("senderId") || mustUser("receiverId");
    case "payments":
      return mustUser("farmerId") || mustUser("supervisorId");
    case "supervisions":
      return mustUser("farmerId") || mustUser("supervisorId");
    case "notifications":
      return mustUser("userId");
    case "workerFarmerRequests":
      return mustUser("workerId") || mustUser("farmerId");
    case "supervisorVerifications":
      return mustUser("userId");
    case "userPermissions":
      return mustUser("userId");
    case "suggestions":
      return mustUser("farmerId") || mustUser("supervisorId");
    default:
      return null;
  }
}

const pendingQuarantine: any[] = [];

main().catch((err) => {
  console.error("[import] FAILED:", err);
  process.exit(1);
});
