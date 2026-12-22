import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Car,
  Check,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { TravelRequestCard } from '../components/cards/TravelRequestCard';
import { ConfirmDialog, EmptyState, ErrorBanner } from '../components/ui/StateViews';
import { TRAVEL_GENDER_OPTIONS, getTravelGenderLabel } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { TravelGenderPreference, TravelRequest } from '../types/campus';
import { getSafeTelHref } from '../utils/phone';
import { evaluateTravelEligibility, formatTripSchedule } from '../utils/recommendations';

export const TravelBuddyPage: React.FC = () => {
  const {
    currentUser,
    travelRequests,
    travelJoinRequests,
    requestToJoinTravel,
    respondToTravelJoinRequest,
    cancelTravelRequest,
    deleteTravelRequest,
    flagTravelRequest,
  } = useApp();

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | TravelGenderPreference>('all');
  const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'eligible' | 'ineligible'>('all');
  const [sortBy, setSortBy] = useState<'soonest' | 'newest' | 'seats'>('soonest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [scope, setScope] = useState<'all' | 'mine' | 'joined'>('all');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [joinTarget, setJoinTarget] = useState<TravelRequest | null>(null);
  const [joinSeats, setJoinSeats] = useState(1);
  const [joinMessage, setJoinMessage] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinSaving, setJoinSaving] = useState(false);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const today = new Date().toISOString().split('T')[0];

  const normalizedTrips = useMemo(() => {
    return travelRequests.map((t) =>
      t.status === 'open' && t.travelDate < today ? { ...t, status: 'expired' as const } : t
    );
  }, [travelRequests, today]);

  const ineligibleCount = useMemo(() => {
    if (!currentUser) return 0;
    return normalizedTrips.filter((t) => {
      const res = evaluateTravelEligibility(t, currentUser);
      return !res.isOwner && !res.eligible;
    }).length;
  }, [normalizedTrips, currentUser]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = normalizedTrips.filter((t) => {
      if (scope === 'mine' && t.creatorId !== currentUser?.id) return false;
      if (scope === 'joined') {
        const joined = travelJoinRequests.some(
          (j) => j.travelRequestId === t.id && j.requesterId === currentUser?.id
        );
        if (!joined) return false;
      }
      if (genderFilter !== 'all' && t.genderPreference !== genderFilter) return false;

      if (eligibilityFilter !== 'all') {
        const eligibility = evaluateTravelEligibility(t, currentUser);
        if (eligibilityFilter === 'eligible' && !eligibility.eligible) return false;
        if (eligibilityFilter === 'ineligible' && (eligibility.isOwner || eligibility.eligible)) {
          return false;
        }
      }

      if (dateFilter && t.travelDate !== dateFilter) return false;
      if (q) {
        const hay = `${t.startingLocation} ${t.destination} ${t.notes} ${t.transportPreference} ${
          t.companionRequirements ?? ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'seats') {
        return b.availableSeats - a.availableSeats;
      }
      return a.travelDate.localeCompare(b.travelDate);
    });
  }, [
    normalizedTrips,
    scope,
    genderFilter,
    eligibilityFilter,
    dateFilter,
    sortBy,
    search,
    currentUser,
    travelJoinRequests,
  ]);

  const selectedTrip = filtered.find((t) => t.id === selectedTripId) ?? filtered[0] ?? null;

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinTarget) return;
    const eligibility = evaluateTravelEligibility(joinTarget, currentUser);
    if (!eligibility.eligible) {
      setJoinError(eligibility.reasons[0] || "You can't join this trip.");
      return;
    }

    setJoinError(null);
    setJoinSaving(true);
    const res = await requestToJoinTravel(
      joinTarget.id,
      joinSeats,
      joinMessage.trim() || 'I would like to join this ride.'
    );
    setJoinSaving(false);
    if (!res.ok) {
      setJoinError(res.error || 'Could not send request.');
      return;
    }
    setJoinTarget(null);
    setJoinMessage('');
    setJoinSeats(1);
  };

  const renderDetail = (trip: TravelRequest) => {
    const tripJoinRequests = travelJoinRequests.filter((j) => j.travelRequestId === trip.id);
    const myJoin = tripJoinRequests.find((j) => j.requesterId === currentUser?.id);
    const isOwner = trip.creatorId === currentUser?.id;
    const isAccepted = myJoin?.status === 'accepted';
    const eligibility = evaluateTravelEligibility(trip, currentUser);
    const isIneligible = !isOwner && !eligibility.eligible;
    const schedule = formatTripSchedule(trip.travelDate, trip.approximateTime);
    const telHref = (isOwner || isAccepted) && trip.contactPhone ? getSafeTelHref(trip.contactPhone) : null;

    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#261F12]">
        <div className="flex items-center justify-between gap-3 border-b border-[#F0E8D0] px-5 py-3.5 dark:border-[#3A2F1C]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              aria-label="Back to trips"
              className="rounded-full p-2 text-[#6F6A5C] hover:bg-[#FFFBF0] lg:hidden dark:text-[#B6A98D]"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="truncate text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
              Trip details
            </h2>
          </div>

          <span
            className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
              isIneligible
                ? 'bg-[#EA0038]/10 text-[#EA0038]'
                : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
            }`}
          >
            {isIneligible ? getTravelGenderLabel(trip.genderPreference, 'short') : isOwner ? trip.status : 'You can join'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div>
            <h3 className="text-2xl font-bold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
              {trip.startingLocation} to {trip.destination}
            </h3>
            <p className="mt-1.5 text-[15px] text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
              {schedule} · {trip.availableSeats} {trip.availableSeats === 1 ? 'seat' : 'seats'} left
              {trip.transportPreference.trim() ? ` · ${trip.transportPreference}` : ''}
            </p>
          </div>

          {trip.notes && (
            <p className="text-[16px] leading-relaxed text-[#1F1A0F] dark:text-[#FAF3E0]">
              {trip.notes}
            </p>
          )}

          <div className="space-y-2 rounded-2xl bg-[#FFFBF0] p-4 text-[15px] dark:bg-[#1B160C]">
            <p className="text-[#1F1A0F] dark:text-[#FAF3E0]">
              <span className="text-[#6F6A5C] dark:text-[#B6A98D]">Who can join: </span>
              <span className="font-medium">{getTravelGenderLabel(trip.genderPreference, 'full')}</span>
            </p>
            {trip.companionRequirements && (
              <p className="text-[#1F1A0F] dark:text-[#FAF3E0]">
                <span className="text-[#6F6A5C] dark:text-[#B6A98D]">Bring: </span>
                {trip.companionRequirements}
              </p>
            )}
            <p className="text-[#1F1A0F] dark:text-[#FAF3E0]">
              <span className="text-[#6F6A5C] dark:text-[#B6A98D]">Posted by: </span>
              <span className="font-medium">{trip.creatorName}</span> ({trip.creatorDepartment})
            </p>
            <p className="text-sm">
              {isOwner || isAccepted ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#4A3300] dark:text-[#FFC107]">
                  <Phone className="h-4 w-4" />
                  {telHref && trip.contactPhone ? (
                    <a href={telHref} className="text-[#4A3300] hover:underline">
                      {trip.contactPhone}
                    </a>
                  ) : (
                    trip.creatorContactUnlocked
                  )}
                </span>
              ) : (
                <span className="text-[#6F6A5C] dark:text-[#B6A98D]">
                  Contact shown after approval
                </span>
              )}
            </p>
          </div>

          {isIneligible && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EA0038]/8 p-4 text-sm text-[#EA0038]">
              <span className="flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {eligibility.reasons.join(' · ')}
              </span>
              {eligibility.needsGenderProfile && (
                <Link
                  to="/profile"
                  className="font-semibold text-[#4A3300] underline"
                >
                  Update Profile
                </Link>
              )}
            </div>
          )}

          {!isOwner && !myJoin && (
            <button
              type="button"
              disabled={trip.status !== 'open' || trip.availableSeats === 0 || isIneligible}
              onClick={() => {
                setJoinError(null);
                setJoinSeats(1);
                setJoinTarget(trip);
              }}
              className="min-h-[48px] w-full rounded-full bg-[#FFC107] px-6 py-3 text-[16px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:cursor-not-allowed disabled:bg-[#F0E8D0] disabled:text-[#6F6A5C]"
            >
              {isIneligible ? "Can't join" : 'Ask to join'}
            </button>
          )}

          {isOwner && (
            <div className="space-y-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
              <div className="flex items-center justify-between">
                <h4 className="text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Requests ({tripJoinRequests.length})
                </h4>
                <div className="flex items-center gap-3">
                  {trip.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => setCancelId(trip.id)}
                      className="text-sm font-medium text-[#F5A623] hover:underline"
                    >
                      Cancel trip
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteId(trip.id)}
                    className="inline-flex items-center gap-1 text-sm font-medium text-[#EA0038] hover:underline"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                </div>
              </div>

              {tripJoinRequests.length === 0 ? (
                <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">No requests yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {tripJoinRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-[#F0E8D0] p-4 text-sm space-y-2 dark:border-[#3A2F1C]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                          {req.requesterName} · {req.seatsRequested} seat(s)
                        </span>
                        <span className="capitalize font-medium text-[#4A3300] dark:text-[#FFC107]">
                          {req.status}
                        </span>
                      </div>
                      <p className="text-[#6F6A5C] dark:text-[#B6A98D]">{req.message}</p>
                      {req.status === 'accepted' ? (
                        <p className="font-medium text-[#4A3300] dark:text-[#FFC107]">
                          Contact: {req.requesterContactUnlocked}
                        </p>
                      ) : req.status === 'pending' ? (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void respondToTravelJoinRequest(req.id, 'accepted')}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#FFC107] px-4 py-1 text-sm font-semibold text-[#3B2A00]"
                          >
                            <Check className="h-4 w-4" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void respondToTravelJoinRequest(req.id, 'rejected')}
                            className="min-h-[38px] rounded-full border border-[#F0E8D0] px-4 py-1 text-sm text-[#6F6A5C] dark:border-[#3A2F1C]"
                          >
                            Decline
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col lg:h-[calc(100vh-4rem)] lg:flex-row lg:overflow-hidden">
      {/* Left List Pane */}
      <div className="flex w-full flex-col border-r border-[#F0E8D0] bg-white lg:w-[400px] xl:w-[440px] lg:shrink-0 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <div className="border-b border-[#F0E8D0] px-4 pt-4 pb-3 space-y-3 dark:border-[#3A2F1C]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">Travel Buddy</h1>
              <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                Find people to share a ride with.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#F0E8D0] px-3.5 py-1.5 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search destination or pickup"
              className="min-h-[42px] w-full rounded-full bg-[#FFFBF0] py-2 pl-10 pr-4 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'All Trips'],
                ['mine', 'My Trips'],
                ['joined', 'Requested or Joined'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScope(key)}
                className={`min-h-[34px] rounded-full px-3.5 py-1 text-sm font-medium transition-colors ${
                  scope === key
                    ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/30 dark:text-[#FFC107]'
                    : 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filtersOpen && (
            <div className="grid gap-2 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-3.5 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
              <select
                aria-label="Who can join"
                value={genderFilter}
                onChange={(e) => setGenderFilter(e.target.value as 'all' | TravelGenderPreference)}
                className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
              >
                <option value="all">Who can join</option>
                {TRAVEL_GENDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.shortLabel}
                  </option>
                ))}
              </select>

              <select
                aria-label="Can I join?"
                value={eligibilityFilter}
                onChange={(e) =>
                  setEligibilityFilter(e.target.value as 'all' | 'eligible' | 'ineligible')
                }
                className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
              >
                <option value="all">Can I join?</option>
                <option value="eligible">You can join</option>
                <option value="ineligible">Can&apos;t join ({ineligibleCount})</option>
              </select>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  aria-label="Filter by date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
                />
                <select
                  aria-label="Sort trips"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'soonest' | 'newest' | 'seats')}
                  className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
                >
                  <option value="soonest">Soonest</option>
                  <option value="newest">Newest</option>
                  <option value="seats">Most seats</option>
                </select>
              </div>
            </div>
          )}

          {(!currentUser?.gender || currentUser.gender === 'prefer_not_to_say') && (
            <p className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              Set your gender in{' '}
              <Link to="/profile" className="font-medium text-[#4A3300] hover:underline">
                Profile
              </Link>{' '}
              to check which trips you can join.
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
          {filtered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Car className="h-6 w-6" />}
                title="No trips yet"
                description="Tap + to post a ride."
              />
            </div>
          ) : (
            filtered.map((trip) => {
              const myJoin = travelJoinRequests.find(
                (j) => j.travelRequestId === trip.id && j.requesterId === currentUser?.id
              );
              const acceptedCount = travelJoinRequests.filter(
                (j) => j.travelRequestId === trip.id && j.status === 'accepted'
              ).length;

              return (
                <TravelRequestCard
                  key={trip.id}
                  trip={trip}
                  currentUserId={currentUser?.id}
                  currentUser={currentUser}
                  myJoinRequest={myJoin}
                  acceptedCount={acceptedCount}
                  selected={selectedTrip?.id === trip.id}
                  onRequestJoin={(selected) => {
                    setJoinError(null);
                    setJoinSeats(1);
                    setJoinTarget(selected);
                  }}
                  onInspectTrip={(selected) => {
                    setSelectedTripId(selected.id);
                    setMobileDetailOpen(true);
                  }}
                  onFlagTrip={(id) => void flagTravelRequest(id)}
                />
              );
            })
          )}
        </div>
      </div>

      {/* Desktop Right Detail Pane */}
      <div className="hidden min-w-0 flex-1 flex-col bg-[#FFFBF0] lg:flex dark:bg-[#1B160C]">
        {selectedTrip ? (
          renderDetail(selectedTrip)
        ) : (
          <div className="flex flex-1 items-center justify-center p-10 text-[#6F6A5C] dark:text-[#B6A98D]">
            Select a trip to view details.
          </div>
        )}
      </div>

      {/* Mobile Full-screen Detail */}
      {mobileDetailOpen && selectedTrip && (
        <div className="fixed inset-0 z-40 flex flex-col bg-white lg:hidden dark:bg-[#261F12]">
          {renderDetail(selectedTrip)}
        </div>
      )}

      {/* Round Green Floating Action Button */}
      <Link
        to="/travel/new"
        aria-label="Post trip"
        title="Post trip"
        className="fixed bottom-24 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFC107] text-[#3B2A00] shadow-lg transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
      >
        <Plus className="h-7 w-7" />
      </Link>

      {/* Ask to join Modal */}
      {joinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A0F]/50 p-4">
          <form
            onSubmit={handleJoinSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 dark:bg-[#261F12]"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#4A3300] dark:text-[#FAF3E0]">
                  Ask to join
                </h2>
                <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                  {joinTarget.startingLocation} to {joinTarget.destination}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setJoinError(null);
                  setJoinTarget(null);
                }}
                className="rounded-full p-1 text-[#6F6A5C] hover:bg-[#FFFBF0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {joinError && <ErrorBanner message={joinError} onDismiss={() => setJoinError(null)} />}

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Seats needed
              </label>
              <select
                value={joinSeats}
                onChange={(e) => setJoinSeats(Number(e.target.value))}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-[#F0E8D0] bg-white px-3 text-[15px] dark:border-[#3A2F1C] dark:bg-[#1B160C]"
              >
                {Array.from({ length: Math.max(1, Math.min(4, joinTarget.availableSeats)) }).map(
                  (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1} {i === 0 ? 'seat' : 'seats'}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Short note
              </label>
              <textarea
                rows={3}
                value={joinMessage}
                onChange={(e) => setJoinMessage(e.target.value)}
                placeholder="Share your pickup point or timing"
                className="mt-1 w-full rounded-2xl border border-[#F0E8D0] bg-white px-4 py-2.5 text-[15px] dark:border-[#3A2F1C] dark:bg-[#1B160C]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setJoinError(null);
                  setJoinTarget(null);
                }}
                className="min-h-[42px] rounded-full px-5 py-2 text-sm font-medium text-[#4A3300] hover:bg-[#FFFBF0]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={joinSaving}
                className="min-h-[42px] rounded-full bg-[#FFC107] px-5 py-2 text-sm font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
              >
                {joinSaving ? 'Sending...' : 'Ask to join'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelId)}
        title="Cancel this trip?"
        description="Others will see this trip as cancelled."
        confirmLabel="Cancel trip"
        danger
        onCancel={() => setCancelId(null)}
        onConfirm={async () => {
          if (cancelId) {
            const res = await cancelTravelRequest(cancelId);
            if (res.ok) setMobileDetailOpen(false);
          }
          setCancelId(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this trip?"
        description="This removes the trip and all requests."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) {
            const res = await deleteTravelRequest(deleteId);
            if (res.ok) {
              setSelectedTripId(null);
              setMobileDetailOpen(false);
            }
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};
