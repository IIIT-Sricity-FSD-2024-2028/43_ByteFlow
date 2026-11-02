import { ForbiddenException } from "@nestjs/common";
import { SupportStatus } from "./support.enums";
import {
  actor,
  createSupportTestContext,
  SupportTestContext,
} from "./support.test-context";

jest.setTimeout(60000);

describe("Support authorization matrix / IDOR (real PostgreSQL)", () => {
  let ctx: SupportTestContext;
  let farmerATicketId: number;
  let internalNoteText: string;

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
    internalNoteText = `SECRET-NOTE-${Date.now()}`;

    const ticket = await ctx.tickets.createTicket(actor(ctx.users.farmerA), {
      subject: "Farmer A private ticket",
      description: "Only farmer A should ever see this ticket.",
      categoryId: 8,
      priority: "HIGH",
    } as any);
    farmerATicketId = ticket.id;

    // Agent A takes it and leaves an internal note.
    await ctx.agent.assign(actor(ctx.users.agentA), farmerATicketId, undefined);
    await ctx.agent.internalNote(actor(ctx.users.agentA), farmerATicketId, {
      body: `${internalNoteText} internal triage`,
    } as any);
  });

  const farmerA = () => actor(ctx.users.farmerA);
  const farmerB = () => actor(ctx.users.farmerB);
  const supervisor = () => actor(ctx.users.supervisor);
  const agentA = () => actor(ctx.users.agentA);
  const agentB = () => actor(ctx.users.agentB);
  const superuser = () => actor(ctx.users.superuser);

  it("customer A cannot read customer B's ticket", async () => {
    await expect(
      ctx.tickets.getCustomerTicket(farmerB(), farmerATicketId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.tickets.getCustomerMessages(farmerB(), farmerATicketId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // Even a supervisor (a different customer role) is not allowed.
    await expect(
      ctx.tickets.getCustomerTicket(supervisor(), farmerATicketId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("customer A cannot reply on, confirm, reopen or rate customer B's ticket", async () => {
    await expect(
      ctx.tickets.addCustomerMessage(farmerB(), farmerATicketId, "hijack"),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.tickets.confirmResolution(farmerB(), farmerATicketId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.tickets.reopenByCustomer(farmerB(), farmerATicketId, {} as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.tickets.submitFeedback(farmerB(), farmerATicketId, { rating: 1 } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("never returns internal notes to a customer, in any payload", async () => {
    const detail = await ctx.tickets.getCustomerTicket(farmerA(), farmerATicketId);
    expect(JSON.stringify(detail)).not.toContain(internalNoteText);
    expect(
      detail.messages.every((message) => message.visibility === "CUSTOMER"),
    ).toBe(true);

    const messages = await ctx.tickets.getCustomerMessages(
      farmerA(),
      farmerATicketId,
    );
    expect(JSON.stringify(messages)).not.toContain(internalNoteText);

    // The agent payload does contain it (staff-only visibility).
    const agentView = await ctx.agent.getTicket(agentA(), farmerATicketId);
    expect(
      agentView.messages.some(
        (message: any) =>
          message.visibility === "INTERNAL" &&
          String(message.body).includes(internalNoteText),
      ),
    ).toBe(true);
  });

  it("agent B cannot read agent A's assigned ticket", async () => {
    await expect(
      ctx.agent.getTicket(agentB(), farmerATicketId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.agent.reply(agentB(), farmerATicketId, { body: "hello" } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.agent.changePriority(agentB(), farmerATicketId, {
        priority: "URGENT",
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // Agent A (the assignee) can read it.
    await expect(ctx.agent.getTicket(agentA(), farmerATicketId)).resolves.toBeTruthy();
  });

  it("an unassigned ticket is readable by any agent", async () => {
    const unassigned = await ctx.tickets.createTicket(actor(ctx.users.farmerA), {
      subject: "Unassigned pool ticket",
      description: "Any agent should be able to pick this one up.",
      categoryId: 9,
      priority: "LOW",
    } as any);
    await expect(
      ctx.agent.getTicket(agentB(), unassigned.id),
    ).resolves.toBeTruthy();
  });

  it("agents and customers cannot use each other's capabilities", async () => {
    // Customer cannot assign or change status.
    await expect(
      ctx.agent.assign(farmerA() as any, farmerATicketId, null),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.agent.changeStatus(farmerA() as any, farmerATicketId, {
        status: SupportStatus.IN_PROGRESS,
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Agent cannot submit feedback (only the ticket owner/customer can).
    await expect(
      ctx.tickets.submitFeedback(agentA() as any, farmerATicketId, {
        rating: 5,
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Agent cannot create a ticket.
    await expect(
      ctx.tickets.createTicket(agentA() as any, {
        subject: "Agent ticket",
        description: "Agents never open customer tickets.",
        categoryId: 8,
        priority: "LOW",
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("admin-only routes reject agents and customers", async () => {
    await expect(ctx.admin.dashboard(agentA() as any)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(ctx.admin.dashboard(farmerA() as any)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      ctx.admin.createAgent(agentA() as any, {
        name: "Rogue Agent",
        email: "rogue@test.local",
        password: "RogueAgent123",
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(ctx.admin.dashboard(superuser() as any)).resolves.toBeTruthy();
  });

  it("a blocked agent loses access even with a valid identity", async () => {
    await ctx.repos.users.update(
      { id: ctx.users.agentA.id },
      { status: "blocked" },
    );
    await expect(
      ctx.agent.dashboard(agentA() as any),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Restore for the remaining assertions in this file.
    await ctx.repos.users.update(
      { id: ctx.users.agentA.id },
      { status: "active" },
    );
  });

  it("a customer can only see their own tickets in the list endpoint", async () => {
    await ctx.tickets.createTicket(actor(ctx.users.farmerB), {
      subject: "Farmer B ticket",
      description: "This must never appear for farmer A.",
      categoryId: 8,
      priority: "MEDIUM",
    } as any);
    const list = await ctx.tickets.listCustomerTickets(farmerA(), {} as any);
    expect(list.items.length).toBeGreaterThan(0);
    expect(
      list.items.every(
        (item) => Number(item.customerUserId) === Number(ctx.users.farmerA.id),
      ),
    ).toBe(true);
  });

  it("rejects a hand-made identity whose role does not match the DB row", async () => {
    await expect(
      ctx.access.resolve({ userId: Number(ctx.users.farmerA.id), role: "Superuser" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
