import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Database, Moon, RefreshCw, Sun } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/StateViews';
import {
  USER_GENDER_OPTIONS,
  getOrganizerTypeLabel,
  inferIdentityFromRajagiriEmail,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { GenderOption } from '../types/campus';
import { applyTheme, getStoredTheme, ThemeMode } from '../utils/theme';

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
    </div>
  );
};
