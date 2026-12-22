import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Database,
  Flag,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDialog, ErrorBanner } from '../components/ui/StateViews';
import {
  USER_GENDER_OPTIONS,
  getOrganizerTypeLabel,
  inferIdentityFromRajagiriEmail,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { GenderOption } from '../types/campus';
import { applyTheme, getStoredTheme, ThemeMode } from '../utils/theme';

const REPORT_FEATURES = ['Event', 'Travel', 'Marketplace', 'Lost and Found'] as const;
const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const SUPPORTED_IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

export const SettingsPage: React.FC = () => {
  const {
    mode,
    missingEnvVars,
    currentUser,
    isOrganizer,
    testSupabaseConnection,
    resetDemoWorkspace,
    signInDemo,
    signOut,
    updateProfile,
  } = useApp();

  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [savingGender, setSavingGender] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());

  // Report modal state (local confirmation only, not stored in Supabase)
  const [reportOpen, setReportOpen] = useState(false);
  const [reportedUser, setReportedUser] = useState('');
  const [reportFeature, setReportFeature] = useState('');
  const [reportImageFile, setReportImageFile] = useState<File | null>(null);
  const [reportImagePreview, setReportImagePreview] = useState<string | null>(null);
  const [reportNotes, setReportNotes] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportedBanner, setReportedBanner] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (reportImagePreview) {
        URL.revokeObjectURL(reportImagePreview);
      }
    };
  }, [reportImagePreview]);

  const clearReportImage = () => {
    if (reportImagePreview) {
      URL.revokeObjectURL(reportImagePreview);
    }
    setReportImageFile(null);
    setReportImagePreview(null);
  };

  const resetReportForm = () => {
    clearReportImage();
    setReportedUser('');
    setReportFeature('');
    setReportNotes('');
    setReportError(null);
  };

  const handleCloseReport = () => {
    setReportOpen(false);
    resetReportForm();
  };

  const handleReportImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase()
      : '';
    const mime = (file.type || '').toLowerCase();
    const isSupported =
      mime !== 'image/svg+xml' &&
      ext !== 'svg' &&
      (SUPPORTED_IMAGE_TYPES.has(mime) || (!mime && SUPPORTED_IMAGE_EXTS.has(ext)));

    if (!isSupported) {
      setReportError('Please upload a supported image file (JPG, PNG, WebP, or GIF).');
      return;
    }

    setReportError(null);
    if (reportImagePreview) {
      URL.revokeObjectURL(reportImagePreview);
    }
    setReportImageFile(file);
    setReportImagePreview(URL.createObjectURL(file));
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);

    if (!reportedUser.trim()) {
      setReportError('Please enter which user you are reporting.');
      return;
    }
    if (!reportFeature) {
      setReportError('Please select a feature (Event, Travel, Marketplace, or Lost and Found).');
      return;
    }
    if (!reportImageFile) {
      setReportError('Please upload a supported image file (JPG, PNG, WebP, or GIF).');
      return;
    }

    const summaryUser = reportedUser.trim();
    const summaryFeature = reportFeature;
    setReportOpen(false);
    resetReportForm();
    setReportedBanner(`Reported. Your report for ${summaryUser} (${summaryFeature}) has been submitted.`);
  };

  const handleVerifySupabase = async () => {
    setChecking(true);
    const res = await testSupabaseConnection();
    setCheckResult(res);
    setChecking(false);
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">Settings</h1>

      {/* Account */}
      <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs space-y-5 dark:bg-[#261F12]">
        <h2 className="text-[17px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">Account</h2>
        <div className="grid gap-4 text-[15px] sm:grid-cols-2">
          <div>
            <p className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">Name</p>
            <p className="mt-0.5 font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
              {currentUser?.fullName}
            </p>
            <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">{currentUser?.email}</p>
          </div>
          <div>
            <p className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">You are a</p>
            <p className="mt-0.5 font-semibold text-[#1F1A0F] capitalize dark:text-[#FAF3E0]">
              {isOrganizer
                ? getOrganizerTypeLabel(currentUser?.organizerType)
                : inferIdentityFromRajagiriEmail(currentUser?.email ?? '', currentUser?.fullName)
                    .classificationLabel}
            </p>
          </div>
        </div>

        <div className="border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
          <label
            htmlFor="settings-gender"
            className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
          >
            Gender
          </label>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <select
              id="settings-gender"
              disabled={savingGender}
              value={currentUser?.gender ?? ''}
              onChange={async (e) => {
                const next = e.target.value as GenderOption | '';
                setSavingGender(true);
                await updateProfile({ gender: next || undefined });
                setSavingGender(false);
              }}
              className="min-h-[42px] rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 px-3.5 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
            >
              <option value="">Not specified</option>
              {USER_GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              {savingGender
                ? 'Saving...'
                : 'Used to check which Travel Buddy trips you can join.'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
          <Link
            to="/profile"
            className="inline-flex min-h-[42px] items-center rounded-full bg-[#FFC107] px-5 py-2 text-sm font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
          >
            Edit profile
          </Link>
          <Link
            to="/onboarding"
            className="inline-flex min-h-[42px] items-center rounded-full border border-[#F0E8D0] px-5 py-2 text-sm font-medium text-[#4A3300] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FFC107]"
          >
            Update my interests
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-[42px] items-center rounded-full border border-[#EA0038]/25 px-5 py-2 text-sm font-medium text-[#EA0038] hover:bg-[#EA0038]/5"
          >
            Sign out
          </button>
        </div>
      </section>

      {/* Appearance (Dark Mode toggle) */}
      <section className="flex items-center justify-between gap-4 rounded-2xl bg-white p-5 sm:p-6 shadow-xs dark:bg-[#261F12]">
        <div className="flex items-center gap-3">
          {theme === 'dark' ? (
            <Moon className="h-5 w-5 text-[#FFC107]" />
          ) : (
            <Sun className="h-5 w-5 text-[#4A3300]" />
          )}
          <div>
            <h2 className="text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
              Dark mode
            </h2>
            <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
              {theme === 'dark' ? 'On' : 'Off'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleToggleTheme}
          role="switch"
          aria-checked={theme === 'dark'}
          className={`relative h-8 w-14 rounded-full transition-colors ${
            theme === 'dark' ? 'bg-[#FFC107]' : 'bg-[#F0E8D0]'
          }`}
        >
          <span
            className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
              theme === 'dark' ? 'translate-x-7' : 'translate-x-1'
            }`}
          />
        </button>
      </section>

      {/* Sample Mode Controls */}
      {mode === 'demo' && (
        <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs space-y-4 dark:bg-[#261F12]">
          <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
            Sample workspace
          </h2>
          <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
            Switch roles locally or reset sample data.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => signInDemo('student')}
              className="min-h-[40px] rounded-full border border-[#F0E8D0] px-4 py-1.5 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              Student view
            </button>
            <button
              type="button"
              onClick={() => signInDemo('organizer')}
              className="min-h-[40px] rounded-full border border-[#F0E8D0] px-4 py-1.5 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              Organizer view
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="min-h-[40px] rounded-full bg-[#F5A623] px-4 py-1.5 text-sm font-semibold text-[#1F1A0F] hover:opacity-90"
            >
              Reset sample data
            </button>
          </div>
        </section>
      )}

      {/* Report a User */}
      <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs space-y-4 dark:bg-[#261F12]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Flag className="h-5 w-5 text-[#EA0038]" />
            <div>
              <h2 className="text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                Report
              </h2>
              <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                Report a user from Event, Travel, Marketplace, or Lost and Found.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setReportedBanner(null);
              setReportError(null);
              setReportOpen(true);
            }}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#EA0038]/30 px-5 py-2 text-sm font-semibold text-[#EA0038] hover:bg-[#EA0038]/5"
          >
            <Flag className="h-4 w-4" />
            Report
          </button>
        </div>

        {reportedBanner && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FFF3C4] px-4 py-3 text-sm font-medium text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{reportedBanner}</span>
          </div>
        )}
      </section>

      {/* Connection (kept at the bottom) */}
      <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs space-y-4 dark:bg-[#261F12]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#4A3300]" />
            <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
              Connection
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                mode === 'supabase' ? 'bg-[#FFC107]' : 'bg-[#F5A623]'
              }`}
            />
            {mode === 'supabase' ? 'Online' : 'Sample mode'}
          </span>
        </div>

        {mode === 'demo' && missingEnvVars.length > 0 && (
          <p className="rounded-xl bg-[#FFF8E6] px-4 py-3 text-sm text-[#7A5200] dark:bg-[#2B2415] dark:text-[#F5A623]">
            Missing: {missingEnvVars.join(', ')}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleVerifySupabase()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#F0E8D0] px-5 py-2 text-sm font-medium text-[#4A3300] hover:bg-[#FFFBF0] disabled:opacity-60 dark:border-[#3A2F1C] dark:text-[#FFC107]"
          >
            <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking...' : 'Check connection'}
          </button>

          {checkResult && (
            <span
              className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                checkResult.ok ? 'text-[#4A3300] dark:text-[#FFC107]' : 'text-[#EA0038]'
              }`}
            >
              {checkResult.ok && <CheckCircle2 className="h-4 w-4" />}
              {checkResult.message}
            </span>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset sample data?"
        description="This clears local edits and restores the sample campus items."
        confirmLabel="Reset"
        danger
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          resetDemoWorkspace();
        }}
      />

      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A0F]/50 p-4">
          <form
            onSubmit={handleReportSubmit}
            className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-[#261F12]"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#4A3300] dark:text-[#FAF3E0]">
                  Report a user
                </h2>
                <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                  Share who you are reporting, where it happened, and a screenshot or photo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseReport}
                aria-label="Close report dialog"
                className="rounded-full p-1 text-[#6F6A5C] hover:bg-[#FFFBF0] dark:hover:bg-[#3A2F1C]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {reportError && (
              <ErrorBanner message={reportError} onDismiss={() => setReportError(null)} />
            )}

            <div>
              <label
                htmlFor="settings-report-user"
                className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
              >
                User to report *
              </label>
              <input
                id="settings-report-user"
                type="text"
                required
                value={reportedUser}
                onChange={(e) => setReportedUser(e.target.value)}
                placeholder="Name or college email"
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-report-feature"
                className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
              >
                Feature *
              </label>
              <select
                id="settings-report-feature"
                required
                value={reportFeature}
                onChange={(e) => setReportFeature(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[15px] text-[#1F1A0F] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
              >
                <option value="">Select feature</option>
                {REPORT_FEATURES.map((feature) => (
                  <option key={feature} value={feature}>
                    {feature}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Proof image (JPG, PNG, WebP, GIF) *
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <label className="flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#4A3300]/50 bg-[#FFFBF0] px-4 py-2 text-sm font-medium text-[#4A3300] hover:bg-[#FFF3C4]/40 dark:bg-[#1B160C] dark:text-[#FFC107]">
                  <Upload className="h-4 w-4 shrink-0" />
                  <span className="truncate">
                    {reportImageFile ? reportImageFile.name : 'Upload image'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleReportImageChange}
                    className="hidden"
                  />
                </label>
                {reportImageFile && (
                  <button
                    type="button"
                    onClick={clearReportImage}
                    aria-label="Remove uploaded image"
                    className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[#EA0038]/30 px-3 text-[#EA0038] hover:bg-[#EA0038]/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              {reportImagePreview && (
                <div className="mt-2.5 flex justify-center rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] p-2.5 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
                  <img
                    src={reportImagePreview}
                    alt="Report proof preview"
                    className="block h-auto max-h-52 w-auto max-w-full rounded-lg object-contain"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-report-notes"
                className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
              >
                Details (optional)
              </label>
              <textarea
                id="settings-report-notes"
                rows={2}
                value={reportNotes}
                onChange={(e) => setReportNotes(e.target.value)}
                placeholder="Briefly describe what happened"
                className="mt-1.5 w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseReport}
                className="min-h-[42px] rounded-full px-5 py-2 text-sm font-medium text-[#4A3300] hover:bg-[#FFFBF0] dark:text-[#FFC107]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[42px] rounded-full bg-[#FFC107] px-5 py-2 text-sm font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
              >
                Submit report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
