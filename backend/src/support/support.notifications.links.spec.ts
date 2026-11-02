import { SupportNotificationsService } from "./support-notifications.service";

/**
 * Regression guard for the deep links emitted by support notifications.
 *
 * Defect fixed here: `adminLink()` returned `/admin/support/tickets/<id>`, but the
 * superuser console registers ONE tickets route (`/admin/support/tickets`) that opens
 * a ticket from the `?ticket=` query param. Every SLA-breach and escalation
 * notification therefore sent the Superuser to the router's "Not migrated yet"
 * placeholder. Links are pure functions, so they are asserted without a database.
 */
describe("SupportNotificationsService deep links (contract §6)", () => {
  const service = new SupportNotificationsService({} as any, {} as any, {} as any);
  const ticket = (over: Record<string, any> = {}) => ({ id: 42, customerRole: "Farmer", ...over }) as any;

  it("links the customer into their own role area", () => {
    expect(service.customerLink(ticket())).toBe("/farmer/support/tickets/42");
    expect(service.customerLink(ticket({ customerRole: "Worker" }))).toBe("/worker/support/tickets/42");
    expect(service.customerLink(ticket({ customerRole: "Supervisor" }))).toBe("/supervisor/support/tickets/42");
  });

  it("links an agent straight to the workstation ticket", () => {
    expect(service.agentLink(ticket())).toBe("/care/tickets/42");
  });

  it("links a superuser to the admin queue via the query param the queue actually reads", () => {
    const link = service.adminLink(ticket());
    expect(link).toBe("/admin/support/tickets?ticket=42");
    // The old shape has no registered route and rendered the Placeholder.
    expect(link).not.toMatch(/\/admin\/support\/tickets\/\d+$/);
  });
});
