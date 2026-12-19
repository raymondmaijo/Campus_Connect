import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Mail,
  MapPin,
  PackageSearch,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { LostFoundCard } from '../components/cards/LostFoundCard';
import { ConfirmDialog, EmptyState, ErrorBanner } from '../components/ui/StateViews';
import { LOST_FOUND_CATEGORIES } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { LostFoundReport } from '../types/campus';
import { getFoundConfirmationsForReport } from '../utils/lostFound';
import { getSafeTelHref } from '../utils/phone';
import { findPotentialLostFoundMatches, formatDateTime } from '../utils/recommendations';

export const LostFoundPage: React.FC = () => {
  const {
    currentUser,
    lostFoundReports,
    lostFoundMessages,
    markLostFoundRecovered,
    deleteLostFoundReport,
    confirmLostItemFound,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'recovered' | 'all'>('active');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // "I found this" confirmation workflow state
  const [foundItOpen, setFoundItOpen] = useState(false);
  const [foundContactDetails, setFoundContactDetails] = useState('');
  const [foundNote, setFoundNote] = useState('');
  const [foundConfirmed, setFoundConfirmed] = useState(false);
  const [foundSubmitting, setFoundSubmitting] = useState(false);
  const [foundError, setFoundError] = useState<string | null>(null);
  const [foundSuccess, setFoundSuccess] = useState<string | null>(null);

  const normalizedReports = useMemo(() => {
    const now = Date.now();
    return lostFoundReports.map((r) =>
      r.status === 'active' && new Date(r.expiresAt).getTime() < now
        ? { ...r, status: 'expired' as const }
        : r
    );
  }, [lostFoundReports]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = normalizedReports.filter((r) => {
      if (typeFilter !== 'all' && r.reportType !== typeFilter) return false;
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.itemName} ${r.description} ${r.location}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [normalizedReports, typeFilter, categoryFilter, statusFilter, sortBy, search]);

  const selectedReport =
    filtered.find((r) => r.id === selectedReportId) ??
    normalizedReports.find((r) => r.id === selectedReportId) ??
    filtered[0] ??
    null;

  const openReport = (report: LostFoundReport, openFoundForm = false) => {
    setSelectedReportId(report.id);
    setMobileDetailOpen(true);
    setFoundItOpen(openFoundForm);
    setFoundContactDetails(currentUser?.email ?? '');
    setFoundNote('');
    setFoundConfirmed(false);
    setFoundError(null);
    setFoundSuccess(null);
  };

  const isSelectedReportOwner = Boolean(
    selectedReport && currentUser && selectedReport.reporterId === currentUser.id
  );

  const selectedMatches = useMemo(() => {
    if (!selectedReport || !isSelectedReportOwner) return [];
    return findPotentialLostFoundMatches(selectedReport, normalizedReports);
  }, [selectedReport, isSelectedReportOwner, normalizedReports]);

  const selectedFoundConfirmations = useMemo(() => {
    if (!selectedReport) return [];
    return getFoundConfirmationsForReport(selectedReport.id, lostFoundMessages);
  }, [selectedReport, lostFoundMessages]);

  const handleConfirmFoundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    setFoundError(null);
    setFoundSuccess(null);

    if (!foundConfirmed) {
      setFoundError('Please tick the box to confirm you found this item.');
      return;
    }
    if (!foundContactDetails.trim()) {
      setFoundError('Please add your contact details.');
      return;
    }
    if (!foundNote.trim()) {
      setFoundError('Please add a note explaining where to collect it.');
      return;
    }

    setFoundSubmitting(true);
    const res = await confirmLostItemFound(selectedReport.id, {
      contactDetails: foundContactDetails,
      note: foundNote,
    });
    setFoundSubmitting(false);

    if (!res.ok) {
      setFoundError(res.error || 'Could not send your message.');
      return;
    }

    setFoundItOpen(false);
    setFoundNote('');
    setFoundConfirmed(false);
    setFoundSuccess(`Sent to ${selectedReport.reporterName}.`);
  };

  const renderDetail = (report: LostFoundReport) => {
    const canConfirmFound =
      report.reportType === 'lost' &&
      report.status === 'active' &&
      Boolean(currentUser) &&
      report.reporterId !== currentUser?.id;
    const telHref = getSafeTelHref(report.contactPhone);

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
              Item details
            </h2>
          </div>

          <span
            className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
              report.reportType === 'lost'
                ? 'bg-[#EA0038]/10 text-[#EA0038]'
                : 'bg-[#E6F7ED] text-[#137333] dark:bg-[#14532D]/60 dark:text-[#86EFAC]'
            }`}
          >
            {report.reportType === 'lost' ? 'Lost' : 'Found'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {report.imageUrl && (
            <img
              src={report.imageUrl}
              alt={report.itemName}
              referrerPolicy="no-referrer"
              className="max-h-72 w-full rounded-2xl object-cover bg-[#FFFBF0]"
            />
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              <span>{report.category}</span>
              <span>·</span>
              <span className="capitalize">{report.status}</span>
              {report.isDemo && (
                <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 font-medium dark:bg-[#3A2F1C]">
                  Sample
                </span>
              )}
            </div>

            <h3 className="mt-1.5 text-2xl font-bold text-[#1F1A0F] dark:text-[#FAF3E0]">
              {report.itemName}
            </h3>

            <p className="mt-2 flex flex-wrap items-center gap-2 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
              <MapPin className="h-4 w-4 text-[#4A3300]" />
              <span>{report.location}</span>
              <span>·</span>
              <span className="tabular-nums">{formatDateTime(report.incidentAt)}</span>
            </p>
            <p className="mt-1 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
              Posted by <span className="font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">{report.reporterName}</span>
            </p>
          </div>

          <p className="text-[16px] leading-relaxed whitespace-pre-line text-[#1F1A0F] dark:text-[#FAF3E0]">
            {report.description}
          </p>

          {report.contactPhone && (
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FFFBF0] px-4 py-2 text-[15px] dark:bg-[#3A2F1C]">
              <Phone className="h-4 w-4 text-[#4A3300]" />
              {telHref ? (
                <a href={telHref} className="font-semibold text-[#4A3300] hover:underline">
                  {report.contactPhone}
                </a>
              ) : (
                <span className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  {report.contactPhone}
                </span>
              )}
            </div>
          )}

          {/* I found this action & form */}
          {canConfirmFound && (
            <div className="rounded-2xl bg-[#FFF3C4]/45 p-4 space-y-3 dark:bg-[#FFC107]/15">
              {foundSuccess && (
                <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-sm font-medium text-[#4A3300] dark:bg-[#261F12] dark:text-[#FFC107]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{foundSuccess}</span>
                </div>
              )}

              {!foundItOpen ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[15px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                      Found this item?
                    </p>
                    <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                      Share your contact details and a note with {report.reporterName}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFoundItOpen(true);
                      setFoundError(null);
                      setFoundSuccess(null);
                    }}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[#FFC107] px-5 py-2 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
                  >
                    I found this
                  </button>
                </div>
              ) : (
                <form onSubmit={handleConfirmFoundSubmit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[15px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                      Send your details
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFoundItOpen(false);
                        setFoundError(null);
                      }}
                      className="text-sm text-[#6F6A5C] hover:underline"
                    >
                      Cancel
                    </button>
                  </div>

                  {foundError && (
                    <ErrorBanner message={foundError} onDismiss={() => setFoundError(null)} />
                  )}

                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                    <input
                      id="found-contact-input"
                      type="text"
                      value={foundContactDetails}
                      onChange={(e) => setFoundContactDetails(e.target.value)}
                      placeholder="Your phone or college email"
                      className="min-h-[44px] w-full rounded-full border border-[#F0E8D0] bg-white pl-10 pr-4 text-[15px] text-[#1F1A0F] focus:border-[#4A3300] focus:outline-none dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
                    />
                  </div>

                  <textarea
                    id="found-note-input"
                    rows={3}
                    value={foundNote}
                    onChange={(e) => setFoundNote(e.target.value)}
                    placeholder="Where you found it and where to collect it"
                    className="w-full rounded-2xl border border-[#F0E8D0] bg-white px-4 py-2.5 text-[15px] text-[#1F1A0F] focus:border-[#4A3300] focus:outline-none dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
                  />

                  <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#1F1A0F] dark:text-[#FAF3E0]">
                    <input
                      type="checkbox"
                      checked={foundConfirmed}
                      onChange={(e) => setFoundConfirmed(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[#FFC107]"
                    />
                    <span>I found this item and want to send my contact details.</span>
                  </label>

                  <button
                    type="submit"
                    disabled={foundSubmitting}
                    className="min-h-[44px] w-full rounded-full bg-[#FFC107] px-5 py-2 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
                  >
                    {foundSubmitting ? 'Sending...' : 'Send details'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* Received Finder Confirmations */}
          {selectedFoundConfirmations.length > 0 && (
            <div className="space-y-2.5 rounded-2xl bg-[#FFF3C4]/40 p-4 dark:bg-[#FFC107]/15">
              <p className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                Found confirmations ({selectedFoundConfirmations.length})
              </p>
              {selectedFoundConfirmations.map((conf) => (
                <div
                  key={conf.id}
                  className="rounded-xl bg-white p-3.5 text-sm space-y-1 dark:bg-[#261F12]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                      {conf.senderName}
                    </span>
                    <span className="text-xs text-[#6F6A5C] tabular-nums">
                      {formatDateTime(conf.createdAt)}
                    </span>
                  </div>
                  <p className="text-[#4A3300] font-medium">{conf.contactDetails}</p>
                  <p className="text-[#6F6A5C] whitespace-pre-line dark:text-[#B6A98D]">
                    {conf.note}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Possible matches (owner only) */}
          {isSelectedReportOwner && selectedMatches.length > 0 && (
            <div className="space-y-2 rounded-2xl bg-[#FFFBF0] p-4 dark:bg-[#1B160C]">
              <p className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                {selectedMatches.length} possible {selectedMatches.length === 1 ? 'match' : 'matches'}
              </p>
              {selectedMatches.map(({ report: match, confidence, matchReasons }) => (
                <button
                  key={match.id}
                  type="button"
                  onClick={() => openReport(match, false)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-3 text-left text-sm hover:bg-[#FFF3C4]/40 dark:bg-[#261F12]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                      {match.itemName}
                    </p>
                    <p className="truncate text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                      {matchReasons.join(' · ')} · {match.location}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#4A3300] tabular-nums dark:text-[#FFC107]">
                    {confidence}%
                  </span>
                </button>
              ))}
            </div>
          )}

          {report.reporterId === currentUser?.id && (
            <div className="flex flex-wrap items-center gap-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
              {report.status === 'active' && (
                <button
                  type="button"
                  onClick={async () => {
                    await markLostFoundRecovered(report.id);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#FFC107] px-5 py-2 text-sm font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark returned
                </button>
              )}
              <button
                type="button"
                onClick={() => setDeleteTargetId(report.id)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#EA0038]/25 px-4 py-2 text-sm font-medium text-[#EA0038] hover:bg-[#EA0038]/5"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col lg:h-[calc(100vh-4rem)] lg:flex-row lg:overflow-hidden">
      {/* Left List Pane */}
      <div className="flex w-full flex-col border-r border-[#F0E8D0] bg-white lg:w-[400px] xl:w-[440px] lg:shrink-0 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <div className="border-b border-[#F0E8D0] px-4 pt-4 pb-3 space-y-3 dark:border-[#3A2F1C]">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
              Lost and Found
            </h1>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F0E8D0] px-3.5 py-1.5 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items or places"
              className="min-h-[42px] w-full rounded-full bg-[#FFFBF0] py-2 pl-10 pr-4 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                ['all', 'All'],
                ['lost', 'Lost'],
                ['found', 'Found'],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`min-h-[34px] rounded-full px-4 py-1 text-sm font-medium transition-colors ${
                  typeFilter === t
                    ? t === 'lost'
                      ? 'bg-[#EA0038]/12 text-[#EA0038]'
                      : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/30 dark:text-[#FFC107]'
                    : 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filtersOpen && (
            <div className="grid gap-2 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-3.5 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
              >
                <option value="all">All categories</option>
                {LOST_FOUND_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'active' | 'recovered' | 'all')}
                  className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
                >
                  <option value="active">Active</option>
                  <option value="recovered">Returned</option>
                  <option value="all">All</option>
                </select>
                <select
                  aria-label="Sort reports"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest')}
                  className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
          {filtered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<PackageSearch className="h-6 w-6" />}
                title="No reports yet"
                description="Tap + to report a lost or found item."
              />
            </div>
          ) : (
            filtered.map((report) => {
              const isOwner = Boolean(currentUser) && report.reporterId === currentUser?.id;
              const matchCount = isOwner
                ? findPotentialLostFoundMatches(report, normalizedReports).length
                : 0;
              const confirmations = getFoundConfirmationsForReport(report.id, lostFoundMessages);
              return (
                <LostFoundCard
                  key={report.id}
                  report={report}
                  matchCount={matchCount}
                  currentUserId={currentUser?.id}
                  foundConfirmationCount={confirmations.length}
                  selected={selectedReport?.id === report.id}
                  onSelect={(rep) => openReport(rep, false)}
                  onFoundIt={(rep) => openReport(rep, true)}
                />
              );
            })
          )}
        </div>
      </div>

      {/* Desktop Right Detail Pane */}
      <div className="hidden min-w-0 flex-1 flex-col bg-[#FFFBF0] lg:flex dark:bg-[#1B160C]">
        {selectedReport ? (
          renderDetail(selectedReport)
        ) : (
          <div className="flex flex-1 items-center justify-center p-10 text-[#6F6A5C] dark:text-[#B6A98D]">
            Select an item to view details.
          </div>
        )}
      </div>

      {/* Mobile Full-screen Detail View */}
      {mobileDetailOpen && selectedReport && (
        <div className="fixed inset-0 z-40 flex flex-col bg-white lg:hidden dark:bg-[#261F12]">
          {renderDetail(selectedReport)}
        </div>
      )}

      {/* Round Green Floating Action Button */}
      <Link
        to="/lost-found/new"
        aria-label="Report item"
        title="Report item"
        className="fixed bottom-24 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFC107] text-[#3B2A00] shadow-lg transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
      >
        <Plus className="h-7 w-7" />
      </Link>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete this report?"
        description="This permanently removes your report."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) {
            const res = await deleteLostFoundReport(deleteTargetId);
            if (res.ok) {
              setSelectedReportId(null);
              setMobileDetailOpen(false);
            }
          }
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
