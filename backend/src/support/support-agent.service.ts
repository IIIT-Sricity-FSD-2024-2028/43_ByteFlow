import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { In } from "typeorm";
import { SupportMessage } from "./entities/support-message.entity";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SupportCategory } from "./entities/support-category.entity";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import {
  SupportHistoryEvent,
  SupportPriority,
  SupportStatus,
  SupportVisibility,
} from "./support.enums";
import { ResolvedActor, SupportAccessService } from "./support.access";
import { SupportAttachmentsService } from "./support-attachments.service";
import { SupportNotificationsService } from "./support-notifications.service";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";
import { SupportTicketsService } from "./support-tickets.service";
import {
  AgentTicketQueryDto,
  AnalyticsQueryDto,
  ChangePriorityDto,
  ChangeStatusDto,
  InternalNoteDto,
  ReplyDto,
  RequestInfoDto,
  ResolveTicketDto,
} from "./dto/agent.dto";
import { ReopenTicketDto } from "./dto/ticket.dto";

const TERMINAL = [SupportStatus.RESOLVED, SupportStatus.CLOSED];
const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class SupportAgentService {
  constructor(
    @Inject(SUPPORT_REPOS) private readonly repos: SupportRepos,
    private readonly access: SupportAccessService,
    private readonly tickets: SupportTicketsService,
    private readonly attachments: SupportAttachmentsService,
    private readonly notifications: SupportNotificationsService,
  ) {}

  private scopeToAgent(qb: any, actor: ResolvedActor, scope: string) {
    const isVerificationAdmin =
      String(actor.role).toLowerCase() ===
      UserRole.SUPERVISOR_VERIFICATION_ADMIN.toLowerCase();
    const isAdmin = isVerificationAdmin || this.access.isAdminRole(actor.role);

    if (isAdmin) {
      if (scope === "unassigned") {
        return qb.andWhere("t.assigned_agent_id IS NULL");
      }
      if (scope === "mine" && !isVerificationAdmin) {
        return qb.andWhere("t.assigned_agent_id = :agentId", {
          agentId: actor.userId,
        });
      }
      return qb;
    }
    if (scope === "unassigned") {
      return qb.andWhere("t.assigned_agent_id IS NULL");
    }
    if (scope === "all") {
      // Agents may only see their own + unassigned tickets; "all" is a
      // convenience filter that must not widen access.
      return qb.andWhere(
        "(t.assigned_agent_id = :agentId OR t.assigned_agent_id IS NULL)",
        { agentId: actor.userId },
      );
    }
    return qb.andWhere("t.assigned_agent_id = :agentId", {
      agentId: actor.userId,
    });
  }

  async listTickets(actorInput: any, query: AgentTicketQueryDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const isVerificationAdmin =
      String(actor.role).toLowerCase() ===
      UserRole.SUPERVISOR_VERIFICATION_ADMIN.toLowerCase();
    const isAdmin = isVerificationAdmin || this.access.isAdminRole(actor.role);
    const scope = query.scope || (isAdmin ? "all" : "mine");
    const qb = this.tickets.buildTicketQuery(query);
    this.scopeToAgent(qb, actor, scope);
    if (!query.status && scope !== "all" && !isVerificationAdmin) {
      // Work queues hide terminal tickets unless a status is requested.
      qb.andWhere("t.status NOT IN (:...terminal)", { terminal: TERMINAL });
    }
    return this.tickets.paginate(qb, query.page, query.limit);
  }

  async listUnassigned(actorInput: any, query: AgentTicketQueryDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const qb = this.tickets.buildTicketQuery(query);
    qb.andWhere("t.assigned_agent_id IS NULL");
    if (!query.status) {
      qb.andWhere("t.status NOT IN (:...terminal)", { terminal: TERMINAL });
    }
    return this.tickets.paginate(qb, query.page, query.limit);
  }

  async getTicket(actorInput: any, id: number) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);

    const unreadCount = await this.markRead(ticket.id, actor.userId);
    const customer = await this.repos.users.findOne({
      where: { id: Number(ticket.customerUserId) },
    });
    const agent = ticket.assignedAgentId
      ? await this.repos.users.findOne({
          where: { id: Number(ticket.assignedAgentId) },
        })
      : null;

    const [dtoTicket] = await this.tickets.decorate([ticket]);
    const feedback = await this.tickets.feedbackFor(ticket.id);
    return {
      ...dtoTicket,
      customer: customer
        ? {
            id: Number(customer.id),
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            role: customer.role,
            status: customer.status,
            createdAt: customer.createdAt,
          }
        : null,
      assignedAgent: agent
        ? {
            id: Number(agent.id),
            name: agent.name,
            email: agent.email,
            status: agent.status,
          }
        : null,
      messages: await this.listMessages(ticket.id),
      attachments: await this.attachments.listForTicket(ticket.id),
      history: await this.listHistory(ticket.id),
      unreadCount,
      feedback: feedback
        ? {
            rating: feedback.rating,
            feedback: feedback.feedback,
            createdAt: feedback.createdAt,
          }
        : null,
    };
  }

  private async listMessages(ticketId: number) {
    const rows = await this.repos.messages
      .createQueryBuilder("m")
      .where("m.ticket_id = :ticketId", { ticketId })
      .orderBy("m.created_at", "ASC")
      .addOrderBy("m.id", "ASC")
      .getMany();
    const senderIds = Array.from(new Set(rows.map((r) => Number(r.senderUserId))));
    const senders = senderIds.length
      ? await this.repos.users.find({ where: { id: In(senderIds) } })
      : [];
    const names = new Map(senders.map((u) => [Number(u.id), u.name]));
    return rows.map((row) => ({
      id: Number(row.id),
      ticketId: Number(row.ticketId),
      senderUserId: Number(row.senderUserId),
      senderRole: row.senderRole,
      senderName: names.get(Number(row.senderUserId)),
      body: row.body,
      visibility: row.visibility,
      isSystem: Boolean(row.isSystem),
      readAt: row.readAt || null,
      createdAt: row.createdAt,
    }));
  }

  private async listHistory(ticketId: number) {
    const rows = await this.repos.history.find({
      where: { ticketId },
      order: { createdAt: "ASC", id: "ASC" },
    });
    return rows.map((row) => ({
      id: Number(row.id),
      ticketId: Number(row.ticketId),
      actorUserId: row.actorUserId ?? null,
      actorRole: row.actorRole ?? null,
      eventType: row.eventType,
      oldValue: row.oldValue ?? null,
      newValue: row.newValue ?? null,
      description: row.description ?? null,
      createdAt: row.createdAt,
    }));
  }

  private async markRead(ticketId: number, actorId: number): Promise<number> {
    const qb = this.repos.messages
      .createQueryBuilder("m")
      .where("m.ticket_id = :ticketId", { ticketId })
      .andWhere("m.read_at IS NULL")
      .andWhere("m.sender_user_id <> :actorId", { actorId })
      .andWhere("m.visibility = :visibility", {
        visibility: SupportVisibility.CUSTOMER,
      });
    const unread = await qb.getCount();
    if (unread > 0) {
      await this.repos.messages
        .createQueryBuilder()
        .update(SupportMessage)
        .set({ readAt: new Date() })
        .where("ticket_id = :ticketId", { ticketId })
        .andWhere("read_at IS NULL")
        .andWhere("sender_user_id <> :actorId", { actorId })
        .andWhere("visibility = :visibility", {
          visibility: SupportVisibility.CUSTOMER,
        })
        .execute();
    }
    return unread;
  }

  // --- assignment ----------------------------------------------------------

  private async assertAssignableAgent(agentId: number): Promise<User> {
    const user = await this.repos.users.findOne({ where: { id: Number(agentId) } });
    if (!user) throw new BadRequestException("Agent not found");
    if (
      user.role !== UserRole.CUSTOMER_CARE_AGENT &&
      user.role !== UserRole.SUPERVISOR_VERIFICATION_ADMIN
    ) {
      throw new BadRequestException("Target user is not a customer care agent");
    }
    if (String(user.status || "active") !== "active") {
      throw new BadRequestException("Target agent is not active");
    }
    return user;
  }

  async assign(actorInput: any, id: number, agentId?: number | null) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);

    // An explicit `null` is not "assign to me": only the admin route can
    // unassign, and silently self-assigning here hides a client bug (audit D-08).
    if (agentId === null) {
      throw new BadRequestException(
        "agentId cannot be null; omit it to assign the ticket to yourself",
      );
    }
    const targetId =
      agentId === undefined ? actor.userId : Number(agentId);
    if (!Number.isSafeInteger(targetId) || targetId < 1) {
      throw new BadRequestException("agentId must be a valid user id");
    }
    if (targetId === Number(ticket.assignedAgentId)) {
      const [dto] = await this.tickets.decorate([ticket]);
      return dto;
    }
    await this.assertAssignableAgent(targetId);

    const previous = ticket.assignedAgentId ? Number(ticket.assignedAgentId) : null;
    ticket.assignedAgentId = targetId;
    ticket.lastActivityAt = new Date();
    await this.repos.tickets.save(ticket);

    await this.tickets.addHistory({
      ticketId: ticket.id,
      actor,
      eventType: previous
        ? SupportHistoryEvent.TRANSFERRED
        : SupportHistoryEvent.ASSIGNED,
      oldValue: previous ? String(previous) : null,
      newValue: String(targetId),
      description: previous
        ? "Ticket transferred to another agent"
        : "Ticket assigned",
    });
    await this.notifications.assigned(ticket, targetId, previous);
    const [dto] = await this.tickets.decorate([ticket]);
    return dto;
  }

  async transfer(actorInput: any, id: number, agentId: number) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);
    if (!ticket.assignedAgentId) {
      throw new BadRequestException(
        "This ticket is unassigned — use assign instead of transfer",
      );
    }
    if (Number(ticket.assignedAgentId) === Number(agentId)) {
      throw new BadRequestException("This ticket is already assigned to that agent");
    }
    return this.assign(actor, id, agentId);
  }

  // --- status / priority ---------------------------------------------------

  async changeStatus(actorInput: any, id: number, dto: ChangeStatusDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);

    const target = dto.status as SupportStatus;
    if (target === SupportStatus.OPEN || target === SupportStatus.CLOSED) {
      throw new BadRequestException(
        `Use the reopen / confirm-resolution endpoints to move a ticket to ${target}`,
      );
    }
    if (target === SupportStatus.RESOLVED) {
      return this.resolve(actor, id, {
        body: dto.note || "Your ticket has been resolved by our support team.",
        resolutionNote: dto.note,
      });
    }
    if (ticket.status === target) {
      const [dtoTicket] = await this.tickets.decorate([ticket]);
      return dtoTicket;
    }

    await this.tickets.applyTransition(ticket, target, actor, {
      note: dto.note,
      historyDescription: dto.note,
    });

    if (target === SupportStatus.WAITING_FOR_CUSTOMER) {
      const message = await this.repos.messages.save(
        this.repos.messages.create({
          ticketId: ticket.id,
          senderUserId: actor.userId,
          senderRole: actor.role,
          body:
            dto.note ||
            "We need more information from you. Please reply with the requested details.",
          visibility: SupportVisibility.CUSTOMER,
          isSystem: false,
        } as any),
      );
      ticket.lastAgentMessageAt = new Date();
      if (!ticket.firstResponseAt) ticket.firstResponseAt = new Date();
      await this.repos.tickets.save(ticket);
      await this.notifications.infoRequested(ticket, message);
    } else {
      this.notifications.emit("support:ticket", ticket, {
        action: "status",
        ticketId: ticket.id,
        status: ticket.status,
      });
    }
    const [dtoTicket] = await this.tickets.decorate([ticket]);
    return dtoTicket;
  }

  async changePriority(actorInput: any, id: number, dto: ChangePriorityDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);
    const target = dto.priority as SupportPriority;
    if (ticket.priority === target) {
      const [dtoTicket] = await this.tickets.decorate([ticket]);
      return dtoTicket;
    }
    const previous = ticket.priority;
    ticket.priority = target;
    ticket.lastActivityAt = new Date();
    await this.repos.tickets.save(ticket);
    await this.tickets.addHistory({
      ticketId: ticket.id,
      actor,
      eventType: SupportHistoryEvent.PRIORITY_CHANGED,
      oldValue: previous,
      newValue: target,
      description: dto.reason || null,
    });
    const [dtoTicket] = await this.tickets.decorate([ticket]);
    return dtoTicket;
  }

  // --- messaging -----------------------------------------------------------

  private async addAgentMessage(
    ticket: SupportTicket,
    actor: ResolvedActor,
    body: string,
    visibility: string,
    attachmentIds?: number[],
  ): Promise<SupportMessage> {
    const now = new Date();
    const message = await this.repos.messages.save(
      this.repos.messages.create({
        ticketId: ticket.id,
        senderUserId: actor.userId,
        senderRole: actor.role,
        body,
        visibility,
        isSystem: false,
      } as any),
    );
    if (visibility === SupportVisibility.CUSTOMER) {
      if (!ticket.firstResponseAt) {
        ticket.firstResponseAt = now;
        // A late first reply is recorded as an SLA failure, not wiped.
        if (
          ticket.firstResponseDueAt &&
          now.getTime() > new Date(ticket.firstResponseDueAt).getTime()
        ) {
          ticket.firstResponseBreached = true;
        }
      }
      ticket.lastAgentMessageAt = now;
    }
    ticket.lastActivityAt = now;
    await this.repos.tickets.save(ticket);
    if (attachmentIds?.length) {
      await this.attachments.linkToMessage(
        ticket,
        attachmentIds,
        message.id,
        visibility,
        actor,
      );
    }
    return message;
  }

  async reply(actorInput: any, id: number, dto: ReplyDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);
    if (ticket.status === SupportStatus.CLOSED) {
      throw new ConflictException("This ticket is closed");
    }
    if (ticket.status === SupportStatus.RESOLVED) {
      await this.tickets.applyTransition(ticket, SupportStatus.OPEN, actor, {
        historyDescription: "Reopened by staff reply",
      });
    }

    const message = await this.addAgentMessage(
      ticket,
      actor,
      dto.body,
      SupportVisibility.CUSTOMER,
      dto.attachmentIds,
    );
    await this.tickets.addHistory({
      ticketId: ticket.id,
      actor,
      eventType: SupportHistoryEvent.MESSAGE_ADDED,
      description: "Agent reply",
    });
    if (ticket.status === SupportStatus.OPEN) {
      await this.tickets.applyTransition(ticket, SupportStatus.IN_PROGRESS, actor, {
        historyDescription: "Agent started working on the ticket",
      });
    }
    await this.notifications.agentReplied(ticket, message);
    const [dtoTicket] = await this.tickets.decorate([ticket]);
    return {
      message: {
        id: Number(message.id),
        ticketId: Number(message.ticketId),
        senderUserId: Number(message.senderUserId),
        senderRole: message.senderRole,
        senderName: actor.name,
        body: message.body,
        visibility: message.visibility,
        isSystem: false,
        readAt: null,
        createdAt: message.createdAt,
      },
      ticket: dtoTicket,
    };
  }

  async internalNote(actorInput: any, id: number, dto: InternalNoteDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);

    const message = await this.addAgentMessage(
      ticket,
      actor,
      dto.body,
      SupportVisibility.INTERNAL,
      dto.attachmentIds,
    );
    await this.tickets.addHistory({
      ticketId: ticket.id,
      actor,
      eventType: SupportHistoryEvent.NOTE_ADDED,
      description: "Internal note added",
    });
    // The customer is never notified about an internal note.
    this.notifications.emitAgentOnly(ticket, {
      action: "internal-note",
      ticketId: ticket.id,
    });
    return {
      id: Number(message.id),
      ticketId: Number(message.ticketId),
      senderUserId: Number(message.senderUserId),
      senderRole: message.senderRole,
      senderName: actor.name,
      body: message.body,
      visibility: message.visibility,
      isSystem: false,
      readAt: null,
      createdAt: message.createdAt,
    };
  }

  async requestInfo(actorInput: any, id: number, dto: RequestInfoDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);
    if (
      ticket.status !== SupportStatus.OPEN &&
      ticket.status !== SupportStatus.IN_PROGRESS
    ) {
      throw new BadRequestException(
        `Cannot request more information while the ticket is ${ticket.status}`,
      );
    }
    const message = await this.addAgentMessage(
      ticket,
      actor,
      dto.body,
      SupportVisibility.CUSTOMER,
    );
    await this.tickets.applyTransition(
      ticket,
      SupportStatus.WAITING_FOR_CUSTOMER,
      actor,
      { historyDescription: "Additional information requested" },
    );
    await this.notifications.infoRequested(ticket, message);
    const [dtoTicket] = await this.tickets.decorate([ticket]);
    return { message: { id: Number(message.id), body: message.body }, ticket: dtoTicket };
  }

  async resolve(actorInput: any, id: number, dto: ResolveTicketDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);
    if (ticket.status === SupportStatus.CLOSED) {
      throw new ConflictException("This ticket is already closed");
    }
    if (ticket.status === SupportStatus.RESOLVED) {
      throw new BadRequestException("This ticket is already resolved");
    }
    const message = await this.addAgentMessage(
      ticket,
      actor,
      dto.body,
      SupportVisibility.CUSTOMER,
    );
    if (ticket.status === SupportStatus.OPEN) {
      await this.tickets.applyTransition(ticket, SupportStatus.IN_PROGRESS, actor, {
        historyDescription: "Agent started working on the ticket",
      });
    }
    await this.tickets.applyTransition(ticket, SupportStatus.RESOLVED, actor, {
      historyDescription: dto.resolutionNote || "Ticket resolved",
    });
    await this.notifications.resolved(ticket, message.id);
    const [dtoTicket] = await this.tickets.decorate([ticket]);
    return { message: { id: Number(message.id), body: message.body }, ticket: dtoTicket };
  }

  async reopen(actorInput: any, id: number, dto: ReopenTicketDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);
    if (!this.access.isAdminRole(actor.role)) {
      throw new ForbiddenException(
        "Only a superuser or admin can reopen a closed ticket",
      );
    }
    if (ticket.status !== SupportStatus.CLOSED && ticket.status !== SupportStatus.RESOLVED) {
      throw new BadRequestException(
        `Only a closed or resolved ticket can be reopened by staff (current status ${ticket.status})`,
      );
    }
    await this.tickets.applyTransition(ticket, SupportStatus.OPEN, actor, {
      historyDescription: dto?.reason || "Reopened by support staff",
    });
    await this.notifications.reopened(ticket, "admin");
    const [dtoTicket] = await this.tickets.decorate([ticket]);
    return dtoTicket;
  }

  async uploadAttachment(
    actorInput: any,
    id: number,
    file: Express.Multer.File | undefined,
    visibility: string = SupportVisibility.CUSTOMER,
  ) {
    const actor = await this.access.resolveAgent(actorInput);
    const ticket = await this.tickets.findTicket(id);
    this.tickets.assertAgentReadable(ticket, actor);
    return this.attachments.save(ticket, file, actor, visibility);
  }

  // --- dashboards / analytics ---------------------------------------------

  async dashboard(actorInput: any) {
    const actor = await this.access.resolveAgent(actorInput);
    const base = () =>
      this.repos.tickets
        .createQueryBuilder("t")
        .where("t.assigned_agent_id = :agentId", { agentId: actor.userId });

    const [open, inProgress, waiting, resolvedToday, breached, unassigned] =
      await Promise.all([
        base().andWhere("t.status = :status", { status: SupportStatus.OPEN }).getCount(),
        base()
          .andWhere("t.status = :status", { status: SupportStatus.IN_PROGRESS })
          .getCount(),
        base()
          .andWhere("t.status = :status", {
            status: SupportStatus.WAITING_FOR_CUSTOMER,
          })
          .getCount(),
        base()
          .andWhere("t.status = :status", { status: SupportStatus.RESOLVED })
          .andWhere("t.resolved_at >= :since", {
            since: new Date(Date.now() - DAY_MS),
          })
          .getCount(),
        base()
          .andWhere("t.status NOT IN (:...terminal)", { terminal: TERMINAL })
          .andWhere("(t.first_response_breached = true OR t.resolution_breached = true)")
          .getCount(),
        this.repos.tickets
          .createQueryBuilder("t")
          .where("t.assigned_agent_id IS NULL")
          .andWhere("t.status NOT IN (:...terminal)", { terminal: TERMINAL })
          .getCount(),
      ]);

    const attentionQb = this.repos.tickets
      .createQueryBuilder("t")
      .where("t.status NOT IN (:...terminal)", { terminal: TERMINAL })
      .andWhere(
        "(t.first_response_breached = true OR t.resolution_breached = true OR t.priority = 'URGENT')",
      )
      .andWhere(
        "(t.assigned_agent_id = :agentId OR t.assigned_agent_id IS NULL)",
        { agentId: actor.userId },
      )
      .orderBy("t.priority", "DESC")
      .addOrderBy("t.last_activity_at", "DESC")
      .limit(8);

    const recentQb = this.repos.tickets
      .createQueryBuilder("t")
      .where("t.assigned_agent_id = :agentId", { agentId: actor.userId })
      .orderBy("t.last_activity_at", "DESC")
      .limit(8);

    const [attention, recent] = await Promise.all([
      attentionQb.getMany(),
      recentQb.getMany(),
    ]);
    const average = await this.repos.tickets
      .createQueryBuilder("t")
      .select(
        "AVG(EXTRACT(EPOCH FROM (t.first_response_at - t.created_at)) / 60)",
        "avg",
      )
      .where("t.assigned_agent_id = :agentId", { agentId: actor.userId })
      .andWhere("t.first_response_at IS NOT NULL")
      .getRawOne();

    return {
      agentId: actor.userId,
      metrics: {
        open,
        inProgress,
        waiting,
        resolvedToday,
        breached,
        unassigned,
        avgFirstResponseMinutes: average?.avg
          ? Math.round(Number(average.avg) * 10) / 10
          : null,
      },
      recent: await this.tickets.decorate(recent),
      attention: await this.tickets.decorate(attention),
    };
  }

  async analytics(actorInput: any, query: AnalyticsQueryDto) {
    const actor = await this.access.resolveAgent(actorInput);
    const from = query?.from ? new Date(query.from) : new Date(Date.now() - 30 * DAY_MS);
    const to = query?.to ? new Date(query.to) : new Date();
    const scoped = this.access.isAdminRole(actor.role)
      ? "1 = 1"
      : "t.assigned_agent_id = " + Number(actor.userId);

    const byStatus = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.status", "key")
      .addSelect("COUNT(*)", "count")
      .where(scoped)
      .andWhere("t.created_at BETWEEN :from AND :to", { from, to })
      .groupBy("t.status")
      .getRawMany();
    const byPriority = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.priority", "key")
      .addSelect("COUNT(*)", "count")
      .where(scoped)
      .andWhere("t.created_at BETWEEN :from AND :to", { from, to })
      .groupBy("t.priority")
      .getRawMany();
    const byCategory = await this.repos.tickets
      .createQueryBuilder("t")
      .leftJoin(SupportCategory, "c", "c.id = t.category_id")
      .select("COALESCE(c.name, 'Unknown')", "key")
      .addSelect("COUNT(*)", "count")
      .where(scoped)
      .andWhere("t.created_at BETWEEN :from AND :to", { from, to })
      .groupBy("c.name")
      .getRawMany();
    const totals = await this.repos.tickets
      .createQueryBuilder("t")
      .select("COUNT(*)", "created")
      .addSelect(
        "COUNT(*) FILTER (WHERE t.status IN ('RESOLVED','CLOSED'))",
        "resolved",
      )
      .addSelect(
        "AVG(EXTRACT(EPOCH FROM (t.first_response_at - t.created_at)) / 60)",
        "avgFirstResponse",
      )
      .addSelect(
        "AVG(EXTRACT(EPOCH FROM (t.resolved_at - t.created_at)) / 60)",
        "avgResolution",
      )
      .where(scoped)
      .andWhere("t.created_at BETWEEN :from AND :to", { from, to })
      .getRawOne() || {};

    const toMap = (rows: any[]) =>
      rows.reduce((acc: Record<string, number>, row: any) => {
        acc[row.key] = Number(row.count);
        return acc;
      }, {});

    return {
      from,
      to,
      totals: {
        created: Number(totals.created || 0),
        resolved: Number(totals.resolved || 0),
        avgFirstResponseMinutes: totals.avgFirstResponse
          ? Math.round(Number(totals.avgFirstResponse) * 10) / 10
          : null,
        avgResolutionMinutes: totals.avgResolution
          ? Math.round(Number(totals.avgResolution) * 10) / 10
          : null,
      },
      byStatus: toMap(byStatus),
      byPriority: toMap(byPriority),
      byCategory: toMap(byCategory),
    };
  }

  async profile(actorInput: any) {
    const actor = await this.access.resolveAgent(actorInput);
    const [open, inProgress, waiting, resolved, feedbackAvg] = await Promise.all([
      this.repos.tickets.count({
        where: { assignedAgentId: actor.userId, status: SupportStatus.OPEN },
      }),
      this.repos.tickets.count({
        where: { assignedAgentId: actor.userId, status: SupportStatus.IN_PROGRESS },
      }),
      this.repos.tickets.count({
        where: {
          assignedAgentId: actor.userId,
          status: SupportStatus.WAITING_FOR_CUSTOMER,
        },
      }),
      this.repos.tickets.count({
        where: {
          assignedAgentId: actor.userId,
          status: In([SupportStatus.RESOLVED, SupportStatus.CLOSED]),
        },
      }),
      this.repos.feedback
        .createQueryBuilder("f")
        .innerJoin(SupportTicket, "t", "t.id = f.ticket_id")
        .select("AVG(f.rating)", "avg")
        .addSelect("COUNT(f.id)", "count")
        .where("t.assigned_agent_id = :agentId", { agentId: actor.userId })
        .getRawOne(),
    ]);
    return {
      id: actor.userId,
      name: actor.name,
      email: actor.email,
      role: actor.role,
      status: actor.status,
      open,
      inProgress,
      waiting,
      resolved,
      feedbackAverage: feedbackAvg?.avg
        ? Math.round(Number(feedbackAvg.avg) * 100) / 100
        : null,
      feedbackCount: Number(feedbackAvg?.count || 0),
    };
  }

  async assignableAgents(actorInput: any) {
    await this.access.resolveAgent(actorInput);
    const agents = await this.repos.users.find({
      where: [
        { role: UserRole.CUSTOMER_CARE_AGENT },
        { role: UserRole.SUPERVISOR_VERIFICATION_ADMIN },
      ],
      order: { name: "ASC" },
    });
    const counts = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.assigned_agent_id", "agentId")
      .addSelect("COUNT(*)", "count")
      .where("t.status NOT IN (:...terminal)", { terminal: TERMINAL })
      .andWhere("t.assigned_agent_id IS NOT NULL")
      .groupBy("t.assigned_agent_id")
      .getRawMany();
    const workload = new Map(
      counts.map((row: any) => [Number(row.agentId), Number(row.count)]),
    );
    return agents
      .filter((agent) => !agent.deletedAt)
      .map((agent) => ({
        id: Number(agent.id),
        name: agent.name,
        email: agent.email,
        jobTitle: agent.jobTitle || null,
        status: agent.status,
        isActive: String(agent.status || "active") === "active",
        openTickets: workload.get(Number(agent.id)) || 0,
      }));
  }

  /** Used by the admin surface to reuse agent assignment validation. */
  async assertAssignable(agentId: number): Promise<User> {
    return this.assertAssignableAgent(agentId);
  }
}
