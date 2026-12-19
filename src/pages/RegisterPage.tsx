import React, { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, GraduationCap, Mail, ShieldCheck } from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { DemoModeBanner, ErrorBanner } from '../components/ui/StateViews';
import {
  FACULTY_CLUB_EMAIL_DOMAIN,
  STUDENT_EMAIL_DOMAIN,
  inferIdentityFromRajagiriEmail,
  parseRajagiriEmailRole,
} from '../constants/campus';
import { useApp } from '../context/AppContext';

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

export const RegisterPage: React.FC = () => {
  const { mode, currentUser, isOrganizer, signUp } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [nameEditedManually, setNameEditedManually] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);

  const detectedIdentity = useMemo(
    () =>
      email.includes('@')
        ? inferIdentityFromRajagiriEmail(email, nameEditedManually ? fullName : undefined)
        : null,
    [email, fullName, nameEditedManually]
  );

  if (currentUser) {
    const target = !currentUser.onboardingCompleted
      ? '/onboarding'
      : isOrganizer
      ? '/organizer'
      : '/dashboard';
    return <Navigate to={target} replace />;
  }

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (!nameEditedManually && value.includes('@')) {
      const inferred = inferIdentityFromRajagiriEmail(value);
      if (inferred.valid) {
        setFullName(inferred.inferredName);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const emailCheck = parseRajagiriEmailRole(email);
    if (!emailCheck.valid) {
      setError(
        emailCheck.error ||
          `Please register with @${STUDENT_EMAIL_DOMAIN} (students) or @${FACULTY_CLUB_EMAIL_DOMAIN} (faculty and event clubs).`
      );
      return;
    }

    const inferred = inferIdentityFromRajagiriEmail(emailCheck.normalizedEmail, fullName);
    const resolvedName = fullName.trim() || inferred.inferredName;
    if (resolvedName.length < 2) {
      setError('Please enter your full name or club name.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const res = await signUp({
      email: emailCheck.normalizedEmail,
      password,
      fullName: resolvedName,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }

    if (res.data?.needsEmailVerification) {
      setVerificationPendingEmail(emailCheck.normalizedEmail);
      return;
    }

    navigate('/onboarding');
  };

  return (
    <div className="min-h-screen bg-[#FFFBF0] dark:bg-[#1B160C]">
      <DemoModeBanner />
      <PublicHeader />

      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-6 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          {verificationPendingEmail ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                <Mail className="h-7 w-7" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
                Check your email
              </h1>
              <p className="mt-2 text-[15px] leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
                We sent a verification link to{' '}
                <strong className="text-[#1F1A0F] dark:text-[#FAF3E0]">
                  {verificationPendingEmail}
                </strong>
                . Open the link, then sign in to finish setting up your profile.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#FFC107] px-6 py-2.5 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
              >
                <CheckCircle2 className="h-4 w-4" />
                Go to sign in
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
                Create your account
              </h1>
              <p className="mt-1.5 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                Sign up with your Rajagiri email to join Campus Connect.
              </p>

              {error && (
                <div className="mt-4">
                  <ErrorBanner message={error} onDismiss={() => setError(null)} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    College email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    placeholder={`student@${STUDENT_EMAIL_DOMAIN} or club@${FACULTY_CLUB_EMAIL_DOMAIN}`}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                    Students: @{STUDENT_EMAIL_DOMAIN} · Faculty &amp; clubs: @
                    {FACULTY_CLUB_EMAIL_DOMAIN}
                  </p>
                </div>

                {detectedIdentity?.valid && (
                  <div className="flex items-start gap-3 rounded-2xl bg-[#FFF3C4]/65 p-3.5 text-sm dark:bg-[#FFC107]/15">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4A3300] text-white">
                      {detectedIdentity.classification === 'club' ? (
                        <Building2 className="h-4 w-4 text-[#FFF3C4]" />
                      ) : detectedIdentity.classification === 'faculty' ? (
                        <ShieldCheck className="h-4 w-4 text-[#FFF3C4]" />
                      ) : (
                        <GraduationCap className="h-4 w-4 text-[#FFF3C4]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#4A3300] dark:text-[#FFC107]">
                        Detected: {detectedIdentity.classificationLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {detectedIdentity.inferredName}
                        {detectedIdentity.inferredDepartment
                          ? ` · ${detectedIdentity.inferredDepartment}`
                          : ''}
                        {detectedIdentity.inferredSemester
                          ? ` · Sem ${detectedIdentity.inferredSemester}`
                          : ''}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    {detectedIdentity?.classification === 'club'
                      ? 'Club name'
                      : detectedIdentity?.classification === 'faculty'
                      ? 'Faculty name'
                      : 'Full name'}
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setNameEditedManually(true);
                      setFullName(e.target.value);
                    }}
                    placeholder="Enter your name"
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      Password
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-confirm"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      Confirm password
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className={inputClass}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] w-full rounded-full bg-[#FFC107] px-5 py-2.5 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] disabled:opacity-60"
                >
                  {submitting
                    ? 'Creating account...'
                    : mode === 'supabase'
                    ? 'Create account'
                    : 'Create sample account'}
                </button>
              </form>

              <p className="mt-6 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[#4A3300] hover:underline dark:text-[#FFC107]"
                >
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
