// NotificationsController: always scoped to the signed-in user.
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/endpoints';

export const notificationApi = {
  list: async () => {
    const result = await fetchNotifications();
    return Array.isArray(result) ? result : result?.data || [];
  },
  unreadCount: async () => Number((await fetchUnreadNotificationCount())?.count || 0),
  markRead: markNotificationRead,
  markAllRead: markAllNotificationsRead,
};
