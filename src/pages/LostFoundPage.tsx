import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Mail,
  MessageSquare,
  PackageSearch,
  Plus,
  Search,
  SearchCheck,
  Trash2,
  X,
} from 'lucide-react';
import { LostFoundCard } from '../components/cards/LostFoundCard';
import { ConfirmDialog, EmptyState, ErrorBanner } from '../components/ui/StateViews';
import { LOST_FOUND_CATEGORIES } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { LostFoundReport } from '../types/campus';
import {
  getFoundConfirmationsForReport,
  parseFoundConfirmationMessage,
} from '../utils/lostFound';
import { findPotentialLostFoundMatches, formatDateTime } from '../utils/recommendations';

export const LostFoundPage: React.FC = () => {
  const {
    currentUser,
    lostFoundReports,
    lostFoundMessages,
    markLostFoundRecovered,
    deleteLostFoundReport,
    sendLostFoundMessage,
    confirmLostItemFound,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'recovered' | 'all'>('active');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'matches'>('newest');
  const [search, setSearch] = useState('');
  const [selectedReport, setSelectedReport] = useState<LostFoundReport | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');

  // "Found It" confirmation workflow state
  const [foundItOpen, setFoundItOpen] = useState(false);
  const [foundContactDetails, setFoundContactDetails] = useState('');
  const [foundNote, setFoundNote] = useState('');
  const [foundConfirmed, setFoundConfirmed] = useState(false);
  const [foundSubmitting, setFoundSubmitting] = useState(false);
  const [foundError, setFoundError] = useState<string | null>(null);
  const [foundSuccess, setFoundSuccess] = useState<string | null>(null);

  const openReportModal = (report: LostFoundReport, openFoundForm = false) => {
    setSelectedReport(report);
    setFoundItOpen(openFoundForm);
    setFoundContactDetails(currentUser?.email ?? '');
    setFoundNote('');
    setFoundConfirmed(false);
    setFoundError(null);
    setFoundSuccess(null);
  };

  // Auto-hide expired items from active view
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
      if (sortBy === 'matches') {
        const ma = findPotentialLostFoundMatches(a, normalizedReports).length;
        const mb = findPotentialLostFoundMatches(b, normalizedReports).length;
        if (mb !== ma) return mb - ma;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [normalizedReports, typeFilter, categoryFilter, statusFilter, sortBy, search]);

  const selectedMatches = useMemo(() => {
    if (!selectedReport) return [];
    return findPotentialLostFoundMatches(selectedReport, normalizedReports);
  }, [selectedReport, normalizedReports]);

  const selectedMessages = useMemo(() => {
    if (!selectedReport) return [];
    return lostFoundMessages.filter((m) => m.reportId === selectedReport.id);
  }, [selectedReport, lostFoundMessages]);

  const selectedFoundConfirmations = useMemo(() => {
    if (!selectedReport) return [];
    return getFoundConfirmationsForReport(selectedReport.id, lostFoundMessages);
  }, [selectedReport, lostFoundMessages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport || !messageText.trim()) return;
    const res = await sendLostFoundMessage(selectedReport.id, messageText);
    if (res.ok) setMessageText('');
  };

  const handleConfirmFoundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    setFoundError(null);
    setFoundSuccess(null);

    if (!foundConfirmed) {
      setFoundError('Please tick the confirmation box to confirm that you found this item.');
      return;
    }
    if (!foundContactDetails.trim()) {
      setFoundError('Please enter your contact details so the owner can reach you.');
      return;
    }
    if (!foundNote.trim()) {
      setFoundError('Please enter a note explaining where the item was found or how to collect it.');
      return;
    }

    setFoundSubmitting(true);
    const res = await confirmLostItemFound(selectedReport.id, {
      contactDetails: foundContactDetails,
      note: foundNote,
    });
    setFoundSubmitting(false);

    if (!res.ok) {
      setFoundError(res.error || 'Could not send your found confirmation.');
      return;
    }

    setFoundItOpen(false);
    setFoundNote('');
    setFoundConfirmed(false);
    setFoundSuccess(
      `Confirmed! Your contact details and note have been sent to ${selectedReport.reporterName}.`
    );
  };

  const canConfirmSelectedFound =
    Boolean(selectedReport) &&
    selectedReport?.reportType === 'lost' &&
    selectedReport.status === 'active' &&
    Boolean(currentUser) &&
    selectedReport.reporterId !== currentUser?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Campus Lost & Found</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Recover lost academic items, electronics, and ID cards through protected in-app relay.
          </p>
        </div>

        <Link
          to="/lost-found/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Report Lost or Found Item
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['all', 'lost', 'found'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                typeFilter === t ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              {t === 'all' ? 'All Reports' : t === 'lost' ? 'I Lost Something' : 'Found Items'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by item category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="all">All Categories</option>
            {LOST_FOUND_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'active' | 'recovered' | 'all')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="active">Active Reports</option>
            <option value="recovered">Recovered / Returned</option>
            <option value="all">All Statuses</option>
          </select>

          <select
            aria-label="Sort lost and found reports"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'matches')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="matches">Most Matches</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search item or location..."
              className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<PackageSearch className="h-5 w-5" />}
          title="No lost or found reports match"
          description="File a report if you misplaced or found an item on campus."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((report) => {
            const matches = findPotentialLostFoundMatches(report, normalizedReports);
            const confirmations = getFoundConfirmationsForReport(report.id, lostFoundMessages);
            return (
              <LostFoundCard
                key={report.id}
                report={report}
                matchCount={matches.length}
                currentUserId={currentUser?.id}
                foundConfirmationCount={confirmations.length}
                onSelect={(rep) => openReportModal(rep, false)}
                onFoundIt={(rep) => openReportModal(rep, true)}
              />
            );
          })}
        </div>
      )}

      {/* Report Detail + Found It Confirmation + Potential Matching + Protected Relay Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p
                  className={`text-xs font-semibold ${
                    selectedReport.reportType === 'lost' ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {selectedReport.reportType === 'lost' ? 'Lost Item Report' : 'Found Item Report'}{' '}
                  <span aria-hidden="true">·</span> {selectedReport.category}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#172554]">
                  {selectedReport.itemName}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
              {selectedReport.description}
            </p>
            <p className="mt-2 text-xs text-[#64748B]">
              Location: <strong className="text-[#0F172A]">{selectedReport.location}</strong>{' '}
              <span aria-hidden="true">·</span> {formatDateTime(selectedReport.incidentAt)}{' '}
              <span aria-hidden="true">·</span> Reported by{' '}
              <strong className="text-[#0F172A]">{selectedReport.reporterName}</strong>
            </p>

            {/* Finder "Found It" Confirmation Action & Form */}
            {canConfirmSelectedFound && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                {foundSuccess && (
                  <div className="mb-3 flex items-start gap-2 rounded-lg border border-emerald-300 bg-white px-3.5 py-2.5 text-xs font-medium text-[#16A34A]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{foundSuccess}</span>
                  </div>
                )}

                {!foundItOpen ? (
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-[#172554]">
                        Did you find this lost item?
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Confirm you have it and share your contact details and handover note directly
                        with {selectedReport.reporterName}.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFoundItOpen(true);
                        setFoundError(null);
                        setFoundSuccess(null);
                      }}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-green-700"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Found It
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleConfirmFoundSubmit} className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#172554]">
                          Confirm Found Item &amp; Send Contact Details
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Your details and note will be delivered directly to{' '}
                          <strong>{selectedReport.reporterName}</strong>.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFoundItOpen(false);
                          setFoundError(null);
                        }}
                        className="rounded-md px-2 py-1 text-xs font-medium text-[#64748B] hover:bg-white hover:text-[#0F172A]"
                      >
                        Cancel
                      </button>
                    </div>

                    {foundError && (
                      <ErrorBanner message={foundError} onDismiss={() => setFoundError(null)} />
                    )}

                    <div>
                      <label
                        htmlFor="found-contact-input"
                        className="block text-xs font-semibold text-[#0F172A]"
                      >
                        Your Contact Details *
                      </label>
                      <div className="relative mt-1">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          id="found-contact-input"
                          type="text"
                          value={foundContactDetails}
                          onChange={(e) => setFoundContactDetails(e.target.value)}
                          placeholder="e.g., +91 98765 43210 or yourname@rajagiri.edu.in"
                          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3.5 text-sm text-[#0F172A] focus:border-[#16A34A] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="found-note-input"
                        className="block text-xs font-semibold text-[#0F172A]"
                      >
                        Note to {selectedReport.reporterName} *
                      </label>
                      <textarea
                        id="found-note-input"
                        rows={3}
                        value={foundNote}
                        onChange={(e) => setFoundNote(e.target.value)}
                        placeholder="Mention where you found the item, where they can collect it (e.g., Security Desk / CS Block), or when you are available on campus..."
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#16A34A] focus:outline-none"
                      />
                    </div>

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-xs text-[#0F172A]">
                      <input
                        type="checkbox"
                        checked={foundConfirmed}
                        onChange={(e) => setFoundConfirmed(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#16A34A]"
                      />
                      <span>
                        I confirm that I have found this lost item and want to send my contact
                        details and note to <strong>{selectedReport.reporterName}</strong>.
                      </span>
                    </label>

                    <div className="flex justify-end gap-2">
                      <button
                        type="submit"
                        disabled={foundSubmitting}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-green-700 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {foundSubmitting
                          ? 'Sending Confirmation...'
                          : 'Confirm & Send Contact Details'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Received Finder Confirmations & Contact Details */}
            {selectedFoundConfirmations.length > 0 && (
              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#16A34A]">
                  <CheckCircle2 className="h-4 w-4" />
                  Finder Confirmations &amp; Contact Details ({selectedFoundConfirmations.length})
                </div>
                <div className="mt-2.5 space-y-2.5">
                  {selectedFoundConfirmations.map((conf) => (
                    <div
                      key={conf.id}
                      className="rounded-lg border border-emerald-200 bg-white p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">
                          {conf.senderName}{' '}
                          <span className="ml-1 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                            Confirmed Found
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                          {formatDateTime(conf.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2 text-[#0F172A]">
                        <span className="font-semibold text-[#64748B]">Contact Details:</span>{' '}
                        <span className="font-medium text-[#172554]">{conf.contactDetails}</span>
                      </p>
                      <p className="mt-1 whitespace-pre-line text-[#0F172A]">
                        <span className="font-semibold text-[#64748B]">Note:</span> {conf.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Potential Matches */}
            {selectedMatches.length > 0 && (
              <div className="mt-5 rounded-xl border border-[#2563EB]/25 bg-[#2563EB]/[0.04] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
                  <SearchCheck className="h-4 w-4 text-[#06B6D4]" />
                  Potential Automated Matches
                </div>
                <div className="mt-2.5 space-y-2">
                  {selectedMatches.map(({ report: match, confidence, matchReasons }) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => openReportModal(match, false)}
                      className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-xs border border-slate-200 hover:border-[#2563EB]"
                    >
                      <div>
                        <p className="font-semibold text-[#0F172A]">{match.itemName}</p>
                        <p className="text-[#64748B]">
                          {matchReasons.join(' · ')} · {match.location}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[#2563EB] tabular-nums">
                        {confidence}% match
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {selectedReport.reporterId === currentUser?.id && (
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                {selectedReport.status === 'active' && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await markLostFoundRecovered(selectedReport.id);
                      if (res.ok) {
                        setSelectedReport({ ...selectedReport, status: 'recovered' });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-green-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Mark as Recovered / Returned
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTargetId(selectedReport.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Report
                </button>
              </div>
            )}

            {/* Protected In-App Communication */}
            <div className="mt-6 border-t border-slate-200 pt-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                <MessageSquare className="h-4 w-4 text-[#2563EB]" />
                Protected In-App Communication
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Personal phone numbers and emails stay private unless you share them in a handover
                note. Coordinate handover safely below.
              </p>

              <div className="mt-3 max-h-44 space-y-2 overflow-y-auto rounded-lg bg-[#F8FAFC] p-3">
                {selectedMessages.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No messages yet. Start a handover thread.</p>
                ) : (
                  selectedMessages.map((msg) => {
                    const parsed = parseFoundConfirmationMessage(msg.message);
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-lg bg-white p-2.5 text-xs border ${
                          parsed.isFoundConfirmation ? 'border-emerald-200' : 'border-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[#64748B]">
                          <span className="font-semibold text-[#0F172A]">
                            {msg.senderName}
                            {parsed.isFoundConfirmation && (
                              <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                                Found It Confirmed
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums">
                            {formatDateTime(msg.createdAt)}
                          </span>
                        </div>
                        {parsed.isFoundConfirmation ? (
                          <div className="mt-1.5 space-y-1 text-[#0F172A]">
                            <p>
                              <span className="font-semibold text-[#64748B]">Contact:</span>{' '}
                              {parsed.contactDetails}
                            </p>
                            <p className="whitespace-pre-line">
                              <span className="font-semibold text-[#64748B]">Note:</span>{' '}
                              {parsed.note}
                            </p>
                          </div>
                        ) : (
                          <p className="mt-1 text-[#0F172A]">{msg.message}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Describe identifying details or pickup point..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Send
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete this Lost & Found report?"
        description="This permanently removes your report and its handover message thread."
        confirmLabel="Delete Report"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) {
            const res = await deleteLostFoundReport(deleteTargetId);
            if (res.ok) setSelectedReport(null);
          }
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
