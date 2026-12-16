import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Mail } from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { DemoModeBanner, ErrorBanner } from '../components/ui/StateViews';
import { COLLEGE_EMAIL_DOMAINS } from '../constants/campus';
import { useApp } from '../context/AppContext';

export const RegisterPage: React.FC = () => {
  const { mode, signUp } = useApp();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(null);

  const isCollegeEmail = (value: string) =>
    COLLEGE_EMAIL_DOMAINS.some((domain) => value.trim().toLowerCase().endsWith(domain));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.includes('@') || !isCollegeEmail(email)) {
      setError(
        `Please register using a valid college email address (${COLLEGE_EMAIL_DOMAINS.join(', ')}).`
      );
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
    const res = await signUp({ email, password, fullName });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }

    if (res.data?.needsEmailVerification) {
      setVerificationPendingEmail(email.trim());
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
                Verify your college email
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                We sent a Supabase verification link to{' '}
                <strong className="text-[#0F172A]">{verificationPendingEmail}</strong>. Open the
                link in your inbox, then sign in to complete your student profile onboarding.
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
                Student Registration
              </h1>
              <p className="mt-1.5 text-sm text-[#64748B]">
                Create your Campus Connect student account using your official college email.
                Organizer privileges are granted separately by an administrator.
              </p>

              {error && (
                <div className="mt-4">
                  <ErrorBanner message={error} onDismiss={() => setError(null)} />
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="reg-name" className="block text-sm font-medium text-[#0F172A]">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Arjun Krishnan"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-sm font-medium text-[#0F172A]">
                    College Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@mec.ac.in"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                  />
                  <p className="mt-1 text-xs text-[#64748B]">
                    Accepted domains: {COLLEGE_EMAIL_DOMAINS.join(', ')}
                  </p>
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
                    : 'Create Demo Student Account'}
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
