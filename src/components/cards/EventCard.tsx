import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Bookmark,
  CalendarDays,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import { EventRecommendation } from '../../types/campus';
import {
  formatDateTime,
  getSafeExternalUrl,
  isDeadlinePassed,
  normalizeExternalUrlInput,
} from '../../utils/recommendations';

interface EventCardProps {
  recommendation: EventRecommendation;
  isBookmarked: boolean;
  showRegistrationLink?: boolean;
  selected?: boolean;
  compact?: boolean;
  onSelect?: (eventId: string) => void;
  onToggleBookmark: (eventId: string) => void;
  onRegistrationLinkClick?: (eventId: string) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  recommendation,
  isBookmarked,
  showRegistrationLink = true,
  selected = false,
  compact = false,
  onSelect,
  onToggleBookmark,
  onRegistrationLinkClick,
}) => {
  const { event, isRecommended, summaryReason } = recommendation;
  const [imgError, setImgError] = useState(false);
  const closed = isDeadlinePassed(event.registrationDeadline) || event.status !== 'published';
  const safeRegistrationUrl =
    getSafeExternalUrl(event.externalRegistrationUrl) ??
    normalizeExternalUrlInput(event.externalRegistrationUrl);

  const initials = (event.title || 'E')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Compact WhatsApp chat-list row (used in split-pane middle list)
  if (compact && onSelect) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(event.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(event.id);
          }
        }}
        className={`flex w-full cursor-pointer items-start gap-3.5 px-4 py-3.5 text-left transition-colors ${
          selected
            ? 'bg-[#FFF3C4] dark:bg-[#3A2F1C]'
            : 'bg-white hover:bg-[#FFFBF0]/70 dark:bg-[#261F12] dark:hover:bg-[#3A2F1C]/60'
        }`}
      >
        {event.bannerUrl && !imgError ? (
          <div className="flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#F0E8D0] bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C]">
            <img
              src={event.bannerUrl}
              alt={event.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        ) : (
          <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-lg bg-[#4A3300] text-sm font-semibold text-white dark:bg-[#FFC107] dark:text-[#3B2A00]">
            {initials}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
              {event.title}
            </h3>
            <span className="shrink-0 whitespace-nowrap text-xs text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
              {formatDateTime(event.startAt)}
            </span>
          </div>

          <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
            {event.venue}
            {event.isDemo && ' · Sample'}
          </p>

          <div className="mt-1.5 flex items-center justify-between gap-2">
            {isRecommended ? (
              <span className="truncate text-xs font-medium text-[#4A3300] dark:text-[#FFC107]">
                {summaryReason}
              </span>
            ) : closed ? (
              <span className="text-xs font-medium text-[#EA0038]">Closed</span>
            ) : (
              <span className="truncate text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                {event.organizerName}
              </span>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleBookmark(event.id);
              }}
              aria-label={isBookmarked ? 'Remove from Saved' : 'Save event'}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                isBookmarked
                  ? 'text-[#4A3300] dark:text-[#FFC107]'
                  : 'text-[#6F6A5C]/70 hover:bg-black/5 hover:text-[#1F1A0F] dark:text-[#B6A98D]'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <article
      className={`flex items-start gap-3.5 rounded-2xl border p-4 transition-colors ${
        selected
          ? 'border-[#FFC107] bg-[#FFF3C4]/40 dark:border-[#FFC107] dark:bg-[#3A2F1C]'
          : 'border-[#F0E8D0] bg-white hover:bg-[#FFFBF0]/40 dark:border-[#3A2F1C] dark:bg-[#261F12]'
      }`}
    >
      {event.bannerUrl && !imgError ? (
        <div className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#F0E8D0] bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C]">
          <img
            src={event.bannerUrl}
            alt={event.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="max-h-full max-w-full object-contain"
          />
        </div>
      ) : (
        <div className="flex h-16 w-14 shrink-0 items-center justify-center rounded-lg bg-[#4A3300] text-sm font-semibold text-white dark:bg-[#FFC107] dark:text-[#3B2A00]">
          {initials}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(event.id)}
                className="block text-left line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] hover:text-[#4A3300] dark:text-[#FAF3E0]"
              >
                {event.title}
              </button>
            ) : (
              <Link
                to={`/events/${event.id}`}
                className="block line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] hover:text-[#4A3300] dark:text-[#FAF3E0]"
              >
                {event.title}
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleBookmark(event.id)}
            aria-label={isBookmarked ? 'Remove from Saved' : 'Save event'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${
              isBookmarked
                ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                : 'text-[#6F6A5C] hover:bg-[#FFFBF0] dark:text-[#B6A98D] dark:hover:bg-[#3A2F1C]'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>

        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
          <span className="inline-flex items-center gap-1 tabular-nums">
            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#4A3300]" />
            {formatDateTime(event.startAt)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4A3300]" />
            {event.venue}
          </span>
        </p>

        {isRecommended && (
          <p className="mt-1.5 text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">
            {summaryReason}
          </p>
        )}

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
            <span className="inline-flex items-center gap-1 font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              {event.organizerName}
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#4A3300]" />
            </span>
            <span className="tabular-nums">
              {event.registrationLinkClicks} tapped Register
            </span>
            {event.isDemo && (
              <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 text-[11px] font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                Sample
              </span>
            )}
          </div>

          {showRegistrationLink && (
            closed ? (
              <span className="rounded-full bg-[#FFFBF0] px-3.5 py-1.5 text-xs font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                Closed
              </span>
            ) : safeRegistrationUrl ? (
              <a
                href={safeRegistrationUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onRegistrationLinkClick?.(event.id)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#FFC107] px-4 py-1.5 text-sm font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] whitespace-nowrap shrink-0"
              >
                Register
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link
                to={`/events/${event.id}`}
                className="inline-flex min-h-[36px] items-center rounded-full border border-[#F0E8D0] px-4 py-1.5 text-sm font-medium text-[#4A3300] hover:bg-[#FFFBF0] whitespace-nowrap shrink-0 dark:border-[#3A2F1C]"
              >
                View
              </Link>
            )
          )}
        </div>
      </div>
    </article>
  );
};
