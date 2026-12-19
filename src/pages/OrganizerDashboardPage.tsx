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
import { formatDateTime, getSafeExternalUrl } from '../utils/recommendations';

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
  const selectedLinkUrl = getSafeExternalUrl(selectedEvent?.externalRegistrationUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold text-[#2563EB]">Role-Verified Organizer Console</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#172554]">
            Organizer Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Create campus events, publish official notices, and track registration link clicks.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/notices"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50"
          >
            <Megaphone className="h-4 w-4 text-[#2563EB]" />
            Manage Notices ({notices.length})
          </Link>
          <Link
            to="/organizer/events/new"
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <CalendarPlus className="h-4 w-4" />
            Create Event
          </Link>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Published Events</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#172554] tabular-nums">
            {publishedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Registration Link Clicks</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#172554] tabular-nums">
            {totalClicks}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-[#64748B]">Campus Notices</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#172554] tabular-nums">
            {notices.length}
          </p>
        </div>
      </div>

      {/* Event Management Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-semibold text-[#172554]">
            Managed Campus Events
          </h2>
        </div>

        {events.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CalendarPlus className="h-5 w-5" />}
              title="No events created yet"
              description="Publish your first workshop, hackathon, or technical seminar."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Link Clicks</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((evt) => {
                  const canManage =
                    (mode === 'demo' || !evt.isDemo) &&
                    (evt.organizerId === currentUser?.id || currentUser?.role === 'admin');
                  return (
                    <tr
                      key={evt.id}
                      className={`transition-colors hover:bg-slate-50 ${
                        selectedEvent?.id === evt.id ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => setSelectedEventId(evt.id)}
                          className="text-left font-semibold text-[#0F172A] hover:text-[#2563EB]"
                        >
                          {evt.title}
                        </button>
                        <p className="text-xs text-[#64748B]">
                          {evt.eventType} <span aria-hidden="true">·</span> {evt.venue}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatDateTime(evt.startAt)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold capitalize whitespace-nowrap">
                        <span
                          className={
                            evt.status === 'published'
                              ? 'text-[#16A34A]'
                              : evt.status === 'cancelled'
                              ? 'text-[#DC2626]'
                              : 'text-[#64748B]'
                          }
                        >
                          {evt.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                        {evt.registrationLinkClicks}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {canManage ? (
                          <div className="inline-flex items-center gap-2">
                            <Link
                              to={`/organizer/events/${evt.id}/edit`}
                              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-[#172554] hover:bg-slate-100"
                            >
                              <Edit3 className="inline h-3.5 w-3.5 mr-1" />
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
                                className="rounded-md border border-amber-200 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-60"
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
                                className="rounded-md border border-green-200 px-2.5 py-1 text-xs font-medium text-[#16A34A] hover:bg-green-50 disabled:opacity-60"
                              >
                                Publish
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyEventId === evt.id}
                              onClick={() => setDeleteId(evt.id)}
                              aria-label={`Delete ${evt.title}`}
                              className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:text-[#DC2626] disabled:opacity-60"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#64748B]">By {evt.organizerName}</span>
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

      {/* Registration Link Analytics */}
      {selectedEvent && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <MousePointerClick className="h-4 w-4 text-[#2563EB]" />
              <h2 className="font-display text-base font-semibold text-[#172554]">
                Registration Link Activity: {selectedEvent.title}
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-[#172554] tabular-nums">
              {selectedEvent.registrationLinkClicks}{' '}
              {selectedEvent.registrationLinkClicks === 1 ? 'click' : 'clicks'}
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#64748B]">Active Registration Link</p>
              {selectedLinkUrl ? (
                <a
                  href={selectedLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:underline break-all"
                >
                  {selectedLinkUrl}
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              ) : (
                <p className="mt-1 text-sm text-[#64748B]">
                  No registration link configured yet. Edit the event to attach a registration URL.
                </p>
              )}
            </div>

            {(mode === 'demo' || !selectedEvent.isDemo) &&
              (selectedEvent.organizerId === currentUser?.id || currentUser?.role === 'admin') && (
                <Link
                  to={`/organizer/events/${selectedEvent.id}/edit`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50 shrink-0"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Update Event Link
                </Link>
              )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this event permanently?"
        description="All associated event bookmarks and event records will be removed."
        confirmLabel="Delete Event"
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
