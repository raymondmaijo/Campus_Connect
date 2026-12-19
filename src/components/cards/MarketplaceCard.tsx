import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { MarketplaceListing } from '../../types/campus';
import { formatDateShort } from '../../utils/recommendations';

interface MarketplaceCardProps {
  listing: MarketplaceListing;
  selected?: boolean;
  onSelect?: (listing: MarketplaceListing) => void;
}

const CONDITION_LABEL: Record<MarketplaceListing['condition'], string> = {
  New: 'New',
  'Like New': 'Like new',
  Good: 'Good',
  Fair: 'Fair',
};

export const MarketplaceCard: React.FC<MarketplaceCardProps> = ({
  listing,
  selected = false,
  onSelect,
}) => {
  const [imgError, setImgError] = useState(false);
  const cover = listing.imageUrls[0];
  const isFree = listing.listingType === 'free';
  const priceDisplay = isFree ? 'Free' : `₹${listing.price.toLocaleString('en-IN')}`;

  return (
    <article
      onClick={() => onSelect?.(listing)}
      className={`flex items-start gap-3.5 px-4 py-3.5 transition-colors ${
        onSelect ? 'cursor-pointer' : ''
      } ${
        selected
          ? 'bg-[#FFF3C4] dark:bg-[#3A2F1C]'
          : 'bg-white hover:bg-[#FFFBF0]/70 dark:bg-[#261F12] dark:hover:bg-[#3A2F1C]/60'
      }`}
    >
      {cover && !imgError ? (
        <img
          src={cover}
          alt={listing.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-14 w-14 shrink-0 rounded-xl object-cover bg-[#FFFBF0]"
        />
      ) : (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#FFFBF0] text-[#4A3300] dark:bg-[#3A2F1C] dark:text-[#FFC107]">
          <Package className="h-6 w-6" />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {onSelect ? (
              <h3 className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] dark:text-[#FAF3E0]">
                {listing.title}
              </h3>
            ) : (
              <Link
                to={`/marketplace/${listing.id}`}
                className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#1F1A0F] hover:text-[#4A3300] dark:text-[#FAF3E0]"
              >
                {listing.title}
              </Link>
            )}
          </div>
          <span
            className={`shrink-0 whitespace-nowrap text-lg font-bold tabular-nums ${
              isFree ? 'text-[#4A3300] dark:text-[#FFC107]' : 'text-[#1F1A0F] dark:text-[#FAF3E0]'
            }`}
          >
            {priceDisplay}
          </span>
        </div>

        <p className="mt-0.5 truncate text-[14px] text-[#6F6A5C] dark:text-[#B6A98D]">
          {listing.category} · {CONDITION_LABEL[listing.condition]} · {formatDateShort(listing.createdAt)}
          {listing.status !== 'available' && (
            <span className="font-semibold text-[#EA0038] capitalize"> · {listing.status}</span>
          )}
        </p>

        {listing.category === 'Event Tickets' && (
          <p className="mt-1 text-xs text-[#F5A623]">
            Check organizer rules before transferring tickets.
          </p>
        )}

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
            <span className="truncate">{listing.sellerName}</span>
            {listing.isDemo && (
              <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 text-[11px] font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                Sample
              </span>
            )}
          </div>

          {onSelect ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(listing);
              }}
              className="text-sm font-medium text-[#4A3300] hover:underline dark:text-[#FFC107]"
            >
              View
            </button>
          ) : (
            <Link
              to={`/marketplace/${listing.id}`}
              className="text-sm font-medium text-[#4A3300] hover:underline dark:text-[#FFC107]"
            >
              View
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};
