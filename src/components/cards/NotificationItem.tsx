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
      role="button"
      tabIndex={0}
      onClick={handleOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpen();
        }
      }}
      className={`flex cursor-pointer items-start gap-3.5 px-4 py-3.5 transition-colors ${
        notification.isRead
          ? 'bg-white hover:bg-[#FFFBF0]/70 dark:bg-[#261F12] dark:hover:bg-[#3A2F1C]/60'
          : 'bg-[#FFF3C4]/40 hover:bg-[#FFF3C4]/60 dark:bg-[#FFC107]/15 dark:hover:bg-[#FFC107]/25'
      }`}
    >
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
          notification.isRead
            ? 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
            : 'bg-[#FFC107] text-[#3B2A00] dark:bg-[#FFC107] dark:text-[#3B2A00]'
        }`}
      >
        <Icon className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h4 className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
            {notification.title}
          </h4>
          <span className="shrink-0 whitespace-nowrap text-xs text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
            {formatDateTime(notification.createdAt)}
          </span>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-3">
          <p className="line-clamp-2 text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
            {notification.body}
          </p>
          {!notification.isRead && (
            <span
              aria-label="Unread"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#FFC107]"
            />
          )}
        </div>
      </div>
    </div>
  );
};
