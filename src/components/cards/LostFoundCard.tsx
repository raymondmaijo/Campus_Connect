import React, { useState } from 'react';
import { CheckCircle2, MapPin, PackageSearch } from 'lucide-react';
import { LostFoundReport } from '../../types/campus';
import { formatDateTime } from '../../utils/recommendations';

interface LostFoundCardProps {
  report: LostFoundReport;
  matchCount?: number;
  currentUserId?: string;
  foundConfirmationCount?: number;
  selected?: boolean;
  onSelect: (report: LostFoundReport) => void;
  onFoundIt?: (report: LostFoundReport) => void;
}

export const LostFoundCard: React.FC<LostFoundCardProps> = ({
  report,
  matchCount = 0,
  currentUserId,
  foundConfirmationCount = 0,
  selected = false,
  onSelect,
  onFoundIt,
}) => {
  const [imgError, setImgError] = useState(false);
  const canConfirmFound =
    report.reportType === 'lost' &&
    report.status === 'active' &&
    Boolean(currentUserId) &&
    report.reporterId !== currentUserId;
  const isOwner = Boolean(currentUserId) && report.reporterId === currentUserId;

  return (
    <article
      onClick={() => onSelect(report)}
      className={`flex cursor-pointer items-start gap-3.5 px-4 py-3.5 transition-colors ${
        selected
          ? 'bg-[#FFF3C4] dark:bg-[#3A2F1C]'
          : 'bg-white hover:bg-[#FFFBF0]/70 dark:bg-[#261F12] dark:hover:bg-[#3A2F1C]/60'
      }`}
    >
      {/* Square photo thumbnail on the left */}
      {report.imageUrl && !imgError ? (
        <img
          src={report.imageUrl}
          alt={report.itemName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-16 w-16 shrink-0 rounded-xl object-cover bg-[#FFFBF0]"
        />
      ) : (
        <div
          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl ${
            report.reportType === 'lost'
              ? 'bg-[#EA0038]/10 text-[#EA0038]'
              : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
          }`}
        >
          <PackageSearch className="h-6 w-6" />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
            {report.itemName}
          </h3>
          <span className="shrink-0 whitespace-nowrap text-xs text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
            {formatDateTime(report.incidentAt)}
          </span>
        </div>

        <p className="mt-0.5 flex items-center gap-1 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4A3300]" />
          <span className="truncate">{report.location}</span>
        </p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                report.reportType === 'lost'
                  ? 'bg-[#EA0038]/10 text-[#EA0038]'
                  : 'bg-[#E6F7ED] text-[#137333] dark:bg-[#14532D]/60 dark:text-[#86EFAC]'
              }`}
            >
              {report.reportType === 'lost' ? 'Lost' : 'Found'}
            </span>
            {report.isDemo && (
              <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 text-[11px] font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                Sample
              </span>
            )}
            {isOwner && matchCount > 0 && report.status === 'active' && (
              <span className="text-xs font-medium text-[#4A3300] dark:text-[#FFC107]">
                {matchCount} possible {matchCount === 1 ? 'match' : 'matches'}
              </span>
            )}
            {foundConfirmationCount > 0 && report.reportType === 'lost' && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A3300] dark:text-[#FFC107]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isOwner ? `${foundConfirmationCount} found` : 'Sent'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {canConfirmFound && onFoundIt && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFoundIt(report);
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#FFC107] px-3 py-1 text-xs font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00]"
              >
                I found this
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(report);
              }}
              className="text-sm font-medium text-[#4A3300] hover:underline dark:text-[#FFC107]"
            >
              View
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
