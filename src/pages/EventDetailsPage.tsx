import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../components/ui/StateViews';
import { EVEN_SEMESTERS, getOrganizerTypeLabel } from '../constants/campus';
import { useApp } from '../context/AppContext';
import {
  calculateEventRecommendation,
  formatDateTime,
  getSafeExternalUrl,
  isDeadlinePassed,
} from '../utils/recommendations';

export const EventDetailsPage: React.FC = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const {
    currentUser,
    isOrganizer,
    events,
    bookmarks,
    registrations,
    toggleEventBookmark,
    registerForEvent,
    cancelEventRegistration,
  } = useApp();

  const [notes, setNotes] = useState('');
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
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
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Events
          </Link>
        }
      />
    );
  }

  const recommendation = calculateEventRecommendation(event, currentUser);
  const isBookmarked = bookmarks.some(
    (b) => b.eventId === event.id && b.studentId === currentUser?.id
  );
  const myRegistration = registrations.find(
    (r) => r.eventId === event.id && r.studentId === currentUser?.id && r.status !== 'cancelled'
  );
  const closed = isDeadlinePassed(event.registrationDeadline) || event.status !== 'published';
  const evenTargets = event.targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s));
  const allowedSemesters = evenTargets.length > 0 ? evenTargets : EVEN_SEMESTERS;
  const isIneligibleSemester =
    currentUser?.role === 'student' && !allowedSemesters.includes(currentUser.semester);
  const safeExternalUrl = getSafeExternalUrl(event.externalRegistrationUrl);
  const safeOrganizerWebsiteUrl = getSafeExternalUrl(event.organizerWebsiteUrl);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {isOrganizer &&
          !event.isDemo &&
          (event.organizerId === currentUser?.id || currentUser?.role === 'admin') && (
            <Link
              to={`/organizer/events/${event.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Event
            </Link>
          )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {event.bannerUrl && !imgError ? (
          <div className="h-64 w-full border-b border-slate-200 bg-slate-100">
            <img
              src={event.bannerUrl}
              alt={event.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="bg-gradient-to-br from-[#172554] via-[#1E3A8A] to-[#2563EB] px-6 py-10 text-white sm:px-8">
            <p className="text-xs font-medium text-cyan-200">
              {event.eventType} <span aria-hidden="true">·</span> {event.domains.join(' · ')}
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {event.title}
            </h1>
            <p className="mt-2 text-sm text-slate-200">Hosted by {event.organizerName}</p>
          </div>
        )}

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {event.bannerUrl && !imgError && (
              <div>
                <p className="text-xs font-semibold text-[#2563EB]">
                  {event.eventType} <span aria-hidden="true">·</span> {event.domains.join(' · ')}
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#172554] sm:text-3xl">
                  {event.title}
                </h1>
                <p className="mt-1 text-sm text-[#64748B]">Hosted by {event.organizerName}</p>
              </div>
            )}

            {recommendation.isRecommended && (
              <div className="rounded-xl border border-[#2563EB]/25 bg-[#2563EB]/[0.04] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
                  <Sparkles className="h-4 w-4 text-[#06B6D4]" />
                  Why this event is recommended for you
                </div>
                <p className="mt-1.5 text-sm text-[#0F172A]">{recommendation.summaryReason}</p>
              </div>
            )}

            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Event Overview
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#64748B]">
                {event.description}
              </p>
            </div>

            <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-[#0F172A]">Target Departments</p>
                <p className="mt-1 text-sm text-[#64748B]">
                  {event.targetDepartments.length > 0
                    ? event.targetDepartments.join(', ')
                    : 'All engineering departments'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#0F172A]">Eligibility & Semesters</p>
                <p className="mt-1 text-sm text-[#64748B]">
                  {event.eligibility}
                  {` · Even Semesters (${allowedSemesters.map((s) => `S${s}`).join(', ')})`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-3 min-w-0">
                {event.organizerAvatarUrl && !avatarError ? (
                  <img
                    src={event.organizerAvatarUrl}
                    alt={event.organizerName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 bg-white object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#172554] font-display text-sm font-bold text-white">
                    {(event.organizerName || 'CC')
                      .split(' ')
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    {getOrganizerTypeLabel(event.organizerType)}
                  </p>
                  <p className="truncate text-sm font-semibold text-[#0F172A]">
                    {event.organizerName}
                  </p>
                  {event.organizerOfficeLocation && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[#64748B]">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {event.organizerOfficeLocation}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                {event.organizerOfficialEmail && (
                  <a
                    href={`mailto:${event.organizerOfficialEmail}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-[#172554] hover:border-[#2563EB]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#2563EB]" />
                    {event.organizerOfficialEmail}
                  </a>
                )}
                {safeOrganizerWebsiteUrl && (
                  <a
                    href={safeOrganizerWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-[#172554] hover:border-[#2563EB]"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#2563EB]" />
                    Organizer Website
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right Registration Sidebar */}
          <aside className="space-y-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 lg:col-span-4">
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                <div>
                  <p className="font-medium text-[#0F172A]">Schedule</p>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    Starts: {formatDateTime(event.startAt)}
                  </p>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    Ends: {formatDateTime(event.endAt)}
                  </p>
                  <p className="mt-1 text-xs font-medium text-[#F59E0B] tabular-nums">
                    Reg. deadline: {formatDateTime(event.registrationDeadline)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                <div>
                  <p className="font-medium text-[#0F172A]">Venue</p>
                  <p className="text-xs text-[#64748B]">{event.venue}</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                <div>
                  <p className="font-medium text-[#0F172A]">Registrations</p>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    {event.registrationCount}
                    {event.maxCapacity ? ` / ${event.maxCapacity} seats` : ' students registered'}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-3">
              {myRegistration ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-lg bg-[#16A34A]/10 px-3 py-2 text-xs font-semibold text-[#16A34A]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    You are registered ({myRegistration.status})
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmCancelOpen(true)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    Cancel Registration
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {isIneligibleSemester && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      This event calls even-semester students only (
                      {allowedSemesters.map((s) => `S${s}`).join(', ')}). Your profile is set to S
                      {currentUser?.semester}.
                    </div>
                  )}
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional team or dietary note..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#2563EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={closed || isIneligibleSemester}
                    onClick={() => void registerForEvent(event.id, notes)}
                    className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    {closed
                      ? 'Registration Closed'
                      : isIneligibleSemester
                        ? 'Even Semesters Only'
                        : 'Register for Event'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => void toggleEventBookmark(event.id)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-[#2563EB] text-[#2563EB]' : ''}`} />
                {isBookmarked ? 'Bookmarked' : 'Bookmark Event'}
              </button>

              {safeExternalUrl && (
                <a
                  href={safeExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-[#172554] hover:bg-white"
                >
                  External Registration Link
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Cancel event registration?"
        description={`You will release your reserved spot for ${event.title}. You can register again before the deadline if seats remain.`}
        confirmLabel="Cancel Registration"
        danger
        onCancel={() => setConfirmCancelOpen(false)}
        onConfirm={() => {
          setConfirmCancelOpen(false);
          void cancelEventRegistration(event.id);
        }}
      />
    </div>
  );
};
