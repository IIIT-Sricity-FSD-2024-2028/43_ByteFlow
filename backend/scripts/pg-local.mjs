#!/usr/bin/env node
/**
 * ByteFlow local PostgreSQL cluster (Windows, Linux, macOS).
 *
 * Creates and manages a user-owned PostgreSQL 17 cluster. No sudo, no system
 * service, no shared credentials.
 *
 *   node scripts/pg-local.mjs init     # cluster + databases + backend/.env
 *   node scripts/pg-local.mjs start
 *   node scripts/pg-local.mjs stop
 *   node scripts/pg-local.mjs status
 *   node scripts/pg-local.mjs dbs      # ensure byteflow + byteflow_test exist
 *   node scripts/pg-local.mjs url      # print the connection URL (password included)
 *   node scripts/pg-local.mjs psql     # open psql on the byteflow database
 *
 * Override with: BYTEFLOW_PGPORT, BYTEFLOW_PGDATA, BYTEFLOW_PGUSER, BYTEFLOW_PGSOCKET, PGBIN
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = resolve(SCRIPT_DIR, "..");
const IS_WINDOWS = process.platform === "win32";
const PGDATA = process.env.BYTEFLOW_PGDATA || join(BACKEND_DIR, ".pgdata");
const PGSOCKET = process.env.BYTEFLOW_PGSOCKET || join(BACKEND_DIR, ".pgsocket");
const PGPORT = process.env.BYTEFLOW_PGPORT || "55432";
const PGUSER = process.env.BYTEFLOW_PGUSER || "byteflow";
const PASSWORD_FILE = join(BACKEND_DIR, ".pgpassword");
const LOG_FILE = join(PGDATA, "server.log");
const ENV_FILE = join(BACKEND_DIR, ".env");
const ENV_EXAMPLE = join(BACKEND_DIR, ".env.example");
const DATABASES = ["byteflow", "byteflow_test"];

let PGBIN = "";

function exe(name) {
  return IS_WINDOWS ? `${name}.exe` : name;
}

function log(message) {
  console.log(`[pg-local] ${message}`);
}

function die(message) {
  console.error(`[pg-local] ERROR: ${message}`);
  process.exit(1);
}

function newestFirst(a, b) {
  return parseFloat(b) - parseFloat(a) || b.localeCompare(a);
}

function clusterMajorVersion() {
  try {
    return readFileSync(join(PGDATA, "PG_VERSION"), "utf8").trim();
  } catch {
    return "";
  }
}

function binMajorVersion(pbin) {
  try {
    const probe = spawnSync(join(pbin, exe("pg_ctl")), ["--version"], {
      encoding: "utf8",
      windowsHide: true,
    });
    const text = `${probe.stdout || ""} ${probe.stderr || ""}`;
    const match = text.match(/PostgreSQL\)\s+(\d+)/) || text.match(/(\d+)\.\d+/);
    return match ? match[1] : "";
  } catch {
    return "";
  }
}

function findPgBin() {
  if (process.env.PGBIN) {
    if (existsSync(join(process.env.PGBIN, exe("initdb")))) return process.env.PGBIN;
    die(`PGBIN is set but initdb was not found in ${process.env.PGBIN}`);
  }

  const candidates = [join(BACKEND_DIR, ".pgbin", "pgsql", "bin")];

  // An existing cluster must be driven by the major version that created it —
  // otherwise pg_ctl/psql refuse with "database files are incompatible with
  // server" on machines that also have a newer PostgreSQL installed.
  const existingVersion = clusterMajorVersion();

  if (IS_WINDOWS) {
    const roots = new Set(
      [process.env.ProgramFiles, "C:\\Program Files"].filter(Boolean),
    );
    for (const root of roots) {
      const base = join(root, "PostgreSQL");
      if (existingVersion) candidates.push(join(base, existingVersion, "bin"));
      if (!existsSync(base)) continue;
      for (const version of readdirSync(base).sort(newestFirst)) {
        candidates.push(join(base, version, "bin"));
      }
    }
  } else {
    if (existingVersion) {
      candidates.push(join("/usr/lib/postgresql", existingVersion, "bin"));
      candidates.push(`/usr/pgsql-${existingVersion}/bin`);
    }
    const base = "/usr/lib/postgresql";
    if (existsSync(base)) {
      for (const version of readdirSync(base).sort(newestFirst)) {
        candidates.push(join(base, version, "bin"));
      }
    }
    candidates.push("/usr/pgsql-17/bin", "/usr/local/pgsql/bin", "/opt/homebrew/opt/postgresql@17/bin");
  }

  for (const candidate of candidates) {
    if (existsSync(join(candidate, exe("initdb")))) return candidate;
  }

  const probe = spawnSync(IS_WINDOWS ? "where.exe" : "which", [exe("initdb")], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (probe.status === 0) {
    const first = probe.stdout.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
    if (first) return dirname(first);
  }

  die(
    "PostgreSQL 17 binaries not found.\n" +
      "  Windows: unpack the EDB binaries into backend/.pgbin (see README) or install PostgreSQL 17.\n" +
      "  Linux:   install postgresql-17 (e.g. sudo apt install postgresql-17).\n" +
      "  Or set PGBIN to the directory containing initdb/pg_ctl/psql.",
  );
}

function tool(name) {
  return join(PGBIN, exe(name));
}

function run(name, args, { allowFailure = false, inherit = false, quiet = false } = {}) {
  const result =
    inherit || quiet
      ? spawnSync(tool(name), args, {
          stdio: inherit ? "inherit" : "ignore",
          env: { ...process.env },
          windowsHide: true,
        })
      : spawnSync(tool(name), args, {
          encoding: "utf8",
          env: { ...process.env },
          windowsHide: true,
        });

  if (result.error) die(`${name} could not run: ${result.error.message}`);
  if (!allowFailure && result.status !== 0) {
    const detail = [result.stderr, result.stdout].filter(Boolean).join("\n").trim();
    die(`${name} failed${detail ? `:\n${detail}` : ""}`);
  }
  return result;
}

function psqlSuper(args, inherit = false) {
  const options = {
    encoding: inherit ? undefined : "utf8",
    stdio: inherit ? "inherit" : "pipe",
    env: { ...process.env, PGPASSWORD: readPassword() },
    windowsHide: true,
  };
  const result = spawnSync(
    tool("psql"),
    ["-h", "127.0.0.1", "-p", PGPORT, "-U", PGUSER, "-d", "postgres", "-v", "ON_ERROR_STOP=1", ...args],
    options,
  );
  if (result.error) die(`psql could not run: ${result.error.message}`);
  if (result.status !== 0) {
    const detail = [result.stderr, result.stdout].filter(Boolean).join("\n").trim();
    die(`psql failed${detail ? `:\n${detail}` : ""}`);
  }
  return result;
}

function readPassword() {
  return readFileSync(PASSWORD_FILE, "utf8").trim();
}

function ensurePassword() {
  if (!existsSync(PASSWORD_FILE)) {
    writeFileSync(PASSWORD_FILE, randomBytes(24).toString("base64url"), { mode: 0o600 });
    if (!IS_WINDOWS) chmodSync(PASSWORD_FILE, 0o600);
    log("generated backend/.pgpassword");
  }
}

function running() {
  return run("pg_ctl", ["-D", PGDATA, "status"], { allowFailure: true }).status === 0;
}

function requireCluster() {
  if (!existsSync(join(PGDATA, "PG_VERSION"))) {
    die("cluster not initialized; run: npm run db:setup");
  }
}

function connectionUrl(database) {
  const user = encodeURIComponent(PGUSER);
  const password = encodeURIComponent(readPassword());
  return `postgresql://${user}:${password}@127.0.0.1:${PGPORT}/${database}`;
}

function maskUrl(url) {
  return url.replace(/:[^:@]*@/, ":***@");
}

function startCluster() {
  requireCluster();
  if (running()) {
    log(`already running on port ${PGPORT}`);
    return;
  }

  if (!IS_WINDOWS) mkdirSync(PGSOCKET, { recursive: true });
  run("pg_ctl", ["-D", PGDATA, "-l", LOG_FILE, "-w", "-t", "30", "start"], {
    quiet: true,
    allowFailure: true,
  });
  if (!running()) {
    const tail = existsSync(LOG_FILE)
      ? readFileSync(LOG_FILE, "utf8").trim().split(/\r?\n/).slice(-15).join("\n")
      : "";
    die(`pg_ctl could not start the cluster${tail ? `:\n${tail}` : ""}`);
  }
  log(`started on port ${PGPORT}`);
}

function stopCluster() {
  requireCluster();
  if (!running()) {
    log("not running");
    return;
  }
  run("pg_ctl", ["-D", PGDATA, "-m", "fast", "-w", "-t", "30", "stop"]);
  log("stopped");
}

function initCluster() {
  ensurePassword();
  if (existsSync(join(PGDATA, "PG_VERSION"))) {
    log(`cluster already initialized at ${PGDATA}`);
  } else {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(PGUSER)) {
      die(`invalid database user name: ${PGUSER}`);
    }
    mkdirSync(PGDATA, { recursive: true, mode: 0o700 });
    if (!IS_WINDOWS) chmodSync(PGDATA, 0o700);
    log(`initializing cluster at ${PGDATA}`);
    run("initdb", [
      "-D",
      PGDATA,
      "-U",
      PGUSER,
      "--auth-local=trust",
      "--auth-host=scram-sha-256",
      "--pwfile",
      PASSWORD_FILE,
      "--encoding=UTF8",
      "--locale=C",
    ]);

    const config = [
      `port = ${PGPORT}`,
      "listen_addresses = '127.0.0.1'",
      "logging_collector = off",
    ];
    if (!IS_WINDOWS) config.push(`unix_socket_directories = '${PGSOCKET}'`);
    appendFileSync(join(PGDATA, "postgresql.conf"), `\n# --- ByteFlow local cluster ---\n${config.join("\n")}\n`);
  }

  ensureDatabases();
  writeEnv();
  log(`DATABASE_URL=${maskUrl(connectionUrl("byteflow"))}`);
  log(`TEST_DATABASE_URL=${maskUrl(connectionUrl("byteflow_test"))}`);
}

function ensureDatabases() {
  startCluster();
  for (const database of DATABASES) {
    const result = psqlSuper([
      "-tAc",
      `SELECT 1 FROM pg_database WHERE datname='${database}'`,
    ]);
    if (result.stdout.trim() === "1") {
      log(`database ${database} already exists`);
    } else {
      psqlSuper(["-c", `CREATE DATABASE "${database}" OWNER "${PGUSER}"`]);
      log(`created database ${database}`);
    }
  }
}

function setIfMissing(content, key, value) {
  const pattern = new RegExp(`^${key}=`, "m");
  return pattern.test(content) ? content : `${content.replace(/\s*$/, "")}\n${key}=${value}\n`;
}

function upsert(content, key, value) {
  const pattern = new RegExp(`^${key}=.*$`, "m");
  return pattern.test(content)
    ? content.replace(pattern, `${key}=${value}`)
    : `${content.replace(/\s*$/, "")}\n${key}=${value}\n`;
}

function envValue(content, key) {
  const match = content.match(new RegExp(`^${key}=(.*)$`, "m"));
  return match ? match[1].trim() : "";
}

function writeEnv() {
  ensurePassword();
  const envExisted = existsSync(ENV_FILE);
  let content = envExisted
    ? readFileSync(ENV_FILE, "utf8")
    : existsSync(ENV_EXAMPLE)
      ? readFileSync(ENV_EXAMPLE, "utf8")
      : "";

  const currentDb = envValue(content, "DATABASE_URL");
  const generatedDb = !envExisted || !currentDb || currentDb.includes("CHANGE_ME");
  if (generatedDb) {
    content = upsert(content, "DATABASE_URL", connectionUrl("byteflow"));
  }
  const currentTest = envValue(content, "TEST_DATABASE_URL");
  if (!currentTest || currentTest.includes("CHANGE_ME")) {
    content = upsert(content, "TEST_DATABASE_URL", connectionUrl("byteflow_test"));
  }
  content = setIfMissing(content, "DB_SSL", "false");
  content = setIfMissing(content, "DB_RUN_MIGRATIONS", "true");

  const jwt = envValue(content, "JWT_SECRET");
  if (!jwt || jwt === "replace-with-strong-random-value") {
    content = upsert(content, "JWT_SECRET", randomBytes(48).toString("hex"));
    log("generated JWT_SECRET in backend/.env");
  }

  writeFileSync(ENV_FILE, content, { mode: 0o600 });
  if (!IS_WINDOWS) chmodSync(ENV_FILE, 0o600);

  log(
    generatedDb
      ? "wrote DATABASE_URL / TEST_DATABASE_URL to backend/.env"
      : "backend/.env already had DATABASE_URL; kept existing values",
  );
}

function status() {
  requireCluster();
  if (!running()) {
    log("not running");
    process.exit(1);
  }
  log(`running on port ${PGPORT}`);
  const result = run("pg_isready", ["-h", "127.0.0.1", "-p", PGPORT], { allowFailure: true });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) process.exit(1);
}

function usage() {
  console.log(
    [
      "ByteFlow local PostgreSQL cluster",
      "",
      "  node scripts/pg-local.mjs init     create cluster + databases + backend/.env",
      "  node scripts/pg-local.mjs start    start the cluster",
      "  node scripts/pg-local.mjs stop     stop the cluster",
      "  node scripts/pg-local.mjs status   show status",
      "  node scripts/pg-local.mjs dbs      ensure byteflow + byteflow_test exist",
      "  node scripts/pg-local.mjs url      print the connection URL (password included)",
      "  node scripts/pg-local.mjs psql     open psql on the byteflow database",
    ].join("\n"),
  );
}

function main() {
  PGBIN = findPgBin();

  // Fail early and actionably when the installed binaries cannot open the
  // existing data directory (PostgreSQL majors are not interchangeable).
  const clusterMajor = clusterMajorVersion();
  const binMajor = binMajorVersion(PGBIN);
  if (clusterMajor && binMajor && clusterMajor !== binMajor) {
    die(
      [
        `The cluster in ${PGDATA} was created by PostgreSQL ${clusterMajor}, but these binaries are PostgreSQL ${binMajor}.`,
        `  PGBIN=${PGBIN}`,
        "",
        "PostgreSQL data directories cannot be opened by another major version.",
        "Pick one:",
        `  • install PostgreSQL ${clusterMajor} and re-run (Linux: sudo apt install postgresql-${clusterMajor})`,
        `  • point PGBIN at PostgreSQL ${clusterMajor}: PGBIN=/usr/lib/postgresql/${clusterMajor}/bin npm run db:start`,
        "  • or reset the local cluster (deletes local demo data):",
        "      rm -rf backend/.pgdata backend/.pgsocket && npm run db:setup",
      ].join("\n"),
    );
  }

  const command = process.argv[2];

  switch (command) {
    case "init":
      initCluster();
      break;
    case "start":
      startCluster();
      break;
    case "stop":
      stopCluster();
      break;
    case "status":
      status();
      break;
    case "dbs":
      ensureDatabases();
      break;
    case "url":
      ensurePassword();
      console.log(connectionUrl(process.argv[3] || "byteflow"));
      break;
    case "psql":
      ensurePassword();
      psqlSuper(["-d", "byteflow", ...process.argv.slice(3)], true);
      break;
    default:
      usage();
      process.exit(1);
  }
}

main();
