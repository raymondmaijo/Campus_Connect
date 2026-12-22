import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Bookmark,
  CalendarDays,
  ExternalLink,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { EventCard } from '../components/cards/EventCard';
import { NoticeCard } from '../components/cards/NoticeCard';
import { ConfirmDialog, EmptyState, ErrorBanner } from '../components/ui/StateViews';
import {
  ENGINEERING_DEPARTMENTS,
  EVEN_SEMESTERS,
  EVENT_CATEGORIES,
  NOTICE_CATEGORIES,
  ORGANIZER_FOCUS_DOMAINS,
  formatDepartmentWithCode,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { CampusNotice, NoticeCategory } from '../types/campus';
import { getSafeTelHref } from '../utils/phone';
import {
  formatDateTime,
  getSafeExternalUrl,
  isDeadlinePassed,
  normalizeExternalUrlInput,
  rankEventsForStudent,
} from '../utils/recommendations';

interface EventsPageProps {
  initialTab?: 'events' | 'notices';
}

const SINGLE_NOTICE_LABEL: Record<CampusNotice['category'], string> = {
  official: 'Official',
  department: 'Department',
  club: 'Club',
  urgent: 'Urgent',
};

export const EventsPage: React.FC<EventsPageProps> = ({ initialTab = 'events' }) => {
  const {
    currentUser,
    isOrganizer,
    isFaculty,
    events,
    notices,
    bookmarks,
    globalSearch,
    toggleEventBookmark,
    recordEventLinkClick,
    createNotice,
    deleteNotice,
  } = useApp();

  const [tab, setTab] = useState<'events' | 'notices'>(initialTab);

  // Events state
  const [viewScope, setViewScope] = useState<'recommended' | 'all' | 'saved'>('recommended');
  const [search, setSearch] = useState(globalSearch);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [timeFilter, setTimeFilter] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [sortBy, setSortBy] = useState<'match' | 'soonest' | 'deadline' | 'popular'>('match');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // Notices state
  const [noticeCategoryFilter, setNoticeCategoryFilter] = useState<'all' | NoticeCategory>('all');
  const [noticeDepartmentFilter, setNoticeDepartmentFilter] = useState('all');
  const [noticeSortBy, setNoticeSortBy] = useState<'newest' | 'oldest'>('newest');
  const [noticeFiltersOpen, setNoticeFiltersOpen] = useState(false);
  const [selectedNoticeId, setSelectedNoticeId] = useState<string | null>(null);
  const [mobileNoticeDetailOpen, setMobileNoticeDetailOpen] = useState(false);
  const [showNoticeForm, setShowNoticeForm] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<NoticeCategory>('official');
  const [noticeTargetDept, setNoticeTargetDept] = useState<string>('');
  const [savingNotice, setSavingNotice] = useState(false);
  const [noticeFormError, setNoticeFormError] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const allDomainOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of ORGANIZER_FOCUS_DOMAINS) {
      map.set(d.toLowerCase(), d);
    }
    for (const ev of events) {
      for (const d of ev.domains) {
        const trimmed = d.trim();
        if (trimmed && !map.has(trimmed.toLowerCase())) {
          map.set(trimmed.toLowerCase(), trimmed);
        }
      }
    }
    return Array.from(map.values());
  }, [events]);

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
        viewScope === 'saved' &&
        !bookmarks.some((b) => b.eventId === event.id && b.studentId === currentUser?.id)
      ) {
        return false;
      }

      if (query) {
        const hay = `${event.title} ${event.description} ${event.venue} ${event.domains.join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      if (
        domainFilter !== 'all' &&
        !event.domains.some((d) => d.trim().toLowerCase() === domainFilter.toLowerCase())
      ) {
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
        return b.event.registrationLinkClicks - a.event.registrationLinkClicks;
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
    currentUser,
  ]);

  const filteredNotices = useMemo(() => {
    const query = (search || globalSearch).trim().toLowerCase();
    const list = notices.filter((n) => {
      if (noticeCategoryFilter !== 'all' && n.category !== noticeCategoryFilter) return false;
      if (
        noticeDepartmentFilter !== 'all' &&
        n.targetDepartments.length > 0 &&
        !n.targetDepartments.includes(noticeDepartmentFilter)
      ) {
        return false;
      }
      if (!query) return true;
      return (
        n.title.toLowerCase().includes(query) ||
        n.content.toLowerCase().includes(query) ||
        n.authorName.toLowerCase().includes(query)
      );
    });
    return [...list].sort((a, b) => {
      if (noticeSortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [notices, search, globalSearch, noticeCategoryFilter, noticeDepartmentFilter, noticeSortBy]);

  const activeEventFilterCount = [
    domainFilter !== 'all',
    categoryFilter !== 'all',
    departmentFilter !== 'all',
    timeFilter !== 'upcoming',
    sortBy !== 'match',
    eligibleOnly,
  ].filter(Boolean).length;

  const selectedEventRec =
    filteredEvents.find((r) => r.event.id === selectedEventId) ?? filteredEvents[0] ?? null;
  const selectedNotice =
    filteredNotices.find((n) => n.id === selectedNoticeId) ?? filteredNotices[0] ?? null;

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoticeFormError(null);
    if (noticeTitle.trim().length < 5 || noticeContent.trim().length < 15) {
      setNoticeFormError('Please add a title and message (at least 15 characters).');
      return;
    }

    setSavingNotice(true);
    const res = await createNotice({
      title: noticeTitle.trim(),
      content: noticeContent.trim(),
      category: noticeCategory,
      targetDepartments: noticeTargetDept ? [noticeTargetDept] : [],
      targetDomains: [],
    });
    setSavingNotice(false);

    if (!res.ok) {
      setNoticeFormError(res.error || 'Could not publish notice.');
      return;
    }

    setNoticeTitle('');
    setNoticeContent('');
    setNoticeTargetDept('');
    setShowNoticeForm(false);
  };

  const renderEventDetail = (rec: NonNullable<typeof selectedEventRec>) => {
    const ev = rec.event;
    const closed = isDeadlinePassed(ev.registrationDeadline) || ev.status !== 'published';
    const safeUrl =
      getSafeExternalUrl(ev.externalRegistrationUrl) ??
      normalizeExternalUrlInput(ev.externalRegistrationUrl);
    const safePhone = getSafeTelHref(ev.contactPhone);
    const isSaved = bookmarks.some((b) => b.eventId === ev.id && b.studentId === currentUser?.id);

    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#261F12]">
        <div className="flex items-center justify-between gap-3 border-b border-[#F0E8D0] px-5 py-3.5 dark:border-[#3A2F1C]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              aria-label="Back to list"
              className="rounded-full p-2 text-[#6F6A5C] hover:bg-[#FFFBF0] lg:hidden dark:text-[#B6A98D]"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="truncate text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
              Event details
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void toggleEventBookmark(ev.id)}
              aria-label={isSaved ? 'Remove from Saved' : 'Save event'}
              className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                isSaved
                  ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                  : 'text-[#6F6A5C] hover:bg-[#FFFBF0] dark:text-[#B6A98D]'
              }`}
            >
              <Bookmark className={`h-5 w-5 ${isSaved ? 'fill-current' : ''}`} />
            </button>
            <Link
              to={`/events/${ev.id}`}
              className="text-sm font-medium text-[#4A3300] hover:underline whitespace-nowrap dark:text-[#FFC107]"
            >
              Open page
            </Link>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {ev.bannerUrl && (
            <div className="flex justify-center rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-3 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
              <img
                src={ev.bannerUrl}
                alt={ev.title}
                referrerPolicy="no-referrer"
                className="block h-auto max-h-[560px] w-auto max-w-full rounded-xl object-contain"
              />
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 font-medium text-[#1F1A0F] dark:bg-[#3A2F1C] dark:text-[#FAF3E0]">
                {ev.eventType}
              </span>
              {ev.isDemo && (
                <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                  Sample
                </span>
              )}
              {rec.isRecommended && (
                <span className="font-medium text-[#4A3300] dark:text-[#FFC107]">
                  {rec.summaryReason}
                </span>
              )}
            </div>

            <h3 className="mt-2.5 text-2xl font-bold leading-tight text-[#1F1A0F] dark:text-[#FAF3E0]">
              {ev.title}
            </h3>

            <div className="mt-3 space-y-2 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
              <p className="flex items-center gap-2 tabular-nums">
                <CalendarDays className="h-4 w-4 shrink-0 text-[#4A3300]" />
                {formatDateTime(ev.startAt)} · Register by {formatDateTime(ev.registrationDeadline)}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-[#4A3300]" />
                {ev.venue}
              </p>
              <p className="flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 shrink-0 text-[#4A3300]" />
                <span className="text-[#1F1A0F] font-medium dark:text-[#FAF3E0]">
                  {ev.organizerName}
                </span>
                <span>· {ev.registrationLinkClicks} tapped Register</span>
              </p>
              {safePhone && (
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-[#4A3300]" />
                  <a href={safePhone} className="font-medium text-[#4A3300] hover:underline">
                    {ev.contactPhone}
                  </a>
                </p>
              )}
            </div>
          </div>

          <p className="text-[16px] leading-relaxed whitespace-pre-line text-[#1F1A0F] dark:text-[#FAF3E0]">
            {ev.description}
          </p>

          {ev.domains.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {ev.domains.map((d) => (
                <span
                  key={d}
                  className="rounded-full bg-[#FFF3C4] px-3 py-1 text-xs font-medium text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FAF3E0]"
                >
                  {d}
                </span>
              ))}
            </div>
          )}

          {!isFaculty && (
            <div className="pt-2">
              {closed ? (
                <span className="inline-flex min-h-[44px] items-center rounded-full bg-[#FFFBF0] px-6 py-2 text-[15px] font-medium text-[#6F6A5C] dark:bg-[#3A2F1C]">
                  Closed
                </span>
              ) : safeUrl ? (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void recordEventLinkClick(ev.id)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#FFC107] px-6 py-3 text-[16px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] sm:w-auto"
                >
                  Register
                  <ExternalLink className="h-4 w-4" />
                </a>
              ) : (
                <span className="inline-flex min-h-[44px] items-center rounded-full border border-[#F0E8D0] px-5 py-2 text-sm text-[#6F6A5C]">
                  No link added
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderNoticeDetail = (notice: CampusNotice) => {
    const isUrgent = notice.category === 'urgent';
    const canDelete =
      isOrganizer && (notice.authorId === currentUser?.id || currentUser?.role === 'admin');

    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#261F12]">
        <div className="flex items-center justify-between gap-3 border-b border-[#F0E8D0] px-5 py-3.5 dark:border-[#3A2F1C]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNoticeDetailOpen(false)}
              aria-label="Back to notices"
              className="rounded-full p-2 text-[#6F6A5C] hover:bg-[#FFFBF0] lg:hidden dark:text-[#B6A98D]"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
              Notice
            </h2>
          </div>

          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteTargetId(notice.id)}
              aria-label="Delete notice"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-[#EA0038] hover:bg-[#EA0038]/10"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {isUrgent ? (
              <span className="rounded-full bg-[#EA0038]/10 px-3 py-1 text-xs font-semibold text-[#EA0038]">
                Urgent
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBF0] px-3 py-1 text-xs font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                <BadgeCheck className="h-3.5 w-3.5 text-[#4A3300]" />
                {SINGLE_NOTICE_LABEL[notice.category]}
              </span>
            )}
            <span className="text-sm text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
              {formatDateTime(notice.createdAt)}
            </span>
            {notice.isDemo && (
              <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 text-xs text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                Sample
              </span>
            )}
          </div>

          <h3 className="text-2xl font-bold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
            {notice.title}
          </h3>

          <p className="text-[16px] leading-relaxed whitespace-pre-line text-[#1F1A0F] dark:text-[#FAF3E0]">
            {notice.content}
          </p>

          <div className="border-t border-[#F0E8D0] pt-4 text-sm text-[#6F6A5C] dark:border-[#3A2F1C] dark:text-[#B6A98D]">
            <p className="font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">{notice.authorName}</p>
            {notice.authorOfficeLocation && <p className="mt-0.5">{notice.authorOfficeLocation}</p>}
            {notice.targetDepartments.length > 0 && (
              <p className="mt-1">For {notice.targetDepartments.join(', ')}</p>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col lg:h-[calc(100vh-4rem)] lg:flex-row lg:overflow-hidden">
      {/* Left / Middle List Column */}
      <div className="flex w-full flex-col border-r border-[#F0E8D0] bg-white lg:w-[400px] xl:w-[440px] lg:shrink-0 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        {/* Header + Tabs */}
        <div className="border-b border-[#F0E8D0] px-4 pt-4 pb-3 space-y-3 dark:border-[#3A2F1C]">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
              Events and Notices
            </h1>
            {tab === 'events' && (
              <button
                type="button"
                onClick={() => setFiltersOpen((v) => !v)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  filtersOpen || activeEventFilterCount > 0
                    ? 'border-[#FFC107] bg-[#FFF3C4] text-[#4A3300] dark:border-[#FFC107] dark:bg-[#FFC107]/25 dark:text-[#FAF3E0]'
                    : 'border-[#F0E8D0] text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
                {activeEventFilterCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFC107] px-1 text-[11px] font-bold text-[#3B2A00]">
                    {activeEventFilterCount}
                  </span>
                )}
              </button>
            )}
            {tab === 'notices' && (
              <button
                type="button"
                onClick={() => setNoticeFiltersOpen((v) => !v)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F0E8D0] px-3.5 py-1.5 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
              </button>
            )}
          </div>

          {/* Two Top Tabs: Events / Notices */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTab('events')}
              className={`min-h-[40px] rounded-full text-[15px] font-semibold transition-colors ${
                tab === 'events'
                  ? 'bg-[#FFC107] text-[#3B2A00]'
                  : 'bg-[#FFFBF0] text-[#6F6A5C] hover:text-[#1F1A0F] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
              }`}
            >
              Events
            </button>
            <button
              type="button"
              onClick={() => setTab('notices')}
              className={`min-h-[40px] rounded-full text-[15px] font-semibold transition-colors ${
                tab === 'notices'
                  ? 'bg-[#FFC107] text-[#3B2A00]'
                  : 'bg-[#FFFBF0] text-[#6F6A5C] hover:text-[#1F1A0F] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
              }`}
            >
              Notices
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'events' ? 'Search events or venues' : 'Search notices'}
              className="min-h-[42px] w-full rounded-full bg-[#FFFBF0] py-2 pl-10 pr-4 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          {/* Filter Pill Chips */}
          {tab === 'events' ? (
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'recommended', label: 'Recommended' },
                  { id: 'all', label: 'All' },
                  { id: 'saved', label: 'Saved' },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setViewScope(chip.id)}
                  className={`min-h-[34px] rounded-full px-3.5 py-1 text-sm font-medium transition-colors ${
                    viewScope === chip.id
                      ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/30 dark:text-[#FFC107]'
                      : 'bg-[#FFFBF0] text-[#6F6A5C] hover:text-[#1F1A0F] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'official', 'department', 'club', 'urgent'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNoticeCategoryFilter(cat)}
                  className={`min-h-[32px] rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
                    noticeCategoryFilter === cat
                      ? cat === 'urgent'
                        ? 'bg-[#EA0038]/12 text-[#EA0038]'
                        : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/30 dark:text-[#FFC107]'
                      : 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
                  }`}
                >
                  {cat === 'all' ? 'All' : cat}
                </button>
              ))}
            </div>
          )}

          {/* Collapsible 5 Dropdown Filters Panel (Events) */}
          {tab === 'events' && filtersOpen && (
            <div className="space-y-3 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-3.5 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
              <select
                aria-label="Filter by topic"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
              >
                <option value="all">All topics</option>
                {allDomainOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by event category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
              >
                <option value="all">All categories</option>
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by branch"
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
              >
                <option value="all">All branches</option>
                {ENGINEERING_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {formatDepartmentWithCode(dept)}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Filter by date"
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value as 'upcoming' | 'completed' | 'all')}
                  className="min-h-[42px] w-full rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="completed">Completed</option>
                  <option value="all">All dates</option>
                </select>

                <select
                  aria-label="Sort events"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'match' | 'soonest' | 'deadline' | 'popular')
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
                >
                  <option value="match">Best for me</option>
                  <option value="soonest">Soonest</option>
                  <option value="deadline">Deadline soon</option>
                  <option value="popular">Most tapped</option>
                </select>
              </div>

              <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-sm text-[#1F1A0F] dark:text-[#FAF3E0]">
                <input
                  type="checkbox"
                  checked={eligibleOnly}
                  onChange={(e) => setEligibleOnly(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#FFC107]"
                />
                Only my branch and semester
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setDomainFilter('all');
                    setCategoryFilter('all');
                    setDepartmentFilter('all');
                    setTimeFilter('upcoming');
                    setSortBy('match');
                    setEligibleOnly(false);
                    setSearch('');
                  }}
                  className="text-sm font-medium text-[#4A3300] hover:underline dark:text-[#FFC107]"
                >
                  Reset filters
                </button>
              </div>
            </div>
          )}

          {/* Collapsible Notices Filters */}
          {tab === 'notices' && noticeFiltersOpen && (
            <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-3.5 sm:grid-cols-2 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
              <select
                aria-label="Filter notices by branch"
                value={noticeDepartmentFilter}
                onChange={(e) => setNoticeDepartmentFilter(e.target.value)}
                className="min-h-[42px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
              >
                <option value="all">All branches</option>
                {ENGINEERING_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {formatDepartmentWithCode(d)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort notices"
                value={noticeSortBy}
                onChange={(e) => setNoticeSortBy(e.target.value as 'newest' | 'oldest')}
                className="min-h-[42px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          )}
        </div>

        {/* Notice Composer (organizers only) */}
        {tab === 'notices' && showNoticeForm && isOrganizer && (
          <form
            onSubmit={handlePublishNotice}
            className="border-b border-[#F0E8D0] bg-[#FFFBF0] p-4 space-y-3 dark:border-[#3A2F1C] dark:bg-[#1B160C]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                New notice
              </h2>
              <button
                type="button"
                onClick={() => setShowNoticeForm(false)}
                className="rounded-full p-1 text-[#6F6A5C] hover:bg-white dark:hover:bg-[#261F12]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {noticeFormError && (
              <ErrorBanner message={noticeFormError} onDismiss={() => setNoticeFormError(null)} />
            )}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={noticeCategory}
                onChange={(e) => setNoticeCategory(e.target.value as NoticeCategory)}
                className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
              >
                {NOTICE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={noticeTargetDept}
                onChange={(e) => setNoticeTargetDept(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
              >
                <option value="">All branches</option>
                {ENGINEERING_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {formatDepartmentWithCode(dept)}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="Title"
              className="min-h-[42px] w-full rounded-xl border border-[#F0E8D0] bg-white px-3.5 text-[15px] dark:border-[#3A2F1C] dark:bg-[#261F12]"
            />
            <textarea
              rows={3}
              value={noticeContent}
              onChange={(e) => setNoticeContent(e.target.value)}
              placeholder="Write the notice details..."
              className="w-full rounded-xl border border-[#F0E8D0] bg-white px-3.5 py-2 text-[15px] dark:border-[#3A2F1C] dark:bg-[#261F12]"
            />
            <button
              type="submit"
              disabled={savingNotice}
              className="min-h-[42px] w-full rounded-full bg-[#FFC107] text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
            >
              {savingNotice ? 'Posting...' : 'Post notice'}
            </button>
          </form>
        )}

        {/* Chat-List Rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
          {tab === 'events' ? (
            filteredEvents.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<CalendarDays className="h-6 w-6" />}
                  title="No matching events"
                  description={
                    viewScope === 'recommended'
                      ? 'Switch to All to see more campus events.'
                      : 'Try clearing some filters.'
                  }
                  action={
                    viewScope === 'recommended' ? (
                      <button
                        type="button"
                        onClick={() => setViewScope('all')}
                        className="min-h-[42px] rounded-full bg-[#FFC107] px-5 py-2 text-sm font-semibold text-[#3B2A00]"
                      >
                        Show all events
                      </button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              filteredEvents.map((rec) => (
                <EventCard
                  key={rec.event.id}
                  recommendation={rec}
                  compact
                  selected={selectedEventRec?.event.id === rec.event.id}
                  isBookmarked={bookmarks.some(
                    (b) => b.eventId === rec.event.id && b.studentId === currentUser?.id
                  )}
                  showRegistrationLink={!isFaculty}
                  onSelect={(id) => {
                    setSelectedEventId(id);
                    setMobileDetailOpen(true);
                  }}
                  onToggleBookmark={(id) => void toggleEventBookmark(id)}
                  onRegistrationLinkClick={(id) => void recordEventLinkClick(id)}
                />
              ))
            )
          ) : filteredNotices.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Megaphone className="h-6 w-6" />}
                title="No notices yet"
                description="Try selecting All or clearing your search."
              />
            </div>
          ) : (
            filteredNotices.map((n) => (
              <NoticeCard
                key={n.id}
                notice={n}
                compact
                selected={selectedNotice?.id === n.id}
                onSelect={(id) => {
                  setSelectedNoticeId(id);
                  setMobileNoticeDetailOpen(true);
                }}
              />
            ))
          )}
        </div>
      </div>

      {/* Right Detail Pane (Desktop WhatsApp Web style) */}
      <div className="hidden min-w-0 flex-1 flex-col bg-[#FFFBF0] lg:flex dark:bg-[#1B160C]">
        {tab === 'events' ? (
          selectedEventRec ? (
            renderEventDetail(selectedEventRec)
          ) : (
            <div className="flex flex-1 items-center justify-center p-10 text-center text-[#6F6A5C] dark:text-[#B6A98D]">
              Select an event to view details.
            </div>
          )
        ) : selectedNotice ? (
          renderNoticeDetail(selectedNotice)
        ) : (
          <div className="flex flex-1 items-center justify-center p-10 text-center text-[#6F6A5C] dark:text-[#B6A98D]">
            Select a notice to read it here.
          </div>
        )}
      </div>

      {/* Mobile Detail Modal */}
      {tab === 'events' && mobileDetailOpen && selectedEventRec && (
        <div className="fixed inset-0 z-40 flex flex-col bg-white lg:hidden dark:bg-[#261F12]">
          {renderEventDetail(selectedEventRec)}
        </div>
      )}
      {tab === 'notices' && mobileNoticeDetailOpen && selectedNotice && (
        <div className="fixed inset-0 z-40 flex flex-col bg-white lg:hidden dark:bg-[#261F12]">
          {renderNoticeDetail(selectedNotice)}
        </div>
      )}

      {/* Round Green Floating Action Button (Organizers) */}
      {isOrganizer &&
        (tab === 'events' ? (
          <Link
            to="/organizer/events/new"
            aria-label="Create event"
            title="Create event"
            className="fixed bottom-24 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFC107] text-[#3B2A00] shadow-lg transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
          >
            <Plus className="h-7 w-7" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setShowNoticeForm(true)}
            aria-label="Post notice"
            title="Post notice"
            className="fixed bottom-24 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFC107] text-[#3B2A00] shadow-lg transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
          >
            <Plus className="h-7 w-7" />
          </button>
        ))}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete this notice?"
        description="It will be removed from the notice board."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) {
            await deleteNotice(deleteTargetId);
          }
          setDeleteTargetId(null);
          setMobileNoticeDetailOpen(false);
        }}
      />
    </div>
  );
};
