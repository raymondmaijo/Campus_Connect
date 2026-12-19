import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CalendarPlus,
  Car,
  Megaphone,
  PackageSearch,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { EmptyState, LoadingSkeleton } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';
import {
  formatDateTime,
  formatTripSchedule,
  rankEventsForStudent,
} from '../utils/recommendations';

export const DashboardPage: React.FC = () => {
  const {
    loading,
    currentUser,
    isOrganizer,
    isFaculty,
    events,
    notices,
    marketplaceListings,
    lostFoundReports,
    travelRequests,
    notifications,
  } = useApp();

  if (loading) {
    return <LoadingSkeleton rows={4} />;
  }

  const publishedEvents = events.filter((e) => e.status === 'published');
  const rankedEvents = rankEventsForStudent(publishedEvents, currentUser);
  const recommendedEvents = rankedEvents.filter((r) => r.isRecommended).slice(0, 4);
  const topEventsToShow =
    recommendedEvents.length > 0 ? recommendedEvents : rankedEvents.slice(0, 4);

  const relevantNotices = notices
    .filter(
      (n) =>
        n.category === 'urgent' ||
        n.targetDepartments.length === 0 ||
        (currentUser?.department && n.targetDepartments.includes(currentUser.department))
    )
    .slice(0, 4);

  const recentMarketplace = marketplaceListings
    .filter((l) => l.status === 'available')
    .slice(0, 4);

  const activeLostFound = lostFoundReports
    .filter((r) => r.status === 'active')
    .slice(0, 4);

  const openTrips = travelRequests.filter((t) => t.status === 'open').slice(0, 4);
  const visibleNotifications = isFaculty
    ? notifications.filter((n) => n.category !== 'lost_found' && n.category !== 'marketplace')
    : notifications;
  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;

  const firstName = currentUser?.fullName?.split(' ')[0] || 'Student';

  const shortcuts = [
    {
      to: '/events',
      label: 'Events',
      icon: CalendarDays,
      color: 'bg-[#FFC107] text-[#3B2A00]',
    },
    ...(!isFaculty
      ? [
          {
            to: '/lost-found/new',
            label: 'Report item',
            icon: PackageSearch,
            color: 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]',
          },
          {
            to: '/marketplace/new',
            label: 'Sell',
            icon: ShoppingBag,
            color: 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]',
          },
        ]
      : []),
    {
      to: '/travel/new',
      label: 'Post trip',
      icon: Car,
      color: 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]',
    },
  ];

  const SectionHeader: React.FC<{ title: string; to: string; badge?: number }> = ({
    title,
    to,
    badge,
  }) => (
    <div className="flex items-center justify-between border-b border-[#F0E8D0] px-4 py-3.5 dark:border-[#3A2F1C]">
      <div className="flex items-center gap-2">
        <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">{title}</h2>
        {typeof badge === 'number' && badge > 0 && (
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FFC107] px-1.5 text-xs font-bold text-[#3B2A00] tabular-nums">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </div>
      <Link
        to={to}
        className="text-sm font-medium text-[#4A3300] hover:underline dark:text-[#FFC107]"
      >
        See all
      </Link>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Welcome & 4 Big Round Icon Shortcuts */}
      <section className="rounded-2xl bg-white p-5 shadow-xs dark:bg-[#261F12]">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
              Hi, {firstName}
            </h1>
            {currentUser?.technicalDomains.length ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">Prioritized for</span>
                {currentUser.technicalDomains.slice(0, 4).map((domain) => (
                  <span
                    key={domain}
                    className="rounded-full bg-[#FFF3C4] px-2.5 py-0.5 text-xs font-medium text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FAF3E0]"
                  >
                    {domain}
                  </span>
                ))}
                {currentUser.technicalDomains.length > 4 && (
                  <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 text-xs font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                    +{currentUser.technicalDomains.length - 4}
                  </span>
                )}
              </div>
            ) : (
              <p className="mt-1 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                Prioritized for your campus interests
              </p>
            )}
          </div>

          {isOrganizer && (
            <div className="flex items-center gap-2">
              <Link
                to="/organizer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#F0E8D0] px-4 py-1.5 text-sm font-medium text-[#4A3300] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FFC107]"
              >
                <ShieldCheck className="h-4 w-4" />
                Organizer
              </Link>
              <Link
                to="/organizer/events/new"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#4A3300] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#3B2A00] dark:bg-[#FFC107] dark:text-[#3B2A00]"
              >
                <CalendarPlus className="h-4 w-4" />
                Create Event
              </Link>
            </div>
          )}
        </div>

        {/* 4 Big Round Icon Shortcuts */}
        <div className="mt-6 grid grid-cols-4 gap-3 sm:max-w-lg">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group flex flex-col items-center gap-2 text-center"
              >
                <span
                  className={`flex h-16 w-16 items-center justify-center rounded-full shadow-xs transition-transform group-hover:scale-105 ${item.color}`}
                >
                  <Icon className="h-7 w-7" />
                </span>
                <span className="text-sm font-medium leading-tight text-[#1F1A0F] dark:text-[#FAF3E0]">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Main Simple Lists Grid */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Events for you */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-xs dark:bg-[#261F12]">
          <SectionHeader title="Events for you" to="/events" />
          {topEventsToShow.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<CalendarDays className="h-6 w-6" />}
                title="No events yet"
                description="New campus events will appear here."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
              {topEventsToShow.map((rec) => (
                <Link
                  key={rec.event.id}
                  to={`/events/${rec.event.id}`}
                  className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#FFFBF0]/70 dark:hover:bg-[#3A2F1C]/60"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#4A3300] text-white dark:bg-[#FFC107] dark:text-[#3B2A00]">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
                      {rec.event.title}
                    </p>
                    <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
                      {rec.isRecommended ? rec.summaryReason : rec.event.venue}
                    </p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-xs text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                    {formatDateTime(rec.event.startAt)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Notices */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-xs dark:bg-[#261F12]">
          <SectionHeader title="Notices" to="/notices" />
          {relevantNotices.length === 0 ? (
            <p className="px-4 py-8 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
              No notices yet.
            </p>
          ) : (
            <div className="divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
              {relevantNotices.map((notice) => {
                const isUrgent = notice.category === 'urgent';
                return (
                  <Link
                    key={notice.id}
                    to="/notices"
                    className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#FFFBF0]/70 dark:hover:bg-[#3A2F1C]/60"
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                        isUrgent
                          ? 'bg-[#EA0038]/12 text-[#EA0038]'
                          : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                      }`}
                    >
                      <Megaphone className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {notice.title}
                      </p>
                      <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
                        {notice.content}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="whitespace-nowrap text-xs text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                        {formatDateTime(notice.createdAt)}
                      </span>
                      {isUrgent && (
                        <span className="rounded-full bg-[#EA0038]/10 px-2 py-0.5 text-[11px] font-semibold text-[#EA0038]">
                          Urgent
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Alerts */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-xs dark:bg-[#261F12]">
          <SectionHeader title="Alerts" to="/notifications" badge={unreadCount} />
          {visibleNotifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
              No notifications yet.
            </p>
          ) : (
            <div className="divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
              {visibleNotifications.slice(0, 4).map((notif) => (
                <Link
                  key={notif.id}
                  to={notif.linkPath}
                  className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#FFFBF0]/70 dark:hover:bg-[#3A2F1C]/60"
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                      notif.isRead
                        ? 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
                        : 'bg-[#FFC107] text-[#3B2A00]'
                    }`}
                  >
                    <Bell className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                      {notif.title}
                    </p>
                    <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
                      {notif.body}
                    </p>
                  </div>
                  {!notif.isRead && (
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#FFC107]" aria-label="Unread" />
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Travel */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-xs dark:bg-[#261F12]">
          <SectionHeader title="Travel" to="/travel" />
          {openTrips.length === 0 ? (
            <p className="px-4 py-8 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
              No open trips yet.
            </p>
          ) : (
            <div className="divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
              {openTrips.map((trip) => (
                <Link
                  key={trip.id}
                  to="/travel"
                  className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#FFFBF0]/70 dark:hover:bg-[#3A2F1C]/60"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                    <Car className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
                      {trip.startingLocation} to {trip.destination}
                    </p>
                    <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
                      {formatTripSchedule(trip.travelDate, trip.approximateTime)} · {trip.availableSeats}{' '}
                      {trip.availableSeats === 1 ? 'seat' : 'seats'} left
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Market */}
        {!isFaculty && (
          <section className="overflow-hidden rounded-2xl bg-white shadow-xs dark:bg-[#261F12]">
            <SectionHeader title="Market" to="/marketplace" />
            {recentMarketplace.length === 0 ? (
              <p className="px-4 py-8 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                No items listed yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
                {recentMarketplace.map((item) => (
                  <Link
                    key={item.id}
                    to={`/marketplace/${item.id}`}
                    className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#FFFBF0]/70 dark:hover:bg-[#3A2F1C]/60"
                  >
                    {item.imageUrls[0] ? (
                      <img
                        src={item.imageUrls[0]}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 shrink-0 rounded-xl object-cover bg-[#FFFBF0]"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFFBF0] text-[#4A3300] dark:bg-[#3A2F1C]">
                        <ShoppingBag className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
                        {item.category}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap text-base font-bold tabular-nums ${
                        item.listingType === 'free'
                          ? 'text-[#4A3300] dark:text-[#FFC107]'
                          : 'text-[#1F1A0F] dark:text-[#FAF3E0]'
                      }`}
                    >
                      {item.listingType === 'free'
                        ? 'Free'
                        : `₹${item.price.toLocaleString('en-IN')}`}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Lost and Found */}
        {!isFaculty && (
          <section className="overflow-hidden rounded-2xl bg-white shadow-xs dark:bg-[#261F12]">
            <SectionHeader title="Lost and Found" to="/lost-found" />
            {activeLostFound.length === 0 ? (
              <p className="px-4 py-8 text-center text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
                No reports yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
                {activeLostFound.map((rep) => (
                  <Link
                    key={rep.id}
                    to="/lost-found"
                    className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-[#FFFBF0]/70 dark:hover:bg-[#3A2F1C]/60"
                  >
                    {rep.imageUrl ? (
                      <img
                        src={rep.imageUrl}
                        alt={rep.itemName}
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 shrink-0 rounded-xl object-cover bg-[#FFFBF0]"
                      />
                    ) : (
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                          rep.reportType === 'lost'
                            ? 'bg-[#EA0038]/10 text-[#EA0038]'
                            : 'bg-[#FFF3C4] text-[#4A3300]'
                        }`}
                      >
                        <PackageSearch className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {rep.itemName}
                      </p>
                      <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
                        {rep.location}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        rep.reportType === 'lost'
                          ? 'bg-[#EA0038]/10 text-[#EA0038]'
                          : 'bg-[#E6F7ED] text-[#137333] dark:bg-[#14532D]/60 dark:text-[#86EFAC]'
                      }`}
                    >
                      {rep.reportType === 'lost' ? 'Lost' : 'Found'}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
