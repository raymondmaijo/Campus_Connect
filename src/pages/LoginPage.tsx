import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Mail,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { DemoModeBanner, ErrorBanner, LoadingSkeleton } from '../components/ui/StateViews';
import {
  FACULTY_CLUB_EMAIL_DOMAIN,
  STUDENT_EMAIL_DOMAIN,
  parseRajagiriEmailRole,
} from '../constants/campus';
import { useApp } from '../context/AppContext';

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

export const LoginPage: React.FC = () => {
  const {
    mode,
    loading,
    currentUser,
    isOrganizer,
    missingEnvVars,
    authError,
    isPasswordRecovery,
    clearAuthError,
    signIn,
    signInDemo,
    requestPasswordReset,
  } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  if (!loading && currentUser) {
    const target = !currentUser.onboardingCompleted
      ? '/onboarding'
      : isOrganizer
      ? '/organizer'
      : '/dashboard';
    return <Navigate to={target} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearAuthError();

    if (!email.trim() || !password) {
      setError('Please enter both your Rajagiri email ID and password.');
      return;
    }

    const emailCheck = parseRajagiriEmailRole(email);
    if (!emailCheck.valid) {
      setError(emailCheck.error || 'Please sign in with an official Rajagiri email ID.');
      return;
    }

    setSubmitting(true);
    const res = await signIn(emailCheck.normalizedEmail, password);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Unable to sign in.');
      return;
    }

    if (res.data) {
      const target = !res.data.onboardingCompleted
        ? '/onboarding'
        : res.data.role === 'admin' || (res.data.role === 'organizer' && res.data.organizerApproved)
        ? '/organizer'
        : '/dashboard';
      navigate(target, { replace: true });
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetMessage(null);
    clearAuthError();

    const targetEmail = (resetEmail || email).trim();
    const emailCheck = parseRajagiriEmailRole(targetEmail);
    if (!emailCheck.valid) {
      setError(
        emailCheck.error || 'Please enter your official Rajagiri email ID to reset your password.'
      );
      return;
    }

    setResetSubmitting(true);
    const res = await requestPasswordReset(emailCheck.normalizedEmail);
    setResetSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Could not send password reset email.');
      return;
    }

    setResetMessage(
      mode === 'demo'
        ? 'Sample mode: Password reset links are sent in live mode. Use a sample profile below to sign in.'
        : `Reset link sent to ${emailCheck.normalizedEmail}. Open the link in your inbox to set a new password.`
    );
  };

  const handleDemoLogin = (preset: 'student' | 'organizer' | 'new-student') => {
    signInDemo(preset);
    if (preset === 'new-student') {
      navigate('/onboarding');
    } else if (preset === 'organizer') {
      navigate('/organizer');
    } else {
      navigate('/dashboard');
    }
  };

  const displayError = error || authError;

  return (
    <div className="min-h-screen bg-[#FFFBF0] dark:bg-[#1B160C]">
      <DemoModeBanner />
      <PublicHeader />

      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-6 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          {loading ? (
            <LoadingSkeleton rows={3} />
          ) : (
            <>
              <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
                Sign in to Campus Connect
              </h1>
              <p className="mt-1.5 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                {mode === 'supabase'
                  ? 'Enter your college email and password to continue.'
                  : 'Use a sample profile or register a local account below.'}
              </p>

              {mode === 'demo' && missingEnvVars.length > 0 && (
                <div className="mt-4">
                  <ErrorBanner
                    message={`Missing environment variable(s): ${missingEnvVars.join(', ')}. Using local sample data.`}
                  />
                </div>
              )}

              {displayError && (
                <div className="mt-4">
                  <ErrorBanner
                    message={displayError}
                    onDismiss={() => {
                      setError(null);
                      clearAuthError();
                    }}
                  />
                </div>
              )}

              {forgotMode ? (
                <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
                  <div className="rounded-2xl bg-[#FFFBF0] p-4 dark:bg-[#1B160C]">
                    <p className="text-[15px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                      Reset your password
                    </p>
                    <p className="mt-1 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                      Enter your college email and we&apos;ll send a link to choose a new password.
                    </p>
                  </div>

                  {resetMessage && (
                    <div className="flex items-start gap-2 rounded-2xl bg-[#FFF3C4] px-4 py-3 text-sm font-medium text-[#4A3300] dark:bg-[#FFC107]/20 dark:text-[#FFC107]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{resetMessage}</span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reset-email"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      College email
                    </label>
                    <div className="relative mt-1.5">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                      <input
                        id="reset-email"
                        type="email"
                        autoComplete="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder={`student@${STUDENT_EMAIL_DOMAIN}`}
                        className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={resetSubmitting}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#FFC107] px-5 py-2.5 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] disabled:opacity-60"
                  >
                    {resetSubmitting ? 'Sending...' : 'Send reset link'}
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(false);
                      setError(null);
                      setResetMessage(null);
                      clearAuthError();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full border border-[#F0E8D0] px-4 py-2 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to sign in
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      College email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={`student@${STUDENT_EMAIL_DOMAIN} or club@${FACULTY_CLUB_EMAIL_DOMAIN}`}
                      className={inputClass}
                    />
                    <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                      @{STUDENT_EMAIL_DOMAIN} or @{FACULTY_CLUB_EMAIL_DOMAIN}
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="login-password"
                        className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(email);
                          setForgotMode(true);
                          setError(null);
                          setResetMessage(null);
                          clearAuthError();
                        }}
                        className="text-sm font-medium text-[#4A3300] hover:underline dark:text-[#FFC107]"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <input
                      id="login-password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={inputClass}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#FFC107] px-5 py-2.5 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] disabled:opacity-60"
                  >
                    {submitting ? 'Signing in...' : 'Sign in'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {mode === 'demo' && (
                <div className="mt-8 border-t border-[#F0E8D0] pt-6 dark:border-[#3A2F1C]">
                  <p className="text-sm font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                    Sample accounts
                  </p>
                  <p className="mt-1 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                    Try any role locally without connecting a live database:
                  </p>
                  <div className="mt-3 grid gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleDemoLogin('student')}
                      className="flex min-h-[52px] items-center justify-between rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-left text-sm transition-colors hover:bg-[#FFF3C4]/60 dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:hover:bg-[#FFC107]/15"
                    >
                      <span className="flex items-center gap-3">
                        <UserCheck className="h-5 w-5 text-[#4A3300]" />
                        <span>
                          <strong className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                            Ananya Nair
                          </strong>{' '}
                          <span className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                            · Student
                          </span>
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                        Enter
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoLogin('organizer')}
                      className="flex min-h-[52px] items-center justify-between rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-left text-sm transition-colors hover:bg-[#FFF3C4]/60 dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:hover:bg-[#FFC107]/15"
                    >
                      <span className="flex items-center gap-3">
                        <ShieldCheck className="h-5 w-5 text-[#4A3300] dark:text-[#FFC107]" />
                        <span>
                          <strong className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                            IEEE Student Branch RSET
                          </strong>{' '}
                          <span className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                            · Club / Organizer
                          </span>
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                        Enter
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDemoLogin('new-student')}
                      className="flex min-h-[52px] items-center justify-between rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-left text-sm transition-colors hover:bg-[#FFF3C4]/60 dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:hover:bg-[#FFC107]/15"
                    >
                      <span className="flex items-center gap-3">
                        <UserPlus className="h-5 w-5 text-[#4A3300]" />
                        <span>
                          <strong className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                            Try setup flow
                          </strong>{' '}
                          <span className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                            · New account
                          </span>
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                        Start
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <p className="mt-6 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                New here?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-[#4A3300] hover:underline dark:text-[#FFC107]"
                >
                  Create an account
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
