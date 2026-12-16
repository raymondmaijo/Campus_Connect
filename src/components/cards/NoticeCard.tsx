import React, { useState } from 'react';
import { MapPin, Pin, ShieldCheck, Trash2 } from 'lucide-react';
import { getOrganizerTypeLabel } from '../../constants/campus';
import { CampusNotice } from '../../types/campus';
import { formatDateTime } from '../../utils/recommendations';

interface NoticeCardProps {
  notice: CampusNotice;
  canDelete?: boolean;
  onDelete?: (noticeId: string) => void;
}

const CATEGORY_LABELS: Record<CampusNotice['category'], string> = {
  official: 'Official Announcement',
  department: 'Department Notice',
  club: 'Club Announcement',
  urgent: 'Urgent Notice',
};

export const NoticeCard: React.FC<NoticeCardProps> = ({ notice, canDelete, onDelete }) => {
  const [avatarError, setAvatarError] = useState(false);
  const isUrgent = notice.category === 'urgent';

  return (
    <article
      className={`rounded-xl border p-5 bg-white ${
        isUrgent ? 'border-[#DC2626]/35' : 'border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {notice.isVerifiedOfficial ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[#172554]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
                {notice.authorRoleLabel}
              </span>
            ) : (
              <span className="font-medium text-[#64748B]">
                {notice.authorOrganizerType
                  ? getOrganizerTypeLabel(notice.authorOrganizerType)
                  : notice.authorRoleLabel}
              </span>
            )}
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className={isUrgent ? 'font-semibold text-[#DC2626]' : 'text-[#64748B]'}>
              {CATEGORY_LABELS[notice.category]}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
              {formatDateTime(notice.createdAt)}
            </span>
            {notice.isPinned && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[#2563EB]">
                  <Pin className="h-3 w-3" />
                  Pinned
                </span>
              </>
            )}
          </div>

          <h3 className="mt-2 font-display text-base font-semibold text-[#0F172A]">
            {notice.title}
          </h3>
        </div>

        {canDelete && onDelete && (
          <button
            type="button"
            onClick={() => onDelete(notice.id)}
            aria-label="Delete notice"
            className="rounded-lg border border-slate-200 p-2 text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-[#DC2626]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-[#0F172A]/85">{notice.content}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-2">
          {notice.authorAvatarUrl && !avatarError ? (
            <img
              src={notice.authorAvatarUrl}
              alt={notice.authorName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="h-5 w-5 rounded-md border border-slate-200 object-cover"
            />
          ) : (
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#172554] text-[9px] font-bold text-white">
              {(notice.authorName || 'R')
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </span>
          )}
          <span className="font-medium text-[#0F172A]">Issued by {notice.authorName}</span>
        </span>
        {notice.authorOfficeLocation && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-slate-400" />
              {notice.authorOfficeLocation}
            </span>
          </>
        )}
        {notice.targetDepartments.length > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span>For {notice.targetDepartments.join(', ')}</span>
          </>
        )}
        {notice.isDemo && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700">Sample Notice</span>
          </>
        )}
      </div>
    </article>
  );
};
