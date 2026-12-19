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
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Notifications</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {isFaculty
              ? 'Campus event alerts, official notices, and travel updates.'
              : 'Event recommendations, urgent notices, marketplace inquiries, lost & found updates, and travel confirmations.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                filter === 'all' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              All ({scopedNotifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                filter === 'unread' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50"
            >
              <CheckCheck className="h-4 w-4 text-[#2563EB]" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          description="Relevant campus event alerts and peer updates will appear here."
        />
      ) : (
        <div className="space-y-3">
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
