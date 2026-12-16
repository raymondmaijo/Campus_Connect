import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { DemoModeBanner, ErrorBanner } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';

export const LoginPage: React.FC = () => {
  const { mode, missingEnvVars, signIn, signInDemo } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your college email and password.');
      return;
    }

    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error || 'Unable to sign in.');
      return;
    }

    navigate('/dashboard');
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

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoModeBanner />
      <PublicHeader />

      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <h1 className="font-display text-2xl font-bold text-[#172554]">Sign in to Campus Connect</h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            {mode === 'supabase'
              ? 'Authenticate with your verified college email via Supabase Auth.'
              : 'Supabase credentials are not configured. Sign in with a Demo profile or local test account below.'}
          </p>

          {mode === 'demo' && missingEnvVars.length > 0 && (
            <div className="mt-4">
              <ErrorBanner
                message={`Missing server environment variable(s): ${missingEnvVars.join(', ')}. Demo Mode uses browser-local data only.`}
              />
            </div>
          )}

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#0F172A]">
                College Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@mec.ac.in"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#0F172A]">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {mode === 'demo' && (
            <div className="mt-8 border-t border-slate-200 pt-6">
              <p className="text-xs font-semibold text-[#172554]">
                Safe Demo Mode Access (Local Browser Workspace)
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Explore each role immediately without touching a remote database:
              </p>
              <div className="mt-3 grid gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDemoLogin('student')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-left text-sm transition-colors hover:border-[#2563EB]/40 hover:bg-blue-50/50"
                >
                  <span className="flex items-center gap-2.5">
                    <UserCheck className="h-4 w-4 text-[#2563EB]" />
                    <span>
                      <strong className="font-semibold text-[#0F172A]">Ananya Nair</strong>{' '}
                      <span className="text-xs text-[#64748B]">· CSE Sem 5 (Student)</span>
                    </span>
                  </span>
                  <span className="text-xs font-medium text-[#2563EB]">Enter</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoLogin('organizer')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-left text-sm transition-colors hover:border-[#172554]/40 hover:bg-slate-100"
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-[#172554]" />
                    <span>
                      <strong className="font-semibold text-[#0F172A]">Dr. Karthik Menon</strong>{' '}
                      <span className="text-xs text-[#64748B]">· Approved Organizer</span>
                    </span>
                  </span>
                  <span className="text-xs font-medium text-[#172554]">Enter</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoLogin('new-student')}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-left text-sm transition-colors hover:border-[#06B6D4]/50 hover:bg-cyan-50/40"
                >
                  <span className="flex items-center gap-2.5">
                    <UserPlus className="h-4 w-4 text-[#06B6D4]" />
                    <span>
                      <strong className="font-semibold text-[#0F172A]">Test Student Onboarding</strong>{' '}
                      <span className="text-xs text-[#64748B]">· New student setup flow</span>
                    </span>
                  </span>
                  <span className="text-xs font-medium text-[#06B6D4]">Start</span>
                </button>
              </div>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-[#64748B]">
            New to campus?{' '}
            <Link to="/register" className="font-semibold text-[#2563EB] hover:underline">
              Register with your college email
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};
