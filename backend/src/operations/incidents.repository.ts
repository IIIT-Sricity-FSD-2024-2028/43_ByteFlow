import { Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  OperationalIncident,
  IncidentStatus,
  IncidentSeverity,
  IncidentCategory,
} from "./entities/operational-incident.entity";

export interface IncidentFilters {
  severity?: IncidentSeverity;
  status?: IncidentStatus;
  category?: IncidentCategory;
  module?: string;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class IncidentsRepository {
  constructor(
    @InjectRepository(OperationalIncident)
    private readonly repository: Repository<OperationalIncident>,
  ) {}

  private generateIncidentId(): string {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timePart = now.getTime().toString(36).slice(-4).toUpperCase();
    return `INC-${datePart}-${timePart}${randomBytes(3).toString("hex").toUpperCase()}`;
  }

  async findAll(filters: IncidentFilters = {}): Promise<{
    items: OperationalIncident[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const limit = filters.limit && filters.limit > 0 ? filters.limit : 20;
    const qb = this.repository.createQueryBuilder("i");

    if (filters.severity) qb.andWhere("i.severity = :severity", { severity: filters.severity });
    if (filters.status) qb.andWhere("i.status = :status", { status: filters.status });
    if (filters.category) qb.andWhere("i.category = :category", { category: filters.category });
    if (filters.module) qb.andWhere("i.module ILIKE :module", { module: `%${filters.module}%` });
    if (filters.search) {
      qb.andWhere(
        "(i.incident_id ILIKE :search OR i.title ILIKE :search OR i.description ILIKE :search)",
        { search: `%${filters.search}%` },
      );
    }

    const total = await qb.getCount();
    const items = await qb
      .orderBy("i.created_at", "DESC")
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findById(id: number): Promise<OperationalIncident | null> {
    return this.repository.findOne({ where: { id } });
  }

  async getStats(): Promise<{
    total: number;
    open: number;
    investigating: number;
    resolved: number;
    ignored: number;
    critical: number;
    high: number;
    unresolved: number;
  }> {
    const items = await this.repository.find();
    return {
      total: items.length,
      open: items.filter((i) => i.status === "OPEN").length,
      investigating: items.filter((i) => i.status === "INVESTIGATING").length,
      resolved: items.filter((i) => i.status === "RESOLVED").length,
      ignored: items.filter((i) => i.status === "IGNORED").length,
      critical: items.filter(
        (i) =>
          i.severity === "CRITICAL" &&
          (i.status === "OPEN" || i.status === "INVESTIGATING"),
      ).length,
      high: items.filter((i) => i.severity === "HIGH").length,
      unresolved: items.filter(
        (i) => i.status === "OPEN" || i.status === "INVESTIGATING",
      ).length,
    };
  }

  async create(data: {
    title: string;
    description?: string;
    category?: IncidentCategory;
    severity?: IncidentSeverity;
    module?: string;
    createdBy: string;
    linkedErrorId?: string;
  }): Promise<OperationalIncident> {
    const now = new Date();
    const incident = this.repository.create({
      incidentId: this.generateIncidentId(),
      title: data.title,
      description: data.description || "",
      category: data.category || "UNKNOWN",
      severity: data.severity || "MEDIUM",
      module: data.module || "unknown",
      status: "OPEN",
      linkedErrorId: data.linkedErrorId,
      notes: [],
      timeline: [
        {
          to: "OPEN",
          changedBy: data.createdBy,
          changedAt: now,
          note: "Incident recorded",
        },
      ],
      createdAt: now,
      updatedAt: now,
    });
    return this.repository.save(incident);
  }

  async updateStatus(
    id: number,
    status: IncidentStatus,
    changedBy: string,
    note?: string,
  ): Promise<OperationalIncident | null> {
    const incident = await this.repository.findOne({ where: { id } });
    if (!incident) return null;
    const previous = incident.status;
    incident.status = status;
    incident.updatedAt = new Date();
    if (status === "RESOLVED") incident.resolvedAt = new Date();
    incident.timeline = [
      ...(incident.timeline || []),
      { from: previous, to: status, changedBy, changedAt: new Date(), note },
    ];
    if (status === "RESOLVED" && note) incident.resolutionNotes = note;
    return this.repository.save(incident);
  }

  async assign(
    id: number,
    owner: string,
    changedBy: string,
    note?: string,
  ): Promise<OperationalIncident | null> {
    const incident = await this.repository.findOne({ where: { id } });
    if (!incident) return null;
    const previous = incident.status;
    incident.owner = owner;
    incident.updatedAt = new Date();
    if (incident.status === "OPEN") {
      incident.status = "INVESTIGATING";
      incident.timeline = [
        ...(incident.timeline || []),
        {
          from: previous,
          to: "INVESTIGATING",
          changedBy,
          changedAt: new Date(),
          note: note || `Assigned to ${owner}`,
        },
      ];
    }
    return this.repository.save(incident);
  }

  async resolve(
    id: number,
    resolutionNotes: string,
    changedBy: string,
    note?: string,
  ): Promise<OperationalIncident | null> {
    const incident = await this.repository.findOne({ where: { id } });
    if (!incident) return null;
    const previous = incident.status;
    incident.status = "RESOLVED";
    incident.resolutionNotes = resolutionNotes;
    incident.resolvedAt = new Date();
    incident.updatedAt = new Date();
    incident.notes = [
      ...(incident.notes || []),
      {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
        author: changedBy,
        text: `Marked as Resolved: ${resolutionNotes}`,
        createdAt: new Date(),
      },
    ];
    incident.timeline = [
      ...(incident.timeline || []),
      {
        from: previous,
        to: "RESOLVED",
        changedBy,
        changedAt: new Date(),
        note: note || resolutionNotes,
      },
    ];
    return this.repository.save(incident);
  }

  async addNote(
    id: number,
    text: string,
    changedBy: string,
  ): Promise<OperationalIncident | null> {
    const incident = await this.repository.findOne({ where: { id } });
    if (!incident) return null;
    incident.notes = [
      ...(incident.notes || []),
      {
        id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
        author: changedBy,
        text,
        createdAt: new Date(),
      },
    ];
    incident.updatedAt = new Date();
    return this.repository.save(incident);
  }
}
