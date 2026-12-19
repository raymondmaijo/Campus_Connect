import React from 'react';
import { BadgeCheck, Megaphone, Trash2 } from 'lucide-react';
import { CampusNotice } from '../../types/campus';
import { formatDateTime } from '../../utils/recommendations';

interface NoticeCardProps {
  notice: CampusNotice;
  canDelete?: boolean;
  selected?: boolean;
  compact?: boolean;
  onSelect?: (noticeId: string) => void;
  onDelete?: (noticeId: string) => void;
}

const SINGLE_LABEL: Record<CampusNotice['category'], string> = {
  official: 'Official',
  department: 'Department',
  club: 'Club',
  urgent: 'Urgent',
};

export const NoticeCard: React.FC<NoticeCardProps> = ({
  notice,
  canDelete,
  selected = false,
  compact = false,
  onSelect,
  onDelete,
}) => {
  const isUrgent = notice.category === 'urgent';
  const label = SINGLE_LABEL[notice.category];

  const renderLabelBadge = () =>
    isUrgent ? (
      <span className="inline-flex items-center rounded-full bg-[#EA0038]/10 px-2.5 py-0.5 text-xs font-semibold text-[#EA0038]">
        Urgent
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBF0] px-2.5 py-0.5 text-xs font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
        <BadgeCheck className="h-3.5 w-3.5 text-[#4A3300]" />
        {label}
      </span>
    );

  if (compact && onSelect) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(notice.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(notice.id);
          }
        }}
        className={`flex w-full cursor-pointer items-start gap-3.5 px-4 py-3.5 text-left transition-colors ${
          selected
            ? 'bg-[#FFF3C4] dark:bg-[#3A2F1C]'
            : 'bg-white hover:bg-[#FFFBF0]/70 dark:bg-[#261F12] dark:hover:bg-[#3A2F1C]/60'
        }`}
      >
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
            isUrgent ? 'bg-[#EA0038]/12 text-[#EA0038]' : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
          }`}
        >
          <Megaphone className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
              {notice.title}
            </h3>
            <span className="shrink-0 whitespace-nowrap text-xs text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
              {formatDateTime(notice.createdAt)}
            </span>
          </div>

          <p className="mt-0.5 line-clamp-1 text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
            {notice.content}
          </p>

          <div className="mt-1.5 flex items-center gap-2">
            {renderLabelBadge()}
            {notice.isDemo && (
              <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 text-[11px] font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                Sample
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <article
      className={`flex items-start gap-3.5 rounded-2xl border p-4 bg-white dark:bg-[#261F12] ${
        isUrgent
          ? 'border-[#EA0038]/30'
          : 'border-[#F0E8D0] dark:border-[#3A2F1C]'
      }`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
          isUrgent ? 'bg-[#EA0038]/12 text-[#EA0038]' : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
        }`}
      >
        <Megaphone className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
              {notice.title}
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="whitespace-nowrap text-xs text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
              {formatDateTime(notice.createdAt)}
            </span>
            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(notice.id)}
                aria-label="Delete notice"
                className="rounded-full p-1.5 text-[#6F6A5C] hover:bg-[#EA0038]/10 hover:text-[#EA0038]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-1.5 text-[15px] leading-relaxed text-[#1F1A0F]/85 dark:text-[#FAF3E0]/85">
          {notice.content}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
          {renderLabelBadge()}
          <span>{notice.authorName}</span>
          {notice.isDemo && (
            <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 text-[11px] font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
              Sample
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
