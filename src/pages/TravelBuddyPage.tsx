import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Car, Check, Plus, Search, Shield, ShieldCheck, Trash2, X } from 'lucide-react';
import { TravelRequestCard } from '../components/cards/TravelRequestCard';
import { ConfirmDialog, EmptyState, ErrorBanner } from '../components/ui/StateViews';
import {
  TRAVEL_GENDER_OPTIONS,
  getTravelGenderLabel,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { TravelGenderPreference, TravelRequest } from '../types/campus';
import { evaluateTravelEligibility } from '../utils/recommendations';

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
  const [scope, setScope] = useState<'all' | 'mine' | 'joined'>('all');
  const [joinTarget, setJoinTarget] = useState<TravelRequest | null>(null);
  const [inspectTarget, setInspectTarget] = useState<TravelRequest | null>(null);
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

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinTarget) return;
    const eligibility = evaluateTravelEligibility(joinTarget, currentUser);
    if (!eligibility.eligible) {
      setJoinError(eligibility.reasons[0] || 'You are ineligible for this travel request.');
      return;
    }

    setJoinError(null);
    setJoinSaving(true);
    const res = await requestToJoinTravel(
      joinTarget.id,
      joinSeats,
      joinMessage.trim() || 'Interested in sharing this route.'
    );
    setJoinSaving(false);
    if (!res.ok) {
      setJoinError(res.error || 'Failed to send join request.');
      return;
    }
    setJoinTarget(null);
    setJoinMessage('');
    setJoinSeats(1);
  };

  const inspectJoinRequests = inspectTarget
    ? travelJoinRequests.filter((j) => j.travelRequestId === inspectTarget.id)
    : [];
  const inspectEligibility = inspectTarget
    ? evaluateTravelEligibility(inspectTarget, currentUser)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Travel Buddy</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Coordinate safe trips to railway stations, airports, and hometowns. Filter by companion
            preferences and check eligibility before requesting a seat.
          </p>
        </div>

        <Link
          to="/travel/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Post Travel Request
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['all', 'All Trips'],
                ['mine', 'My Trips'],
                ['joined', 'Requested / Joined'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScope(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  scope === key ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by companion gender preference"
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as 'all' | TravelGenderPreference)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
            >
              <option value="all">All Companion Filters</option>
              {TRAVEL_GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.shortLabel}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by trip eligibility"
              value={eligibilityFilter}
              onChange={(e) =>
                setEligibilityFilter(e.target.value as 'all' | 'eligible' | 'ineligible')
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
            >
              <option value="all">All Eligibility</option>
              <option value="eligible">Eligible for Me</option>
              <option value="ineligible">Ineligible Only ({ineligibleCount})</option>
            </select>

            <input
              type="date"
              aria-label="Filter by travel date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-[#0F172A]"
            />

            <select
              aria-label="Sort travel requests"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'soonest' | 'newest' | 'seats')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
            >
              <option value="soonest">Soonest Trip</option>
              <option value="newest">Newest Posted</option>
              <option value="seats">Most Seats Available</option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Destination, requirement..."
                className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {(ineligibleCount > 0 || !currentUser?.gender || currentUser.gender === 'prefer_not_to_say') && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-[#64748B]">
            <div className="flex items-center gap-2">
              {ineligibleCount > 0 ? (
                <>
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                  <span>
                    <strong className="text-[#0F172A]">{ineligibleCount}</strong> travel request
                    {ineligibleCount === 1 ? ' is' : 's are'} marked as{' '}
                    <strong className="text-[#DC2626]">Ineligible</strong> based on trip companion
                    filters.
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
                  <span>
                    Set your gender in Profile so gender-specific Travel Buddy trips verify your
                    eligibility automatically.
                  </span>
                </>
              )}
            </div>
            {(!currentUser?.gender || currentUser.gender === 'prefer_not_to_say') && (
              <Link to="/profile" className="font-semibold text-[#2563EB] hover:underline">
                Set Gender in Profile
              </Link>
            )}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Car className="h-5 w-5" />}
          title="No matching travel requests"
          description="Adjust your filters or post your travel schedule so peers heading the same way can coordinate."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((trip) => {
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
                onRequestJoin={(selectedTrip) => {
                  setJoinError(null);
                  setJoinSeats(1);
                  setJoinTarget(selectedTrip);
                }}
                onInspectTrip={setInspectTarget}
                onFlagTrip={(id) => void flagTravelRequest(id)}
              />
            );
          })}
        </div>
      )}

      {/* Join Request Modal */}
      {joinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4">
          <form
            onSubmit={handleJoinSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#172554]">
                  Request to Join Trip
                </h2>
                <p className="text-xs text-[#64748B]">
                  {joinTarget.startingLocation} → {joinTarget.destination}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setJoinError(null);
                  setJoinTarget(null);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {joinError && <ErrorBanner message={joinError} onDismiss={() => setJoinError(null)} />}

            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">Seats Needed</label>
              <select
                value={joinSeats}
                onChange={(e) => setJoinSeats(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {Array.from({ length: Math.max(1, Math.min(4, joinTarget.availableSeats)) }).map(
                  (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1} seat{i > 0 ? 's' : ''}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A]">
                Note to Trip Coordinator
              </label>
              <textarea
                rows={3}
                value={joinMessage}
                onChange={(e) => setJoinMessage(e.target.value)}
                placeholder="Share your train/flight timing or pickup gate..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setJoinError(null);
                  setJoinTarget(null);
                }}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={joinSaving}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {joinSaving ? 'Sending...' : 'Send Join Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inspect Trip & Manage Companion Requests Modal */}
      {inspectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#2563EB]">
                  {inspectTarget.travelDate} · {inspectTarget.approximateTime}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#172554]">
                  {inspectTarget.startingLocation} → {inspectTarget.destination}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-[#64748B]">{inspectTarget.notes}</p>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs space-y-1.5">
              <p className="font-semibold text-[#172554]">Companion Requirements</p>
              <p className="text-[#0F172A]">
                <span className="font-medium">Gender Filter:</span>{' '}
                {getTravelGenderLabel(inspectTarget.genderPreference, 'full')}
              </p>
              {inspectTarget.companionRequirements && (
                <p className="text-[#0F172A]">
                  <span className="font-medium">Specific Notes:</span>{' '}
                  {inspectTarget.companionRequirements}
                </p>
              )}
            </div>

            {inspectEligibility && !inspectEligibility.isOwner && !inspectEligibility.eligible && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-[#991B1B] space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  You are ineligible for this travel request
                </p>
                <p>{inspectEligibility.reasons.join(' · ')}</p>
                {inspectEligibility.needsGenderProfile && (
                  <Link
                    to="/profile"
                    onClick={() => setInspectTarget(null)}
                    className="inline-block font-semibold text-[#2563EB] underline"
                  >
                    Update your gender in Profile
                  </Link>
                )}
              </div>
            )}

            <div className="rounded-xl bg-[#F8FAFC] p-3.5 text-xs text-[#0F172A]">
              <div className="flex items-center gap-2 font-semibold text-[#172554]">
                <Shield className="h-4 w-4 text-[#2563EB]" />
                Privacy & Safety Guard
              </div>
              <p className="mt-1 text-[#64748B]">
                Campus Connect only shares contact details between the trip coordinator and accepted
                travel companions.
              </p>
            </div>

            {inspectTarget.creatorId === currentUser?.id ? (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    Companion Requests ({inspectJoinRequests.length})
                  </h3>
                  <div className="flex items-center gap-3">
                    {inspectTarget.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => setCancelId(inspectTarget.id)}
                        className="text-xs font-semibold text-amber-700 hover:underline"
                      >
                        Cancel Trip
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteId(inspectTarget.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Trip
                    </button>
                  </div>
                </div>

                {inspectJoinRequests.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No join requests received yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {inspectJoinRequests.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#0F172A]">
                            {req.requesterName} ({req.requesterDepartment}) · {req.seatsRequested}{' '}
                            seat(s)
                          </span>
                          <span className="font-semibold capitalize text-[#2563EB]">
                            {req.status}
                          </span>
                        </div>
                        <p className="text-[#64748B]">{req.message}</p>
                        {req.status === 'accepted' ? (
                          <p className="font-medium text-[#16A34A]">
                            Companion contact unlocked: {req.requesterContactUnlocked}
                          </p>
                        ) : req.status === 'pending' ? (
                          <div className="flex gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void respondToTravelJoinRequest(req.id, 'accepted')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 font-semibold text-white hover:bg-green-700"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Accept Companion
                            </button>
                            <button
                              type="button"
                              onClick={() => void respondToTravelJoinRequest(req.id, 'rejected')}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-[#64748B]"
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
            ) : (
              <div className="border-t border-slate-200 pt-4 text-xs text-[#64748B]">
                Accepted companions:{' '}
                <strong className="text-[#0F172A]">
                  {inspectJoinRequests.filter((j) => j.status === 'accepted').length}
                </strong>{' '}
                joined.
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelId)}
        title="Cancel this travel request?"
        description="Companions will see this trip marked as cancelled."
        confirmLabel="Cancel Trip"
        danger
        onCancel={() => setCancelId(null)}
        onConfirm={async () => {
          if (cancelId) {
            const res = await cancelTravelRequest(cancelId);
            if (res.ok) setInspectTarget(null);
          }
          setCancelId(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this travel request permanently?"
        description="This removes the trip and all companion join requests."
        confirmLabel="Delete Trip"
        danger
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (deleteId) {
            const res = await deleteTravelRequest(deleteId);
            if (res.ok) setInspectTarget(null);
          }
          setDeleteId(null);
        }}
      />
    </div>
  );
};
