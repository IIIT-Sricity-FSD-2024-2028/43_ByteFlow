import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { EntityManager, In } from "typeorm";
import { SupportCategory } from "./entities/support-category.entity";
import { SupportAttachment } from "./entities/support-attachment.entity";
import { SupportFeedback } from "./entities/support-feedback.entity";
import { SupportMessage } from "./entities/support-message.entity";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SupportTicketHistory } from "./entities/support-ticket-history.entity";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import {
  CUSTOMER_VISIBLE_HISTORY_EVENTS,
  SUPPORT_OPEN_STATUSES,
  SupportHistoryEvent,
  SupportPriority,
  SupportStatus,
  SupportVisibility,
} from "./support.enums";
import { SupportAccessService, SupportActor } from "./support.access";
import {
  AttachmentDto,
  SupportAttachmentsService,
} from "./support-attachments.service";
import { SupportConfigService } from "./support-config.service";
import { SupportNotificationsService } from "./support-notifications.service";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";
import { SupportSlaService } from "./support-sla.service";
import {
  CreateTicketDto,
  FeedbackDto,
  ReopenTicketDto,
  TicketQueryDto,
} from "./dto/ticket.dto";

export interface TicketDto {
  id: number;
  ticketNumber: string;
  subject: string;
  description: string;
  categoryId: number;
  categoryName?: string;
  priority: string;
  status: string;
  customerUserId: number;
  customerName?: string;
  customerRole: string;
  assignedAgentId: number | null;
  assignedAgentName?: string | null;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  firstResponseDueAt: Date | null;
  slaDueAt: Date | null;
  firstResponseBreached: boolean;
  resolutionBreached: boolean;
  escalatedAt: Date | null;
  reopenCount: number;
  lastCustomerMessageAt: Date | null;
  lastAgentMessageAt: Date | null;
  lastActivityAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface MessageDto {
  id: number;
  ticketId: number;
  senderUserId: number;
  senderRole: string;
  senderName?: string;
  body: string;
  visibility: string;
  isSystem: boolean;
  readAt: Date | null;
  createdAt: Date;
}

export interface HistoryDto {
  id: number;
  ticketId: number;
  actorUserId: number | null;
  actorRole: string | null;
  eventType: string;
  oldValue: string | null;
  newValue: string | null;
  description: string | null;
  createdAt: Date;
}

/** Parses `YYYY-MM-DD` (end of day when `endOfDay`) or any Date-parseable string. */
function parseDateBoundary(value: string | undefined, endOfDay = false): Date | undefined {
  if (!value) return undefined;
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const base = new Date(`${raw}T00:00:00.000Z`);
    if (Number.isNaN(base.getTime())) return undefined;
    if (endOfDay) base.setUTCHours(23, 59, 59, 999);
    return base;
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

@Injectable()
export class SupportTicketsService {
  constructor(
    @Inject(SUPPORT_REPOS) private readonly repos: SupportRepos,
    private readonly access: SupportAccessService,
    private readonly config: SupportConfigService,
    private readonly sla: SupportSlaService,
    private readonly notifications: SupportNotificationsService,
    private readonly attachments: SupportAttachmentsService,
  ) {}

  // --- mapping -------------------------------------------------------------

  async decorate(rows: SupportTicket[]): Promise<TicketDto[]> {
    if (!rows.length) return [];
    const categoryIds = Array.from(new Set(rows.map((r) => Number(r.categoryId))));
    const userIds = Array.from(
      new Set(
        rows
          .flatMap((r) => [Number(r.customerUserId), Number(r.assignedAgentId || 0)])
          .filter(Boolean),
      ),
    );
    const [categories, users] = await Promise.all([
      categoryIds.length
        ? this.repos.categories.find({ where: { id: In(categoryIds) } })
        : Promise.resolve([] as SupportCategory[]),
      userIds.length
        ? this.repos.users.find({ where: { id: In(userIds) } })
        : Promise.resolve([] as User[]),
    ]);
    const categoryNames = new Map(categories.map((c) => [Number(c.id), c.name]));
    const userNames = new Map(users.map((u) => [Number(u.id), u.name]));
    return rows.map((row) => this.toDto(row, categoryNames, userNames));
  }

  private toDto(
    row: SupportTicket,
    categoryNames: Map<number, string>,
    userNames: Map<number, string>,
  ): TicketDto {
    return {
      id: Number(row.id),
      ticketNumber: row.ticketNumber,
      subject: row.subject,
      description: row.description,
      categoryId: Number(row.categoryId),
      categoryName: categoryNames.get(Number(row.categoryId)),
      priority: row.priority,
      status: row.status,
      customerUserId: Number(row.customerUserId),
      customerName: userNames.get(Number(row.customerUserId)),
      customerRole: row.customerRole,
      assignedAgentId:
        row.assignedAgentId === null || row.assignedAgentId === undefined
          ? null
          : Number(row.assignedAgentId),
      assignedAgentName: row.assignedAgentId
        ? userNames.get(Number(row.assignedAgentId)) || null
        : null,
      firstResponseAt: row.firstResponseAt || null,
      resolvedAt: row.resolvedAt || null,
      closedAt: row.closedAt || null,
      firstResponseDueAt: row.firstResponseDueAt || null,
      slaDueAt: row.slaDueAt || null,
      firstResponseBreached: Boolean(row.firstResponseBreached),
      resolutionBreached: Boolean(row.resolutionBreached),
      escalatedAt: row.escalatedAt || null,
      reopenCount: Number(row.reopenCount || 0),
      lastCustomerMessageAt: row.lastCustomerMessageAt || null,
      lastAgentMessageAt: row.lastAgentMessageAt || null,
      lastActivityAt: row.lastActivityAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toMessageDto(row: SupportMessage, senderName?: string): MessageDto {
    return {
      id: Number(row.id),
      ticketId: Number(row.ticketId),
      senderUserId: Number(row.senderUserId),
      senderRole: row.senderRole,
      senderName,
      body: row.body,
      visibility: row.visibility,
      isSystem: Boolean(row.isSystem),
      readAt: row.readAt || null,
      createdAt: row.createdAt,
    };
  }

  private toHistoryDto(row: SupportTicketHistory): HistoryDto {
    return {
      id: Number(row.id),
      ticketId: Number(row.ticketId),
      actorUserId:
        row.actorUserId === null || row.actorUserId === undefined
          ? null
          : Number(row.actorUserId),
      actorRole: row.actorRole || null,
      eventType: row.eventType,
      oldValue: row.oldValue || null,
      newValue: row.newValue || null,
      description: row.description || null,
      createdAt: row.createdAt,
    };
  }

  // --- shared helpers ------------------------------------------------------

  async findTicket(id: number): Promise<SupportTicket> {
    // A route param beyond the int4 range would otherwise reach Postgres and
    // surface as a 500; an impossible id is simply not found.
    const numeric = Number(id);
    if (!Number.isSafeInteger(numeric) || numeric < 1 || numeric > 2147483647) {
      throw new NotFoundException("Ticket not found");
    }
    const ticket = await this.repos.tickets.findOne({ where: { id: numeric } });
    if (!ticket) throw new NotFoundException("Ticket not found");
    return ticket;
  }

  /** Agent-visible read check: assigned to me OR unassigned (admins: always). */
  assertAgentReadable(ticket: SupportTicket, actor: SupportActor): void {
    this.access.assertAgentCanRead(ticket, actor);
  }

  assertOwner(ticket: SupportTicket, actor: SupportActor): void {
    this.access.assertCustomerOwns(ticket, actor);
  }

  async addHistory(entry: {
    ticketId: number;
    actor?: SupportActor | null;
    eventType: SupportHistoryEvent;
    oldValue?: string | null;
    newValue?: string | null;
    description?: string | null;
  }): Promise<void> {
    await this.repos.history.save(
      this.repos.history.create({
        ticketId: entry.ticketId,
        actorUserId: entry.actor ? entry.actor.userId : null,
        actorRole: entry.actor ? entry.actor.role : null,
        eventType: entry.eventType,
        oldValue: entry.oldValue ?? null,
        newValue: entry.newValue ?? null,
        description: entry.description ?? null,
      } as any),
    );
  }

  /** The state machine from contract §4.2 — anything else is a 400. */
  private assertTransition(
    ticket: SupportTicket,
    to: SupportStatus,
    actor: SupportActor,
  ): void {
    const from = ticket.status as SupportStatus;
    const isAdmin = this.access.isAdminRole(actor.role);
    const allowed =
      (from === SupportStatus.OPEN && to === SupportStatus.IN_PROGRESS) ||
      ((from === SupportStatus.OPEN || from === SupportStatus.IN_PROGRESS) &&
        to === SupportStatus.WAITING_FOR_CUSTOMER) ||
      (from === SupportStatus.WAITING_FOR_CUSTOMER &&
        to === SupportStatus.IN_PROGRESS) ||
      (from === SupportStatus.IN_PROGRESS && to === SupportStatus.RESOLVED) ||
      (from === SupportStatus.RESOLVED && to === SupportStatus.CLOSED) ||
      (from === SupportStatus.RESOLVED && to === SupportStatus.OPEN) ||
      (from === SupportStatus.CLOSED && to === SupportStatus.OPEN && isAdmin);
    if (!allowed) {
      throw new BadRequestException(
        `Cannot change ticket ${ticket.ticketNumber} from ${from} to ${to}`,
      );
    }
  }

  /**
   * Applies a legal transition: status, timestamps, history and
   * last_activity_at move together. Never accept a status from the client
   * without running it through here.
   */
  async applyTransition(
    ticket: SupportTicket,
    to: SupportStatus,
    actor: SupportActor,
    options: { note?: string; historyDescription?: string } = {},
  ): Promise<SupportTicket> {
    this.assertTransition(ticket, to, actor);
    const from = ticket.status as SupportStatus;
    const now = new Date();
    ticket.status = to;
    ticket.lastActivityAt = now;
    if (to === SupportStatus.RESOLVED) ticket.resolvedAt = now;
    if (to === SupportStatus.CLOSED) ticket.closedAt = now;
    if (to === SupportStatus.OPEN) {
      ticket.reopenCount = Number(ticket.reopenCount || 0) + 1;
      ticket.resolvedAt = null;
      ticket.closedAt = null;
    }
    await this.repos.tickets.save(ticket);

    let eventType: SupportHistoryEvent = SupportHistoryEvent.STATUS_CHANGED;
    if (to === SupportStatus.RESOLVED) eventType = SupportHistoryEvent.RESOLVED;
    if (to === SupportStatus.CLOSED) eventType = SupportHistoryEvent.CLOSED;
    if (
      to === SupportStatus.OPEN &&
      (from === SupportStatus.RESOLVED || from === SupportStatus.CLOSED)
    ) {
      eventType = SupportHistoryEvent.REOPENED;
    }
    await this.addHistory({
      ticketId: ticket.id,
      actor,
      eventType,
      oldValue: from,
      newValue: to,
      description: options.historyDescription || options.note || null,
    });
    return ticket;
  }

  /** Customer-visible history, filtered in SQL. */
  private async listHistory(
    ticketId: number,
    audience: "customer" | "agent",
  ): Promise<HistoryDto[]> {
    const qb = this.repos.history
      .createQueryBuilder("h")
      .where("h.ticket_id = :ticketId", { ticketId })
      .orderBy("h.created_at", "ASC")
      .addOrderBy("h.id", "ASC");
    if (audience === "customer") {
      qb.andWhere("h.event_type IN (:...events)", {
        events: CUSTOMER_VISIBLE_HISTORY_EVENTS,
      });
      // Internal attachments are staff-only; their existence must not leak
      // into the customer timeline (audit D-06).
      qb.andWhere(
        "(h.event_type <> :attachmentEvent OR h.new_value IS DISTINCT FROM :internalVisibility)",
        {
          attachmentEvent: SupportHistoryEvent.ATTACHMENT_ADDED,
          internalVisibility: SupportVisibility.INTERNAL,
        },
      );
    }
    const rows = await qb.getMany();
    return rows.map((row) => this.toHistoryDto(row));
  }

  private async listMessages(
    ticketId: number,
    audience: "customer" | "agent",
  ): Promise<MessageDto[]> {
    const qb = this.repos.messages
      .createQueryBuilder("m")
      .where("m.ticket_id = :ticketId", { ticketId })
      .orderBy("m.created_at", "ASC")
      .addOrderBy("m.id", "ASC");
    // Internal notes are removed in SQL, never in JS (contract §4.4).
    if (audience === "customer") {
      qb.andWhere("m.visibility = :visibility", {
        visibility: SupportVisibility.CUSTOMER,
      });
    }
    const rows = await qb.getMany();
    const senderIds = Array.from(new Set(rows.map((r) => Number(r.senderUserId))));
    const senders = senderIds.length
      ? await this.repos.users.find({ where: { id: In(senderIds) } })
      : [];
    const names = new Map(senders.map((u) => [Number(u.id), u.name]));
    return rows.map((row) => this.toMessageDto(row, names.get(Number(row.senderUserId))));
  }

  private async unreadFor(ticketId: number, actorId: number): Promise<number> {
    return this.repos.messages
      .createQueryBuilder("m")
      .where("m.ticket_id = :ticketId", { ticketId })
      .andWhere("m.read_at IS NULL")
      .andWhere("m.sender_user_id <> :actorId", { actorId })
      .andWhere("m.visibility = :visibility", {
        visibility: SupportVisibility.CUSTOMER,
      })
      .getCount();
  }

  /** Marks the other party's customer-visible messages as read; returns the prior count. */
  private async markRead(ticketId: number, actorId: number): Promise<number> {
    const unread = await this.unreadFor(ticketId, actorId);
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

  async feedbackFor(ticketId: number): Promise<SupportFeedback | null> {
    return this.repos.feedback.findOne({ where: { ticketId: Number(ticketId) } });
  }

  buildTicketQuery(query: Partial<TicketQueryDto> & { assigneeId?: number }) {
    const qb = this.repos.tickets.createQueryBuilder("t");
    if (query.status) {
      qb.andWhere("t.status = :status", { status: query.status });
    }
    if (query.priority) {
      qb.andWhere("t.priority = :priority", { priority: query.priority });
    }
    if (query.categoryId) {
      qb.andWhere("t.category_id = :categoryId", {
        categoryId: Number(query.categoryId),
      });
    }
    if (query.assigneeId) {
      qb.andWhere("t.assigned_agent_id = :assigneeId", {
        assigneeId: Number(query.assigneeId),
      });
    }
    if (query.q) {
      qb.andWhere(
        "(t.subject ILIKE :q OR t.ticket_number ILIKE :q OR t.description ILIKE :q)",
        { q: `%${query.q}%` },
      );
    }
    const from = parseDateBoundary(query.from);
    if (from) qb.andWhere("t.created_at >= :from", { from });
    const to = parseDateBoundary(query.to, true);
    if (to) qb.andWhere("t.created_at <= :to", { to });

    switch (query.sort) {
      case "oldest":
        qb.orderBy("t.created_at", "ASC");
        break;
      case "priority":
        qb.orderBy(
          "CASE t.priority WHEN 'URGENT' THEN 4 WHEN 'HIGH' THEN 3 WHEN 'MEDIUM' THEN 2 ELSE 1 END",
          "DESC",
        ).addOrderBy("t.created_at", "ASC");
        break;
      case "updated":
        qb.orderBy("t.updated_at", "DESC");
        break;
      case "activity":
        qb.orderBy("t.last_activity_at", "DESC");
        break;
      default:
        qb.orderBy("t.created_at", "DESC");
    }
    return qb;
  }

  async paginate(
    qb: any,
    page?: number,
    limit?: number,
  ): Promise<{ items: TicketDto[]; total: number; page: number; limit: number; totalPages: number }> {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
    qb.skip((safePage - 1) * safeLimit).take(safeLimit);
    const [rows, total] = await qb.getManyAndCount();
    return {
      items: await this.decorate(rows),
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    };
  }

  // --- customer: create ----------------------------------------------------

  async createTicket(actorInput: any, dto: CreateTicketDto) {
    const actor = await this.access.resolveCustomer(actorInput);
    if (dto.attachmentIds && dto.attachmentIds.length) {
      throw new BadRequestException(
        "Upload attachments after creating the ticket: POST /support/tickets/:id/attachments",
      );
    }
    await this.config.assertActiveCategory(dto.categoryId);

    const since = new Date(Date.now() - 60_000);
    const duplicate = await this.repos.tickets
      .createQueryBuilder("t")
      .where("t.customer_user_id = :customerUserId", {
        customerUserId: actor.userId,
      })
      .andWhere("t.subject = :subject", { subject: dto.subject })
      .andWhere("t.description = :description", { description: dto.description })
      .andWhere("t.created_at >= :since", { since })
      .getOne();
    if (duplicate) {
      throw new ConflictException(
        "An identical ticket was created moments ago. Please wait before submitting again.",
      );
    }

    let priority = dto.priority as string;
    let downgradeReason: string | null = null;
    if (priority === SupportPriority.URGENT) {
      const settings = await this.config.getSettings();
      const urgentOpen = await this.repos.tickets.count({
        where: {
          customerUserId: actor.userId,
          priority: SupportPriority.URGENT,
          status: In(SUPPORT_OPEN_STATUSES),
        },
      });
      if (urgentOpen >= Number(settings.maxCustomerUrgentOpen || 1)) {
        priority = SupportPriority.HIGH;
        downgradeReason = `Urgent priority downgraded to HIGH: ${urgentOpen} urgent ticket(s) already open (limit ${settings.maxCustomerUrgentOpen})`;
      }
    }

    const due = await this.sla.computeDue(priority);

    const ticket = await this.repos.dataSource.transaction(async (manager: EntityManager) => {
      const sequenceRows = await manager.query(
        `SELECT nextval('support_ticket_number_seq') AS value`,
      );
      const sequenceValue = Number(sequenceRows?.[0]?.value || 0);
      const ticketNumber = `BF-SUP-${String(sequenceValue).padStart(6, "0")}`;

      // Automatically route ticket to Verification Admin
      const verificationAdmin = await manager.findOne(User, {
        where: {
          role: UserRole.SUPERVISOR_VERIFICATION_ADMIN,
        },
        order: { id: "ASC" },
      });

      const created = manager.create(SupportTicket, {
        ticketNumber,
        customerUserId: actor.userId,
        customerRole: actor.role,
        subject: dto.subject,
        description: dto.description,
        categoryId: dto.categoryId,
        priority,
        status: SupportStatus.OPEN,
        assignedAgentId: verificationAdmin?.id ? Number(verificationAdmin.id) : null,
        firstResponseDueAt: due.firstResponseDueAt,
        slaDueAt: due.slaDueAt,
        lastActivityAt: new Date(),
      } as any);
      const saved = await manager.save(created);

      await manager.save(
        manager.create(SupportMessage, {
          ticketId: saved.id,
          senderUserId: actor.userId,
          senderRole: actor.role,
          body: dto.description,
          visibility: SupportVisibility.CUSTOMER,
          isSystem: false,
        } as any),
      );

      await manager.save(
        manager.create(SupportTicketHistory, {
          ticketId: saved.id,
          actorUserId: actor.userId,
          actorRole: actor.role,
          eventType: SupportHistoryEvent.CREATED,
          newValue: SupportStatus.OPEN,
          description: "Ticket created",
        } as any),
      );

      if (verificationAdmin?.id) {
        await manager.save(
          manager.create(SupportTicketHistory, {
            ticketId: saved.id,
            actorUserId: actor.userId,
            actorRole: actor.role,
            eventType: SupportHistoryEvent.ASSIGNED,
            newValue: String(verificationAdmin.id),
            description: "Ticket automatically routed to Verification Admin",
          } as any),
        );
      }

      if (downgradeReason) {
        await manager.save(
          manager.create(SupportTicketHistory, {
            ticketId: saved.id,
            actorUserId: actor.userId,
            actorRole: actor.role,
            eventType: SupportHistoryEvent.PRIORITY_CHANGED,
            oldValue: SupportPriority.URGENT,
            newValue: priority,
            description: downgradeReason,
          } as any),
        );
      }
      return saved;
    });

    await this.notifications.ticketCreated(ticket);
    const [dtoTicket] = await this.decorate([ticket]);
    return {
      ...dtoTicket,
      messages: await this.listMessages(ticket.id, "customer"),
      attachments: [] as AttachmentDto[],
      history: await this.listHistory(ticket.id, "customer"),
    };
  }

  // --- customer: reads -----------------------------------------------------

  async listCustomerTickets(actorInput: any, query: TicketQueryDto) {
    const actor = await this.access.resolveCustomer(actorInput);
    const qb = this.buildTicketQuery(query);
    qb.andWhere("t.customer_user_id = :customerUserId", {
      customerUserId: actor.userId,
    });
    return this.paginate(qb, query.page, query.limit);
  }

  async getCustomerTicket(actorInput: any, id: number) {
    const actor = await this.access.resolveCustomer(actorInput);
    const ticket = await this.findTicket(id);
    this.assertOwner(ticket, actor);
    const unreadCount = await this.markRead(ticket.id, actor.userId);
    const [dtoTicket] = await this.decorate([ticket]);
    const feedback = await this.feedbackFor(ticket.id);
    return {
      ...dtoTicket,
      messages: await this.listMessages(ticket.id, "customer"),
      attachments: await this.attachments.listForTicket(
        ticket.id,
        SupportVisibility.CUSTOMER,
      ),
      history: await this.listHistory(ticket.id, "customer"),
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

  async getCustomerMessages(actorInput: any, id: number) {
    const actor = await this.access.resolveCustomer(actorInput);
    const ticket = await this.findTicket(id);
    this.assertOwner(ticket, actor);
    const unreadCount = await this.markRead(ticket.id, actor.userId);
    return {
      items: await this.listMessages(ticket.id, "customer"),
      unreadCount,
    };
  }

  async getCustomerSummary(actorInput: any) {
    const actor = await this.access.resolveCustomer(actorInput);
    const rows = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.status", "status")
      .addSelect("COUNT(*)", "count")
      .where("t.customer_user_id = :customerUserId", {
        customerUserId: actor.userId,
      })
      .groupBy("t.status")
      .getRawMany();
    const counts = new Map(rows.map((r: any) => [r.status, Number(r.count)]));
    const recentQb = this.buildTicketQuery({ sort: "newest" });
    recentQb
      .andWhere("t.customer_user_id = :customerUserId", {
        customerUserId: actor.userId,
      })
      .limit(5);
    const recent = await this.decorate(await recentQb.getMany());
    const total = Array.from(counts.values()).reduce((sum, n) => sum + n, 0);
    return {
      open: counts.get(SupportStatus.OPEN) || 0,
      inProgress: counts.get(SupportStatus.IN_PROGRESS) || 0,
      waiting: counts.get(SupportStatus.WAITING_FOR_CUSTOMER) || 0,
      resolved: counts.get(SupportStatus.RESOLVED) || 0,
      closed: counts.get(SupportStatus.CLOSED) || 0,
      total,
      recent,
    };
  }

  // --- customer: writes ----------------------------------------------------

  async addCustomerMessage(actorInput: any, id: number, body: string) {
    const actor = await this.access.resolveCustomer(actorInput);
    const ticket = await this.findTicket(id);
    this.assertOwner(ticket, actor);

    if (ticket.status === SupportStatus.CLOSED) {
      throw new ConflictException("This ticket is closed");
    }
    if (ticket.status === SupportStatus.RESOLVED) {
      throw new ConflictException(
        "This ticket is resolved. Reopen it before replying.",
      );
    }

    const now = new Date();
    const message = await this.repos.messages.save(
      this.repos.messages.create({
        ticketId: ticket.id,
        senderUserId: actor.userId,
        senderRole: actor.role,
        body,
        visibility: SupportVisibility.CUSTOMER,
        isSystem: false,
      } as any),
    );
    ticket.lastCustomerMessageAt = now;
    ticket.lastActivityAt = now;
    await this.repos.tickets.save(ticket);

    if (ticket.status === SupportStatus.WAITING_FOR_CUSTOMER) {
      await this.applyTransition(ticket, SupportStatus.IN_PROGRESS, actor, {
        historyDescription: "Customer replied",
      });
    }
    await this.addHistory({
      ticketId: ticket.id,
      actor,
      eventType: SupportHistoryEvent.MESSAGE_ADDED,
      description: "Customer message",
    });
    await this.notifications.customerReplied(ticket, message);
    return this.toMessageDto(message, actor.name);
  }

  async confirmResolution(actorInput: any, id: number) {
    const actor = await this.access.resolveCustomer(actorInput);
    const ticket = await this.findTicket(id);
    this.assertOwner(ticket, actor);
    if (ticket.status !== SupportStatus.RESOLVED) {
      throw new BadRequestException(
        `Cannot confirm resolution while the ticket is ${ticket.status}`,
      );
    }
    await this.applyTransition(ticket, SupportStatus.CLOSED, actor, {
      historyDescription: "Customer confirmed the resolution",
    });
    await this.notifications.closed(ticket);
    const [dtoTicket] = await this.decorate([ticket]);
    return dtoTicket;
  }

  async reopenByCustomer(actorInput: any, id: number, dto: ReopenTicketDto) {
    const actor = await this.access.resolveCustomer(actorInput);
    const ticket = await this.findTicket(id);
    this.assertOwner(ticket, actor);
    if (ticket.status !== SupportStatus.RESOLVED) {
      throw new BadRequestException(
        `Only a resolved ticket can be reopened (current status ${ticket.status})`,
      );
    }
    const settings = await this.config.getSettings();
    const windowDays = Number(settings.reopenWindowDays || 0);
    const resolvedAt = ticket.resolvedAt ? new Date(ticket.resolvedAt) : new Date(ticket.updatedAt);
    const windowEnd = new Date(resolvedAt.getTime() + windowDays * 24 * 60 * 60 * 1000);
    if (windowDays > 0 && Date.now() > windowEnd.getTime()) {
      throw new BadRequestException(
        `The reopen window (${windowDays} days) has expired`,
      );
    }
    await this.applyTransition(ticket, SupportStatus.OPEN, actor, {
      historyDescription: dto?.reason || "Customer reopened the ticket",
    });
    await this.notifications.reopened(ticket, "customer");
    const [dtoTicket] = await this.decorate([ticket]);
    return dtoTicket;
  }

  async submitFeedback(actorInput: any, id: number, dto: FeedbackDto) {
    const actor = await this.access.resolveCustomer(actorInput);
    const ticket = await this.findTicket(id);
    this.assertOwner(ticket, actor);
    if (
      ticket.status !== SupportStatus.RESOLVED &&
      ticket.status !== SupportStatus.CLOSED
    ) {
      throw new BadRequestException(
        "Feedback can only be submitted for a resolved or closed ticket",
      );
    }
    const existing = await this.repos.feedback.findOne({
      where: { ticketId: ticket.id },
    });
    if (existing) {
      throw new ConflictException("Feedback has already been submitted for this ticket");
    }
    let saved: SupportFeedback;
    try {
      saved = await this.repos.feedback.save(
        this.repos.feedback.create({
          ticketId: ticket.id,
          customerUserId: actor.userId,
          rating: dto.rating,
          feedback: dto.feedback,
        } as any),
      );
    } catch (error: any) {
      if (String(error?.code) === "23505") {
        throw new ConflictException("Feedback has already been submitted for this ticket");
      }
      throw error;
    }
    await this.addHistory({
      ticketId: ticket.id,
      actor,
      eventType: SupportHistoryEvent.FEEDBACK_SUBMITTED,
      newValue: String(dto.rating),
      description: "Customer submitted feedback",
    });
    return {
      id: Number(saved.id),
      ticketId: Number(saved.ticketId),
      rating: saved.rating,
      feedback: saved.feedback,
      createdAt: saved.createdAt,
    };
  }

  /** Customer-facing upload entry point; ownership is checked by the caller. */
  async uploadCustomerAttachment(
    actorInput: any,
    id: number,
    file: Express.Multer.File | undefined,
  ) {
    const actor = await this.access.resolveCustomer(actorInput);
    const ticket = await this.findTicket(id);
    this.assertOwner(ticket, actor);
    if (ticket.status === SupportStatus.CLOSED) {
      throw new ConflictException("This ticket is closed");
    }
    return this.attachments.save(ticket, file, actor, SupportVisibility.CUSTOMER);
  }

  async downloadAttachment(actorInput: any, id: number, attachmentId: number) {
    const actor = await this.access.resolveAny(actorInput);
    const ticket = await this.findTicket(id);
    if (this.access.isCustomerRole(actor.role)) {
      this.assertOwner(ticket, actor);
    } else {
      this.access.assertAgentCanRead(ticket, actor);
    }
    return this.attachments.resolveDownload(ticket, attachmentId, actor);
  }
}
