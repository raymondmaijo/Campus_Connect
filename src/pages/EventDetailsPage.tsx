import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  CalendarDays,
  Edit3,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MousePointerClick,
  Phone,
  Sparkles,
} from 'lucide-react';
import { EmptyState } from '../components/ui/StateViews';
import { EVEN_SEMESTERS, getOrganizerTypeLabel } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { getSafeTelHref } from '../utils/phone';
import {
  calculateEventRecommendation,
  formatDateTime,
  getSafeExternalUrl,
  isDeadlinePassed,
  normalizeExternalUrlInput,
} from '../utils/recommendations';

export const EventDetailsPage: React.FC = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const {
    currentUser,
    isOrganizer,
    isFaculty,
    events,
    bookmarks,
    toggleEventBookmark,
    recordEventLinkClick,
  } = useApp();

  const [imgError, setImgError] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const event = events.find((e) => e.id === eventId);
  if (!event) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-5 w-5" />}
        title="Event not found"
        description="This event may have been removed or the link is incorrect."
        action={
          <Link
            to="/events"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#FFC107] px-5 py-2.5 text-sm font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
          >
            Back to Events
          </Link>
        }
      />
    );
  }

  const recommendation = calculateEventRecommendation(event, currentUser);
  const isSaved = bookmarks.some(
    (b) => b.eventId === event.id && b.studentId === currentUser?.id
  );
  const closed = isDeadlinePassed(event.registrationDeadline) || event.status !== 'published';
  const evenTargets = event.targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s));
  const allowedSemesters = evenTargets.length > 0 ? evenTargets : EVEN_SEMESTERS;
  const isIneligibleSemester =
    currentUser?.role === 'student' && !allowedSemesters.includes(currentUser.semester);
  const safeExternalUrl =
    getSafeExternalUrl(event.externalRegistrationUrl) ??
    normalizeExternalUrlInput(event.externalRegistrationUrl);
  const safeOrganizerWebsiteUrl = getSafeExternalUrl(event.organizerWebsiteUrl);
  const safeContactTelHref = getSafeTelHref(event.contactPhone);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[15px] font-medium text-[#4A3300] hover:bg-white dark:text-[#FFC107] dark:hover:bg-[#261F12]"
        >
          <ArrowLeft className="h-5 w-5" />
          Back
        </button>

        {isOrganizer &&
          !event.isDemo &&
          (event.organizerId === currentUser?.id || currentUser?.role === 'admin') && (
            <Link
              to={`/organizer/events/${event.id}/edit`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#F0E8D0] bg-white px-4 py-2 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
            >
              <Edit3 className="h-4 w-4 text-[#4A3300]" />
              Edit event
            </Link>
          )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#F0E8D0] bg-white dark:border-[#3A2F1C] dark:bg-[#261F12]">
        {event.bannerUrl && !imgError ? (
          <div className="flex justify-center border-b border-[#F0E8D0] bg-[#FFFBF0] p-4 sm:p-6 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
            <img
              src={event.bannerUrl}
              alt={event.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="block h-auto max-h-[680px] w-auto max-w-full rounded-xl object-contain"
            />
          </div>
        ) : (
          <div className="bg-[#4A3300] px-6 py-9 text-white sm:px-8">
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#FFF3C4]">
              <span>{event.eventType}</span>
              {event.domains.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{event.domains.join(', ')}</span>
                </>
              )}
              {event.isDemo && (
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white">
                  Sample
                </span>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">
              {event.title}
            </h1>
            <p className="mt-2 text-[15px] text-white/85">Hosted by {event.organizerName}</p>
          </div>
        )}

        <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {event.bannerUrl && !imgError && (
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">
                  <span>{event.eventType}</span>
                  {event.domains.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{event.domains.join(', ')}</span>
                    </>
                  )}
                  {event.isDemo && (
                    <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 text-xs font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                      Sample
                    </span>
                  )}
                </div>
                <h1 className="mt-1.5 text-2xl font-bold leading-tight text-[#1F1A0F] sm:text-3xl dark:text-[#FAF3E0]">
                  {event.title}
                </h1>
                <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                  Hosted by {event.organizerName}
                </p>
              </div>
            )}

            {recommendation.isRecommended && (
              <div className="rounded-2xl bg-[#FFF3C4]/70 p-4 dark:bg-[#FFC107]/15">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  Best for me
                </div>
                <p className="mt-1 text-[15px] text-[#1F1A0F] dark:text-[#FAF3E0]">
                  {recommendation.summaryReason}
                </p>
              </div>
            )}

            <div>
              <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                About this event
              </h2>
              <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-[#1F1A0F] dark:text-[#FAF3E0]">
                {event.description}
              </p>
            </div>

            <div className="grid gap-4 border-t border-[#F0E8D0] pt-5 sm:grid-cols-2 dark:border-[#3A2F1C]">
              <div>
                <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Departments
                </p>
                <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                  {event.targetDepartments.length > 0
                    ? event.targetDepartments.join(', ')
                    : 'All engineering departments'}
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Who can join
                </p>
                <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                  {event.eligibility}
                  {` · Semesters ${allowedSemesters.map((s) => `S${s}`).join(', ')}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-4 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
              <div className="flex min-w-0 items-center gap-3">
                {event.organizerAvatarUrl && !avatarError ? (
                  <img
                    src={event.organizerAvatarUrl}
                    alt={event.organizerName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-12 w-12 shrink-0 rounded-full border border-[#F0E8D0] bg-white object-cover dark:border-[#3A2F1C]"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#4A3300] text-sm font-bold text-white">
                    {(event.organizerName || 'CC')
                      .split(' ')
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">
                    <BadgeCheck className="h-4 w-4 shrink-0" />
                    {getOrganizerTypeLabel(event.organizerType)}
                  </p>
                  <p className="truncate text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                    {event.organizerName}
                  </p>
                  {event.organizerOfficeLocation && (
                    <p className="mt-0.5 flex items-center gap-1 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {event.organizerOfficeLocation}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm">
                {event.organizerOfficialEmail && (
                  <a
                    href={`mailto:${event.organizerOfficialEmail}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#F0E8D0] bg-white px-3.5 py-1.5 font-medium text-[#1F1A0F] hover:border-[#4A3300] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
                  >
                    <Mail className="h-4 w-4 text-[#4A3300]" />
                    {event.organizerOfficialEmail}
                  </a>
                )}
                {safeOrganizerWebsiteUrl && (
                  <a
                    href={safeOrganizerWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#F0E8D0] bg-white px-3.5 py-1.5 font-medium text-[#4A3300] hover:border-[#4A3300] dark:border-[#3A2F1C] dark:bg-[#261F12]"
                  >
                    <Globe className="h-4 w-4" />
                    Website
                  </a>
                )}
              </div>
            </div>
          </div>

          <aside className="space-y-4 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-5 lg:col-span-4 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
            <div className="space-y-3.5 text-[15px]">
              <div className="flex items-start gap-2.5">
                <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-[#4A3300]" />
                <div>
                  <p className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">When</p>
                  <p className="text-sm text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                    Starts: {formatDateTime(event.startAt)}
                  </p>
                  <p className="text-sm text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                    Ends: {formatDateTime(event.endAt)}
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#B76E00] tabular-nums dark:text-[#F5A623]">
                    Register by: {formatDateTime(event.registrationDeadline)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#4A3300]" />
                <div>
                  <p className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">Place</p>
                  <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">{event.venue}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MousePointerClick className="mt-0.5 h-5 w-5 shrink-0 text-[#4A3300]" />
                <div>
                  <p className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">Interest</p>
                  <p className="text-sm text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                    {event.registrationLinkClicks} tapped Register
                  </p>
                </div>
              </div>

              {event.contactPhone && (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#4A3300]" />
                  <div>
                    <p className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">Contact</p>
                    {safeContactTelHref ? (
                      <a
                        href={safeContactTelHref}
                        className="text-sm font-medium text-[#4A3300] hover:underline"
                      >
                        {event.contactPhone}
                      </a>
                    ) : (
                      <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                        {event.contactPhone}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
              {!isFaculty && (
                <div className="space-y-2.5">
                  {isIneligibleSemester && (
                    <div className="rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/10 px-3.5 py-2.5 text-sm text-[#8A5300] dark:text-[#F5A623]">
                      Open to semesters {allowedSemesters.map((s) => `S${s}`).join(', ')} only.
                      Your profile is S{currentUser?.semester}.
                    </div>
                  )}
                  {closed ? (
                    <button
                      type="button"
                      disabled
                      className="min-h-[46px] w-full cursor-not-allowed rounded-full bg-[#F0E8D0] px-5 py-2.5 text-[15px] font-semibold text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]"
                    >
                      Registration closed
                    </button>
                  ) : isIneligibleSemester ? (
                    <button
                      type="button"
                      disabled
                      className="min-h-[46px] w-full cursor-not-allowed rounded-full bg-[#F0E8D0] px-5 py-2.5 text-[15px] font-semibold text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]"
                    >
                      Not for your semester
                    </button>
                  ) : safeExternalUrl ? (
                    <a
                      href={safeExternalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void recordEventLinkClick(event.id)}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#FFC107] px-5 py-2.5 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00]"
                    >
                      Register
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <div className="rounded-xl border border-[#F0E8D0] bg-white px-3.5 py-2.5 text-center text-sm text-[#6F6A5C] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#B6A98D]">
                      Registration link hasn&apos;t been added yet.
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => void toggleEventBookmark(event.id)}
                className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                  isSaved
                    ? 'border-[#FFC107] bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                    : 'border-[#F0E8D0] bg-white text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]'
                }`}
              >
                <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                {isSaved ? 'Saved' : 'Save event'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
