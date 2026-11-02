import { SupportHistoryEvent, SupportStatus } from "./support.enums";
import { SLA_SWEEP_LOCK_ID } from "./support-sla.service";
import {
  actor,
  createSupportTestContext,
  SupportTestContext,
} from "./support.test-context";

jest.setTimeout(60000);

describe("Support SLA arithmetic and sweeper (real PostgreSQL)", () => {
  let ctx: SupportTestContext;
  let settings: any;

  beforeAll(async () => {
    ctx = await createSupportTestContext();
    settings = await ctx.config.getSettings();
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
          SET timezone = 'Asia/Kolkata',
              business_day_start = '09:00',
              business_day_end = '18:00',
              business_days = '1,2,3,4,5,6',
              sla_warning_minutes = 30
        WHERE id = 1`,
    );
    settings = await ctx.config.getSettings();
  });

  describe("business-hour arithmetic (Asia/Kolkata, Mon–Sat 09:00–18:00)", () => {
    it("consumes the remaining window then continues on the next business day", () => {
      // Friday 2026-11-06 17:00 IST = 11:30Z. 60 min left on Friday,
      // 420 more on Saturday → Saturday 16:00 IST = 10:30Z.
      const start = new Date("2026-11-06T11:30:00.000Z");
      const due = ctx.sla.addBusinessMinutes(start, 480, settings);
      expect(due.toISOString()).toBe("2026-11-07T10:30:00.000Z");
    });

    it("skips the non-business Sunday", () => {
      // Saturday 2026-11-07 17:30 IST = 12:00Z. 30 min left Saturday,
      // 30 more on Monday → Monday 09:30 IST = 04:00Z.
      const start = new Date("2026-11-07T12:00:00.000Z");
      const due = ctx.sla.addBusinessMinutes(start, 60, settings);
      expect(due.toISOString()).toBe("2026-11-09T04:00:00.000Z");
    });

    it("starts at the next window when the start is outside business hours", () => {
      // Sunday 2026-11-08 05:30 IST = 00:00Z → Monday 09:00 IST + 60 min = 10:00 IST.
      const start = new Date("2026-11-08T00:00:00.000Z");
      const due = ctx.sla.addBusinessMinutes(start, 60, settings);
      expect(due.toISOString()).toBe("2026-11-09T04:30:00.000Z");
    });

    it("accepts whole windows exactly at the boundary", () => {
      // Monday 2026-11-09 09:00 IST (03:30Z) + 540 min (a full day) → 18:00 IST.
      const start = new Date("2026-11-09T03:30:00.000Z");
      const due = ctx.sla.addBusinessMinutes(start, 540, settings);
      expect(due.toISOString()).toBe("2026-11-09T12:30:00.000Z");
    });

    it("uses calendar minutes when the policy is calendar-based", async () => {
      const due = await ctx.sla.computeDue("URGENT", new Date("2026-11-06T11:30:00.000Z"));
      expect(due.policy.useBusinessHours).toBe(false);
      expect(due.firstResponseDueAt.toISOString()).toBe("2026-11-06T12:30:00.000Z");
      expect(due.slaDueAt.toISOString()).toBe("2026-11-06T19:30:00.000Z");
    });

    it("uses business minutes for MEDIUM", async () => {
      const due = await ctx.sla.computeDue("MEDIUM", new Date("2026-11-06T11:30:00.000Z"));
      expect(due.policy.useBusinessHours).toBe(true);
      // 480 business minutes from Friday 17:00 IST → Saturday 16:00 IST.
      expect(due.firstResponseDueAt.toISOString()).toBe("2026-11-07T10:30:00.000Z");
      // 4320 business minutes = 8 business days at 540/day.
      expect(due.slaDueAt.getTime()).toBeGreaterThan(due.firstResponseDueAt.getTime());
    });
  });

  describe("sweeper", () => {
    async function openTicket(overrides: Record<string, any> = {}) {
      const ticket = await ctx.tickets.createTicket(actor(ctx.users.farmerA), {
        subject: `SLA ticket ${Date.now()}-${Math.random()}`,
        description: "Ticket used to verify SLA breach and warning handling.",
        categoryId: 8,
        priority: "HIGH",
      } as any);
      const entity = await ctx.tickets.findTicket(ticket.id);
      Object.assign(entity, overrides);
      await ctx.repos.tickets.save(entity);
      return entity;
    }

    it("marks breaches once and is idempotent on a second sweep", async () => {
      const now = new Date();
      const ticket = await openTicket({
        firstResponseAt: null,
        firstResponseDueAt: new Date(now.getTime() - 10 * 60_000),
        slaDueAt: new Date(now.getTime() - 5 * 60_000),
        firstResponseBreached: false,
        resolutionBreached: false,
        status: SupportStatus.OPEN,
      });

      const first = await ctx.sla.sweepOnce(now);
      expect(first.firstResponseBreaches).toBe(1);
      expect(first.resolutionBreaches).toBe(1);

      const refreshed = await ctx.tickets.findTicket(ticket.id);
      expect(refreshed.firstResponseBreached).toBe(true);
      expect(refreshed.resolutionBreached).toBe(true);
      expect(refreshed.escalatedAt).toBeTruthy();

      const historyRows = await ctx.repos.history.find({
        where: { ticketId: ticket.id },
      });
      expect(
        historyRows.filter(
          (row) =>
            row.eventType === SupportHistoryEvent.SLA_BREACHED &&
            row.newValue === "first_response",
        ),
      ).toHaveLength(1);
      expect(
        historyRows.filter(
          (row) => row.eventType === SupportHistoryEvent.ESCALATED,
        ),
      ).toHaveLength(1);

      const notificationCount = await ctx.ds.query(
        `SELECT COUNT(*)::int AS count FROM notifications WHERE dedupe_key LIKE $1`,
        [`sla-breached:${ticket.id}:%`],
      );

      const second = await ctx.sla.sweepOnce(new Date(now.getTime() + 1000));
      expect(second).toEqual({
        firstResponseBreaches: 0,
        resolutionBreaches: 0,
        warnings: 0,
      });
      const historyAfter = await ctx.repos.history.count({
        where: { ticketId: ticket.id },
      });
      expect(historyAfter).toBe(historyRows.length);
      const notificationAfter = await ctx.ds.query(
        `SELECT COUNT(*)::int AS count FROM notifications WHERE dedupe_key LIKE $1`,
        [`sla-breached:${ticket.id}:%`],
      );
      expect(notificationAfter[0].count).toBe(notificationCount[0].count);
    });

    it("emits each warning once while the ticket is inside the warning window", async () => {
      const now = new Date();
      const ticket = await openTicket({
        firstResponseAt: null,
        firstResponseDueAt: new Date(now.getTime() + 10 * 60_000),
        slaDueAt: new Date(now.getTime() + 20 * 60_000),
        status: SupportStatus.OPEN,
      });

      const first = await ctx.sla.sweepOnce(now);
      expect(first.warnings).toBe(2);

      const warnings = await ctx.repos.history.find({
        where: { ticketId: ticket.id },
      });
      expect(
        warnings.filter((row) => row.eventType === SupportHistoryEvent.SLA_WARNING),
      ).toHaveLength(2);

      const second = await ctx.sla.sweepOnce(new Date(now.getTime() + 1000));
      expect(second.warnings).toBe(0);
    });

    it("does not sweep tickets in a terminal status", async () => {
      const now = new Date();
      await openTicket({
        firstResponseDueAt: new Date(now.getTime() - 60 * 60_000),
        slaDueAt: new Date(now.getTime() - 60 * 60_000),
        status: SupportStatus.CLOSED,
        closedAt: new Date(now.getTime() - 30 * 60_000),
        firstResponseAt: null,
      });
      const result = await ctx.sla.sweepOnce(now);
      expect(result.firstResponseBreaches).toBe(0);
      expect(result.resolutionBreaches).toBe(0);
    });

    it("skips the sweep when another instance holds the advisory lock", async () => {
      const now = new Date();
      await openTicket({
        firstResponseDueAt: new Date(now.getTime() - 60 * 60_000),
        firstResponseAt: null,
        status: SupportStatus.OPEN,
      });

      const locker = ctx.ds.createQueryRunner();
      await locker.connect();
      try {
        await locker.query(`SELECT pg_advisory_lock($1)`, [SLA_SWEEP_LOCK_ID]);
        const blocked = await ctx.sla.sweepWithLock(now);
        expect(blocked).toBeNull();
      } finally {
        await locker.query(`SELECT pg_advisory_unlock($1)`, [SLA_SWEEP_LOCK_ID]);
        await locker.release();
      }

      // Once released, the next sweep does the work.
      const result = await ctx.sla.sweepWithLock(new Date(now.getTime() + 1000));
      expect(result).not.toBeNull();
      expect(result!.firstResponseBreaches).toBe(1);
    });

    it("records the last sweep timestamp", async () => {
      const now = new Date();
      await ctx.sla.sweepOnce(now);
      const settingsAfter = await ctx.config.getSettings();
      expect(settingsAfter.lastSlaSweepAt).toBeTruthy();
      expect(
        Math.abs(new Date(settingsAfter.lastSlaSweepAt!).getTime() - now.getTime()),
      ).toBeLessThan(5000);
    });
  });
});
