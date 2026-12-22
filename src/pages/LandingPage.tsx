import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  Car,
  Compass,
  Megaphone,
  PackageSearch,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { PublicHeader } from '../components/layout/PublicHeader';
import { DemoModeBanner, ErrorBanner } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';
import { formatDateTime } from '../utils/recommendations';

export const LandingPage: React.FC = () => {
  const { currentUser, events, notices, mode, missingEnvVars, isPasswordRecovery } = useApp();

  if (isPasswordRecovery) {
    return <Navigate to="/reset-password" replace />;
  }

  const featuredEvents = events.filter((e) => e.status === 'published').slice(0, 3);
  const featuredNotices = notices.slice(0, 2);

  return (
    <div className="min-h-screen bg-[#FFFBF0] text-[#1F1A0F] dark:bg-[#1B160C] dark:text-[#FAF3E0]">
      <DemoModeBanner />
      <PublicHeader />

      <main>
        <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16">
          {mode === 'demo' && missingEnvVars.length > 0 && (
            <div className="mb-8">
              <ErrorBanner
                message={`Supabase environment variable(s) not configured (${missingEnvVars.join(', ')}). Running in Sample mode with local browser storage.`}
              />
            </div>
          )}

          <div className="grid items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                Rajagiri Campus Platform · One Campus. Everything Connected.
              </p>
              <h1
                className="mt-3 font-bold tracking-tight text-[#4A3300] dark:text-[#FAF3E0]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.75rem)', lineHeight: 1.08, textWrap: 'balance' }}
              >
                Every campus workshop, notice, and student resource in one place.
              </h1>
              <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-[#6F6A5C] sm:text-lg dark:text-[#B6A98D]">
                Replace scattered forwards and notice-board photos. Campus Connect brings Rajagiri
                students (@rajagiri.edu.in) and faculty &amp; event clubs (@rajagiritech.edu.in)
                together for workshops, hackathons, official notices, lost items, and shared rides.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={currentUser ? '/dashboard' : '/register'}
                  className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-full bg-[#FFC107] px-7 py-3 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00]"
                >
                  {currentUser ? 'Go to Home' : 'Join with college email'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {!currentUser && (
                  <Link
                    to="/login"
                    className="inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-full border border-[#F0E8D0] bg-white px-6 py-3 text-[15px] font-semibold text-[#4A3300] transition-colors hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[#F0E8D0] bg-white p-6 lg:col-span-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
              <div>
                <div className="flex items-center justify-between border-b border-[#F0E8D0] pb-4 dark:border-[#3A2F1C]">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                      <Compass className="h-5 w-5" />
                    </div>
                    <span className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                      Happening on campus
                    </span>
                  </div>
                  <span className="rounded-full bg-[#FFC107] px-2.5 py-0.5 text-xs font-bold text-[#3B2A00] tabular-nums">
                    {featuredEvents.length}
                  </span>
                </div>

                <div className="mt-4 divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
                  {featuredEvents.map((evt) => (
                    <div key={evt.id} className="py-3.5 first:pt-0 last:pb-0">
                      <p className="text-xs font-medium text-[#4A3300] dark:text-[#FFC107]">
                        {evt.eventType} · {evt.domains[0]}
                      </p>
                      <h2 className="mt-1 text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {evt.title}
                      </h2>
                      <p className="mt-1 text-sm text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                        {formatDateTime(evt.startAt)} · {evt.venue}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 border-t border-[#F0E8D0] pt-4 text-sm text-[#6F6A5C] dark:border-[#3A2F1C] dark:text-[#B6A98D]">
                Events are ranked using your branch, semester, and tech topics.
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
              <p className="text-3xl font-bold text-[#4A3300] tabular-nums dark:text-[#FFC107]">9</p>
              <p className="mt-1 text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                Engineering branches
              </p>
              <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                AE, AD, CE, CU, CS, EE, EC, IT &amp; ME
              </p>
            </div>
            <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
              <p className="text-3xl font-bold text-[#4A3300] tabular-nums dark:text-[#FFC107]">
                100%
              </p>
              <p className="mt-1 text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                Verified notices
              </p>
              <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                Posted by approved faculty and clubs
              </p>
            </div>
            <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
              <p className="text-3xl font-bold text-[#4A3300] dark:text-[#FFC107]">Local</p>
              <p className="mt-1 text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                Marketplace
              </p>
              <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                Sell or give away items on campus
              </p>
            </div>
            <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 dark:border-[#3A2F1C] dark:bg-[#261F12]">
              <p className="text-3xl font-bold text-[#4A3300] dark:text-[#FFC107]">Private</p>
              <p className="mt-1 text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                Travel rides
              </p>
              <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                Contact shown after approval
              </p>
            </div>
          </div>
        </section>

        <section
          id="events-module"
          className="border-t border-[#F0E8D0] bg-white py-16 dark:border-[#3A2F1C] dark:bg-[#261F12]"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                Events and Notices
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#4A3300] sm:text-3xl dark:text-[#FAF3E0]">
                Never miss a workshop, hackathon, or placement talk.
              </h2>
              <p className="mt-3 text-[16px] leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
                Events are ranked for your profile using your topics, branch, and semester, with
                short notes showing why each one matches.
              </p>
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0]/60 p-6 lg:col-span-2 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
                <div className="flex items-center gap-2 text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                  <Sparkles className="h-5 w-5 text-[#4A3300]" />
                  Picked for you
                </div>
                <p className="mt-2 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                  Pick your topics once, and matching workshops and hackathons move to the top
                  while keeping every campus event one tap away.
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-white p-4 dark:bg-[#261F12]">
                    <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                      For students
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
                      Search, filter, save deadlines, and tap Register in one place.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 dark:bg-[#261F12]">
                    <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                      For organizers
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
                      Post events with posters, target semesters, and track Register taps.
                    </p>
                  </div>
                </div>
              </div>

              <div
                id="notices-module"
                className="rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0]/60 p-6 dark:border-[#3A2F1C] dark:bg-[#1B160C]"
              >
                <div className="flex items-center gap-2 text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                  <Megaphone className="h-5 w-5 text-[#4A3300]" />
                  Notices
                </div>
                <div className="mt-4 space-y-4">
                  {featuredNotices.map((notice) => (
                    <div
                      key={notice.id}
                      className="border-t border-[#F0E8D0] pt-3 first:border-t-0 first:pt-0 dark:border-[#3A2F1C]"
                    >
                      <p
                        className={`text-xs font-medium capitalize ${
                          notice.category === 'urgent'
                            ? 'text-[#EA0038]'
                            : 'text-[#4A3300] dark:text-[#FFC107]'
                        }`}
                      >
                        {notice.category}
                      </p>
                      <p className="mt-1 text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {notice.title}
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                        {notice.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="campus-utilities" className="border-t border-[#F0E8D0] py-16 dark:border-[#3A2F1C]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]">
                Everyday campus tools
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#4A3300] sm:text-3xl dark:text-[#FAF3E0]">
                Built for daily campus life.
              </h2>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-2xl border border-[#F0E8D0] bg-white p-6 dark:border-[#3A2F1C] dark:bg-[#261F12]">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                  <PackageSearch className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Lost and Found
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
                  Report lost or found items with photos and places, and get a note when someone
                  taps I found this.
                </p>
              </div>

              <div className="rounded-2xl border border-[#F0E8D0] bg-white p-6 dark:border-[#3A2F1C] dark:bg-[#261F12]">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Marketplace
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
                  Sell or give away textbooks, calculators, lab coats, and hardware kits with other
                  students on campus.
                </p>
              </div>

              <div className="rounded-2xl border border-[#F0E8D0] bg-white p-6 dark:border-[#3A2F1C] dark:bg-[#261F12]">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                  <Car className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Travel Buddy
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#6F6A5C] dark:text-[#B6A98D]">
                  Find people to share a ride with to railway stations, airports, or hometowns.
                  Contact is shown after approval.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#F0E8D0] bg-white py-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-[#6F6A5C] sm:flex-row sm:px-6 lg:px-8 dark:text-[#B6A98D]">
          <p className="font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
            Campus Connect — One Campus. Everything Connected.
          </p>
          <p>Rajagiri Campus Platform</p>
        </div>
      </footer>
    </div>
  );
};
