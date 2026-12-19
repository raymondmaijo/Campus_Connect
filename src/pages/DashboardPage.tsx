import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarPlus,
  Car,
  Megaphone,
  PackageSearch,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UserCircle,
} from 'lucide-react';
import { EventCard } from '../components/cards/EventCard';
import { NoticeCard } from '../components/cards/NoticeCard';
import { EmptyState, LoadingSkeleton } from '../components/ui/StateViews';
import { getOrganizerTypeLabel } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { rankEventsForStudent } from '../utils/recommendations';

export const DashboardPage: React.FC = () => {
  const {
    loading,
    currentUser,
    isOrganizer,
    isFaculty,
    events,
    notices,
    bookmarks,
    marketplaceListings,
    lostFoundReports,
    travelRequests,
    notifications,
    toggleEventBookmark,
    recordEventLinkClick,
  } = useApp();

  if (loading) {
    return <LoadingSkeleton rows={4} />;
  }

  const publishedEvents = events.filter((e) => e.status === 'published');
  const rankedEvents = rankEventsForStudent(publishedEvents, currentUser);
  const recommendedEvents = rankedEvents.filter((r) => r.isRecommended).slice(0, 3);
  const topEventsToShow =
    recommendedEvents.length > 0 ? recommendedEvents : rankedEvents.slice(0, 3);

  const workshopsAndComps = rankedEvents
    .filter(
      (r) =>
        r.event.eventType === 'Workshops' ||
        r.event.eventType === 'Hackathons' ||
        r.event.eventType === 'Competitions'
    )
    .slice(0, 3);

  const relevantNotices = notices
    .filter(
      (n) =>
        n.isPinned ||
        n.category === 'urgent' ||
        n.targetDepartments.length === 0 ||
        (currentUser?.department && n.targetDepartments.includes(currentUser.department))
    )
    .slice(0, 3);

  const recentMarketplace = marketplaceListings
    .filter((l) => l.status === 'available')
    .slice(0, 3);

  const activeLostFound = lostFoundReports
    .filter((r) => r.status === 'active')
    .slice(0, 3);

  const openTrips = travelRequests.filter((t) => t.status === 'open').slice(0, 3);
  const visibleNotifications = isFaculty
    ? notifications.filter((n) => n.category !== 'lost_found' && n.category !== 'marketplace')
    : notifications;
  const unreadNotifications = visibleNotifications.filter((n) => !n.isRead);

  return (
    <div className="space-y-8">
      {/* Welcome & Quick Actions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="text-xs font-semibold text-[#2563EB]">
              {currentUser?.department || 'Engineering Campus'} <span aria-hidden="true">·</span>{' '}
              {isOrganizer
                ? getOrganizerTypeLabel(currentUser?.organizerType)
                : `Semester ${currentUser?.semester ?? 1}`}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#172554]">
              Welcome back, {currentUser?.fullName?.split(' ')[0] || 'Student'}
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Prioritized for:{' '}
              {currentUser?.technicalDomains.length
                ? currentUser.technicalDomains.join(', ')
                : 'All technical domains'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/events"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Discover Events
            </Link>
            {!isFaculty && (
              <>
                <Link
                  to="/lost-found/new"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
                >
                  <PackageSearch className="h-3.5 w-3.5 text-[#2563EB]" />
                  Report Lost/Found
                </Link>
                <Link
                  to="/marketplace/new"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-[#2563EB]" />
                  Sell / Share Item
                </Link>
              </>
            )}
            <Link
              to="/travel/new"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 whitespace-nowrap"
            >
              <Car className="h-3.5 w-3.5 text-[#2563EB]" />
              Post Travel Plan
            </Link>
            {isOrganizer && (
              <>
                <Link
                  to="/organizer"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#172554]/20 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-100 whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Organizer Dashboard
                </Link>
                <Link
                  to="/organizer/events/new"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-950 whitespace-nowrap"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Create Event
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-xs font-medium text-[#64748B]">
          <Link to="/notices" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
            <Megaphone className="h-3.5 w-3.5 text-[#2563EB]" />
            Notice Board ({notices.length})
          </Link>
          {!isFaculty && (
            <>
              <Link to="/lost-found" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
                <PackageSearch className="h-3.5 w-3.5 text-[#2563EB]" />
                Lost &amp; Found ({activeLostFound.length})
              </Link>
              <Link to="/marketplace" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
                <ShoppingBag className="h-3.5 w-3.5 text-[#2563EB]" />
                Marketplace ({recentMarketplace.length})
              </Link>
            </>
          )}
          <Link to="/travel" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
            <Car className="h-3.5 w-3.5 text-[#2563EB]" />
            Travel Buddy ({openTrips.length})
          </Link>
          <Link to="/profile" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
            <UserCircle className="h-3.5 w-3.5 text-[#2563EB]" />
            {isOrganizer ? 'Organizer Profile' : 'Student Profile'}
          </Link>
          <Link to="/onboarding" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
            <Sparkles className="h-3.5 w-3.5 text-[#06B6D4]" />
            Update Onboarding
          </Link>
          <Link to="/notifications" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
            <Bell className="h-3.5 w-3.5 text-[#2563EB]" />
            Notifications ({unreadNotifications.length})
          </Link>
          <Link to="/settings" className="inline-flex items-center gap-1.5 hover:text-[#2563EB]">
            <Settings className="h-3.5 w-3.5 text-[#2563EB]" />
            Settings
          </Link>
        </div>
      </section>

      {/* Recommended Upcoming Events */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#172554]">
              Recommended Events for You
            </h2>
            <p className="text-xs text-[#64748B]">
              Ranked by your technical domains, department, and semester eligibility
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1 text-sm font-medium text-[#2563EB] hover:underline whitespace-nowrap"
          >
            Browse all events <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {topEventsToShow.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-5 w-5" />}
            title="No published events yet"
            description="Check back soon or browse the organizer console if you manage club events."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {topEventsToShow.map((rec) => (
              <EventCard
                key={rec.event.id}
                recommendation={rec}
                isBookmarked={bookmarks.some(
                  (b) => b.eventId === rec.event.id && b.studentId === currentUser?.id
                )}
                showRegistrationLink={!isFaculty}
                onToggleBookmark={(id) => void toggleEventBookmark(id)}
                onRegistrationLinkClick={(id) => void recordEventLinkClick(id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Important Announcements + Notification Center Preview */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#2563EB]" />
              <h2 className="font-display text-lg font-bold text-[#172554]">
                Important Campus Announcements
              </h2>
            </div>
            <Link to="/notices" className="text-sm font-medium text-[#2563EB] hover:underline">
              All Notices
            </Link>
          </div>
          <div className="space-y-3">
            {relevantNotices.map((notice) => (
              <NoticeCard key={notice.id} notice={notice} />
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Notification Center Widget */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#2563EB]" />
                <h2 className="font-display text-base font-bold text-[#172554]">
                  Notification Center
                </h2>
              </div>
              <Link
                to="/notifications"
                className="text-xs font-medium text-[#2563EB] hover:underline"
              >
                View all ({unreadNotifications.length} unread)
              </Link>
            </div>
            {visibleNotifications.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#64748B]">You are all caught up.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleNotifications.slice(0, 4).map((notif) => (
                  <Link
                    key={notif.id}
                    to={notif.linkPath}
                    className="block py-3 hover:bg-slate-50/60"
                  >
                    <p className="text-sm font-medium text-[#0F172A]">{notif.title}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#64748B]">{notif.body}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Workshops & Competitions Quick List */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-[#172554]">
              Recommended Workshops & Competitions
            </h2>
            <div className="mt-3 divide-y divide-slate-100">
              {workshopsAndComps.map((rec) => (
                <Link
                  key={rec.event.id}
                  to={`/events/${rec.event.id}`}
                  className="block py-3 hover:text-[#2563EB]"
                >
                  <p className="text-xs text-[#2563EB]">{rec.event.eventType}</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">{rec.event.title}</p>
                  <p className="mt-0.5 text-xs text-[#64748B]">{rec.summaryReason}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Marketplace, Lost & Found, Travel Buddy Snapshot */}
      <section className={`grid gap-6 ${isFaculty ? '' : 'lg:grid-cols-3'}`}>
        {!isFaculty && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-[#172554]">
                  Recent Marketplace
                </h2>
                <Link to="/marketplace" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Browse
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {recentMarketplace.map((item) => (
                  <Link
                    key={item.id}
                    to={`/marketplace/${item.id}`}
                    className="block py-3 hover:bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-[#0F172A]">{item.title}</span>
                      <span className="font-mono text-xs font-semibold text-[#172554] tabular-nums shrink-0">
                        {item.listingType === 'free' ? 'Free' : `₹${item.price}`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {item.category} <span aria-hidden="true">·</span> {item.sellerName}
                    </p>
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display text-base font-bold text-[#172554]">
                  Recent Lost & Found
                </h2>
                <Link to="/lost-found" className="text-xs font-medium text-[#2563EB] hover:underline">
                  View All
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {activeLostFound.map((rep) => (
                  <Link key={rep.id} to="/lost-found" className="block py-3 hover:bg-slate-50/50">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-[#0F172A]">{rep.itemName}</span>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          rep.reportType === 'lost' ? 'text-[#DC2626]' : 'text-[#16A34A]'
                        }`}
                      >
                        {rep.reportType === 'lost' ? 'Lost' : 'Found'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#64748B]">{rep.location}</p>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-bold text-[#172554]">
              Relevant Travel Requests
            </h2>
            <Link to="/travel" className="text-xs font-medium text-[#2563EB] hover:underline">
              Coordinate
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {openTrips.map((trip) => (
              <Link key={trip.id} to="/travel" className="block py-3 hover:bg-slate-50/50">
                <p className="truncate text-sm font-medium text-[#0F172A]">
                  {trip.startingLocation} → {trip.destination}
                </p>
                <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                  {trip.travelDate} <span aria-hidden="true">·</span> {trip.approximateTime}{' '}
                  <span aria-hidden="true">·</span> {trip.availableSeats} seats left
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
