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
    <article className="flex items-start gap-3.5 rounded-2xl border border-[#F0E8D0] bg-white p-4 dark:border-[#3A2F1C] dark:bg-[#261F12]">
      {student.avatarUrl && !imgError ? (
        <img
          src={student.avatarUrl}
          alt={student.fullName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-12 w-12 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#4A3300] text-sm font-semibold text-white dark:bg-[#FFC107] dark:text-[#3B2A00]">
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
          className="block w-full truncate text-left text-[16px] font-semibold text-[#1F1A0F] hover:text-[#4A3300] dark:text-[#FAF3E0]"
        >
          {student.fullName}
        </button>
        <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
          {student.department} · Sem {student.semester}
          {student.isDemo && ' · Sample'}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onViewProfile(student)}
            className="text-sm font-medium text-[#4A3300] hover:underline dark:text-[#FFC107]"
          >
            View
          </button>

          {isIncomingPending && onRespond && connection ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onRespond(connection.id, 'accepted')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#FFC107] px-3 py-1 text-xs font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
              >
                <Check className="h-3.5 w-3.5" />
                Accept
              </button>
              <button
                type="button"
                onClick={() => onRespond(connection.id, 'rejected')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#F0E8D0] px-3 py-1 text-xs font-medium text-[#6F6A5C] hover:bg-[#FFFBF0] dark:border-[#3A2F1C]"
              >
                <X className="h-3.5 w-3.5" />
                Decline
              </button>
            </div>
          ) : isConnected ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4A3300] dark:text-[#FFC107]">
              <Check className="h-3.5 w-3.5" />
              Connected
            </span>
          ) : isOutgoingPending ? (
            <span className="text-xs font-medium text-[#6F6A5C] dark:text-[#B6A98D]">Pending</span>
          ) : (
            <button
              type="button"
              onClick={() => onConnect(student.id)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#FFC107] px-3.5 py-1 text-xs font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Connect
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
