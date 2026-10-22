import { Injectable, NotFoundException } from "@nestjs/common";
import { getNextId, inMemoryStore, saveStore } from "../common/data-store";

export interface AppNotification {
  id: number;
  userId: number;
  type: string;
  title: string;
  body?: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface CreateNotificationInput {
  userId: number;
  type: string;
  title: string;
  body?: string;
  link?: string;
}

/**
 * Minimal in-app notification feed (Feature 4 / Feature 8).
 *
 * Notifications are persisted with the rest of the JSON store and scoped to a
 * single user id. There is deliberately no cross-user read path: callers can
 * only ever see their own rows because every query filters on x-user-id.
 */
@Injectable()
export class NotificationsService {
  private ensure() {
    if (!Array.isArray((inMemoryStore as any).notifications)) {
      (inMemoryStore as any).notifications = [];
    }
  }

  async create(input: CreateNotificationInput): Promise<AppNotification> {
    this.ensure();
    const notification: AppNotification = {
      id: getNextId("notifications"),
      userId: Number(input.userId),
      type: input.type || "info",
      title: input.title,
      body: input.body,
      link: input.link,
      read: false,
      createdAt: new Date().toISOString(),
    };
    (inMemoryStore as any).notifications.unshift(notification);
    await saveStore();
    return notification;
  }

  /** Fan out one notification to every active user with the given role. */
  async createForRole(
    role: string,
    input: Omit<CreateNotificationInput, "userId">,
  ): Promise<AppNotification[]> {
    const recipients = (inMemoryStore.users || []).filter(
      (u: any) => u.role === role && !u.deletedAt,
    );
    const created: AppNotification[] = [];
    for (const user of recipients) {
      created.push(await this.create({ ...input, userId: Number(user.id) }));
    }
    return created;
  }

  /** Persist the same notification for a list of user ids (deduplicated). */
  async createForUsers(
    userIds: number[],
    input: Omit<CreateNotificationInput, "userId">,
  ): Promise<AppNotification[]> {
    const unique = Array.from(
      new Set((userIds || []).map((id) => Number(id)).filter(Boolean)),
    );
    const created: AppNotification[] = [];
    for (const userId of unique) {
      created.push(await this.create({ ...input, userId }));
    }
    return created;
  }

  list(userId: number, unreadOnly = false): AppNotification[] {
    this.ensure();
    return (inMemoryStore as any).notifications
      .filter(
        (n: AppNotification) =>
          Number(n.userId) === Number(userId) && (!unreadOnly || !n.read),
      )
      .sort((a: AppNotification, b: AppNotification) =>
        String(b.createdAt).localeCompare(String(a.createdAt)),
      );
  }

  unreadCount(userId: number): number {
    return this.list(userId, true).length;
  }

  async markRead(id: number, userId: number): Promise<AppNotification> {
    this.ensure();
    const notification = (inMemoryStore as any).notifications.find(
      (n: AppNotification) =>
        Number(n.id) === Number(id) && Number(n.userId) === Number(userId),
    );
    if (!notification) throw new NotFoundException("Notification not found");
    notification.read = true;
    await saveStore();
    return notification;
  }

  async markAllRead(userId: number): Promise<{ updated: number }> {
    this.ensure();
    let updated = 0;
    for (const notification of (inMemoryStore as any).notifications) {
      if (Number(notification.userId) === Number(userId) && !notification.read) {
        notification.read = true;
        updated += 1;
      }
    }
    if (updated > 0) await saveStore();
    return { updated };
  }
}
