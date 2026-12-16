import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Trash2, Upload } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import {
  ENGINEERING_DEPARTMENTS,
  EVEN_SEMESTERS,
  EVENT_CATEGORIES,
  ORGANIZER_FOCUS_DOMAINS,
  formatDepartmentWithCode,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { EventCategory, TechnicalDomain } from '../types/campus';
import { getSafeExternalUrl } from '../utils/recommendations';

function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const EventFormPage: React.FC = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { currentUser, events, createEvent, updateEvent } = useApp();

  const existing = eventId ? events.find((e) => e.id === eventId) : undefined;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [eventType, setEventType] = useState<EventCategory>(
    existing?.eventType ?? 'Workshops'
  );
  const [venue, setVenue] = useState(existing?.venue ?? '');
  const [startAt, setStartAt] = useState(toLocalInput(existing?.startAt));
  const [endAt, setEndAt] = useState(toLocalInput(existing?.endAt));
  const [registrationDeadline, setRegistrationDeadline] = useState(
    toLocalInput(existing?.registrationDeadline)
  );
  const [domains, setDomains] = useState<TechnicalDomain[]>(
    existing?.domains ?? ['Artificial Intelligence and Machine Learning']
  );
  const [targetDepartments, setTargetDepartments] = useState<string[]>(
    existing?.targetDepartments ?? []
  );
  const [targetSemesters, setTargetSemesters] = useState<number[]>(
    existing
      ? existing.targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s))
      : EVEN_SEMESTERS
  );
  const [eligibility, setEligibility] = useState(
    existing?.eligibility ?? 'Open to even-semester engineering students (S2, S4, S6, S8)'
  );
  const [externalRegistrationUrl, setExternalRegistrationUrl] = useState(
    existing?.externalRegistrationUrl ?? ''
  );
  const [maxCapacity, setMaxCapacity] = useState<string>(
    existing?.maxCapacity ? String(existing.maxCapacity) : ''
  );
  const [bannerUrl, setBannerUrl] = useState(existing?.bannerUrl ?? '');
  const [bannerPreviewError, setBannerPreviewError] = useState(false);
  const [status, setStatus] = useState<'published' | 'draft'>(
    existing?.status === 'draft' ? 'draft' : 'published'
  );
  const [uploading, setUploading] = useState(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleDomain = (d: TechnicalDomain) => {
    setDomains((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const toggleDept = (dept: string) => {
    setTargetDepartments((prev) =>
      prev.includes(dept) ? prev.filter((x) => x !== dept) : [...prev, dept]
    );
  };

  const toggleSem = (sem: number) => {
    setTargetSemesters((prev) =>
      prev.includes(sem) ? prev.filter((x) => x !== sem) : [...prev, sem]
    );
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!currentUser) {
      setError('Please sign in before uploading an event banner image.');
      return;
    }
    setUploading(true);
    setError(null);
    setUploadSuccessMsg(null);
    const res = await uploadCampusImage(file, 'event-banners', currentUser.id);
    setUploading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setBannerPreviewError(false);
    setBannerUrl(res.url);
    setUploadSuccessMsg(
      res.storageMode === 'supabase'
        ? 'Banner uploaded to Supabase Storage.'
        : 'Banner image attached (Demo Mode).'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 4 || description.trim().length < 20 || !venue.trim()) {
      setError('Please enter a valid title, venue, and description (minimum 20 characters).');
      return;
    }
    if (!startAt || !endAt || !registrationDeadline) {
      setError('Start time, end time, and registration deadline are required.');
      return;
    }
    if (new Date(endAt).getTime() < new Date(startAt).getTime()) {
      setError('Event end time must be after start time.');
      return;
    }
    if (domains.length === 0) {
      setError('Select at least one technical domain for smart student matching.');
      return;
    }
    if (externalRegistrationUrl.trim() && !getSafeExternalUrl(externalRegistrationUrl)) {
      setError('External registration URL must begin with https:// or http://.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      eventType,
      domains,
      venue: venue.trim(),
      startAt: new Date(startAt).toISOString(),
      endAt: new Date(endAt).toISOString(),
      registrationDeadline: new Date(registrationDeadline).toISOString(),
      bannerUrl: bannerUrl || undefined,
      targetDepartments,
      targetSemesters:
        targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s)).length > 0
          ? targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s))
          : EVEN_SEMESTERS,
      eligibility:
        eligibility.trim() || 'Open to even-semester engineering students (S2, S4, S6, S8)',
      externalRegistrationUrl: externalRegistrationUrl.trim() || undefined,
      maxCapacity: maxCapacity ? Math.max(1, Number(maxCapacity)) : undefined,
      status,
    };

    setSaving(true);
    const res = existing
      ? await updateEvent(existing.id, payload)
      : await createEvent(payload);
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to save event.');
      return;
    }

    navigate('/organizer');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Organizer Console
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          {existing ? 'Edit Campus Event' : 'Create Campus Event'}
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Specify technical domains, target departments, and eligibility so Campus Connect
          automatically matches the right students.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#0F172A]">Event Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Applied GenAI & RAG Systems Workshop"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Category</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventCategory)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Venue</label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., SDPK Hall, Main Academic Block"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Description</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Outline prerequisites, agenda, speakers, and what students will build..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Starts At</label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Ends At</label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Registration Deadline
              </label>
              <input
                type="datetime-local"
                value={registrationDeadline}
                onChange={(e) => setRegistrationDeadline(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {/* Domains */}
          <div>
            <span className="block text-sm font-medium text-[#0F172A]">
              Event Focus Domains ({domains.length} selected)
            </span>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ORGANIZER_FOCUS_DOMAINS.map((dom) => {
                const active = domains.includes(dom);
                return (
                  <button
                    key={dom}
                    type="button"
                    onClick={() => toggleDomain(dom)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                        : 'border-slate-200 text-[#64748B]'
                    }`}
                  >
                    <span className="pr-2">{dom}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Departments & Semesters */}
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-[#0F172A]">
                Target Departments (leave empty for all)
              </span>
              <div className="mt-2 space-y-1.5">
                {ENGINEERING_DEPARTMENTS.map((dept) => (
                  <label key={dept} className="flex items-center gap-2 text-xs text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={targetDepartments.includes(dept)}
                      onChange={() => toggleDept(dept)}
                      className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                    />
                    {formatDepartmentWithCode(dept)}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="block text-sm font-medium text-[#0F172A]">
                  Target Even Semesters (S2, S4, S6, S8)
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {EVEN_SEMESTERS.map((sem) => {
                    const active = targetSemesters.includes(sem);
                    return (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => toggleSem(sem)}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold ${
                          active
                            ? 'border-[#2563EB] bg-[#2563EB] text-white'
                            : 'border-slate-200 text-[#64748B]'
                        }`}
                      >
                        S{sem}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Campus events call even-semester students (S2, S4, S6, S8).
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F172A]">Eligibility Note</label>
                <input
                  type="text"
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-[#0F172A]">Max Capacity</label>
                  <input
                    type="number"
                    min={1}
                    value={maxCapacity}
                    onChange={(e) => setMaxCapacity(e.target.value)}
                    placeholder="Optional"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F172A]">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                External Registration URL (optional)
              </label>
              <input
                type="url"
                value={externalRegistrationUrl}
                onChange={(e) => setExternalRegistrationUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Event Banner Upload (JPG, PNG, WebP)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-2 text-xs font-medium text-[#172554] hover:border-[#2563EB]">
                  <Upload className="h-4 w-4 text-[#2563EB]" />
                  {uploading
                    ? 'Optimizing & uploading...'
                    : bannerUrl
                    ? 'Change Banner Image'
                    : 'Upload Banner Image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleBannerUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                {bannerUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setBannerUrl('');
                      setBannerPreviewError(false);
                      setUploadSuccessMsg(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
              {uploadSuccessMsg && (
                <p className="mt-1.5 text-xs font-medium text-[#16A34A]">{uploadSuccessMsg}</p>
              )}
              {bannerUrl && !bannerPreviewError && (
                <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  <img
                    src={bannerUrl}
                    alt="Event banner preview"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerPreviewError(true)}
                    className="h-36 w-full object-cover"
                  />
                </div>
              )}
              {bannerUrl && bannerPreviewError && (
                <p className="mt-2 text-xs text-amber-700">
                  Banner attached, but preview could not be rendered in browser. Try uploading a JPG or PNG image.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <button
              type="button"
              onClick={() => navigate('/organizer')}
              className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-[#0F172A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {uploading
                ? 'Uploading Banner...'
                : saving
                ? 'Saving...'
                : existing
                ? 'Update Event'
                : 'Publish Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
