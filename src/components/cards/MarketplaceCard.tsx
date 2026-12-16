import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { MarketplaceListing } from '../../types/campus';
import { formatDateShort } from '../../utils/recommendations';

interface MarketplaceCardProps {
  listing: MarketplaceListing;
  onSelect?: (listing: MarketplaceListing) => void;
}

export const MarketplaceCard: React.FC<MarketplaceCardProps> = ({ listing, onSelect }) => {
  const [imgError, setImgError] = useState(false);
  const cover = listing.imageUrls[0];

  const priceDisplay =
    listing.listingType === 'free'
      ? 'Free'
      : listing.listingType === 'exchange'
      ? 'Exchange'
      : `₹${listing.price.toLocaleString('en-IN')}`;

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300">
      {cover && !imgError ? (
        <div className="h-40 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
          <img
            src={cover}
            alt={listing.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-28 w-full items-center justify-between border-b border-slate-100 bg-slate-50 px-5">
          <div className="flex items-center gap-2.5 text-[#64748B]">
            <Package className="h-5 w-5 text-[#2563EB]" />
            <span className="text-xs font-medium">{listing.category}</span>
          </div>
          <span className="font-mono text-sm font-semibold text-[#172554] tabular-nums">
            {priceDisplay}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs text-[#64748B]">
            {listing.category} <span aria-hidden="true">·</span> {listing.condition}
            {listing.status !== 'available' && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-semibold text-[#DC2626] capitalize">{listing.status}</span>
              </>
            )}
          </p>
          <span className="font-mono text-sm font-semibold text-[#172554] tabular-nums shrink-0">
            {priceDisplay}
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-base font-semibold text-[#0F172A] line-clamp-1">
          <Link to={`/marketplace/${listing.id}`} className="hover:text-[#2563EB]">
            {listing.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-[#64748B]">{listing.description}</p>

        {listing.category === 'Event Tickets' && (
          <p className="mt-2 text-xs text-amber-700">
            Ticket transfers must comply with event organizer rules.
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5 mt-4 text-xs text-[#64748B]">
          <span className="truncate">
            {listing.sellerName} <span aria-hidden="true">·</span> {formatDateShort(listing.createdAt)}{' '}
            <span aria-hidden="true">·</span>{' '}
            <span className={listing.isDemo ? 'text-amber-700' : 'text-[#16A34A]'}>
              {listing.isDemo ? 'Sample Listing' : 'User Listing'}
            </span>
          </span>
          {onSelect ? (
            <button
              type="button"
              onClick={() => onSelect(listing)}
              className="font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
            >
              View Item
            </button>
          ) : (
            <Link
              to={`/marketplace/${listing.id}`}
              className="font-medium text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
            >
              View Item
            </Link>
          )}
        </div>
      </div>
    </article>
  );
};
