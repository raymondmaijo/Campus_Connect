import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, Trash2, Upload } from 'lucide-react';
import { DomainSelector } from '../components/ui/DomainSelector';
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
import { normalizeMobileNumber } from '../utils/phone';
import { normalizeExternalUrlInput } from '../utils/recommendations';

function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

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
  const [contactPhone, setContactPhone] = useState(
    existing?.contactPhone ?? currentUser?.phoneNumber ?? ''
  );
  const [bannerUrl, setBannerUrl] = useState(existing?.bannerUrl ?? '');
  const [bannerPreviewError, setBannerPreviewError] = useState(false);
  const [status, setStatus] = useState<'published' | 'draft'>(
    existing?.status === 'draft' ? 'draft' : 'published'
  );
  const [authoritiesApproved, setAuthoritiesApproved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!contactPhone && currentUser?.phoneNumber) {
      setContactPhone(currentUser.phoneNumber);
    }
  }, [currentUser?.phoneNumber, contactPhone]);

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

  const handlePosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!currentUser) {
      setError('Please sign in before uploading an event poster.');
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
      res.storageMode === 'supabase' ? 'Poster uploaded.' : 'Poster added (Sample mode).'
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

    const startDate = new Date(startAt);
    const endDate = new Date(endAt);
    const deadlineDate = new Date(registrationDeadline);
    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      Number.isNaN(deadlineDate.getTime())
    ) {
      setError('Please enter valid dates for start time, end time, and registration deadline.');
      return;
    }
    if (endDate.getTime() < startDate.getTime()) {
      setError('Event end time must be after start time.');
      return;
    }
    if (domains.length === 0) {
      setError('Select at least one domain for smart student matching.');
      return;
    }

    const phoneCheck = normalizeMobileNumber(contactPhone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'A valid contact mobile phone number is required.');
      return;
    }

    const trimmedRegistrationUrl = externalRegistrationUrl.trim();
    if (!trimmedRegistrationUrl) {
      setError('A registration link is required.');
      return;
    }
    const normalizedRegistrationUrl = normalizeExternalUrlInput(trimmedRegistrationUrl);
    if (!normalizedRegistrationUrl) {
      setError('Please enter a valid registration link (for example, https://forms.gle/...).');
      return;
    }

    if (status === 'published' && !authoritiesApproved) {
      setError('Please confirm that this event is approved by all required authorities before publishing.');
      return;
    }

    const payload = {
      title: title.trim(),
      description: description.trim(),
      eventType,
      domains,
      venue: venue.trim(),
      startAt: startDate.toISOString(),
      endAt: endDate.toISOString(),
      registrationDeadline: deadlineDate.toISOString(),
      bannerUrl: bannerUrl || undefined,
      targetDepartments,
      targetSemesters:
        targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s)).length > 0
          ? targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s))
          : EVEN_SEMESTERS,
      eligibility:
        eligibility.trim() || 'Open to even-semester engineering students (S2, S4, S6, S8)',
      externalRegistrationUrl: normalizedRegistrationUrl,
      contactPhone: phoneCheck.e164,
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
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-5 sm:px-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[15px] font-medium text-[#4A3300] hover:bg-white dark:text-[#FFC107] dark:hover:bg-[#261F12]"
      >
        <ArrowLeft className="h-5 w-5" />
        Back to Organizer Dashboard
      </button>

      <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
          {existing ? 'Edit event' : 'Create event'}
        </h1>
        <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
          Add topics, branches, and semesters so the right students see your event first.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Event title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Applied GenAI & RAG Workshop"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Category
              </label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventCategory)}
                className={inputClass}
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Place
              </label>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., SDPK Hall, Main Block"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Details
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Share what students will learn, speakers, and what to bring..."
              className="mt-1.5 w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Starts
              </label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Ends
              </label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Register by
              </label>
              <input
                type="datetime-local"
                value={registrationDeadline}
                onChange={(e) => setRegistrationDeadline(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <DomainSelector
            title="Event topics"
            sections={[{ domains: ORGANIZER_FOCUS_DOMAINS }]}
            selectedDomains={domains}
            onChange={setDomains}
            inputId="event-other-domain"
            otherPlaceholder="Add another topic (e.g., Cloud, Photography)"
          />

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Branches (leave empty for all)
              </span>
              <div className="mt-2.5 space-y-2">
                {ENGINEERING_DEPARTMENTS.map((dept) => (
                  <label
                    key={dept}
                    className="flex items-center gap-2.5 text-sm text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    <input
                      type="checkbox"
                      checked={targetDepartments.includes(dept)}
                      onChange={() => toggleDept(dept)}
                      className="h-4 w-4 rounded border-[#F0E8D0] accent-[#FFC107]"
                    />
                    {formatDepartmentWithCode(dept)}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Semesters (S2, S4, S6, S8)
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {EVEN_SEMESTERS.map((sem) => {
                    const active = targetSemesters.includes(sem);
                    return (
                      <button
                        key={sem}
                        type="button"
                        onClick={() => toggleSem(sem)}
                        className={`min-h-[40px] rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                          active
                            ? 'border-[#FFC107] bg-[#FFC107] text-[#3B2A00]'
                            : 'border-[#F0E8D0] bg-[#FFFBF0] text-[#6F6A5C] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#B6A98D]'
                        }`}
                      >
                        S{sem}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Who can join note
                </label>
                <input
                  type="text"
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                  className={inputClass}
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-contact-phone"
                className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
              >
                Contact mobile number *
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                <input
                  id="event-contact-phone"
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
                />
              </div>
              <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                Required for student questions.
              </p>
            </div>

            <div>
              <label
                htmlFor="event-registration-url"
                className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
              >
                Register link (URL) *
              </label>
              <input
                id="event-registration-url"
                type="text"
                inputMode="url"
                required
                value={externalRegistrationUrl}
                onChange={(e) => setExternalRegistrationUrl(e.target.value)}
                placeholder="https://forms.gle/..."
                className={inputClass}
              />
              <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                Required. Clicking Register redirects students to this link.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Event Poster:
              </label>
              <p className="mt-0.5 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                JPG, PNG, or WebP. Kept in the same aspect ratio you upload.
              </p>
              <div className="mt-1.5 flex items-center gap-2">
                <label className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#4A3300]/50 bg-[#FFFBF0] px-4 py-2.5 text-sm font-medium text-[#4A3300] hover:bg-[#FFF3C4]/40 dark:bg-[#1B160C] dark:text-[#FFC107]">
                  <Upload className="h-4 w-4" />
                  {uploading ? 'Uploading...' : bannerUrl ? 'Change poster' : 'Upload poster'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handlePosterUpload}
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
                    className="inline-flex min-h-[48px] items-center gap-1 rounded-xl border border-[#EA0038]/30 px-3.5 text-sm font-medium text-[#EA0038] hover:bg-[#EA0038]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </button>
                )}
              </div>
              {uploadSuccessMsg && (
                <p className="mt-1.5 text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">
                  {uploadSuccessMsg}
                </p>
              )}
              {bannerUrl && !bannerPreviewError && (
                <div className="mt-3 flex justify-center rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] p-3 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
                  <img
                    src={bannerUrl}
                    alt="Event poster preview"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerPreviewError(true)}
                    className="block h-auto max-h-[520px] w-auto max-w-full rounded-lg object-contain"
                  />
                </div>
              )}
              {bannerUrl && bannerPreviewError && (
                <p className="mt-2 text-sm text-[#8A5300] dark:text-[#F5A623]">
                  Poster added, but preview could not load. Try a JPG or PNG image.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-4 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
            <label
              htmlFor="event-authority-approval"
              className="flex cursor-pointer items-start gap-3 text-[15px] text-[#1F1A0F] dark:text-[#FAF3E0]"
            >
              <input
                id="event-authority-approval"
                type="checkbox"
                required={status === 'published'}
                checked={authoritiesApproved}
                onChange={(e) => setAuthoritiesApproved(e.target.checked)}
                className="mt-1 h-4 w-4 shrink-0 rounded border-[#F0E8D0] accent-[#FFC107]"
              />
              <span>
                I confirm that this event has been approved by all required authorities.
                {status === 'published' && (
                  <span className="ml-1 font-semibold text-[#EA0038]">*</span>
                )}
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#F0E8D0] pt-5 dark:border-[#3A2F1C]">
            <button
              type="button"
              onClick={() => navigate('/organizer')}
              className="min-h-[46px] rounded-full border border-[#F0E8D0] px-5 py-2 text-[15px] font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-[46px] rounded-full bg-[#FFC107] px-6 py-2 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
            >
              {uploading
                ? 'Uploading...'
                : saving
                ? 'Saving...'
                : existing
                ? 'Save changes'
                : 'Post event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
