import React from 'react';
import { Link } from 'react-router-dom';
import {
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

  const shortcuts = [
    {
      to: '/events',
      label: 'Events',
      color: 'bg-[#FFC107] text-[#3B2A00] hover:bg-[#E59F00]',
    },
    ...(!isFaculty
      ? [
          {
            to: '/lost-found/new',
            label: 'Report item',
            color:
              'bg-[#FFF3C4] text-[#4A3300] hover:bg-[#FFE699] dark:bg-[#FFC107]/25 dark:text-[#FFC107] dark:hover:bg-[#FFC107]/35',
          },
          {
            to: '/marketplace/new',
            label: 'Sell',
            color:
              'bg-[#FFF3C4] text-[#4A3300] hover:bg-[#FFE699] dark:bg-[#FFC107]/25 dark:text-[#FFC107] dark:hover:bg-[#FFC107]/35',
          },
        ]
      : []),
    {
      to: '/travel/new',
      label: 'Post trip',
      color:
        'bg-[#FFF3C4] text-[#4A3300] hover:bg-[#FFE699] dark:bg-[#FFC107]/25 dark:text-[#FFC107] dark:hover:bg-[#FFC107]/35',
    },
  ];

  const SectionHeader: React.FC<{ title: string; to: string }> = ({ title, to }) => (
    <div className="flex items-center justify-between border-b border-[#F0E8D0] px-4 py-3.5 dark:border-[#3A2F1C]">
      <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">{title}</h2>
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
      {/* 4 Rounded Shortcut Boxes (no icons) */}
      <section className="rounded-2xl bg-white p-4 shadow-xs dark:bg-[#261F12]">
        <div
          className={`grid gap-3 ${
            isFaculty ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {shortcuts.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`flex min-h-[54px] items-center justify-center rounded-2xl px-4 py-3 text-center text-[15px] font-semibold transition-colors ${item.color}`}
            >
              {item.label}
            </Link>
          ))}
        </div>

        {isOrganizer && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F0E8D0] pt-3 dark:border-[#3A2F1C]">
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
      </section>

      {/* Priority Sections: Lost and Found & Notices */}
      <div className={`grid gap-5 ${isFaculty ? '' : 'lg:grid-cols-2'}`}>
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
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C]">
                        <img
                          src={rep.imageUrl}
                          alt={rep.itemName}
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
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
      </div>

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

      {/* Scroll Sections: Market & Travel */}
      <div className={`grid gap-5 ${isFaculty ? '' : 'lg:grid-cols-2'}`}>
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
      </div>
    </div>
  );
};
