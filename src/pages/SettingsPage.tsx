import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Database, RefreshCw, ShieldAlert } from 'lucide-react';
import { ConfirmDialog } from '../components/ui/StateViews';
import {
  USER_GENDER_OPTIONS,
  getOrganizerTypeLabel,
  inferIdentityFromRajagiriEmail,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { GenderOption } from '../types/campus';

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

  const handleVerifySupabase = async () => {
    setChecking(true);
    const res = await testSupabaseConnection();
    setCheckResult(res);
    setChecking(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554]">Settings & Backend</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Account role status, Supabase database connectivity, and workspace controls.
        </p>
      </div>

      {/* Supabase Connectivity Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#2563EB]" />
            <h2 className="font-display text-lg font-semibold text-[#172554]">
              Supabase Connection Status
            </h2>
          </div>
          <span
            className={`text-xs font-semibold ${
              mode === 'supabase' ? 'text-[#16A34A]' : 'text-amber-700'
            }`}
          >
            {mode === 'supabase' ? 'Supabase Configured' : 'Demo Mode (Local Browser Storage)'}
          </span>
        </div>

        {mode === 'demo' && missingEnvVars.length > 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Missing environment variable(s): {missingEnvVars.join(', ')}
            </p>
            <p>
              Set <code className="font-mono">SUPABASE_URL</code>,{' '}
              <code className="font-mono">SUPABASE_PUBLISHABLE_KEY</code>, and optionally{' '}
              <code className="font-mono">SUPABASE_SECRET_KEY</code> (server-side only) in AI
              Studio Secrets, and run{' '}
              <code className="font-mono">supabase/campus_connect_complete_migration.sql</code>{' '}
              in your Supabase SQL Editor.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleVerifySupabase()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-950 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Testing Supabase...' : 'Verify Live Supabase Connection'}
          </button>

          {checkResult && (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                checkResult.ok ? 'text-[#16A34A]' : 'text-[#DC2626]'
              }`}
            >
              {checkResult.ok && <CheckCircle2 className="h-4 w-4" />}
              {checkResult.message}
            </span>
          )}
        </div>
      </section>

      {/* Role & Account Details */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#172554]">
          Account & Authorization
        </h2>
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-[#64748B]">Signed in as</p>
            <p className="font-semibold text-[#0F172A]">{currentUser?.fullName}</p>
            <p className="text-xs text-[#64748B]">{currentUser?.email}</p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Role & Access Level</p>
            <p className="font-semibold text-[#0F172A] capitalize">
              {isOrganizer
                ? getOrganizerTypeLabel(currentUser?.organizerType)
                : inferIdentityFromRajagiriEmail(currentUser?.email ?? '', currentUser?.fullName)
                    .classificationLabel}
            </p>
            <p className="text-xs text-[#64748B]">
              Automatically identified from your Rajagiri email ID ({currentUser?.role}).
            </p>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <label htmlFor="settings-gender" className="block text-xs font-semibold text-[#0F172A]">
            Gender (for Travel Buddy companion eligibility checks)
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
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
            >
              <option value="">Not specified</option>
              {USER_GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="text-xs text-[#64748B]">
              {savingGender
                ? 'Saving...'
                : 'Required to join gender-specific Travel Buddy trips.'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
          <Link
            to="/profile"
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50"
          >
            {isOrganizer ? 'Edit Organizer Profile' : 'Edit Student Profile'}
          </Link>
          <Link
            to="/onboarding"
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50"
          >
            Re-run Interest Onboarding
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
          >
            Sign Out
          </button>
        </div>
      </section>

      {/* Demo Workspace Controls */}
      {mode === 'demo' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#172554]">
            Demo Workspace Controls
          </h2>
          <p className="text-sm text-[#64748B]">
            Switch roles locally to test Student vs Organizer permissions or restore the initial
            engineering campus dataset.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => signInDemo('student')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
            >
              Switch to Student Demo (Ananya)
            </button>
            <button
              type="button"
              onClick={() => signInDemo('organizer')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50"
            >
              Switch to Approved Organizer Demo
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Reset Demo Dataset
            </button>
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset local Demo Mode data?"
        description="This clears any local browser edits and restores the original Campus Connect sample events, notices, marketplace listings, lost & found reports, and travel requests."
        confirmLabel="Reset Demo Data"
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
