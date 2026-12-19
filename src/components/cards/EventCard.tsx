import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  CalendarDays,
  ExternalLink,
  MapPin,
  MousePointerClick,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { getOrganizerTypeLabel } from '../../constants/campus';
import { EventRecommendation } from '../../types/campus';
import { formatDateTime, getSafeExternalUrl, isDeadlinePassed } from '../../utils/recommendations';

interface EventCardProps {
  recommendation: EventRecommendation;
  isBookmarked: boolean;
  showRegistrationLink?: boolean;
  onToggleBookmark: (eventId: string) => void;
  onRegistrationLinkClick?: (eventId: string) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  recommendation,
  isBookmarked,
  showRegistrationLink = true,
  onToggleBookmark,
  onRegistrationLinkClick,
}) => {
  const { event, isRecommended, summaryReason } = recommendation;
  const [imgError, setImgError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const closed = isDeadlinePassed(event.registrationDeadline) || event.status !== 'published';
  const safeRegistrationUrl = getSafeExternalUrl(event.externalRegistrationUrl);

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300">
      {event.bannerUrl && !imgError ? (
        <div className="h-36 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
          <img
            src={event.bannerUrl}
            alt={event.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-24 w-full items-end justify-between border-b border-slate-100 bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#2563EB] px-5 py-3 text-white">
          <span className="text-xs font-medium text-cyan-200 truncate">
            {event.domains[0] ?? event.eventType}
          </span>
          <span className="font-mono text-[11px] text-slate-200 tabular-nums shrink-0">
            {event.eventType}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#64748B] truncate">
              {event.eventType} <span aria-hidden="true">·</span> {event.domains.slice(0, 2).join(' / ')}
            </p>
            <Link
              to={`/events/${event.id}`}
              className="mt-1 block font-display text-base font-semibold leading-snug text-[#0F172A] hover:text-[#2563EB]"
            >
              {event.title}
            </Link>
          </div>

          <button
            type="button"
            onClick={() => onToggleBookmark(event.id)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark event'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isBookmarked
                ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB]'
                : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-[#0F172A]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>

        {isRecommended && (
          <div className="mt-2.5 flex items-start gap-1.5 text-xs font-medium text-[#2563EB]">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#06B6D4]" />
            <span>Recommended: {summaryReason}</span>
          </div>
        )}

        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-[#64748B]">
          {event.description}
        </p>

        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3.5 text-xs text-[#64748B]">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="tabular-nums">{formatDateTime(event.startAt)}</span>
            <span aria-hidden="true">·</span>
            <span className={closed ? 'font-medium text-[#DC2626]' : 'text-[#64748B]'}>
              {event.status === 'cancelled'
                ? 'Cancelled'
                : event.status === 'completed'
                ? 'Completed'
                : isDeadlinePassed(event.registrationDeadline)
                ? 'Registration closed'
                : `Reg. closes ${formatDateTime(event.registrationDeadline)}`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="tabular-nums">
              {event.registrationLinkClicks}{' '}
              {event.registrationLinkClicks === 1
                ? 'registration link click'
                : 'registration link clicks'}
            </span>
            {event.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700">Sample Event</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 pt-1">
            {event.organizerAvatarUrl && !avatarError ? (
              <img
                src={event.organizerAvatarUrl}
                alt={event.organizerName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-5 w-5 shrink-0 rounded-md border border-slate-200 object-cover"
              />
            ) : (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#172554] text-[9px] font-bold text-white">
                {(event.organizerName || 'R')
                  .split(' ')
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </span>
            )}
            <span className="truncate font-medium text-[#0F172A]">{event.organizerName}</span>
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-[#2563EB]"
              aria-label={getOrganizerTypeLabel(event.organizerType)}
            />
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 pt-1">
          <Link
            to={`/events/${event.id}`}
            className="text-sm font-medium text-[#172554] hover:text-[#2563EB] whitespace-nowrap"
          >
            View Details
          </Link>

          {showRegistrationLink && (
            <>
              {closed ? (
                <span className="cursor-not-allowed rounded-lg bg-slate-100 px-4 py-2 text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
                  Closed
                </span>
              ) : safeRegistrationUrl ? (
                <a
                  href={safeRegistrationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onRegistrationLinkClick?.(event.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                >
                  Registration Link
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#64748B] whitespace-nowrap shrink-0">
                  No Link Added
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
};
