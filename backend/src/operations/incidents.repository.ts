import { Injectable } from "@nestjs/common";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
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
  private generateIncidentId(): string {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
    const timePart = now.getTime().toString(36).slice(-4).toUpperCase();
    return `INC-${datePart}-${timePart}`;
  }

  async findAll(filters: IncidentFilters = {}): Promise<{
    items: OperationalIncident[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    let items = [...(inMemoryStore.incidents || [])];

    if (filters.severity) {
      items = items.filter((i) => i.severity === filters.severity);
    }
    if (filters.status) {
      items = items.filter((i) => i.status === filters.status);
    }
    if (filters.category) {
      items = items.filter((i) => i.category === filters.category);
    }
    if (filters.module) {
      items = items.filter(
        (i) =>
          i.module &&
          i.module.toLowerCase().includes(filters.module.toLowerCase()),
      );
    }
    if (filters.search) {
      const s = filters.search.toLowerCase();
      items = items.filter(
        (i) =>
          (i.incidentId && i.incidentId.toLowerCase().includes(s)) ||
          (i.title && i.title.toLowerCase().includes(s)) ||
          (i.description && i.description.toLowerCase().includes(s)),
      );
    }

    items.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

    const total = items.length;
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const limit = filters.limit && filters.limit > 0 ? filters.limit : 20;
    const totalPages = Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const sliced = items.slice(start, start + limit);

    return { items: sliced, total, page, limit, totalPages };
  }

  async findById(id: number): Promise<OperationalIncident | null> {
    const items = inMemoryStore.incidents || [];
    return items.find((i) => i.id === id) || null;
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
    const items = inMemoryStore.incidents || [];
    return {
      total: items.length,
      open: items.filter((i) => i.status === "OPEN").length,
      investigating: items.filter((i) => i.status === "INVESTIGATING").length,
      resolved: items.filter((i) => i.status === "RESOLVED").length,
      ignored: items.filter((i) => i.status === "IGNORED").length,
      // Shown next to the unresolved count, so a resolved critical incident
      // must not keep the "Critical Incidents" card lit.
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
    if (!inMemoryStore.incidents) inMemoryStore.incidents = [];
    const id = getNextId("incidents");
    const now = new Date();

    const incident: OperationalIncident = {
      id,
      incidentId: this.generateIncidentId(),
      title: data.title,
      description: data.description,
      category: data.category || "UNKNOWN",
      severity: data.severity || "MEDIUM",
      module: data.module || "unknown",
      status: "OPEN",
      owner: undefined,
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
    };

    inMemoryStore.incidents.push(incident);
    await saveStore();
    return incident;
  }

  async updateStatus(
    id: number,
    status: IncidentStatus,
    changedBy: string,
    note?: string,
  ): Promise<OperationalIncident | null> {
    const items = inMemoryStore.incidents || [];
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) return null;

    const incident = items[index];
    const previous = incident.status;
    incident.status = status;
    incident.updatedAt = new Date();

    if (status === "RESOLVED") incident.resolvedAt = new Date();

    incident.timeline.push({
      from: previous,
      to: status,
      changedBy,
      changedAt: new Date(),
      note,
    });
    if (status === "RESOLVED" && note) incident.resolutionNotes = note;

    await saveStore();
    return incident;
  }

  async assign(
    id: number,
    owner: string,
    changedBy: string,
    note?: string,
  ): Promise<OperationalIncident | null> {
    const items = inMemoryStore.incidents || [];
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) return null;

    const incident = items[index];
    const previous = incident.status;
    incident.owner = owner;
    incident.updatedAt = new Date();

    if (incident.status === "OPEN") {
      incident.status = "INVESTIGATING";
      incident.timeline.push({
        from: previous,
        to: "INVESTIGATING",
        changedBy,
        changedAt: new Date(),
        note: note || `Assigned to ${owner}`,
      });
    }

    await saveStore();
    return incident;
  }

  async resolve(
    id: number,
    resolutionNotes: string,
    changedBy: string,
    note?: string,
  ): Promise<OperationalIncident | null> {
    const items = inMemoryStore.incidents || [];
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) return null;

    const incident = items[index];
    const previous = incident.status;
    incident.status = "RESOLVED";
    incident.resolutionNotes = resolutionNotes;
    incident.resolvedAt = new Date();
    incident.updatedAt = new Date();

    incident.notes.push({
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      author: changedBy,
      text: `Marked as Resolved: ${resolutionNotes}`,
      createdAt: new Date(),
    });

    incident.timeline.push({
      from: previous,
      to: "RESOLVED",
      changedBy,
      changedAt: new Date(),
      note: note || resolutionNotes,
    });

    await saveStore();
    return incident;
  }

  async addNote(
    id: number,
    text: string,
    changedBy: string,
  ): Promise<OperationalIncident | null> {
    const items = inMemoryStore.incidents || [];
    const index = items.findIndex((i) => i.id === id);
    if (index === -1) return null;

    const incident = items[index];
    if (!incident.notes) incident.notes = [];
    incident.notes.push({
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      author: changedBy,
      text,
      createdAt: new Date(),
    });
    incident.updatedAt = new Date();

    await saveStore();
    return incident;
  }
}
