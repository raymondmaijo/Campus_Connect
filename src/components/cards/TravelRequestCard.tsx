import React from 'react';
import { Calendar, Clock, Flag, Navigation, Users } from 'lucide-react';
import { TravelJoinRequest, TravelRequest } from '../../types/campus';

interface TravelRequestCardProps {
  trip: TravelRequest;
  currentUserId?: string;
  myJoinRequest?: TravelJoinRequest;
  acceptedCount: number;
  onRequestJoin?: (trip: TravelRequest) => void;
  onInspectTrip: (trip: TravelRequest) => void;
  onFlagTrip?: (tripId: string) => void;
}

export const TravelRequestCard: React.FC<TravelRequestCardProps> = ({
  trip,
  currentUserId,
  myJoinRequest,
  acceptedCount,
  onRequestJoin,
  onInspectTrip,
  onFlagTrip,
}) => {
  const isOwner = trip.creatorId === currentUserId;
  const isAcceptedCompanion = myJoinRequest?.status === 'accepted';

  return (
    <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#2563EB]">
            {trip.transportPreference} <span aria-hidden="true">·</span>{' '}
            <span className="capitalize">{trip.status}</span>
          </p>
          <h3 className="mt-1 font-display text-base font-semibold text-[#0F172A]">
            {trip.startingLocation} → {trip.destination}
          </h3>
        </div>

        {onFlagTrip && !isOwner && (
          <button
            type="button"
            onClick={() => onFlagTrip(trip.id)}
            title="Report travel listing"
            aria-label="Report travel listing"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#DC2626]"
          >
            <Flag className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Calendar className="h-3.5 w-3.5 text-slate-400" />
          {trip.travelDate}
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Clock className="h-3.5 w-3.5 text-slate-400" />
          {trip.approximateTime}
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          {trip.availableSeats} seat{trip.availableSeats === 1 ? '' : 's'} left ({acceptedCount} joined)
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[#64748B] line-clamp-2">{trip.notes}</p>

      <div className="mt-3 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]">
        <span className="font-medium">Coordinator: </span>
        {trip.creatorName} ({trip.creatorDepartment})
        <span aria-hidden="true"> · </span>
        <span className={isOwner || isAcceptedCompanion ? 'font-medium text-[#16A34A]' : 'text-[#64748B]'}>
          {isOwner || isAcceptedCompanion
            ? trip.creatorContactUnlocked
            : 'Contact unlocked after acceptance'}
        </span>
        <span aria-hidden="true"> · </span>
        <span className={trip.isDemo ? 'text-amber-700' : 'text-[#16A34A]'}>
          {trip.isDemo ? 'Sample Trip' : 'User Trip'}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
        <button
          type="button"
          onClick={() => onInspectTrip(trip)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#172554] hover:text-[#2563EB]"
        >
          <Navigation className="h-3.5 w-3.5" />
          {isOwner ? 'Manage Requests' : 'View Trip Details'}
        </button>

        {!isOwner && onRequestJoin && (
          <>
            {myJoinRequest ? (
              <span
                className={`text-xs font-medium capitalize ${
                  myJoinRequest.status === 'accepted'
                    ? 'text-[#16A34A]'
                    : myJoinRequest.status === 'rejected'
                    ? 'text-[#DC2626]'
                    : 'text-[#F59E0B]'
                }`}
              >
                Request {myJoinRequest.status}
              </span>
            ) : (
              <button
                type="button"
                disabled={trip.status !== 'open' || trip.availableSeats === 0}
                onClick={() => onRequestJoin(trip)}
                className="rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                Request to Join
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
};
