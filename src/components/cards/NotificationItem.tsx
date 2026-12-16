import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Car, Megaphone, PackageSearch, ShoppingBag, Users } from 'lucide-react';
import { AppNotification } from '../../types/campus';
import { formatDateTime } from '../../utils/recommendations';

interface NotificationItemProps {
  notification: AppNotification;
  onMarkRead: (id: string) => void;
}

const ICONS: Record<AppNotification['category'], React.ComponentType<{ className?: string }>> = {
  event: CalendarDays,
  notice: Megaphone,
  lost_found: PackageSearch,
  travel: Car,
  marketplace: ShoppingBag,
  community: Users,
  system: Bell,
};

export const NotificationItem: React.FC<NotificationItemProps> = ({
  notification,
  onMarkRead,
}) => {
  const navigate = useNavigate();
  const Icon = ICONS[notification.category] ?? Bell;

  const handleOpen = () => {
    if (!notification.isRead) {
      onMarkRead(notification.id);
    }
    navigate(notification.linkPath);
  };

  return (
    <div
      className={`flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors ${
        notification.isRead
          ? 'border-slate-200 bg-white'
          : 'border-[#2563EB]/30 bg-[#2563EB]/[0.03]'
      }`}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            notification.isRead ? 'bg-slate-100 text-slate-500' : 'bg-[#2563EB]/10 text-[#2563EB]'
          }`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-display text-sm font-semibold text-[#0F172A]">
              {notification.title}
            </h4>
            {!notification.isRead && (
              <span className="text-[11px] font-semibold text-[#2563EB]">Unread</span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#64748B]">{notification.body}</p>
          <p className="mt-1.5 font-mono text-[11px] text-[#64748B] tabular-nums">
            {formatDateTime(notification.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {!notification.isRead && (
          <button
            type="button"
            onClick={() => onMarkRead(notification.id)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]"
          >
            Mark Read
          </button>
        )}
        <button
          type="button"
          onClick={handleOpen}
          className="rounded-lg bg-[#172554] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-900"
        >
          Open
        </button>
      </div>
    </div>
  );
};
