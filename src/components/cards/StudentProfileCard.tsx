import React, { useState } from 'react';
import { Check, UserPlus, X } from 'lucide-react';
import { Connection, Profile } from '../../types/campus';

interface StudentProfileCardProps {
  student: Profile;
  currentUserId?: string;
  connection?: Connection;
  onConnect: (recipientId: string) => void;
  onRespond?: (connectionId: string, decision: 'accepted' | 'rejected') => void;
  onViewProfile: (student: Profile) => void;
}

export const StudentProfileCard: React.FC<StudentProfileCardProps> = ({
  student,
  currentUserId,
  connection,
  onConnect,
  onRespond,
  onViewProfile,
}) => {
  const [imgError, setImgError] = useState(false);
  const isIncomingPending =
    connection?.status === 'pending' && connection.recipientId === currentUserId;
  const isOutgoingPending =
    connection?.status === 'pending' && connection.requesterId === currentUserId;
  const isConnected = connection?.status === 'accepted';

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <div className="flex items-start gap-3.5">
          {student.avatarUrl && !imgError ? (
            <img
              src={student.avatarUrl}
              alt={student.fullName}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#172554] font-display text-sm font-semibold text-white">
              {student.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onViewProfile(student)}
              className="text-left font-display text-base font-semibold text-[#0F172A] hover:text-[#2563EB] truncate block w-full"
            >
              {student.fullName}
            </button>
            <p className="mt-0.5 text-xs text-[#64748B] truncate">
              {student.department} <span aria-hidden="true">·</span> Sem {student.semester}
              {student.isDemo && (
                <>
                  {' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="text-amber-700">Sample Profile</span>
                </>
              )}
            </p>
          </div>
        </div>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#64748B]">
          {student.bio || 'Engineering student collaborating on campus projects.'}
        </p>

        <div className="mt-3.5 space-y-1 text-xs text-[#64748B]">
          <p className="truncate">
            <span className="font-medium text-[#0F172A]">Domains: </span>
            {student.technicalDomains.slice(0, 2).join(', ') || 'General Engineering'}
          </p>
          <p className="truncate">
            <span className="font-medium text-[#0F172A]">Skills: </span>
            {student.skills.slice(0, 4).join(', ') || 'In onboarding'}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
        <button
          type="button"
          onClick={() => onViewProfile(student)}
          className="text-xs font-medium text-[#172554] hover:text-[#2563EB] whitespace-nowrap"
        >
          View Profile
        </button>

        {isIncomingPending && onRespond && connection ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRespond(connection.id, 'accepted')}
              className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700"
            >
              <Check className="h-3.5 w-3.5" />
              Accept
            </button>
            <button
              type="button"
              onClick={() => onRespond(connection.id, 'rejected')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:bg-slate-50"
            >
              <X className="h-3.5 w-3.5" />
              Decline
            </button>
          </div>
        ) : isConnected ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
            <Check className="h-3.5 w-3.5" />
            Connected
          </span>
        ) : isOutgoingPending ? (
          <span className="text-xs font-medium text-[#64748B]">Request Pending</span>
        ) : (
          <button
            type="button"
            onClick={() => onConnect(student.id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Connect
          </button>
        )}
      </div>
    </article>
  );
};
