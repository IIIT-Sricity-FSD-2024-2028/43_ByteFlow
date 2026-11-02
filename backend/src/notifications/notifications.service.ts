import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Notification } from "./entities/notification.entity";
import { User } from "../users/entities/user.entity";

export interface AppNotification {
  id: number;
  userId: number;
  type: string;
  title: string;
  body?: string;
  link?: string;
  farmerId?: number;
  farmerName?: string;
  cropId?: number;
  cropName?: string;
  cropSeason?: string;
  cropField?: string;
  read: boolean;
  createdAt: Date | string;
}

export interface CreateNotificationInput {
  userId: number;
  type: string;
  title: string;
  body?: string;
  link?: string;
  farmerId?: number;
  farmerName?: string;
  cropId?: number;
  cropName?: string;
  cropSeason?: string;
  cropField?: string;
  /** Stable event key; retries with the same key do not create duplicates. */
  dedupeKey?: string;
}

/**
 * Minimal in-app notification feed.
 * There is deliberately no cross-user read path: every query filters on
 * the authenticated x-user-id.
 */
@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly repository: Repository<Notification>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async create(input: CreateNotificationInput): Promise<AppNotification> {
    const userId = Number(input.userId);
    const dedupeKey = input.dedupeKey || null;
    if (dedupeKey) {
      const existing = await this.repository.findOne({
        where: { userId, dedupeKey } as any,
      });
      if (existing) return existing as any;
    }
    const notification = this.repository.create({
      userId,
      type: input.type || "info",
      title: input.title,
      body: input.body,
      link: input.link,
      farmerId: input.farmerId ? Number(input.farmerId) : undefined,
      farmerName: input.farmerName,
      cropId: input.cropId ? Number(input.cropId) : undefined,
      cropName: input.cropName,
      cropSeason: input.cropSeason,
      cropField: input.cropField,
      dedupeKey,
      read: false,
    } as any);
    try {
      return (await this.repository.save(notification)) as any;
    } catch (error) {
      // Lost a race against a retry: return the row that won.
      if (dedupeKey) {
        const existing = await this.repository.findOne({
          where: { userId, dedupeKey } as any,
        });
        if (existing) return existing as any;
      }
      throw error;
    }
  }

  /** Fan out one notification to every active user with the given role. */
  async createForRole(
    role: string,
    input: Omit<CreateNotificationInput, "userId">,
  ): Promise<AppNotification[]> {
    const recipients = await this.users.find({
      where: { role: role as any },
    });
    const active = recipients.filter((u) => !u.deletedAt);
    if (!active.length) return [];
    return (await Promise.all(
      active.map((user) =>
        this.create({ ...input, userId: Number(user.id) }),
      ),
    )) as any;
  }

  /** Persist the same notification for a list of user ids (deduplicated). */
  async createForUsers(
    userIds: number[],
    input: Omit<CreateNotificationInput, "userId">,
  ): Promise<AppNotification[]> {
    const unique = Array.from(
      new Set((userIds || []).map((id) => Number(id)).filter(Boolean)),
    );
    if (!unique.length) return [];
    return (await Promise.all(
      unique.map((userId) => this.create({ ...input, userId })),
    )) as any;
  }

  async list(userId: number, unreadOnly = false): Promise<AppNotification[]> {
    const where: any = { userId: Number(userId) };
    if (unreadOnly) where.read = false;
    const rows = await this.repository.find({
      where,
      order: { createdAt: "DESC" },
    });
    return rows as any;
  }

  async unreadCount(userId: number): Promise<number> {
    return this.repository.count({
      where: { userId: Number(userId), read: false },
    });
  }

  async markRead(id: number, userId: number): Promise<AppNotification> {
    const notification = await this.repository.findOne({
      where: { id, userId: Number(userId) },
    });
    if (!notification) throw new NotFoundException("Notification not found");
    notification.read = true;
    return (await this.repository.save(notification)) as any;
  }

  async markAllRead(userId: number): Promise<{ updated: number }> {
    const result = await this.repository
      .createQueryBuilder()
      .update(Notification)
      .set({ read: true })
      .where("user_id = :userId AND read = false", { userId: Number(userId) })
      .execute();
    return { updated: result.affected || 0 };
  }
}
