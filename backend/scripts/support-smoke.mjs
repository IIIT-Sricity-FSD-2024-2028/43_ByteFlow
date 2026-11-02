#!/usr/bin/env node
/**
 * Customer Care & Support — end-to-end smoke test.
 *
 * Runs against a live backend (default http://127.0.0.1:8100/api) with the
 * seeded accounts, and exercises the full lifecycle through real HTTP:
 *   login → customer ticket → admin creates agent → agent assigns/replies/
 *   notes/requests info → customer replies → agent resolves → customer
 *   confirms → customer feedback, plus the internal-note privacy proof,
 *   IDOR checks and agent deactivation.
 *
 * Usage: node scripts/support-smoke.mjs
 * Exit code 0 only when every step passes.
 */
const BASE = (process.env.SUPPORT_SMOKE_BASE || "http://127.0.0.1:8100/api").replace(
  /\/$/,
  "",
);

const ACCOUNTS = {
  superuser: { email: "superadmin@farmops.com", password: "superadmin123" },
  farmer: { email: "farmer@farmops.com", password: "farmer123" },
  supervisor: { email: "supervisor@farmops.com", password: "supervisor123" },
  worker: { phone: "9876543215", password: "worker123" },
};

const results = [];
const startedAt = Date.now();
const stamp = Date.now().toString().slice(-7);
const INTERNAL_SECRET = `INTERNAL-ONLY-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
const runId = Math.random().toString(36).slice(2, 7);

let ticketNumber = null;
let ticketId = null;
let otherTicketId = null;
let agentId = null;
let agentToken = null;
let farmerTicketPayload = null;

function log(message) {
  process.stdout.write(`${message}\n`);
}

async function api(method, path, options = {}) {
  const headers = { Accept: "application/json" };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  if (options.expect !== undefined && response.status !== options.expect) {
    throw new Error(
      `${method} ${path} → expected ${options.expect}, got ${response.status}: ${text.slice(0, 300)}`,
    );
  }
  if (options.expect === undefined && (response.status < 200 || response.status >= 300)) {
    throw new Error(
      `${method} ${path} → ${response.status}: ${text.slice(0, 300)}`,
    );
  }
  return { status: response.status, body: json, data: json?.data, text };
}

async function login(account, label) {
  const identifier = account.email || account.phone;
  const { data } = await api("POST", "/auth/login", {
    body: { email: account.email, phone: account.phone, password: account.password },
  });
  if (!data?.accessToken) throw new Error(`${label} login returned no accessToken`);
  return { token: data.accessToken, user: data.user };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function step(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true });
    log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
    log(`FAIL  ${name} — ${error.message}`);
  }
}

async function main() {
  log(`Support smoke test → ${BASE}`);
  log(`Run id ${runId}, internal-note marker ${INTERNAL_SECRET}`);
  log("");

  const tokens = {};

  await step("login superuser / farmer / supervisor / worker", async () => {
    const superuser = await login(ACCOUNTS.superuser, "superuser");
    const farmer = await login(ACCOUNTS.farmer, "farmer");
    const supervisor = await login(ACCOUNTS.supervisor, "supervisor");
    const worker = await login(ACCOUNTS.worker, "worker");
    tokens.superuser = superuser.token;
    tokens.farmer = farmer.token;
    tokens.supervisor = supervisor.token;
    tokens.worker = worker.token;
    return `farmer=${farmer.user.role}, supervisor=${supervisor.user.role}, worker=${worker.user.role}`;
  });

  await step("GET /support/categories as farmer", async () => {
    const { data } = await api("GET", "/support/categories", {
      token: tokens.farmer,
    });
    assert(Array.isArray(data), "expected an array of categories");
    assert(data.length >= 9, `expected >= 9 seeded categories, got ${data.length}`);
    assert(
      data.every((category) => category.isActive === true),
      "customer endpoint returned an inactive category",
    );
    return `${data.length} active categories`;
  });

  await step("POST /support/tickets as farmer", async () => {
    farmerTicketPayload = {
      subject: `Smoke: task list not loading ${stamp}`,
      description: `The task list is empty after login. Reported by smoke run ${runId} at ${new Date().toISOString()}.`,
      categoryId: 8,
      priority: "HIGH",
    };
    const { data } = await api("POST", "/support/tickets", {
      token: tokens.farmer,
      body: farmerTicketPayload,
      expect: 201,
    });
    assert(data?.ticketNumber, "response missing ticketNumber");
    assert(
      /^BF-SUP-\d{6}$/.test(data.ticketNumber),
      `ticketNumber has the wrong shape: ${data.ticketNumber}`,
    );
    assert(data.status === "OPEN", `expected OPEN, got ${data.status}`);
    assert(data.messages?.length === 1, "expected the initial customer message");
    ticketNumber = data.ticketNumber;
    ticketId = data.id;
    return `ticketNumber=${ticketNumber}`;
  });

  await step("duplicate submit guard returns 409", async () => {
    const { status } = await api("POST", "/support/tickets", {
      token: tokens.farmer,
      body: farmerTicketPayload,
      expect: 409,
    });
    return `HTTP ${status}`;
  });

  await step("farmer lists own tickets", async () => {
    const { data } = await api("GET", "/support/tickets?page=1&limit=10", {
      token: tokens.farmer,
    });
    assert(Array.isArray(data?.items), "expected items array");
    assert(data.total >= 1, `expected >= 1 ticket, got ${data.total}`);
    assert(
      data.items.some((item) => item.id === ticketId),
      "newly created ticket missing from the list",
    );
    return `total=${data.total}, page=${data.page}, totalPages=${data.totalPages}`;
  });

  await step("supervisor creates a second ticket (IDOR probe)", async () => {
    const { data } = await api("POST", "/support/tickets", {
      token: tokens.supervisor,
      body: {
        subject: `Smoke: supervisor probe ${stamp}`,
        description: `Supervisor-owned ticket used to prove customer isolation (smoke ${runId}).`,
        categoryId: 9,
        priority: "LOW",
      },
      expect: 201,
    });
    otherTicketId = data.id;
    return `ticket #${data.id}`;
  });

  await step("farmer cannot read the supervisor's ticket (403)", async () => {
    const { status } = await api("GET", `/support/tickets/${otherTicketId}`, {
      token: tokens.farmer,
      expect: 403,
    });
    return `HTTP ${status}`;
  });

  await step("superuser creates a CustomerCareAgent via POST /admin/support/agents", async () => {
    const { data } = await api("POST", "/admin/support/agents", {
      token: tokens.superuser,
      body: {
        name: `Smoke Agent ${stamp}`,
        email: `smoke.agent.${stamp}@farmops.com`,
        phone: `9${stamp}1`.slice(0, 10),
        password: "AgentSmoke123",
      },
      expect: 201,
    });
    assert(data?.id, "created agent has no id");
    assert(
      data.role === "CustomerCareAgent",
      `expected role CustomerCareAgent, got ${data.role}`,
    );
    agentId = data.id;
    return `agentId=${agentId}`;
  });

  await step("agent logs in with the created credentials", async () => {
    const { data } = await api("POST", "/auth/login", {
      body: { email: `smoke.agent.${stamp}@farmops.com`, password: "AgentSmoke123" },
    });
    assert(data?.user?.role === "CustomerCareAgent", "agent role mismatch after login");
    agentToken = data.accessToken;
    return `userId=${data.user.id}`;
  });

  await step("agent dashboard loads", async () => {
    const { data } = await api("GET", "/support/agent/dashboard", {
      token: agentToken,
    });
    assert(data?.metrics, "dashboard missing metrics");
    return `unassigned=${data.metrics.unassigned}, open=${data.metrics.open}`;
  });

  await step("agent sees the ticket in the unassigned queue", async () => {
    const { data } = await api("GET", "/support/agent/tickets/unassigned?limit=50", {
      token: agentToken,
    });
    assert(
      data.items.some((item) => item.id === ticketId),
      "ticket not present in the unassigned queue",
    );
    return `${data.total} unassigned`;
  });

  await step("agent assigns the ticket to self", async () => {
    const { data } = await api("POST", `/support/agent/tickets/${ticketId}/assign`, {
      token: agentToken,
      body: {},
      expect: 201,
    });
    assert(
      Number(data.assignedAgentId) === Number(
        JSON.parse(Buffer.from(agentToken.split(".")[1], "base64url").toString()).sub,
      ),
      "ticket was not assigned to the agent",
    );
    return `assignedAgentId=${data.assignedAgentId}`;
  });

  await step("agent replies to the customer", async () => {
    const { data } = await api("POST", `/support/agent/tickets/${ticketId}/reply`, {
      token: agentToken,
      body: { body: "Thanks for reporting this — we are looking into the task list now." },
      expect: 201,
    });
    assert(data?.message?.visibility === "CUSTOMER", "reply is not customer-visible");
    assert(
      data.ticket.status === "IN_PROGRESS",
      `expected IN_PROGRESS after the first reply, got ${data.ticket.status}`,
    );
    assert(data.ticket.firstResponseAt, "firstResponseAt was not recorded");
    return `message #${data.message.id}, status=${data.ticket.status}`;
  });

  await step("agent adds an internal note", async () => {
    const { data } = await api(
      "POST",
      `/support/agent/tickets/${ticketId}/internal-notes`,
      {
        token: agentToken,
        body: { body: `${INTERNAL_SECRET} — internal triage: reproduce on staging.` },
        expect: 201,
      },
    );
    assert(data?.visibility === "INTERNAL", "note is not INTERNAL");
    return `note #${data.id}`;
  });

  await step("agent requests more information", async () => {
    const { data } = await api(
      "POST",
      `/support/agent/tickets/${ticketId}/request-info`,
      {
        token: agentToken,
        body: { body: "Could you confirm which browser and role you were using?" },
        expect: 201,
      },
    );
    assert(
      data.ticket.status === "WAITING_FOR_CUSTOMER",
      `expected WAITING_FOR_CUSTOMER, got ${data.ticket.status}`,
    );
    return `status=${data.ticket.status}`;
  });

  await step("customer ticket detail hides the internal note", async () => {
    const { data, text } = await api("GET", `/support/tickets/${ticketId}`, {
      token: tokens.farmer,
    });
    assert(Array.isArray(data.messages), "messages missing");
    assert(
      !text.includes(INTERNAL_SECRET),
      "internal note text leaked in GET /support/tickets/:id",
    );
    assert(
      data.messages.every((message) => message.visibility === "CUSTOMER"),
      "customer payload contains a non-customer message",
    );
    assert(
      !JSON.stringify(data.history).includes("NOTE_ADDED"),
      "customer history contains a NOTE_ADDED event",
    );
    return `${data.messages.length} customer-visible messages`;
  });

  await step("customer messages endpoint hides the internal note", async () => {
    const { data, text } = await api("GET", `/support/tickets/${ticketId}/messages`, {
      token: tokens.farmer,
    });
    assert(!text.includes(INTERNAL_SECRET), "internal note leaked in /messages");
    assert(
      data.items.every((message) => message.visibility === "CUSTOMER"),
      "non-customer message in /messages",
    );
    return `${data.items.length} messages`;
  });

  await step("customer replies (WAITING_FOR_CUSTOMER → IN_PROGRESS)", async () => {
    const { data } = await api("POST", `/support/tickets/${ticketId}/messages`, {
      token: tokens.farmer,
      body: { body: "Chrome on desktop, signed in as the farmer account." },
      expect: 201,
    });
    assert(data?.visibility === "CUSTOMER", "customer reply visibility wrong");
    const detail = await api("GET", `/support/tickets/${ticketId}`, {
      token: tokens.farmer,
    });
    assert(
      detail.data.status === "IN_PROGRESS",
      `expected IN_PROGRESS after customer reply, got ${detail.data.status}`,
    );
    return `message #${data.id}, status=${detail.data.status}`;
  });

  await step("agent resolves the ticket", async () => {
    const { data } = await api("POST", `/support/agent/tickets/${ticketId}/resolve`, {
      token: agentToken,
      body: {
        body: "This is fixed now — the task list loads again. Please confirm.",
        resolutionNote: "Cache invalidation",
      },
      expect: 201,
    });
    assert(data.ticket.status === "RESOLVED", `expected RESOLVED, got ${data.ticket.status}`);
    assert(data.ticket.resolvedAt, "resolvedAt was not set");
    return `status=${data.ticket.status}`;
  });

  await step("customer confirms the resolution (→ CLOSED)", async () => {
    const { data } = await api(
      "POST",
      `/support/tickets/${ticketId}/confirm-resolution`,
      { token: tokens.farmer, body: {}, expect: 201 },
    );
    assert(data.status === "CLOSED", `expected CLOSED, got ${data.status}`);
    assert(data.closedAt, "closedAt was not set");
    return `status=${data.status}`;
  });

  await step("customer submits feedback", async () => {
    const { data } = await api("POST", `/support/tickets/${ticketId}/feedback`, {
      token: tokens.farmer,
      body: { rating: 5, feedback: "Fast and clear resolution." },
      expect: 201,
    });
    assert(data.rating === 5, "feedback rating not stored");
    return `rating=${data.rating}`;
  });

  await step("second feedback submission is rejected with 409", async () => {
    const { status } = await api("POST", `/support/tickets/${ticketId}/feedback`, {
      token: tokens.farmer,
      body: { rating: 4 },
      expect: 409,
    });
    return `HTTP ${status}`;
  });

  await step("admin feedback aggregate includes the rating", async () => {
    const { data } = await api("GET", "/admin/support/feedback", {
      token: tokens.superuser,
    });
    assert(data.count >= 1, `expected >= 1 feedback row, got ${data.count}`);
    assert(data.average !== null, "average rating is null");
    return `count=${data.count}, average=${data.average}`;
  });

  await step("admin dashboard + ticket filter", async () => {
    const dashboard = await api("GET", "/admin/support/dashboard", {
      token: tokens.superuser,
    });
    assert(typeof dashboard.data.totals === "number", "dashboard totals missing");
    const tickets = await api(
      "GET",
      "/admin/support/tickets?status=CLOSED&limit=5",
      { token: tokens.superuser },
    );
    assert(
      tickets.data.items.every((item) => item.status === "CLOSED"),
      "status filter leaked non-closed tickets",
    );
    return `totals=${dashboard.data.totals}, unassigned=${dashboard.data.unassigned}, closedPage=${tickets.data.items.length}`;
  });

  await step("agent cannot reach admin-only routes (403)", async () => {
    const { status } = await api("GET", "/admin/support/dashboard", {
      token: agentToken,
      expect: 403,
    });
    return `HTTP ${status}`;
  });

  await step("deactivating the agent blocks login and requeues open tickets", async () => {
    const extra = await api("POST", "/support/tickets", {
      token: tokens.farmer,
      body: {
        subject: `Smoke: reassignment probe ${stamp}`,
        description: `Second ticket kept open so agent deactivation has work to requeue (smoke ${runId}).`,
        categoryId: 9,
        priority: "MEDIUM",
      },
      expect: 201,
    });
    await api("POST", `/support/agent/tickets/${extra.data.id}/assign`, {
      token: agentToken,
      body: {},
      expect: 201,
    });

    const deactivated = await api(
      "PATCH",
      `/admin/support/agents/${agentId}/deactivate`,
      { token: tokens.superuser, body: {}, expect: 200 },
    );
    assert(deactivated.data.status === "blocked", "agent status is not blocked");
    assert(
      deactivated.data.reassignedTickets >= 1,
      `expected >= 1 requeued ticket, got ${deactivated.data.reassignedTickets}`,
    );
    const requeued = await api(
      "GET",
      `/admin/support/tickets/${extra.data.id}`,
      { token: tokens.superuser },
    );
    assert(
      requeued.data.assignedAgentId === null,
      "requeued ticket is still assigned to the deactivated agent",
    );

    let loginStatus = 0;
    try {
      await api("POST", "/auth/login", {
        body: { email: `smoke.agent.${stamp}@farmops.com`, password: "AgentSmoke123" },
        expect: 401,
      });
      loginStatus = 401;
    } catch (error) {
      loginStatus = `unexpected: ${error.message}`;
    }
    assert(loginStatus === 401, `deactivated agent login: ${loginStatus}`);
    const apiStatus = await api("GET", "/support/agent/dashboard", {
      token: agentToken,
      expect: 403,
    });
    return `reassigned=${deactivated.data.reassignedTickets}, old JWT → HTTP ${apiStatus.status}`;
  });

  await step("reactivating the agent restores access", async () => {
    const { data } = await api(
      "PATCH",
      `/admin/support/agents/${agentId}/activate`,
      { token: tokens.superuser, body: {}, expect: 200 },
    );
    assert(data.status === "active", `expected active, got ${data.status}`);
    const session = await login(
      { email: `smoke.agent.${stamp}@farmops.com`, password: "AgentSmoke123" },
      "reactivated agent",
    );
    assert(session.token, "reactivated agent could not log in");
    return `status=${data.status}`;
  });

  await step("knowledge base is readable by customers", async () => {
    const { data } = await api("GET", "/support/kb?q=login", {
      token: tokens.farmer,
    });
    assert(Array.isArray(data), "expected an array of articles");
    return `${data.length} published articles`;
  });

  const passed = results.filter((item) => item.ok).length;
  const failed = results.length - passed;
  log("");
  log(`Ticket number: ${ticketNumber ?? "(not created)"}`);
  log(
    `Result: ${passed}/${results.length} passed, ${failed} failed in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`,
  );
  if (failed) {
    log("Failures:");
    for (const item of results.filter((entry) => !entry.ok)) {
      log(`  - ${item.name}: ${item.error}`);
    }
    process.exitCode = 1;
  } else {
    log("SUPPORT SMOKE: PASS");
  }
}

main().catch((error) => {
  log(`FATAL ${error?.stack || error}`);
  process.exitCode = 1;
});
