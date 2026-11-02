import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { SupportCategory } from "./entities/support-category.entity";
import { SupportSettings } from "./entities/support-settings.entity";
import { SupportSlaPolicy } from "./entities/support-sla-policy.entity";
import { SUPPORT_PRIORITIES, SupportPriority } from "./support.enums";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";

const FALLBACK_POLICIES: Record<
  string,
  { firstResponseMinutes: number; resolutionMinutes: number; useBusinessHours: boolean }
> = {
  URGENT: { firstResponseMinutes: 60, resolutionMinutes: 480, useBusinessHours: false },
  HIGH: { firstResponseMinutes: 240, resolutionMinutes: 1440, useBusinessHours: false },
  MEDIUM: { firstResponseMinutes: 480, resolutionMinutes: 4320, useBusinessHours: true },
  LOW: { firstResponseMinutes: 1440, resolutionMinutes: 7200, useBusinessHours: true },
};

/** Categories, SLA policies and the single settings row. */
@Injectable()
export class SupportConfigService {
  constructor(@Inject(SUPPORT_REPOS) private readonly repos: SupportRepos) {}

  async getSettings(): Promise<SupportSettings> {
    const existing = await this.repos.settings.findOne({ where: { id: 1 } });
    if (existing) return existing;
    return this.repos.settings.save(
      this.repos.settings.create({
        id: 1,
        timezone: "Asia/Kolkata",
        businessDayStart: "09:00",
        businessDayEnd: "18:00",
        businessDays: "1,2,3,4,5,6",
        reopenWindowDays: 7,
        maxCustomerUrgentOpen: 1,
        slaWarningMinutes: 30,
        internalNotesSharedWithAgents: true,
      }) as any,
    );
  }

  async updateSettings(patch: Partial<SupportSettings>): Promise<SupportSettings> {
    const current = await this.getSettings();
    const allowed: Array<keyof SupportSettings> = [
      "timezone",
      "businessDayStart",
      "businessDayEnd",
      "businessDays",
      "reopenWindowDays",
      "maxCustomerUrgentOpen",
      "slaWarningMinutes",
      "internalNotesSharedWithAgents",
    ];
    for (const key of allowed) {
      if (patch[key] !== undefined) (current as any)[key] = patch[key];
    }
    return this.repos.settings.save(current);
  }

  async listPolicies(): Promise<SupportSlaPolicy[]> {
    const rows = await this.repos.policies.find();
    const byPriority = new Map(rows.map((r) => [r.priority, r]));
    const ordered: SupportSlaPolicy[] = [];
    for (const priority of SUPPORT_PRIORITIES) {
      const row = byPriority.get(priority);
      if (row) {
        ordered.push(row);
        continue;
      }
      const fallback = FALLBACK_POLICIES[priority];
      ordered.push(
        this.repos.policies.create({
          priority,
          firstResponseMinutes: fallback.firstResponseMinutes,
          resolutionMinutes: fallback.resolutionMinutes,
          useBusinessHours: fallback.useBusinessHours,
        } as any),
      );
    }
    return ordered;
  }

  async getPolicy(priority: string): Promise<SupportSlaPolicy> {
    if (!SUPPORT_PRIORITIES.includes(priority as SupportPriority)) {
      throw new BadRequestException(`Unknown priority: ${priority}`);
    }
    const row = await this.repos.policies.findOne({ where: { priority } });
    if (row) return row;
    const fallback = FALLBACK_POLICIES[priority];
    return this.repos.policies.create({
      priority,
      firstResponseMinutes: fallback.firstResponseMinutes,
      resolutionMinutes: fallback.resolutionMinutes,
      useBusinessHours: fallback.useBusinessHours,
    } as any);
  }

  async updatePolicy(
    priority: string,
    dto: {
      firstResponseMinutes: number;
      resolutionMinutes: number;
      useBusinessHours?: boolean;
    },
    updatedBy: number,
  ): Promise<SupportSlaPolicy> {
    const existing = await this.repos.policies.findOne({ where: { priority } });
    const row =
      existing ||
      this.repos.policies.create({
        priority,
        firstResponseMinutes: dto.firstResponseMinutes,
        resolutionMinutes: dto.resolutionMinutes,
        useBusinessHours: dto.useBusinessHours ?? false,
      } as any);
    if (!SUPPORT_PRIORITIES.includes(priority as SupportPriority)) {
      throw new BadRequestException(`Unknown priority: ${priority}`);
    }
    row.firstResponseMinutes = dto.firstResponseMinutes;
    row.resolutionMinutes = dto.resolutionMinutes;
    if (dto.useBusinessHours !== undefined) {
      row.useBusinessHours = dto.useBusinessHours;
    }
    row.updatedBy = updatedBy;
    return this.repos.policies.save(row);
  }

  async listCategories(activeOnly = false): Promise<SupportCategory[]> {
    return this.repos.categories.find({
      where: activeOnly ? { isActive: true } : {},
      order: { displayOrder: "ASC", name: "ASC" },
    });
  }

  async assertActiveCategory(id: number): Promise<SupportCategory> {
    const category = await this.repos.categories.findOne({ where: { id: Number(id) } });
    if (!category) {
      throw new BadRequestException("Unknown support category");
    }
    if (!category.isActive) {
      throw new BadRequestException("This support category is not active");
    }
    return category;
  }

  async createCategory(input: {
    name: string;
    description?: string;
    isActive?: boolean;
    displayOrder?: number;
  }): Promise<SupportCategory> {
    const existing = await this.repos.categories.findOne({
      where: { name: input.name },
    });
    if (existing) {
      throw new ConflictException("A category with this name already exists");
    }
    const category = this.repos.categories.create({
      name: input.name,
      description: input.description,
      isActive: input.isActive ?? true,
      displayOrder: input.displayOrder ?? 0,
    } as any);
    return this.repos.categories.save(category);
  }

  async updateCategory(
    id: number,
    input: {
      name?: string;
      description?: string;
      isActive?: boolean;
      displayOrder?: number;
    },
  ): Promise<SupportCategory> {
    const category = await this.repos.categories.findOne({ where: { id: Number(id) } });
    if (!category) throw new NotFoundException("Category not found");
    if (input.name && input.name !== category.name) {
      const clash = await this.repos.categories.findOne({
        where: { name: input.name },
      });
      if (clash) {
        throw new ConflictException("A category with this name already exists");
      }
      category.name = input.name;
    }
    if (input.description !== undefined) category.description = input.description;
    if (input.isActive !== undefined) category.isActive = input.isActive;
    if (input.displayOrder !== undefined) category.displayOrder = input.displayOrder;
    return this.repos.categories.save(category);
  }
}
