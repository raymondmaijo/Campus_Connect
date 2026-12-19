import React, { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { NotificationItem } from '../components/cards/NotificationItem';
import { EmptyState } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';

export const NotificationsPage: React.FC = () => {
  const { isFaculty, notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const scopedNotifications = isFaculty
    ? notifications.filter((n) => n.category !== 'lost_found' && n.category !== 'marketplace')
    : notifications;
  const unreadCount = scopedNotifications.filter((n) => !n.isRead).length;
  const visible =
    filter === 'unread' ? scopedNotifications.filter((n) => !n.isRead) : scopedNotifications;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl bg-white p-5 shadow-xs space-y-3 dark:bg-[#261F12]">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">Notifications</h1>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-[#4A3300] hover:bg-[#FFFBF0] dark:text-[#FFC107] dark:hover:bg-[#3A2F1C]"
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[36px] rounded-full px-4 py-1 text-sm font-medium transition-colors ${
              filter === 'all'
                ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/30 dark:text-[#FFC107]'
                : 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`inline-flex min-h-[36px] items-center gap-2 rounded-full px-4 py-1 text-sm font-medium transition-colors ${
              filter === 'unread'
                ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/30 dark:text-[#FFC107]'
                : 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
            }`}
          >
            Unread
            {unreadCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFC107] px-1.5 text-xs font-bold text-[#3B2A00] tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet."
          description="Updates about events, notices, items, and rides will show up here."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl bg-white shadow-xs divide-y divide-[#F0E8D0] dark:bg-[#261F12] dark:divide-[#3A2F1C]">
          {visible.map((notif) => (
            <NotificationItem
              key={notif.id}
              notification={notif}
              onMarkRead={(id) => void markNotificationRead(id)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
