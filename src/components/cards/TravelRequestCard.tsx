import React from 'react';
import { Car, Flag } from 'lucide-react';
import { getTravelGenderLabel } from '../../constants/campus';
import { Profile, TravelJoinRequest, TravelRequest } from '../../types/campus';
import { evaluateTravelEligibility, formatTripSchedule } from '../../utils/recommendations';

interface TravelRequestCardProps {
  trip: TravelRequest;
  currentUserId?: string;
  currentUser?: Profile | null;
  myJoinRequest?: TravelJoinRequest;
  acceptedCount: number;
  selected?: boolean;
  onRequestJoin?: (trip: TravelRequest) => void;
  onInspectTrip: (trip: TravelRequest) => void;
  onFlagTrip?: (tripId: string) => void;
}

export const TravelRequestCard: React.FC<TravelRequestCardProps> = ({
  trip,
  currentUserId,
  currentUser,
  myJoinRequest,
  acceptedCount,
  selected = false,
  onRequestJoin,
  onInspectTrip,
  onFlagTrip,
}) => {
  const effectiveProfile = currentUser ?? null;
  const isOwner = trip.creatorId === (effectiveProfile?.id ?? currentUserId);
  const eligibility = evaluateTravelEligibility(trip, effectiveProfile);
  const isIneligible = Boolean(effectiveProfile) && !isOwner && !eligibility.eligible;
  const schedule = formatTripSchedule(trip.travelDate, trip.approximateTime);

  return (
    <article
      onClick={() => onInspectTrip(trip)}
      className={`flex cursor-pointer items-start gap-3.5 px-4 py-3.5 transition-colors ${
        selected
          ? 'bg-[#FFF3C4] dark:bg-[#3A2F1C]'
          : isIneligible
          ? 'bg-[#FFFBF0]/80 text-[#6F6A5C] dark:bg-[#1B160C]/70 dark:text-[#B6A98D]'
          : 'bg-white hover:bg-[#FFFBF0]/70 dark:bg-[#261F12] dark:hover:bg-[#3A2F1C]/60'
      }`}
    >
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
          isIneligible
            ? 'bg-[#F0E8D0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
            : 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
        }`}
      >
        <Car className="h-5 w-5" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={`line-clamp-2 text-[16px] font-semibold leading-snug ${
              isIneligible
                ? 'text-[#6F6A5C] dark:text-[#B6A98D]'
                : 'text-[#1F1A0F] dark:text-[#FAF3E0]'
            }`}
          >
            {trip.startingLocation} to {trip.destination}
          </h3>

          {onFlagTrip && !isOwner && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFlagTrip(trip.id);
              }}
              title="Report trip"
              aria-label="Report trip"
              className="shrink-0 rounded-full p-1 text-[#6F6A5C] hover:bg-[#EA0038]/10 hover:text-[#EA0038]"
            >
              <Flag className="h-4 w-4" />
            </button>
          )}
        </div>

        <p className="mt-0.5 text-[14px] text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
          {schedule} · {trip.availableSeats} {trip.availableSeats === 1 ? 'seat' : 'seats'} left
          {acceptedCount > 0 ? ` (${acceptedCount} joined)` : ''}
        </p>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {isIneligible ? (
              <span className="rounded-full bg-[#EA0038]/10 px-2.5 py-0.5 text-xs font-semibold text-[#EA0038]">
                {getTravelGenderLabel(trip.genderPreference, 'short')}
              </span>
            ) : !isOwner && effectiveProfile ? (
              <span className="rounded-full bg-[#FFF3C4] px-2.5 py-0.5 text-xs font-medium text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
                You can join
              </span>
            ) : (
              <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 text-xs font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                {getTravelGenderLabel(trip.genderPreference, 'short')}
              </span>
            )}

            {trip.isDemo && (
              <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 text-[11px] font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                Sample
              </span>
            )}
          </div>

          {!isOwner && onRequestJoin ? (
            myJoinRequest ? (
              <span
                className={`text-xs font-semibold capitalize ${
                  myJoinRequest.status === 'accepted'
                    ? 'text-[#4A3300] dark:text-[#FFC107]'
                    : myJoinRequest.status === 'rejected'
                    ? 'text-[#EA0038]'
                    : 'text-[#F5A623]'
                }`}
              >
                {myJoinRequest.status}
              </span>
            ) : (
              <button
                type="button"
                disabled={trip.status !== 'open' || trip.availableSeats === 0 || isIneligible}
                onClick={(e) => {
                  e.stopPropagation();
                  onRequestJoin(trip);
                }}
                className="min-h-[34px] rounded-full bg-[#FFC107] px-3.5 py-1 text-xs font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] disabled:cursor-not-allowed disabled:bg-[#F0E8D0] disabled:text-[#6F6A5C] dark:disabled:bg-[#3A2F1C] dark:disabled:text-[#B6A98D]"
              >
                {isIneligible ? "Can't join" : 'Ask to join'}
              </button>
            )
          ) : (
            <span className="text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">View</span>
          )}
        </div>
      </div>
    </article>
  );
};
