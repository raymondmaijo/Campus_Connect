import React, { useState } from 'react';
import { CheckCircle2, MapPin, SearchCheck } from 'lucide-react';
import { LostFoundReport } from '../../types/campus';
import { formatDateTime } from '../../utils/recommendations';

interface LostFoundCardProps {
  report: LostFoundReport;
  matchCount?: number;
  currentUserId?: string;
  foundConfirmationCount?: number;
  onSelect: (report: LostFoundReport) => void;
  onFoundIt?: (report: LostFoundReport) => void;
}

export const LostFoundCard: React.FC<LostFoundCardProps> = ({
  report,
  matchCount = 0,
  currentUserId,
  foundConfirmationCount = 0,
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
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300">
      {report.imageUrl && !imgError && (
        <div className="h-36 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
          <img
            src={report.imageUrl}
            alt={report.itemName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span
            className={`font-semibold ${
              report.reportType === 'lost' ? 'text-[#DC2626]' : 'text-[#16A34A]'
            }`}
          >
            {report.reportType === 'lost' ? 'Lost Item' : 'Found Item'}
          </span>
          <span className="text-[#64748B]">
            {report.category}
            {report.status !== 'active' && ` · ${report.status}`}
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-base font-semibold text-[#0F172A]">
          {report.itemName}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-[#64748B]">{report.description}</p>

        {foundConfirmationCount > 0 && report.reportType === 'lost' && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            {isOwner
              ? `${foundConfirmationCount} finder confirmation${foundConfirmationCount > 1 ? 's' : ''} — view contact & note`
              : 'You confirmed finding this item'}
          </p>
        )}

        {matchCount > 0 && report.status === 'active' && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB]">
            <SearchCheck className="h-3.5 w-3.5 shrink-0 text-[#06B6D4]" />
            {matchCount} potential {report.reportType === 'lost' ? 'found' : 'lost'} match
            {matchCount > 1 ? 'es' : ''} detected
          </p>
        )}

        <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-[#64748B]">
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{report.location}</span>
          </div>
          <p className="tabular-nums">
            Reported {formatDateTime(report.incidentAt)} <span aria-hidden="true">·</span> By{' '}
            {report.reporterName}{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className={report.isDemo ? 'text-amber-700' : 'text-[#16A34A]'}>
              {report.isDemo ? 'Sample Report' : 'User Report'}
            </span>
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {canConfirmFound && onFoundIt && (
            <button
              type="button"
              onClick={() => onFoundIt(report)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-green-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Found It
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelect(report)}
            className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-[#172554] transition-colors hover:bg-slate-50"
          >
            Inspect & Message
          </button>
        </div>
      </div>
    </article>
  );
};
