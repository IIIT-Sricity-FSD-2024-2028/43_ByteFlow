import { Inject, Injectable, Logger } from "@nestjs/common";
import { In } from "typeorm";
import { NotificationsService } from "../notifications/notifications.service";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { User } from "../users/entities/user.entity";
import { SupportMessage } from "./entities/support-message.entity";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";
import { SupportNotificationType } from "./support.enums";

/**
 * All support notifications funnel through here so every event has a stable
 * dedupe key, the right recipient and a role-correct deep link (contract §6).
 * Notification bodies never carry internal-note text.
 */
@Injectable()
export class SupportNotificationsService {
  private readonly logger = new Logger(SupportNotificationsService.name);

  constructor(
    @Inject(SUPPORT_REPOS) private readonly repos: SupportRepos,
    private readonly notifications: NotificationsService,
    private readonly gateway: BroadcastGateway,
  ) {}

  /** Deep link into the customer's own role area. */
  customerLink(ticket: SupportTicket): string {
    const root =
      ticket.customerRole === "Worker"
        ? "/worker"
        : ticket.customerRole === "Supervisor"
          ? "/supervisor"
          : "/farmer";
    return `${root}/support/tickets/${ticket.id}`;
  }

  agentLink(ticket: SupportTicket): string {
    return `/care/tickets/${ticket.id}`;
  }

  adminLink(ticket: SupportTicket): string {
    // The superuser console has ONE tickets route; it opens a specific ticket from
    // the `?ticket=` query param (SupportTicketQueue reads params.get('ticket')).
    // There is no /admin/support/tickets/:id route, so emitting a path param sent
    // every admin/superuser notification to the router's "not migrated" placeholder.
    return `/admin/support/tickets?ticket=${ticket.id}`;
  }

  /** Every active (non-deleted, non-blocked) user holding `role`. */
  private async roleRecipients(role: string): Promise<number[]> {
    const users = await this.repos.users.find({ where: { role: role as any } });
    return users
      .filter((u: User) => !u.deletedAt && String(u.status || "active") === "active")
      .map((u) => Number(u.id));
  }

  private async notifyRole(
    role: string,
    input: {
      type: string;
      title: string;
      body?: string;
      link?: string;
      dedupeKey: string;
    },
  ): Promise<void> {
    try {
      const recipients = await this.roleRecipients(role);
      if (!recipients.length) return;
      await this.notifications.createForUsers(recipients, input);
    } catch (error: any) {
      this.logger.warn(
        `support notify role ${role} failed: ${error?.message || error}`,
      );
    }
  }

  private async notifyUser(
    userId: number | null | undefined,
    input: {
      type: string;
      title: string;
      body?: string;
      link?: string;
      dedupeKey: string;
    },
  ): Promise<void> {
    if (!userId) return;
    try {
      await this.notifications.create({ ...input, userId: Number(userId) });
    } catch (error: any) {
      this.logger.warn(
        `support notify user ${userId} failed: ${error?.message || error}`,
      );
    }
  }

  emit(event: "support:message" | "support:ticket", ticket: SupportTicket, payload: any) {
    try {
      this.gateway.notifyUser(Number(ticket.customerUserId), event, payload);
      if (ticket.assignedAgentId) {
        this.gateway.notifyUser(Number(ticket.assignedAgentId), event, payload);
      }
      this.gateway.notifyRole("CustomerCareAgent", event, payload);
      this.gateway.notifyRole("SupervisorVerificationAdmin", event, payload);
    } catch (error: any) {
      this.logger.warn(`support socket emit failed: ${error?.message || error}`);
    }
  }

  /**
   * Live update for staff only. Internal notes must never reach the customer
   * socket room.
   */
  emitAgentOnly(ticket: SupportTicket, payload: any) {
    try {
      if (ticket.assignedAgentId) {
        this.gateway.notifyUser(Number(ticket.assignedAgentId), "support:message", payload);
      }
      this.gateway.notifyRole("CustomerCareAgent", "support:message", payload);
      this.gateway.notifyRole("SupervisorVerificationAdmin", "support:message", payload);
    } catch (error: any) {
      this.logger.warn(`support socket emit failed: ${error?.message || error}`);
    }
  }

  async ticketCreated(ticket: SupportTicket): Promise<void> {
    const base = {
      type: SupportNotificationType.TICKET_CREATED,
      title: `New support ticket ${ticket.ticketNumber}`,
      body: ticket.subject,
      link: this.agentLink(ticket),
    };
    if (ticket.assignedAgentId) {
      await this.notifyUser(ticket.assignedAgentId, {
        ...base,
        dedupeKey: `support:created:${ticket.id}`,
      });
    } else {
      await this.notifyRole("CustomerCareAgent", {
        ...base,
        dedupeKey: `support:created:${ticket.id}`,
      });
      await this.notifyRole("SupervisorVerificationAdmin", {
        ...base,
        dedupeKey: `support:created:verify:${ticket.id}`,
      });
    }

    if (ticket.priority === "URGENT" && !ticket.assignedAgentId) {
      await this.notifyRole("Superuser", {
        type: SupportNotificationType.URGENT_UNASSIGNED,
        title: `Urgent unassigned ticket ${ticket.ticketNumber}`,
        body: ticket.subject,
        link: "/admin/support",
        dedupeKey: `support:urgent-unassigned:${ticket.id}`,
      });
    }
    this.emit("support:ticket", ticket, {
      action: "created",
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      status: ticket.status,
      priority: ticket.priority,
    });
  }

  async assigned(
    ticket: SupportTicket,
    agentId: number,
    previousAgentId?: number | null,
  ): Promise<void> {
    await this.notifyUser(agentId, {
      type: SupportNotificationType.TICKET_ASSIGNED,
      title: `Ticket ${ticket.ticketNumber} assigned to you`,
      body: ticket.subject,
      link: this.agentLink(ticket),
      dedupeKey: `support:assigned:${ticket.id}:${agentId}:${Date.now()}`,
    });
    if (previousAgentId && Number(previousAgentId) !== Number(agentId)) {
      await this.notifyUser(previousAgentId, {
        type: SupportNotificationType.TICKET_ASSIGNED,
        title: `Ticket ${ticket.ticketNumber} was transferred away`,
        body: ticket.subject,
        link: this.agentLink(ticket),
        dedupeKey: `support:transferred-away:${ticket.id}:${previousAgentId}:${Date.now()}`,
      });
    }
    this.emit("support:ticket", ticket, {
      action: "assigned",
      ticketId: ticket.id,
      assignedAgentId: agentId,
    });
  }

  async agentReplied(ticket: SupportTicket, message: SupportMessage): Promise<void> {
    await this.notifyUser(ticket.customerUserId, {
      type: SupportNotificationType.AGENT_REPLIED,
      title: `Support replied to ${ticket.ticketNumber}`,
      body: ticket.subject,
      link: this.customerLink(ticket),
      dedupeKey: `support:reply:${ticket.id}:${message.id}`,
    });
    this.emit("support:message", ticket, {
      action: "message",
      ticketId: ticket.id,
      messageId: message.id,
      visibility: message.visibility,
    });
  }

  async infoRequested(ticket: SupportTicket, message: SupportMessage): Promise<void> {
    await this.notifyUser(ticket.customerUserId, {
      type: SupportNotificationType.INFO_REQUESTED,
      title: `Additional information requested for ${ticket.ticketNumber}`,
      body: ticket.subject,
      link: this.customerLink(ticket),
      dedupeKey: `support:info:${ticket.id}:${message.id}`,
    });
    this.emit("support:message", ticket, {
      action: "info-requested",
      ticketId: ticket.id,
      messageId: message.id,
    });
  }

  async customerReplied(ticket: SupportTicket, message: SupportMessage): Promise<void> {
    const base = {
      type: SupportNotificationType.CUSTOMER_REPLIED,
      title: `Customer replied on ${ticket.ticketNumber}`,
      body: ticket.subject,
      link: this.agentLink(ticket),
      dedupeKey: `support:customer-reply:${ticket.id}:${message.id}`,
    };
    if (ticket.assignedAgentId) {
      await this.notifyUser(ticket.assignedAgentId, base);
    } else {
      await this.notifyRole("CustomerCareAgent", base);
    }
    this.emit("support:message", ticket, {
      action: "customer-message",
      ticketId: ticket.id,
      messageId: message.id,
    });
  }

  async resolved(ticket: SupportTicket, messageId?: number): Promise<void> {
    await this.notifyUser(ticket.customerUserId, {
      type: SupportNotificationType.TICKET_RESOLVED,
      title: `Ticket ${ticket.ticketNumber} resolved`,
      body: "Please confirm the resolution or reopen the ticket.",
      link: this.customerLink(ticket),
      dedupeKey: `support:resolved:${ticket.id}:${messageId ?? ticket.reopenCount}`,
    });
    this.emit("support:ticket", ticket, {
      action: "resolved",
      ticketId: ticket.id,
    });
  }

  async reopened(ticket: SupportTicket, reopenedBy: "customer" | "admin"): Promise<void> {
    const key = `support:reopened:${ticket.id}:${ticket.reopenCount}`;
    await this.notifyUser(ticket.customerUserId, {
      type: SupportNotificationType.TICKET_REOPENED,
      title: `Ticket ${ticket.ticketNumber} reopened`,
      body: `Reopened by ${reopenedBy}.`,
      link: this.customerLink(ticket),
      dedupeKey: `${key}:customer`,
    });
    if (ticket.assignedAgentId) {
      await this.notifyUser(ticket.assignedAgentId, {
        type: SupportNotificationType.TICKET_REOPENED,
        title: `Ticket ${ticket.ticketNumber} reopened`,
        body: `Reopened by ${reopenedBy}.`,
        link: this.agentLink(ticket),
        dedupeKey: `${key}:agent`,
      });
    }
    this.emit("support:ticket", ticket, {
      action: "reopened",
      ticketId: ticket.id,
    });
  }

  async closed(ticket: SupportTicket): Promise<void> {
    await this.notifyUser(ticket.customerUserId, {
      type: SupportNotificationType.TICKET_CLOSED,
      title: `Ticket ${ticket.ticketNumber} closed`,
      body: "Thanks for confirming the resolution.",
      link: this.customerLink(ticket),
      dedupeKey: `support:closed:${ticket.id}:${ticket.reopenCount}`,
    });
    this.emit("support:ticket", ticket, {
      action: "closed",
      ticketId: ticket.id,
    });
  }

  async slaWarning(ticket: SupportTicket, field: string): Promise<void> {
    const input = {
      type: SupportNotificationType.SLA_WARNING,
      title: `SLA warning on ${ticket.ticketNumber}`,
      body:
        field === "first_response"
          ? "First response is due soon."
          : "Resolution is due soon.",
      link: this.agentLink(ticket),
      dedupeKey: `sla-warning:${ticket.id}:${field}`,
    };
    if (ticket.assignedAgentId) {
      await this.notifyUser(ticket.assignedAgentId, input);
    } else {
      await this.notifyRole("CustomerCareAgent", input);
    }
  }

  async slaBreached(ticket: SupportTicket, field: string): Promise<void> {
    const body =
      field === "first_response"
        ? "First response SLA breached."
        : "Resolution SLA breached.";
    const input = {
      type: SupportNotificationType.SLA_BREACHED,
      title: `SLA breached on ${ticket.ticketNumber}`,
      body,
      link: this.agentLink(ticket),
      dedupeKey: `sla-breached:${ticket.id}:${field}`,
    };
    if (ticket.assignedAgentId) {
      await this.notifyUser(ticket.assignedAgentId, input);
    }
    // Contract §4.6: the support queue and the superusers are notified as well.
    await this.notifyRole("CustomerCareAgent", {
      ...input,
      dedupeKey: `sla-breached:${ticket.id}:${field}:queue`,
    });
    await this.notifyRole("Superuser", {
      ...input,
      link: this.adminLink(ticket),
      dedupeKey: `sla-breached:${ticket.id}:${field}:superuser`,
    });
    this.emit("support:ticket", ticket, {
      action: "sla-breach",
      ticketId: ticket.id,
      field,
    });
  }

  async escalated(ticket: SupportTicket): Promise<void> {
    const input = {
      type: SupportNotificationType.SLA_BREACHED,
      title: `Ticket ${ticket.ticketNumber} escalated`,
      body: "Resolution SLA breached — escalated to the support queue.",
      link: this.agentLink(ticket),
      dedupeKey: `support:escalated:${ticket.id}`,
    };
    if (ticket.assignedAgentId) {
      await this.notifyUser(ticket.assignedAgentId, input);
    } else {
      await this.notifyRole("CustomerCareAgent", input);
    }
    await this.notifyRole("Superuser", {
      ...input,
      link: this.adminLink(ticket),
      dedupeKey: `support:escalated:${ticket.id}:superuser`,
    });
  }

  async agentDeactivated(agentName: string, reassigned: number, dedupeKey: string): Promise<void> {
    await this.notifyRole("Superuser", {
      type: SupportNotificationType.TICKET_ASSIGNED,
      title: `Agent ${agentName} deactivated`,
      body: `${reassigned} ticket(s) returned to the unassigned queue.`,
      link: "/admin/support/agents",
      dedupeKey,
    });
  }

  /** Recipients list helper used by admin analytics (not a notification). */
  async activeAgentIds(): Promise<number[]> {
    const users = await this.repos.users.find({
      where: { role: "CustomerCareAgent" as any, status: In(["active"]) },
    });
    return users.map((u) => Number(u.id));
  }
}
