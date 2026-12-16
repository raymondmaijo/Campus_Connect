import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CalendarPlus, Megaphone, Search, Sparkles } from 'lucide-react';
import { EventCard } from '../components/cards/EventCard';
import { NoticeCard } from '../components/cards/NoticeCard';
import { EmptyState } from '../components/ui/StateViews';
import {
  ENGINEERING_DEPARTMENTS,
  EVEN_SEMESTERS,
  EVENT_CATEGORIES,
  ORGANIZER_FOCUS_DOMAINS,
  formatDepartmentWithCode,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { rankEventsForStudent } from '../utils/recommendations';

export const EventsPage: React.FC = () => {
  const {
    currentUser,
    isOrganizer,
    events,
    notices,
    bookmarks,
    registrations,
    globalSearch,
    toggleEventBookmark,
    registerForEvent,
  } = useApp();

  const [tab, setTab] = useState<'events' | 'notices'>('events');
  const [viewScope, setViewScope] = useState<'recommended' | 'all' | 'bookmarked' | 'registered'>(
    'recommended'
  );
  const [search, setSearch] = useState(globalSearch);
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [sortBy, setSortBy] = useState<'match' | 'soonest' | 'deadline' | 'popular'>('match');
  const [eligibleOnly, setEligibleOnly] = useState(false);

  const ranked = useMemo(() => {
    const visible = events.filter((e) => e.status === 'published' || e.status === 'completed');
    return rankEventsForStudent(visible, currentUser);
  }, [events, currentUser]);

  const filteredEvents = useMemo(() => {
    const query = (search || globalSearch).trim().toLowerCase();
    const now = Date.now();

    const list = ranked.filter(({ event, isRecommended }) => {
      if (viewScope === 'recommended' && !isRecommended && currentUser?.technicalDomains.length) {
        return false;
      }
      if (
        viewScope === 'bookmarked' &&
        !bookmarks.some((b) => b.eventId === event.id && b.studentId === currentUser?.id)
      ) {
        return false;
      }
      if (
        viewScope === 'registered' &&
        !registrations.some(
          (r) =>
            r.eventId === event.id &&
            r.studentId === currentUser?.id &&
            r.status !== 'cancelled'
        )
      ) {
        return false;
      }

      if (query) {
        const hay = `${event.title} ${event.description} ${event.venue} ${event.domains.join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      if (domainFilter !== 'all' && !event.domains.includes(domainFilter as never)) {
        return false;
      }

      if (categoryFilter !== 'all' && event.eventType !== categoryFilter) {
        return false;
      }

      if (
        departmentFilter !== 'all' &&
        event.targetDepartments.length > 0 &&
        !event.targetDepartments.includes(departmentFilter)
      ) {
        return false;
      }

      const startMs = new Date(event.startAt).getTime();
      if (timeFilter === 'upcoming' && (event.status === 'completed' || startMs < now)) {
        return false;
      }
      if (timeFilter === 'completed' && event.status !== 'completed' && startMs >= now) {
        return false;
      }

      if (eligibleOnly && currentUser) {
        const deptOk =
          event.targetDepartments.length === 0 ||
          event.targetDepartments.includes(currentUser.department);
        const evenTargets = event.targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s));
        const allowedSemesters = evenTargets.length > 0 ? evenTargets : EVEN_SEMESTERS;
        const semOk =
          currentUser.role !== 'student' || allowedSemesters.includes(currentUser.semester);
        if (!deptOk || !semOk) return false;
      }

      return true;
    });

    const effectiveSort = sortBy === 'match' && viewScope === 'all' ? 'soonest' : sortBy;

    return [...list].sort((a, b) => {
      if (effectiveSort === 'soonest') {
        return new Date(a.event.startAt).getTime() - new Date(b.event.startAt).getTime();
      }
      if (effectiveSort === 'deadline') {
        return (
          new Date(a.event.registrationDeadline).getTime() -
          new Date(b.event.registrationDeadline).getTime()
        );
      }
      if (effectiveSort === 'popular') {
        return b.event.registrationCount - a.event.registrationCount;
      }
      if (b.score !== a.score) return b.score - a.score;
      return new Date(a.event.startAt).getTime() - new Date(b.event.startAt).getTime();
    });
  }, [
    ranked,
    viewScope,
    search,
    globalSearch,
    domainFilter,
    categoryFilter,
    departmentFilter,
    timeFilter,
    sortBy,
    eligibleOnly,
    bookmarks,
    registrations,
    currentUser,
  ]);

  const filteredNotices = useMemo(() => {
    const query = (search || globalSearch).trim().toLowerCase();
    return notices.filter((n) => {
      if (!query) return true;
      return (
        n.title.toLowerCase().includes(query) ||
        n.content.toLowerCase().includes(query) ||
        n.authorName.toLowerCase().includes(query)
      );
    });
  }, [notices, search, globalSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Events & Notices</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Discover technical workshops, hackathons, and verified campus announcements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('events')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'events' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Events ({events.filter((e) => e.status === 'published').length})
            </button>
            <button
              type="button"
              onClick={() => setTab('notices')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'notices' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              Notices ({notices.length})
            </button>
          </div>

          {isOrganizer && (
            <Link
              to="/organizer/events/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Publish Event
            </Link>
          )}
        </div>
      </div>

      {tab === 'events' ? (
        <>
          {/* Scope Switcher & Search */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setViewScope('recommended')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    viewScope === 'recommended'
                      ? 'bg-white text-[#2563EB] shadow-sm'
                      : 'text-[#64748B]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Recommended for Me
                </button>
                <button
                  type="button"
                  onClick={() => setViewScope('all')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    viewScope === 'all' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  All Events
                </button>
                <button
                  type="button"
                  onClick={() => setViewScope('bookmarked')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    viewScope === 'bookmarked'
                      ? 'bg-white text-[#172554] shadow-sm'
                      : 'text-[#64748B]'
                  }`}
                >
                  Bookmarked
                </button>
                <button
                  type="button"
                  onClick={() => setViewScope('registered')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    viewScope === 'registered'
                      ? 'bg-white text-[#172554] shadow-sm'
                      : 'text-[#64748B]'
                  }`}
                >
                  My Registrations
                </button>
              </div>

              <div className="relative w-full lg:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by title, topic, or venue..."
                  className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <select
                aria-label="Filter by technical domain"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="all">All Event &amp; Campus Domains</option>
                {ORGANIZER_FOCUS_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by event category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="all">All Event Categories</option>
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by department"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="all">All 9 B.Tech Domains</option>
                {ENGINEERING_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {formatDepartmentWithCode(dept)}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Filter by event timing"
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value as 'upcoming' | 'completed' | 'all')}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="completed">Completed</option>
                  <option value="all">All Dates</option>
                </select>

                <select
                  aria-label="Sort events"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'match' | 'soonest' | 'deadline' | 'popular')
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  <option value="match">Best Match</option>
                  <option value="soonest">Soonest Date</option>
                  <option value="deadline">Deadline Soon</option>
                  <option value="popular">Most Registered</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-[#0F172A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={eligibleOnly}
                  onChange={(e) => setEligibleOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                />
                Only show events eligible for {currentUser?.department || 'my profile'} (Sem{' '}
                {currentUser?.semester ?? 1})
              </label>

              {(domainFilter !== 'all' ||
                categoryFilter !== 'all' ||
                departmentFilter !== 'all' ||
                search ||
                eligibleOnly ||
                timeFilter !== 'upcoming') && (
                <button
                  type="button"
                  onClick={() => {
                    setDomainFilter('all');
                    setCategoryFilter('all');
                    setDepartmentFilter('all');
                    setTimeFilter('upcoming');
                    setEligibleOnly(false);
                    setSearch('');
                  }}
                  className="font-medium text-[#2563EB] hover:underline"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {filteredEvents.length === 0 ? (
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title="No matching events found"
              description={
                viewScope === 'recommended'
                  ? 'Try switching to All Events to explore workshops outside your selected technical domains.'
                  : 'Adjust your domain, department, or search criteria.'
              }
              action={
                viewScope === 'recommended' ? (
                  <button
                    type="button"
                    onClick={() => setViewScope('all')}
                    className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Browse All Events
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredEvents.map((rec) => (
                <EventCard
                  key={rec.event.id}
                  recommendation={rec}
                  isBookmarked={bookmarks.some(
                    (b) => b.eventId === rec.event.id && b.studentId === currentUser?.id
                  )}
                  isRegistered={registrations.some(
                    (r) =>
                      r.eventId === rec.event.id &&
                      r.studentId === currentUser?.id &&
                      r.status !== 'cancelled'
                  )}
                  onToggleBookmark={(id) => void toggleEventBookmark(id)}
                  onRegister={(evt) => void registerForEvent(evt.id)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#64748B]">
              Showing {filteredNotices.length} official, department, and club announcements
            </p>
            <Link to="/notices" className="text-sm font-medium text-[#2563EB] hover:underline">
              Open Dedicated Notice Board
            </Link>
          </div>
          <div className="space-y-3">
            {filteredNotices.map((n) => (
              <NoticeCard key={n.id} notice={n} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
