import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Package, Phone, ShoppingBag, Trash2 } from 'lucide-react';
import { ConfirmDialog, EmptyState } from '../components/ui/StateViews';
import { useApp } from '../context/AppContext';
import { getSafeTelHref } from '../utils/phone';
import { formatDateShort } from '../utils/recommendations';

function shortCondition(condition: string): string {
  if (condition === 'Like New') return 'Like new';
  return condition;
}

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
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const listing = marketplaceListings.find((l) => l.id === listingId);
  if (!listing) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-5 w-5" />}
        title="Item not found"
        description="This listing may have been removed."
        action={
          <Link
            to="/marketplace"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#FFC107] px-5 py-2.5 text-sm font-semibold text-[#3B2A00] hover:bg-[#E59F00]"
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
    const inquiryType = listing.listingType === 'free' ? 'claim' : 'buy';
    const res = await createMarketplaceInquiry({
      listingId: listing.id,
      inquiryType,
      message: message.trim(),
    });
    if (res.ok) {
      setMessage('');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-5 sm:px-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[15px] font-medium text-[#4A3300] hover:bg-white dark:text-[#FFC107] dark:hover:bg-[#261F12]"
      >
        <ArrowLeft className="h-5 w-5" />
        Back to Marketplace
      </button>

      <div className="space-y-6 overflow-hidden rounded-2xl border border-[#F0E8D0] bg-white p-5 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#F0E8D0] pb-5 sm:flex-row sm:items-start dark:border-[#3A2F1C]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
              <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 font-medium text-[#1F1A0F] dark:bg-[#3A2F1C] dark:text-[#FAF3E0]">
                {listing.category}
              </span>
              <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                {shortCondition(listing.condition)}
              </span>
              <span className="capitalize">{listing.status}</span>
              {listing.isDemo && (
                <span className="rounded-full bg-[#FFFBF0] px-2.5 py-0.5 text-xs font-medium text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]">
                  Sample
                </span>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-bold leading-tight text-[#1F1A0F] dark:text-[#FAF3E0]">
              {listing.title}
            </h1>
            <p className="mt-1 text-sm text-[#6F6A5C] tabular-nums dark:text-[#B6A98D]">
              Posted {formatDateShort(listing.createdAt)}
            </p>
          </div>
          <span
            className={`shrink-0 text-3xl font-bold tabular-nums ${
              listing.listingType === 'free'
                ? 'text-[#4A3300] dark:text-[#FFC107]'
                : 'text-[#4A3300] dark:text-[#FAF3E0]'
            }`}
          >
            {listing.listingType === 'free'
              ? 'Free'
              : `₹${listing.price.toLocaleString('en-IN')}`}
          </span>
        </div>

        {listing.imageUrls.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {listing.imageUrls.map((url, idx) => (
              <img
                key={idx}
                src={url}
                alt={`${listing.title} photo ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="h-56 w-full rounded-2xl border border-[#F0E8D0] object-cover dark:border-[#3A2F1C]"
              />
            ))}
          </div>
        ) : (
          <div className="flex h-36 items-center justify-center gap-2 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] text-[15px] text-[#6F6A5C] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#B6A98D]">
            <Package className="h-5 w-5 text-[#4A3300]" />
            <span>No photos added</span>
          </div>
        )}

        <div>
          <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">Details</h2>
          <p className="mt-2 whitespace-pre-line text-[16px] leading-relaxed text-[#1F1A0F] dark:text-[#FAF3E0]">
            {listing.description}
          </p>
        </div>

        {listing.category === 'Event Tickets' && (
          <p className="rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/10 px-4 py-3 text-sm text-[#8A5300] dark:text-[#F5A623]">
            Event ticket transfers must follow the organizer&apos;s transfer and ID rules.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0E8D0] pt-5 dark:border-[#3A2F1C]">
          <div>
            <p className="text-xs text-[#6F6A5C] dark:text-[#B6A98D]">Posted by</p>
            <p className="text-[16px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
              {listing.sellerName}
            </p>
            <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
              {listing.sellerDepartment} · Semester {listing.sellerSemester}
            </p>
          </div>
          {listing.contactPhone && (() => {
            const telHref = getSafeTelHref(listing.contactPhone);
            return (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2 text-sm dark:border-[#3A2F1C] dark:bg-[#1B160C]">
                <Phone className="h-4 w-4 text-[#4A3300]" />
                {telHref ? (
                  <a
                    href={telHref}
                    className="font-semibold text-[#4A3300] hover:underline"
                  >
                    {listing.contactPhone}
                  </a>
                ) : (
                  <span className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                    {listing.contactPhone}
                  </span>
                )}
              </div>
            );
          })()}
        </div>

        {isOwner ? (
          <div className="space-y-4 border-t border-[#F0E8D0] pt-5 dark:border-[#3A2F1C]">
            <p className="text-sm font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
              Update status
            </p>
            <div className="flex flex-wrap gap-2">
              {(['available', 'reserved', 'sold'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => void updateMarketplaceStatus(listing.id, st)}
                  className={`min-h-[42px] rounded-full px-4 py-2 text-sm font-medium capitalize transition-colors ${
                    listing.status === st
                      ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                      : 'border border-[#F0E8D0] text-[#6F6A5C] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#B6A98D]'
                  }`}
                >
                  Mark {st}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#EA0038]/30 px-4 py-2 text-sm font-medium text-[#EA0038] hover:bg-[#EA0038]/10"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            </div>
            {inquiries.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  Messages ({inquiries.length})
                </p>
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="rounded-2xl bg-[#FFFBF0] p-3.5 text-[15px] dark:bg-[#1B160C]"
                  >
                    <p className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                      {inq.buyerName}
                    </p>
                    <p className="mt-1 text-[#6F6A5C] dark:text-[#B6A98D]">{inq.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleInquiry}
            className="space-y-3 border-t border-[#F0E8D0] pt-5 dark:border-[#3A2F1C]"
          >
            <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
              {listing.listingType === 'free' ? 'Ask for this item' : 'Message seller'}
            </h2>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write a quick message to arrange pickup on campus..."
              className="w-full rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
            <button
              type="submit"
              disabled={listing.status !== 'available'}
              className="min-h-[46px] rounded-full bg-[#FFC107] px-6 py-2.5 text-[15px] font-semibold text-[#3B2A00] transition-colors hover:bg-[#E59F00] disabled:cursor-not-allowed disabled:bg-[#F0E8D0] disabled:text-[#6F6A5C] dark:disabled:bg-[#3A2F1C] dark:disabled:text-[#B6A98D]"
            >
              {listing.status !== 'available' ? `Item is ${listing.status}` : 'Send message'}
            </button>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete this listing?"
        description="This permanently removes your item and any messages about it."
        confirmLabel="Delete"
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
