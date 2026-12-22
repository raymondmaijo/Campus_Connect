import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Edit3,
  ExternalLink,
  Megaphone,
  MousePointerClick,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';
import {
  formatDateTime,
  getSafeExternalUrl,
  normalizeExternalUrlInput,
} from '../utils/recommendations';

export const OrganizerDashboardPage: React.FC = () => {
  const {
    mode,
    currentUser,
    events,
    notices,
    updateEvent,
    deleteEvent,
  } = useApp();

  const [selectedEventId, setSelectedEventId] = useState<string | null>(
    events[0]?.id ?? null
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? events[0];

  const totalClicks = events.reduce((sum, evt) => sum + evt.registrationLinkClicks, 0);
  const publishedCount = events.filter((e) => e.status === 'published').length;
  const selectedLinkUrl =
    getSafeExternalUrl(selectedEvent?.externalRegistrationUrl) ??
    normalizeExternalUrlInput(selectedEvent?.externalRegistrationUrl);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">Organizer tools</p>
          <h1 className="mt-0.5 text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
            Organizer Dashboard
          </h1>
          <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
            Create events, post notices, and see how many students tapped Register.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/notices"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#F0E8D0] bg-white px-4 py-2 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
          >
            <Megaphone className="h-4 w-4 text-[#4A3300]" />
            Notices ({notices.length})
          </Link>
          <Link
            to="/organizer/events/new"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FFC107] px-5 py-2 text-sm font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
          >
            <CalendarPlus className="h-4 w-4" />
            Create event
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">Published events</p>
          <p className="mt-1 text-3xl font-bold text-[#4A3300] tabular-nums dark:text-[#FAF3E0]">
            {publishedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">Tapped Register</p>
          <p className="mt-1 text-3xl font-bold text-[#4A3300] tabular-nums dark:text-[#FAF3E0]">
            {totalClicks}
          </p>
        </div>
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">Campus notices</p>
          <p className="mt-1 text-3xl font-bold text-[#4A3300] tabular-nums dark:text-[#FAF3E0]">
            {notices.length}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#F0E8D0] bg-white dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <div className="border-b border-[#F0E8D0] px-5 py-4 dark:border-[#3A2F1C]">
          <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
            Your events
          </h2>
        </div>

        {events.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CalendarPlus className="h-5 w-5" />}
              title="No events yet"
              description="Post your first workshop, hackathon, or seminar."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-[#F0E8D0] bg-[#FFFBF0] text-sm font-medium text-[#6F6A5C] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#B6A98D]">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Tapped Register</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
                {events.map((evt) => {
                  const canManage =
                    (mode === 'demo' || !evt.isDemo) &&
                    (evt.organizerId === currentUser?.id || currentUser?.role === 'admin');
                  return (
                    <tr
                      key={evt.id}
                      className={`transition-colors hover:bg-[#FFFBF0]/70 dark:hover:bg-[#3A2F1C]/50 ${
                        selectedEvent?.id === evt.id ? 'bg-[#FFF3C4]/40 dark:bg-[#FFC107]/15' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedEventId(evt.id)}
                          className="text-left font-semibold text-[#1F1A0F] hover:text-[#4A3300] dark:text-[#FAF3E0] dark:hover:text-[#FFC107]"
                        >
                          {evt.title}
                        </button>
                        <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                          {evt.eventType} · {evt.venue}
                          {evt.isDemo && ' · Sample'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-sm text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                        {formatDateTime(evt.startAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-sm font-medium capitalize">
                        <span
                          className={
                            evt.status === 'published'
                              ? 'text-[#4A3300] dark:text-[#FFC107]'
                              : evt.status === 'cancelled'
                              ? 'text-[#EA0038]'
                              : 'text-[#6F6A5C] dark:text-[#B6A98D]'
                          }
                        >
                          {evt.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right text-sm font-semibold text-[#1F1A0F] tabular-nums dark:text-[#FAF3E0]">
                        {evt.registrationLinkClicks}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        {canManage ? (
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/organizer/events/${evt.id}/edit`}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-[#F0E8D0] bg-white px-3 py-1 text-xs font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </Link>
                            {evt.status === 'published' ? (
                              <button
                                type="button"
                                disabled={busyEventId === evt.id}
                                onClick={async () => {
                                  setBusyEventId(evt.id);
                                  await updateEvent(evt.id, { status: 'cancelled' });
                                  setBusyEventId(null);
                                }}
                                className="min-h-[36px] rounded-full border border-[#F5A623]/40 px-3 py-1 text-xs font-medium text-[#8A5300] hover:bg-[#F5A623]/10 disabled:opacity-60 dark:text-[#F5A623]"
                              >
                                Cancel
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyEventId === evt.id}
                                onClick={async () => {
                                  setBusyEventId(evt.id);
                                  await updateEvent(evt.id, { status: 'published' });
                                  setBusyEventId(null);
                                }}
                                className="min-h-[36px] rounded-full border border-[#FFC107]/50 px-3 py-1 text-xs font-medium text-[#4A3300] hover:bg-[#FFF3C4]/50 disabled:opacity-60 dark:text-[#FFC107]"
                              >
                                Publish
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyEventId === evt.id}
                              onClick={() => setDeleteId(evt.id)}
                              aria-label={`Delete ${evt.title}`}
                              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#F0E8D0] text-[#6F6A5C] hover:border-[#EA0038]/40 hover:text-[#EA0038] disabled:opacity-60 dark:border-[#3A2F1C]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                            By {evt.organizerName}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedEvent && (
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F0E8D0] pb-3 dark:border-[#3A2F1C]">
            <div className="flex items-center gap-2">
              <MousePointerClick className="h-5 w-5 text-[#4A3300]" />
              <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                Register link: {selectedEvent.title}
              </h2>
            </div>
            <span className="text-sm font-semibold text-[#4A3300] tabular-nums dark:text-[#FFC107]">
              {selectedEvent.registrationLinkClicks} tapped Register
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">Link</p>
              {selectedLinkUrl ? (
                <a
                  href={selectedLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 break-all text-[15px] font-medium text-[#4A3300] hover:underline"
                >
                  {selectedLinkUrl}
                  <ExternalLink className="h-4 w-4 shrink-0" />
                </a>
              ) : (
                <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                  No link added yet. Edit the event to add one.
                </p>
              )}
            </div>

            {(mode === 'demo' || !selectedEvent.isDemo) &&
              (selectedEvent.organizerId === currentUser?.id || currentUser?.role === 'admin') && (
                <Link
                  to={`/organizer/events/${selectedEvent.id}/edit`}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border border-[#F0E8D0] bg-white px-4 py-2 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                >
                  <Edit3 className="h-4 w-4 text-[#4A3300]" />
                  Update link
                </Link>
              )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this event?"
        description="Saved entries and records for this event will be removed."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) {
            setBusyEventId(deleteId);
            await deleteEvent(deleteId);
            setBusyEventId(null);
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};
