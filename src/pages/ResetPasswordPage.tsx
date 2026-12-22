import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { DemoModeBanner, ErrorBanner, LoadingSkeleton } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none disabled:opacity-60 dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

export const ResetPasswordPage: React.FC = () => {
  const { mode, loading, currentUser, isPasswordRecovery, updatePassword } = useApp();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash
    );
    const searchParams = new URLSearchParams(window.location.search);
    const desc = hashParams.get('error_description') || searchParams.get('error_description');
    return desc ? desc.replace(/\+/g, ' ') : null;
  });
  const [success, setSuccess] = useState(false);

  const hasValidRecoverySession =
    mode === 'supabase' ? Boolean(currentUser || isPasswordRecovery) : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const res = await updatePassword(newPassword);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not update your password. Request a fresh reset link.');
      return;
    }

    setSuccess(true);
    window.setTimeout(() => {
      navigate(currentUser ? '/dashboard' : '/login', { replace: true });
    }, 1800);
  };

  return (
    <div className="min-h-screen bg-[#FFFBF0] dark:bg-[#1B160C]">
      <DemoModeBanner />
      <PublicHeader />

      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-6 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : success ? (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
                Password updated
              </h1>
              <p className="text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                {currentUser
                  ? 'Your password has been changed. Taking you to your home screen...'
                  : 'Your password has been changed. Taking you back to sign in...'}
              </p>
              <Link
                to={currentUser ? '/dashboard' : '/login'}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#FFC107] px-6 py-2.5 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
              >
                {currentUser ? 'Go to Home' : 'Go to sign in'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
                  Set new password
                </h1>
              </div>
              <p className="mt-2 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                Choose a new password with at least 8 characters.
              </p>

              {!hasValidRecoverySession && (
                <div className="mt-4">
                  <ErrorBanner message="Your reset link is missing or expired. Request a new one from the sign in page." />
                </div>
              )}

              {error && (
                <div className="mt-4">
                  <ErrorBanner message={error} onDismiss={() => setError(null)} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    New password
                  </label>
                  <input
                    id="reset-new-password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    disabled={!hasValidRecoverySession}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm-password"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="reset-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    disabled={!hasValidRecoverySession}
                    className={inputClass}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || !hasValidRecoverySession}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#FFC107] px-5 py-2.5 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] disabled:opacity-60"
                >
                  {submitting ? 'Updating...' : 'Update password'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <p className="mt-6 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                Remembered it?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[#4A3300] hover:underline dark:text-[#FFC107]"
                >
                  Back to sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
