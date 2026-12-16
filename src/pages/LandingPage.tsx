import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Car,
  CheckCircle2,
  Compass,
  Megaphone,
  PackageSearch,
  ShoppingBag,
  Sparkles,
  Users,
} from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { DemoModeBanner, ErrorBanner } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';
import { formatDateTime } from '../utils/recommendations';

export const LandingPage: React.FC = () => {
  const { currentUser, events, notices, mode, missingEnvVars } = useApp();

  const featuredEvents = events.filter((e) => e.status === 'published').slice(0, 3);
  const featuredNotices = notices.slice(0, 2);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <DemoModeBanner />
      <PublicHeader />

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16">
          {mode === 'demo' && missingEnvVars.length > 0 && (
            <div className="mb-8">
              <ErrorBanner
                message={`Supabase environment variable(s) not configured (${missingEnvVars.join(', ')}). Running in explicitly labeled Demo Mode with local browser persistence.`}
              />
            </div>
          )}

          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-semibold tracking-tight text-[#2563EB]">
                Engineering Campus Platform <span aria-hidden="true">·</span> One Campus. Everything Connected.
              </p>
              <h1
                className="mt-3 font-display font-bold tracking-tight text-[#172554]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', lineHeight: 1.08, textWrap: 'balance' }}
              >
                Every campus workshop, notice, and student resource in one place.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#64748B] sm:text-lg">
                Replace scattered WhatsApp forwards and notice-board photos. Campus Connect matches
                engineering students with technical workshops, hackathons, verified official
                notices, lost item recovery, peer marketplace listings, and safe travel companions.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                >
                  {currentUser ? 'Go to Student Dashboard' : 'Join with College Email'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {!currentUser && (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#172554] transition-colors hover:bg-slate-50 whitespace-nowrap"
                  >
                    Sign In or Try Demo
                  </Link>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Compass className="h-5 w-5 text-[#2563EB]" />
                    <span className="font-display text-sm font-semibold text-[#172554]">
                      Live Campus Pulse
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#64748B] tabular-nums">
                    {featuredEvents.length} upcoming
                  </span>
                </div>

                <div className="mt-4 divide-y divide-slate-100">
                  {featuredEvents.map((evt) => (
                    <div key={evt.id} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-xs font-medium text-[#2563EB]">
                        {evt.eventType} <span aria-hidden="true">·</span> {evt.domains[0]}
                      </p>
                      <h2 className="mt-1 font-display text-sm font-semibold text-[#0F172A]">
                        {evt.title}
                      </h2>
                      <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                        {formatDateTime(evt.startAt)} <span aria-hidden="true">·</span> {evt.venue}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-[#64748B]">
                Personalized matching uses your selected department, semester, and technical domains.
              </div>
            </div>
          </div>

          {/* 4-column Key Platform Strip */}
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="font-mono text-2xl font-bold text-[#172554] tabular-nums">12</p>
              <p className="mt-1 text-sm font-medium text-[#0F172A]">Engineering Domains</p>
              <p className="mt-0.5 text-xs text-[#64748B]">AI/ML, Robotics, Cybersecurity & more</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="font-mono text-2xl font-bold text-[#172554] tabular-nums">100%</p>
              <p className="mt-1 text-sm font-medium text-[#0F172A]">Verified Official Notices</p>
              <p className="mt-0.5 text-xs text-[#64748B]">Role-gated publishing for organizers</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="font-mono text-2xl font-bold text-[#172554] tabular-nums">3-Way</p>
              <p className="mt-1 text-sm font-medium text-[#0F172A]">Student Marketplace</p>
              <p className="mt-0.5 text-xs text-[#64748B]">Sell, Exchange, or Give Free locally</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="font-mono text-2xl font-bold text-[#172554] tabular-nums">Private</p>
              <p className="mt-1 text-sm font-medium text-[#0F172A]">Travel & Lost Recovery</p>
              <p className="mt-0.5 text-xs text-[#64748B]">Contacts stay masked until accepted</p>
            </div>
          </div>
        </section>

        {/* Events & Smart Matching Section */}
        <section id="events-module" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#2563EB]">01. Smart Opportunity Discovery</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#172554] sm:text-3xl">
                Never miss a workshop, hackathon, or placement seminar.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base">
                Events are ranked for your profile using domain interests, department eligibility,
                and semester rules—with clear explanations showing why each opportunity fits.
              </p>
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-6 lg:col-span-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                  <Sparkles className="h-4 w-4 text-[#06B6D4]" />
                  Personalized Ranking & Transparency
                </div>
                <p className="mt-2 text-sm text-[#64748B]">
                  Students interested in Artificial Intelligence and Data Science see matching
                  workshops and datathons prioritized automatically, while keeping full access to
                  browse all campus events across every department.
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-[#F8FAFC] p-4">
                    <p className="text-xs font-semibold text-[#0F172A]">For Students</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                      Search, filter by domain/category/eligibility, bookmark deadlines, and register in one click.
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F8FAFC] p-4">
                    <p className="text-xs font-semibold text-[#0F172A]">For Approved Organizers</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                      Publish events with banners, target semesters, capacity limits, and live attendance rosters.
                    </p>
                  </div>
                </div>
              </div>

              <div id="notices-module" className="rounded-xl border border-slate-200 p-6">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#172554]">
                  <Megaphone className="h-4 w-4 text-[#2563EB]" />
                  Verified Notice Board
                </div>
                <div className="mt-4 space-y-4">
                  {featuredNotices.map((notice) => (
                    <div key={notice.id} className="border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
                      <p className="text-xs font-semibold text-[#2563EB]">
                        {notice.authorRoleLabel}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[#0F172A]">{notice.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-[#64748B]">{notice.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Campus Utilities Bento */}
        <section id="campus-utilities" className="border-t border-slate-200 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#2563EB]">02. Everyday Campus Modules</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#172554] sm:text-3xl">
                Built around real student coordination workflows.
              </h2>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <PackageSearch className="h-5 w-5 text-[#2563EB]" />
                <h3 className="mt-4 font-display text-lg font-semibold text-[#0F172A]">
                  Lost & Found Matching
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  File lost or found reports with campus locations and photos. Automatic matching
                  links potential pairs while protecting contact details via in-app relay.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <ShoppingBag className="h-5 w-5 text-[#2563EB]" />
                <h3 className="mt-4 font-display text-lg font-semibold text-[#0F172A]">
                  Student Marketplace
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  Pass along textbooks, calculators, lab coats, and microcontroller kits via Sell,
                  Exchange, or Free listings directly within your college community.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <Car className="h-5 w-5 text-[#2563EB]" />
                <h3 className="mt-4 font-display text-lg font-semibold text-[#0F172A]">
                  Travel Buddy Coordination
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                  Coordinate safe trips to railway stations, airports, or hometowns. Contact
                  information remains hidden until a companion join request is accepted.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Community & Teammate Finder */}
        <section id="community-module" className="border-t border-slate-200 bg-white py-16">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-semibold text-[#2563EB]">03. Student Networking</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#172554]">
                Find hackathon teammates across departments.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base">
                Search peers by technical domain, programming skills, and past projects. Send
                connection requests and join domain-focused student circles.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[#0F172A]">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                  Department & semester profiles with project showcases
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                  Interest-based communities for AI, Robotics, Security, and Design
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#172554] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-950"
              >
                <Users className="h-4 w-4" />
                Create Student Account
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#172554] hover:bg-slate-50"
              >
                <CalendarDays className="h-4 w-4" />
                Explore Demo Workspace
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#F8FAFC] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-[#172554]">Campus Connect — One Campus. Everything Connected.</p>
          <p>Engineering Campus Networking & Opportunity Platform</p>
        </div>
      </footer>
    </div>
  );
};
