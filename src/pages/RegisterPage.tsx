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
    () => (email.includes('@') ? inferIdentityFromRajagiriEmail(email, nameEditedManually ? fullName : undefined) : null),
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
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoModeBanner />
      <PublicHeader />

      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          {verificationPendingEmail ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                <Mail className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-display text-2xl font-bold text-[#172554]">
                Verify your Rajagiri email
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                We sent a verification link to{' '}
                <strong className="text-[#0F172A]">{verificationPendingEmail}</strong>. Open the
                link in your inbox, then sign in to complete your profile onboarding.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                Continue to Sign In
              </Link>
            </div>
          ) : (
            <>
              <h1 className="font-display text-2xl font-bold text-[#172554]">
                Register with Rajagiri Email
              </h1>
              <p className="mt-1.5 text-sm text-[#64748B]">
                Enter your official Rajagiri email ID. Campus Connect automatically detects whether
                you are a student, faculty member, or event club and fills in your initial details.
              </p>

              {error && (
                <div className="mt-4">
                  <ErrorBanner message={error} onDismiss={() => setError(null)} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="reg-email" className="block text-sm font-medium text-[#0F172A]">
                    Rajagiri Email ID
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    placeholder={`student@${STUDENT_EMAIL_DOMAIN} or club@${FACULTY_CLUB_EMAIL_DOMAIN}`}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                  <p className="mt-1 text-xs text-[#64748B]">
                    Students: <span className="font-mono">@{STUDENT_EMAIL_DOMAIN}</span> · Faculty
                    &amp; Event Clubs: <span className="font-mono">@{FACULTY_CLUB_EMAIL_DOMAIN}</span>
                  </p>
                </div>

                {detectedIdentity?.valid && (
                  <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#172554] text-white">
                      {detectedIdentity.classification === 'club' ? (
                        <Building2 className="h-4 w-4 text-[#06B6D4]" />
                      ) : detectedIdentity.classification === 'faculty' ? (
                        <ShieldCheck className="h-4 w-4 text-[#06B6D4]" />
                      ) : (
                        <GraduationCap className="h-4 w-4 text-[#06B6D4]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#172554]">
                        Auto-Detected: {detectedIdentity.classificationLabel}
                      </p>
                      <p className="mt-0.5 text-[#64748B]">
                        Name: <strong className="text-[#0F172A]">{detectedIdentity.inferredName}</strong>
                        {detectedIdentity.inferredDepartment
                          ? ` · Dept: ${detectedIdentity.inferredDepartment}`
                          : ''}
                        {detectedIdentity.inferredSemester
                          ? ` · Est. Sem ${detectedIdentity.inferredSemester}`
                          : ''}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="reg-name" className="block text-sm font-medium text-[#0F172A]">
                    {detectedIdentity?.classification === 'club'
                      ? 'Event Club / Society Name'
                      : detectedIdentity?.classification === 'faculty'
                      ? 'Faculty Name'
                      : 'Full Name'}
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setNameEditedManually(true);
                      setFullName(e.target.value);
                    }}
                    placeholder="Auto-filled from email or enter your name"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-sm font-medium text-[#0F172A]"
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
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-confirm"
                      className="block text-sm font-medium text-[#0F172A]"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting
                    ? 'Creating account...'
                    : mode === 'supabase'
                    ? 'Register & Send Verification Email'
                    : 'Create Demo Account'}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-[#64748B]">
                Already registered?{' '}
                <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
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
