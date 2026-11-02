import { BadRequestException, ConflictException } from "@nestjs/common";
import { SupportStatus, SupportHistoryEvent } from "./support.enums";
import {
  actor,
  createSupportTestContext,
  SupportTestContext,
} from "./support.test-context";

jest.setTimeout(60000);

describe("Support ticket lifecycle (real PostgreSQL)", () => {
  let ctx: SupportTestContext;

  beforeAll(async () => {
    ctx = await createSupportTestContext();
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  beforeEach(async () => {
    await ctx.ds.query(
      `TRUNCATE support_tickets, support_messages, support_attachments,
                support_ticket_history, support_feedback
       RESTART IDENTITY CASCADE`,
    );
    await ctx.ds.query(
      `UPDATE support_settings
          SET max_customer_urgent_open = 1, reopen_window_days = 7,
              business_days = '1,2,3,4,5,6', sla_warning_minutes = 30
        WHERE id = 1`,
    );
  });

  const farmer = () => actor(ctx.users.farmerA);
  const agent = () => actor(ctx.users.agentA);
  const admin = () => actor(ctx.users.superuser);

  let seq = 0;
  async function newTicket(overrides: Record<string, any> = {}) {
    seq += 1;
    return ctx.tickets.createTicket(farmer(), {
      subject: `Lifecycle ticket ${seq}-${Date.now()}`,
      description: `Something is broken in the task list (case ${seq}).`,
      categoryId: 8,
      priority: "HIGH" as any,
      ...overrides,
    } as any);
  }

  it("creates a ticket with a BF-SUP number, initial message and CREATED history", async () => {
    const ticket = await newTicket();
    expect(ticket.ticketNumber).toMatch(/^BF-SUP-\d{6}$/);
    expect(ticket.status).toBe(SupportStatus.OPEN);
    expect(ticket.messages).toHaveLength(1);
    expect(ticket.messages[0].visibility).toBe("CUSTOMER");
    expect(ticket.history.map((entry) => entry.eventType)).toContain(
      SupportHistoryEvent.CREATED,
    );
    expect(ticket.firstResponseDueAt).toBeTruthy();
    expect(ticket.slaDueAt).toBeTruthy();
    expect(new Date(ticket.slaDueAt).getTime()).toBeGreaterThan(
      new Date(ticket.firstResponseDueAt).getTime(),
    );
  });

  it("enforces the transition table and rejects illegal moves with 400", async () => {
    const ticket = await newTicket();
    const entity = await ctx.tickets.findTicket(ticket.id);

    // OPEN → RESOLVED is not in the table.
    await expect(
      ctx.tickets.applyTransition(entity, SupportStatus.RESOLVED, agent()),
    ).rejects.toBeInstanceOf(BadRequestException);

    // OPEN → CLOSED is not in the table.
    await expect(
      ctx.tickets.applyTransition(entity, SupportStatus.CLOSED, agent()),
    ).rejects.toBeInstanceOf(BadRequestException);

    // OPEN → IN_PROGRESS is.
    await ctx.tickets.applyTransition(entity, SupportStatus.IN_PROGRESS, agent());
    expect(entity.status).toBe(SupportStatus.IN_PROGRESS);

    // IN_PROGRESS → CLOSED is not.
    await expect(
      ctx.tickets.applyTransition(entity, SupportStatus.CLOSED, agent()),
    ).rejects.toBeInstanceOf(BadRequestException);

    // Writes history for the accepted transition.
    const history = await ctx.repos.history.find({
      where: { ticketId: ticket.id },
    });
    expect(
      history.some(
        (row) =>
          row.eventType === SupportHistoryEvent.STATUS_CHANGED &&
          row.newValue === SupportStatus.IN_PROGRESS,
      ),
    ).toBe(true);
  });

  it("agent reply moves OPEN → IN_PROGRESS and records the first response", async () => {
    const ticket = await newTicket();
    const result = await ctx.agent.reply(agent(), ticket.id, {
      body: "Looking into this now.",
    } as any);
    expect(result.ticket.status).toBe(SupportStatus.IN_PROGRESS);
    expect(result.ticket.firstResponseAt).toBeTruthy();
    expect(result.message.visibility).toBe("CUSTOMER");

    const entity = await ctx.tickets.findTicket(ticket.id);
    expect(entity.firstResponseBreached).toBe(false);
  });

  it("request-info → WAITING_FOR_CUSTOMER and a customer reply returns to IN_PROGRESS", async () => {
    const ticket = await newTicket();
    await ctx.agent.reply(agent(), ticket.id, { body: "Thanks, investigating." } as any);
    const info = await ctx.agent.requestInfo(agent(), ticket.id, {
      body: "Which browser are you using?",
    } as any);
    expect(info.ticket.status).toBe(SupportStatus.WAITING_FOR_CUSTOMER);

    await ctx.tickets.addCustomerMessage(farmer(), ticket.id, "Chrome on desktop.");
    const entity = await ctx.tickets.findTicket(ticket.id);
    expect(entity.status).toBe(SupportStatus.IN_PROGRESS);
    expect(entity.lastCustomerMessageAt).toBeTruthy();
  });

  it("resolve → customer confirm → CLOSED, then feedback is accepted once", async () => {
    const ticket = await newTicket();
    await ctx.agent.reply(agent(), ticket.id, { body: "Investigating." } as any);
    const resolved = await ctx.agent.resolve(agent(), ticket.id, {
      body: "This is fixed now.",
      resolutionNote: "Cleared cache",
    } as any);
    expect(resolved.ticket.status).toBe(SupportStatus.RESOLVED);
    expect(resolved.ticket.resolvedAt).toBeTruthy();

    const closed = await ctx.tickets.confirmResolution(farmer(), ticket.id);
    expect(closed.status).toBe(SupportStatus.CLOSED);
    expect(closed.closedAt).toBeTruthy();

    const feedback = await ctx.tickets.submitFeedback(farmer(), ticket.id, {
      rating: 5,
      feedback: "Great",
    } as any);
    expect(feedback.rating).toBe(5);

    await expect(
      ctx.tickets.submitFeedback(farmer(), ticket.id, { rating: 4 } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects replies on RESOLVED and CLOSED tickets with 409", async () => {
    const ticket = await newTicket();
    await ctx.agent.reply(agent(), ticket.id, { body: "Investigating." } as any);
    await ctx.agent.resolve(agent(), ticket.id, { body: "Fixed." } as any);

    await expect(
      ctx.tickets.addCustomerMessage(farmer(), ticket.id, "Still broken"),
    ).rejects.toBeInstanceOf(ConflictException);

    await ctx.tickets.confirmResolution(farmer(), ticket.id);
    await expect(
      ctx.tickets.addCustomerMessage(farmer(), ticket.id, "Still broken"),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      ctx.agent.reply(agent(), ticket.id, { body: "One more thing" } as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("reopens a resolved ticket within the window and counts the reopen", async () => {
    const ticket = await newTicket();
    await ctx.agent.reply(agent(), ticket.id, { body: "Investigating." } as any);
    await ctx.agent.resolve(agent(), ticket.id, { body: "Fixed." } as any);

    const reopened = await ctx.tickets.reopenByCustomer(farmer(), ticket.id, {
      reason: "Still broken",
    } as any);
    expect(reopened.status).toBe(SupportStatus.OPEN);
    expect(reopened.reopenCount).toBe(1);
    expect(reopened.resolvedAt).toBeNull();
  });

  it("only an admin can reopen a CLOSED ticket", async () => {
    const ticket = await newTicket();
    await ctx.agent.reply(agent(), ticket.id, { body: "Investigating." } as any);
    await ctx.agent.resolve(agent(), ticket.id, { body: "Fixed." } as any);
    await ctx.tickets.confirmResolution(farmer(), ticket.id);

    await expect(
      ctx.agent.reopen(agent(), ticket.id, { reason: "again" } as any),
    ).rejects.toMatchObject({ status: 403 });

    const reopened = await ctx.agent.reopen(admin(), ticket.id, {
      reason: "Reopened by admin",
    } as any);
    expect(reopened.status).toBe(SupportStatus.OPEN);
    expect(reopened.reopenCount).toBe(1);
  });

  it("keeps ticket numbers unique under concurrent creates", async () => {
    const [first, second] = await Promise.all([
      newTicket({ subject: `Concurrent A ${Date.now()}` }),
      newTicket({ subject: `Concurrent B ${Date.now()}` }),
    ]);
    expect(first.ticketNumber).not.toBe(second.ticketNumber);
    const numbers = await ctx.ds.query(
      `SELECT ticket_number FROM support_tickets ORDER BY id`,
    );
    expect(new Set(numbers.map((row: any) => row.ticket_number)).size).toBe(
      numbers.length,
    );
    expect(numbers.length).toBe(2);
  });

  it("downgrades URGENT when the customer already has an urgent ticket open", async () => {
    const first = await newTicket({ priority: "URGENT" });
    expect(first.priority).toBe("URGENT");

    const second = await newTicket({ priority: "URGENT" });
    expect(second.priority).toBe("HIGH");

    const history = await ctx.repos.history.find({
      where: { ticketId: second.id },
    });
    const downgrade = history.find(
      (row) => row.eventType === SupportHistoryEvent.PRIORITY_CHANGED,
    );
    expect(downgrade).toBeTruthy();
    expect(downgrade?.oldValue).toBe("URGENT");
    expect(downgrade?.newValue).toBe("HIGH");
    expect(downgrade?.description).toContain("downgraded");
  });

  it("re-bases the SLA clock on the downgraded priority, not the requested one", async () => {
    // A downgraded URGENT ticket must not keep the 60/480-minute urgent clock, or the
    // customer is held to a deadline the system already decided not to honour.
    await newTicket({ priority: "URGENT" });
    const second = await newTicket({ priority: "URGENT" });
    expect(second.priority).toBe("HIGH");

    const row = await ctx.repos.tickets.findOne({ where: { id: second.id } });
    expect(row).toBeTruthy();

    const high = await ctx.repos.policies.findOne({ where: { priority: "HIGH" } });
    const urgent = await ctx.repos.policies.findOne({ where: { priority: "URGENT" } });
    expect(high).toBeTruthy();
    expect(urgent).toBeTruthy();

    const createdMs = new Date(row!.createdAt).getTime();
    const frMinutes =
      (new Date(row!.firstResponseDueAt).getTime() - createdMs) / 60_000;
    const resMinutes = (new Date(row!.slaDueAt).getTime() - createdMs) / 60_000;

    if (high!.useBusinessHours) {
      // Business-hour policies span more calendar minutes than the policy value.
      expect(resMinutes).toBeGreaterThanOrEqual(high!.resolutionMinutes);
    } else {
      expect(Math.round(resMinutes)).toBe(high!.resolutionMinutes);
      expect(Math.round(frMinutes)).toBe(high!.firstResponseMinutes);
    }

    // The decisive assertion: the urgent clock was NOT applied.
    expect(Math.round(resMinutes)).not.toBe(urgent!.resolutionMinutes);
    expect(Math.round(frMinutes)).not.toBe(urgent!.firstResponseMinutes);
  });

  it("rejects an identical submission within 60 seconds with 409", async () => {
    const payload = {
      subject: `Duplicate guard ${Date.now()}`,
      description: "The same description submitted twice by an impatient user.",
      categoryId: 8,
      priority: "MEDIUM" as any,
    };
    const first = await ctx.tickets.createTicket(farmer(), payload as any);
    expect(first.id).toBeTruthy();
    await expect(
      ctx.tickets.createTicket(farmer(), payload as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects an unknown or inactive category", async () => {
    await expect(newTicket({ categoryId: 9999 })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    const inactive = await ctx.repos.categories.findOne({
      where: { name: "Retired Category" },
    });
    expect(inactive).toBeTruthy();
    await expect(
      newTicket({ categoryId: Number(inactive!.id) }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("keeps customer history free of internal events", async () => {
    const ticket = await newTicket();
    await ctx.agent.internalNote(agent(), ticket.id, {
      body: "Internal only note",
    } as any);
    const detail = await ctx.tickets.getCustomerTicket(farmer(), ticket.id);
    const events = detail.history.map((row) => row.eventType);
    expect(events).not.toContain(SupportHistoryEvent.NOTE_ADDED);
    expect(events).not.toContain(SupportHistoryEvent.SLA_WARNING);
    expect(
      detail.messages.every((message) => message.visibility === "CUSTOMER"),
    ).toBe(true);
  });
});
