import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { randomBytes } from "crypto";
import * as bcrypt from "bcryptjs";
import { EntityManager, In } from "typeorm";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import { SupportTicket } from "./entities/support-ticket.entity";
import { SupportTicketHistory } from "./entities/support-ticket-history.entity";
import { SupportCategory } from "./entities/support-category.entity";
import {
  SUPPORT_OPEN_STATUSES,
  SupportHistoryEvent,
  SupportStatus,
} from "./support.enums";
import { ResolvedActor, SupportAccessService } from "./support.access";
import { SupportAgentService } from "./support-agent.service";
import { SupportNotificationsService } from "./support-notifications.service";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";
import { SupportTicketsService } from "./support-tickets.service";
import {
  AdminTicketQueryDto,
  CreateAgentDto,
  UpdateAgentDto,
} from "./dto/admin.dto";
import { AnalyticsQueryDto } from "./dto/agent.dto";

const TERMINAL = [SupportStatus.RESOLVED, SupportStatus.CLOSED];

@Injectable()
export class SupportAdminService {
  private readonly logger = new Logger(SupportAdminService.name);

  constructor(
    @Inject(SUPPORT_REPOS) private readonly repos: SupportRepos,
    private readonly access: SupportAccessService,
    private readonly tickets: SupportTicketsService,
    private readonly agents: SupportAgentService,
    private readonly notifications: SupportNotificationsService,
  ) {}

  private toAgentDto(user: User, workload?: Record<string, number | null>) {
    return {
      id: Number(user.id),
      name: user.name,
      email: user.email,
      phone: user.phone || null,
      jobTitle: user.jobTitle || null,
      role: user.role,
      status: user.status,
      isActive: String(user.status || "active") === "active",
      createdAt: user.createdAt,
      workload: workload || undefined,
    };
  }

  private async findAgentOrThrow(id: number): Promise<User> {
    const user = await this.repos.users.findOne({ where: { id: Number(id) } });
    if (!user || user.deletedAt || user.role !== UserRole.CUSTOMER_CARE_AGENT) {
      throw new NotFoundException("Support agent not found");
    }
    return user;
  }

  private async assertEmailAvailable(email: string, exceptId?: number) {
    const clash = await this.repos.users
      .createQueryBuilder("u")
      .where("LOWER(u.email) = LOWER(:email)", { email })
      .andWhere("u.deleted_at IS NULL")
      .getOne();
    if (clash && Number(clash.id) !== Number(exceptId || 0)) {
      throw new ConflictException("A user with this email already exists");
    }
  }

  private async assertPhoneAvailable(phone: string, exceptId?: number) {
    const clash = await this.repos.users.findOne({ where: { phone } });
    if (clash && Number(clash.id) !== Number(exceptId || 0)) {
      throw new ConflictException("A user with this phone already exists");
    }
  }

  // --- dashboard / analytics ----------------------------------------------

  async dashboard(actorInput: any) {
    await this.access.resolveAdmin(actorInput);
    const statusRows = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.status", "key")
      .addSelect("COUNT(*)", "count")
      .groupBy("t.status")
      .getRawMany();
    const priorityRows = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.priority", "key")
      .addSelect("COUNT(*)", "count")
      .groupBy("t.priority")
      .getRawMany();
    const toMap = (rows: any[]): Record<string, number> =>
      rows.reduce((acc: Record<string, number>, row: any) => {
        acc[row.key] = Number(row.count);
        return acc;
      }, {});
    const byStatus = toMap(statusRows);
    const byPriority = toMap(priorityRows);
    const totals = Object.values(byStatus).reduce<number>((sum, n) => sum + n, 0);

    const [unassigned, breached, averages, recent] = await Promise.all([
      this.repos.tickets
        .createQueryBuilder("t")
        .where("t.assigned_agent_id IS NULL")
        .andWhere("t.status NOT IN (:...terminal)", { terminal: TERMINAL })
        .getCount(),
      this.repos.tickets
        .createQueryBuilder("t")
        .where("t.status NOT IN (:...terminal)", { terminal: TERMINAL })
        .andWhere(
          "(t.first_response_breached = true OR t.resolution_breached = true)",
        )
        .getCount(),
      this.repos.tickets
        .createQueryBuilder("t")
        .select(
          "AVG(EXTRACT(EPOCH FROM (t.first_response_at - t.created_at)) / 60)",
          "avgFirstResponse",
        )
        .addSelect(
          "AVG(EXTRACT(EPOCH FROM (t.resolved_at - t.created_at)) / 60)",
          "avgResolution",
        )
        .where("1 = 1")
        .getRawOne(),
      this.repos.tickets.find({
        order: { createdAt: "DESC" },
        take: 10,
      }),
    ]);

    return {
      totals,
      byStatus,
      byPriority,
      unassigned,
      breached,
      avgFirstResponseMinutes: averages?.avgFirstResponse
        ? Math.round(Number(averages.avgFirstResponse) * 10) / 10
        : null,
      avgResolutionMinutes: averages?.avgResolution
        ? Math.round(Number(averages.avgResolution) * 10) / 10
        : null,
      recent: await this.tickets.decorate(recent),
      workload: await this.listAgents(actorInput),
    };
  }

  async listTickets(actorInput: any, query: AdminTicketQueryDto) {
    await this.access.resolveAdmin(actorInput);
    const qb = this.tickets.buildTicketQuery(query);
    return this.tickets.paginate(qb, query.page, query.limit);
  }

  async analytics(actorInput: any, query: AnalyticsQueryDto) {
    await this.access.resolveAdmin(actorInput);
    const from = query?.from
      ? new Date(query.from)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = query?.to ? new Date(query.to) : new Date();

    const byStatus = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.status", "key")
      .addSelect("COUNT(*)", "count")
      .where("t.created_at BETWEEN :from AND :to", { from, to })
      .groupBy("t.status")
      .getRawMany();
    const byPriority = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.priority", "key")
      .addSelect("COUNT(*)", "count")
      .where("t.created_at BETWEEN :from AND :to", { from, to })
      .groupBy("t.priority")
      .getRawMany();
    const byCategory = await this.repos.tickets
      .createQueryBuilder("t")
      .leftJoin(SupportCategory, "c", "c.id = t.category_id")
      .select("COALESCE(c.name, 'Unknown')", "key")
      .addSelect("COUNT(*)", "count")
      .where("t.created_at BETWEEN :from AND :to", { from, to })
      .groupBy("c.name")
      .getRawMany();
    const totals = (await this.repos.tickets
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
      .where("t.created_at BETWEEN :from AND :to", { from, to })
      .getRawOne()) || {};
    const satisfaction = await this.repos.feedback
      .createQueryBuilder("f")
      .select("AVG(f.rating)", "avg")
      .addSelect("COUNT(*)", "count")
      .where("f.created_at BETWEEN :from AND :to", { from, to })
      .getRawOne();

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
      satisfaction: {
        average: satisfaction?.avg
          ? Math.round(Number(satisfaction.avg) * 100) / 100
          : null,
        count: Number(satisfaction?.count || 0),
      },
    };
  }

  async feedbackOverview(actorInput: any) {
    await this.access.resolveAdmin(actorInput);
    const aggregate = await this.repos.feedback
      .createQueryBuilder("f")
      .select("AVG(f.rating)", "avg")
      .addSelect("COUNT(*)", "count")
      .getRawOne();
    const distributionRows = await this.repos.feedback
      .createQueryBuilder("f")
      .select("f.rating", "rating")
      .addSelect("COUNT(*)", "count")
      .groupBy("f.rating")
      .getRawMany();
    const distribution: Record<string, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of distributionRows) {
      distribution[String(row.rating)] = Number(row.count);
    }
    const recent = await this.repos.dataSource.query(
      `SELECT f.id, f.rating, f.feedback, f.created_at AS "createdAt",
              t.id AS "ticketId", t.ticket_number AS "ticketNumber",
              u.name AS "customerName", a.name AS "agentName"
         FROM support_feedback f
         JOIN support_tickets t ON t.id = f.ticket_id
         LEFT JOIN users u ON u.id = f.customer_user_id
         LEFT JOIN users a ON a.id = t.assigned_agent_id
        ORDER BY f.created_at DESC
        LIMIT 20`,
    );
    return {
      average: aggregate?.avg ? Math.round(Number(aggregate.avg) * 100) / 100 : null,
      count: Number(aggregate?.count || 0),
      distribution,
      recent,
    };
  }

  // --- agents --------------------------------------------------------------

  async listAgents(actorInput: any) {
    await this.access.resolveAdmin(actorInput);
    const agents = await this.repos.users.find({
      where: { role: UserRole.CUSTOMER_CARE_AGENT },
      order: { name: "ASC" },
    });
    const rows = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.assigned_agent_id", "agentId")
      .addSelect("t.status", "status")
      .addSelect("COUNT(*)", "count")
      .where("t.assigned_agent_id IS NOT NULL")
      .groupBy("t.assigned_agent_id")
      .addGroupBy("t.status")
      .getRawMany();
    const byAgent = new Map<number, Record<string, number>>();
    for (const row of rows) {
      const agentId = Number(row.agentId);
      if (!byAgent.has(agentId)) byAgent.set(agentId, {});
      byAgent.get(agentId)![row.status] = Number(row.count);
    }

    // Per-agent SLA performance (brief §10C): overdue open work plus average
    // first-response and resolution minutes. Computed in SQL over the agent's
    // whole history so the workload table is not a guess.
    const metricRows = await this.repos.tickets
      .createQueryBuilder("t")
      .select("t.assigned_agent_id", "agentId")
      .addSelect(
        `COUNT(*) FILTER (
           WHERE t.status NOT IN ('RESOLVED','CLOSED')
             AND t.sla_due_at IS NOT NULL AND t.sla_due_at < now()
         )`,
        "overdue",
      )
      .addSelect(
        "AVG(EXTRACT(EPOCH FROM (t.first_response_at - t.created_at)) / 60)",
        "avgFirst",
      )
      .addSelect(
        "AVG(EXTRACT(EPOCH FROM (t.resolved_at - t.created_at)) / 60)",
        "avgResolution",
      )
      .where("t.assigned_agent_id IS NOT NULL")
      .groupBy("t.assigned_agent_id")
      .getRawMany();
    const metricsByAgent = new Map<
      number,
      { overdue: number; avgFirst: number | null; avgResolution: number | null }
    >();
    for (const row of metricRows) {
      const round = (value: any) =>
        value === null || value === undefined
          ? null
          : Math.round(Number(value) * 10) / 10;
      metricsByAgent.set(Number(row.agentId), {
        overdue: Number(row.overdue) || 0,
        avgFirst: round(row.avgFirst),
        avgResolution: round(row.avgResolution),
      });
    }

    return agents
      .filter((agent) => !agent.deletedAt)
      .map((agent) => {
        const counts = byAgent.get(Number(agent.id)) || {};
        const metrics = metricsByAgent.get(Number(agent.id));
        return this.toAgentDto(agent, {
          open: counts[SupportStatus.OPEN] || 0,
          inProgress: counts[SupportStatus.IN_PROGRESS] || 0,
          waiting: counts[SupportStatus.WAITING_FOR_CUSTOMER] || 0,
          resolved: counts[SupportStatus.RESOLVED] || 0,
          closed: counts[SupportStatus.CLOSED] || 0,
          overdue: metrics?.overdue || 0,
          avgFirstResponseMinutes: metrics?.avgFirst ?? null,
          avgResolutionMinutes: metrics?.avgResolution ?? null,
          active:
            (counts[SupportStatus.OPEN] || 0) +
            (counts[SupportStatus.IN_PROGRESS] || 0) +
            (counts[SupportStatus.WAITING_FOR_CUSTOMER] || 0),
        });
      });
  }

  async createAgent(actorInput: any, dto: CreateAgentDto) {
    const actor = await this.access.resolveAdmin(actorInput);
    await this.assertEmailAvailable(dto.email);
    if (dto.phone) await this.assertPhoneAvailable(dto.phone);

    const generatedPassword = dto.password
      ? null
      : randomBytes(9).toString("base64url").slice(0, 12);
    const plainPassword = dto.password || generatedPassword!;
    const password = await bcrypt.hash(plainPassword, 10);

    const agent = this.repos.users.create({
      name: dto.name,
      firstName: dto.name.split(" ")[0],
      lastName: dto.name.split(" ").slice(1).join(" ") || undefined,
      email: dto.email,
      phone: dto.phone,
      password,
      role: UserRole.CUSTOMER_CARE_AGENT,
      status: "active",
      isActive: true,
      jobTitle: dto.jobTitle || "Customer Care Agent",
      createdBy: actor.userId,
    } as any);

    let saved: User;
    try {
      saved = await this.repos.users.save(agent);
    } catch (error: any) {
      if (String(error?.code) === "23505") {
        throw new ConflictException("A user with this email or phone already exists");
      }
      throw error;
    }
    this.logger.log(`support agent created id=${saved.id} by=${actor.userId}`);
    return {
      ...this.toAgentDto(saved),
      generatedPassword: generatedPassword || undefined,
    };
  }

  async updateAgent(actorInput: any, id: number, dto: UpdateAgentDto) {
    const actor = await this.access.resolveAdmin(actorInput);
    const agent = await this.findAgentOrThrow(id);
    if (dto.email && dto.email !== agent.email) {
      await this.assertEmailAvailable(dto.email, agent.id);
      agent.email = dto.email;
    }
    if (dto.phone && dto.phone !== agent.phone) {
      await this.assertPhoneAvailable(dto.phone, agent.id);
      agent.phone = dto.phone;
    }
    if (dto.name) {
      agent.name = dto.name;
      agent.firstName = dto.name.split(" ")[0];
      agent.lastName = dto.name.split(" ").slice(1).join(" ") || undefined;
    }
    if (dto.jobTitle !== undefined) agent.jobTitle = dto.jobTitle;
    const saved = await this.repos.users.save(agent);
    this.logger.log(`support agent updated id=${saved.id} by=${actor.userId}`);
    return this.toAgentDto(saved);
  }

  async activateAgent(actorInput: any, id: number) {
    const actor = await this.access.resolveAdmin(actorInput);
    const agent = await this.findAgentOrThrow(id);
    agent.status = "active";
    agent.isActive = true;
    const saved = await this.repos.users.save(agent);
    this.logger.log(`support agent activated id=${saved.id} by=${actor.userId}`);
    return this.toAgentDto(saved);
  }

  /**
   * Deactivating blocks login (`auth.service.validateUser` rejects `blocked`)
   * and returns every open ticket to the unassigned queue — in one transaction.
   */
  async deactivateAgent(actorInput: any, id: number) {
    const actor = await this.access.resolveAdmin(actorInput);
    const agent = await this.findAgentOrThrow(id);

    const reassigned = await this.repos.dataSource.transaction(
      async (manager: EntityManager) => {
        agent.status = "blocked";
        agent.isActive = false;
        await manager.save(agent);

        const openTickets = await manager.find(SupportTicket, {
          where: {
            assignedAgentId: Number(agent.id),
            status: In(SUPPORT_OPEN_STATUSES),
          },
        });
        const now = new Date();
        for (const ticket of openTickets) {
          const previousAgent = ticket.assignedAgentId;
          ticket.assignedAgentId = null;
          ticket.lastActivityAt = now;
          await manager.save(ticket);
          await manager.save(
            manager.create(SupportTicketHistory, {
              ticketId: ticket.id,
              actorUserId: actor.userId,
              actorRole: actor.role,
              eventType: SupportHistoryEvent.TRANSFERRED,
              oldValue: previousAgent ? String(previousAgent) : null,
              newValue: null,
              description: `Agent ${agent.name} deactivated — ticket returned to the unassigned queue`,
            } as any),
          );
        }
        return openTickets.length;
      },
    );

    try {
      await this.notifications.agentDeactivated(
        agent.name,
        reassigned,
        `support:agent-deactivated:${agent.id}:${Date.now()}`,
      );
    } catch (error: any) {
      this.logger.warn(`deactivation notification failed: ${error?.message || error}`);
    }
    this.logger.log(
      `support agent deactivated id=${agent.id} by=${actor.userId} reassigned=${reassigned}`,
    );
    return { ...this.toAgentDto(agent), reassignedTickets: reassigned };
  }

  async assignTicket(
    actorInput: any,
    ticketId: number,
    agentId?: number | null,
  ) {
    const actor: ResolvedActor = await this.access.resolveAdmin(actorInput);
    const ticket = await this.tickets.findTicket(ticketId);

    if (agentId === undefined) {
      throw new BadRequestException(
        "agentId is required (send null to leave the ticket unassigned)",
      );
    }

    if (agentId === null) {
      if (!ticket.assignedAgentId) {
        const [dto] = await this.tickets.decorate([ticket]);
        return dto;
      }
      const previous = Number(ticket.assignedAgentId);
      ticket.assignedAgentId = null;
      ticket.lastActivityAt = new Date();
      await this.repos.tickets.save(ticket);
      await this.tickets.addHistory({
        ticketId: ticket.id,
        actor,
        eventType: SupportHistoryEvent.TRANSFERRED,
        oldValue: String(previous),
        newValue: null,
        description: "Unassigned by admin",
      });
      const [dto] = await this.tickets.decorate([ticket]);
      return dto;
    }

    const targetId = Number(agentId);
    await this.agents.assertAssignable(targetId);
    if (Number(ticket.assignedAgentId) === targetId) {
      const [dto] = await this.tickets.decorate([ticket]);
      return dto;
    }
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
      description: previous ? "Ticket transferred by admin" : "Ticket assigned by admin",
    });
    await this.notifications.assigned(ticket, targetId, previous);
    const [dto] = await this.tickets.decorate([ticket]);
    return dto;
  }

  async getTicket(actorInput: any, ticketId: number) {
    const actor = await this.access.resolveAdmin(actorInput);
    const ticket = await this.tickets.findTicket(ticketId);
    const [dto] = await this.tickets.decorate([ticket]);
    const messages = await this.repos.messages.find({
      where: { ticketId: ticket.id },
      order: { createdAt: "ASC", id: "ASC" },
    });
    const attachments = await this.repos.attachments.find({
      where: { ticketId: ticket.id },
      order: { createdAt: "ASC", id: "ASC" },
    });
    const history = await this.repos.history.find({
      where: { ticketId: ticket.id },
      order: { createdAt: "ASC", id: "ASC" },
    });
    return {
      ...dto,
      messages,
      attachments: attachments.map((row) => ({
        id: row.id,
        originalFilename: row.originalFilename,
        mimeType: row.mimeType,
        fileSize: row.fileSize,
        visibility: row.visibility,
        createdAt: row.createdAt,
        downloadUrl: `/api/support/tickets/${row.ticketId}/attachments/${row.id}`,
      })),
      history,
      admin: { id: actor.userId, role: actor.role },
    };
  }
}
