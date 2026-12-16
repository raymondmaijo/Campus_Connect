import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Package, ShoppingBag, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';
import { formatDateShort } from '../utils/recommendations';

export const MarketplaceDetailsPage: React.FC = () => {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const {
    currentUser,
    marketplaceListings,
    marketplaceInquiries,
    updateMarketplaceStatus,
    deleteMarketplaceListing,
    createMarketplaceInquiry,
  } = useApp();

  const [message, setMessage] = useState('');
  const [offeredItem, setOfferedItem] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const listing = marketplaceListings.find((l) => l.id === listingId);
  if (!listing) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-5 w-5" />}
        title="Listing not found"
        description="This marketplace listing may have been removed."
        action={
          <Link
            to="/marketplace"
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Marketplace
          </Link>
        }
      />
    );
  }

  const isOwner = listing.sellerId === currentUser?.id;
  const inquiries = marketplaceInquiries.filter((i) => i.listingId === listing.id);

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    const inquiryType =
      listing.listingType === 'free'
        ? 'claim'
        : listing.listingType === 'exchange'
        ? 'exchange'
        : 'buy';
    const res = await createMarketplaceInquiry({
      listingId: listing.id,
      inquiryType,
      message: message.trim(),
      offeredItem: offeredItem.trim() || undefined,
    });
    if (res.ok) {
      setMessage('');
      setOfferedItem('');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Marketplace
      </button>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold text-[#2563EB]">
              {listing.category} <span aria-hidden="true">·</span> {listing.condition}{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="capitalize">{listing.listingType}</span>{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="capitalize">{listing.status}</span>
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#172554]">{listing.title}</h1>
            <p className="mt-1 text-xs text-[#64748B]">
              Listed on {formatDateShort(listing.createdAt)}
            </p>
          </div>
          <span className="font-mono text-2xl font-bold text-[#172554] tabular-nums">
            {listing.listingType === 'free'
              ? 'Free'
              : listing.listingType === 'exchange'
              ? 'Exchange'
              : `₹${listing.price.toLocaleString('en-IN')}`}
          </span>
        </div>

        {listing.imageUrls.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {listing.imageUrls.map((url, idx) => (
              <img
                key={idx}
                src={url}
                alt={`${listing.title} preview ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="h-52 w-full rounded-xl border border-slate-200 object-cover"
              />
            ))}
          </div>
        ) : (
          <div className="flex h-36 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-[#64748B]">
            <Package className="h-5 w-5 text-[#2563EB]" />
            <span>No photos uploaded by seller</span>
          </div>
        )}

        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">Description</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#64748B]">
            {listing.description}
          </p>
        </div>

        {listing.exchangeFor && (
          <div className="rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#0F172A]">
            <strong>Preferred Exchange:</strong> {listing.exchangeFor}
          </div>
        )}

        {listing.category === 'Event Tickets' && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            Event ticket transfers must strictly comply with the event organizer&apos;s transfer and
            ID verification rules.
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-5 text-sm">
          <div>
            <p className="text-xs text-[#64748B]">Seller Profile</p>
            <p className="font-semibold text-[#0F172A]">{listing.sellerName}</p>
            <p className="text-xs text-[#64748B]">
              {listing.sellerDepartment} · Semester {listing.sellerSemester}
            </p>
          </div>
        </div>

        {isOwner ? (
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <p className="text-xs font-semibold text-[#0F172A]">Update Availability</p>
            <div className="flex flex-wrap gap-2">
              {(['available', 'reserved', 'sold'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => void updateMarketplaceStatus(listing.id, st)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold capitalize ${
                    listing.status === st
                      ? 'bg-[#172554] text-white'
                      : 'border border-slate-200 text-[#64748B]'
                  }`}
                >
                  Mark {st}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Listing
              </button>
            </div>
            {inquiries.length > 0 && (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-semibold text-[#0F172A]">
                  Buyer / Exchange Inquiries ({inquiries.length})
                </p>
                {inquiries.map((inq) => (
                  <div key={inq.id} className="rounded-lg bg-[#F8FAFC] p-3 text-xs">
                    <p className="font-semibold text-[#0F172A]">{inq.buyerName}</p>
                    {inq.offeredItem && (
                      <p className="text-[#2563EB]">Offered in exchange: {inq.offeredItem}</p>
                    )}
                    <p className="mt-1 text-[#64748B]">{inq.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleInquiry} className="border-t border-slate-200 pt-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#172554]">
              {listing.listingType === 'exchange'
                ? 'Propose an Exchange'
                : listing.listingType === 'free'
                ? 'Request Free Item'
                : 'Contact Seller'}
            </h2>
            {listing.listingType === 'exchange' && (
              <input
                type="text"
                value={offeredItem}
                onChange={(e) => setOfferedItem(e.target.value)}
                placeholder="What item are you offering in exchange?"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
              />
            )}
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write a message to coordinate pickup on campus..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={listing.status !== 'available'}
              className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500"
            >
              {listing.status !== 'available' ? `Item is ${listing.status}` : 'Send Inquiry'}
            </button>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this marketplace listing?"
        description="This permanently removes your item and any associated inquiries."
        confirmLabel="Delete Listing"
        danger
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          void deleteMarketplaceListing(listing.id).then((res) => {
            if (res.ok) navigate('/marketplace');
          });
        }}
      />
    </div>
  );
};
