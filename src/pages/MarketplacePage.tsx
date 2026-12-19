import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Phone,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { MarketplaceCard } from '../components/cards/MarketplaceCard';
import { ConfirmDialog, EmptyState } from '../components/ui/StateViews';
import { MARKETPLACE_CATEGORIES } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { MarketplaceListing } from '../types/campus';
import { getSafeTelHref } from '../utils/phone';
import { formatDateShort } from '../utils/recommendations';

const CONDITION_LABEL: Record<MarketplaceListing['condition'], string> = {
  New: 'New',
  'Like New': 'Like new',
  Good: 'Good',
  Fair: 'Fair',
};

export const MarketplacePage: React.FC = () => {
  const {
    currentUser,
    marketplaceListings,
    marketplaceInquiries,
    updateMarketplaceStatus,
    deleteMarketplaceListing,
    createMarketplaceInquiry,
  } = useApp();

  const [category, setCategory] = useState('all');
  const [listingType, setListingType] = useState<'all' | 'sell' | 'free'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = marketplaceListings.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (listingType !== 'all' && item.listingType !== listingType) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [marketplaceListings, category, listingType, sortBy, search]);

  const selected =
    filtered.find((l) => l.id === selectedId) ?? filtered[0] ?? null;

  const selectedInquiries = selected
    ? marketplaceInquiries.filter((i) => i.listingId === selected.id)
    : [];

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !inquiryMessage.trim()) return;
    const inquiryType = selected.listingType === 'free' ? 'claim' : 'buy';
    const res = await createMarketplaceInquiry({
      listingId: selected.id,
      inquiryType,
      message: inquiryMessage.trim(),
    });
    if (res.ok) {
      setInquiryMessage('');
    }
  };

  const renderDetail = (item: MarketplaceListing) => {
    const isFree = item.listingType === 'free';
    const priceDisplay = isFree ? 'Free' : `₹${item.price.toLocaleString('en-IN')}`;
    const telHref = getSafeTelHref(item.contactPhone);

    return (
      <div className="flex h-full flex-col bg-white dark:bg-[#261F12]">
        <div className="flex items-center justify-between gap-3 border-b border-[#F0E8D0] px-5 py-3.5 dark:border-[#3A2F1C]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              aria-label="Back to Marketplace"
              className="rounded-full p-2 text-[#6F6A5C] hover:bg-[#FFFBF0] lg:hidden dark:text-[#B6A98D]"
            >
              <X className="h-5 w-5" />
            </button>
            <h2 className="truncate text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
              Item details
            </h2>
          </div>

          <Link
            to={`/marketplace/${item.id}`}
            className="text-sm font-medium text-[#4A3300] hover:underline whitespace-nowrap dark:text-[#FFC107]"
          >
            Open page
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {item.imageUrls.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {item.imageUrls.map((url, idx) => (
                <img
                  key={idx}
                  src={url}
                  alt={`${item.title} ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-52 w-full rounded-2xl object-cover bg-[#FFFBF0]"
                />
              ))}
            </div>
          )}

          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                <span>{item.category}</span>
                <span>·</span>
                <span>{CONDITION_LABEL[item.condition]}</span>
                <span>·</span>
                <span>{formatDateShort(item.createdAt)}</span>
                {item.isDemo && (
                  <span className="rounded-full bg-[#FFFBF0] px-2 py-0.5 font-medium dark:bg-[#3A2F1C]">
                    Sample
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 text-2xl font-bold text-[#1F1A0F] dark:text-[#FAF3E0]">
                {item.title}
              </h3>
            </div>
            <span
              className={`shrink-0 text-2xl font-bold tabular-nums ${
                isFree ? 'text-[#4A3300] dark:text-[#FFC107]' : 'text-[#1F1A0F] dark:text-[#FAF3E0]'
              }`}
            >
              {priceDisplay}
            </span>
          </div>

          <p className="text-[16px] leading-relaxed whitespace-pre-line text-[#1F1A0F] dark:text-[#FAF3E0]">
            {item.description}
          </p>

          {item.category === 'Event Tickets' && (
            <p className="rounded-xl bg-[#FFF8E6] px-4 py-3 text-sm text-[#7A5200] dark:bg-[#2B2415] dark:text-[#F5A623]">
              Ticket transfers must follow the organizer&apos;s rules.
            </p>
          )}

          <div className="rounded-2xl bg-[#FFFBF0] px-4 py-3.5 text-sm dark:bg-[#1B160C]">
            <p className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">{item.sellerName}</p>
            <p className="text-[#6F6A5C] dark:text-[#B6A98D]">
              {item.sellerDepartment} · Sem {item.sellerSemester}
            </p>
            {item.contactPhone && (
              <p className="mt-2 inline-flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#4A3300]" />
                {telHref ? (
                  <a href={telHref} className="font-semibold text-[#4A3300] hover:underline">
                    {item.contactPhone}
                  </a>
                ) : (
                  <span className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                    {item.contactPhone}
                  </span>
                )}
              </p>
            )}
          </div>

          {item.sellerId === currentUser?.id ? (
            <div className="space-y-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
              <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">Status</p>
              <div className="flex flex-wrap gap-2">
                {(['available', 'reserved', 'sold'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={async () => {
                      await updateMarketplaceStatus(item.id, st);
                    }}
                    className={`min-h-[38px] rounded-full px-4 py-1.5 text-sm font-medium capitalize ${
                      item.status === st
                        ? 'bg-[#4A3300] text-white dark:bg-[#FFC107] dark:text-[#3B2A00]'
                        : 'border border-[#F0E8D0] text-[#6F6A5C] dark:border-[#3A2F1C]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setDeleteTargetId(item.id)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#EA0038]/25 px-4 py-1.5 text-sm font-medium text-[#EA0038] hover:bg-[#EA0038]/5"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
              {selectedInquiries.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                    Messages ({selectedInquiries.length})
                  </p>
                  {selectedInquiries.map((inq) => (
                    <div key={inq.id} className="rounded-xl bg-[#FFFBF0] p-3 text-sm dark:bg-[#1B160C]">
                      <p className="font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {inq.buyerName}
                      </p>
                      <p className="mt-0.5 text-[#6F6A5C] dark:text-[#B6A98D]">{inq.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleInquiry} className="space-y-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
              <p className="text-[15px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                {isFree ? 'Ask for this item' : 'Message seller'}
              </p>
              <textarea
                rows={2}
                value={inquiryMessage}
                onChange={(e) => setInquiryMessage(e.target.value)}
                placeholder="Write a short message to arrange pickup..."
                className="w-full rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[15px] text-[#1F1A0F] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
              />
              <button
                type="submit"
                disabled={item.status !== 'available'}
                className="min-h-[46px] w-full rounded-full bg-[#FFC107] px-5 py-2.5 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:bg-[#F0E8D0] disabled:text-[#6F6A5C]"
              >
                {item.status !== 'available' ? `Item is ${item.status}` : 'Send message'}
              </button>
            </form>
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
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">Marketplace</h1>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F0E8D0] px-3.5 py-1.5 text-sm font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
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
              placeholder="Search books, calculators, gear"
              className="min-h-[42px] w-full rounded-full bg-[#FFFBF0] py-2 pl-10 pr-4 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:outline-none focus:ring-2 focus:ring-[#FFC107]/50 dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                ['all', 'All'],
                ['sell', 'Sell'],
                ['free', 'Free'],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setListingType(t)}
                className={`min-h-[34px] rounded-full px-4 py-1 text-sm font-medium transition-colors ${
                  listingType === t
                    ? 'bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/30 dark:text-[#FFC107]'
                    : 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filtersOpen && (
            <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-3.5 sm:grid-cols-2 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
              >
                <option value="all">All categories</option>
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sort items"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'price-asc' | 'price-desc')}
                className="min-h-[40px] rounded-xl border border-[#F0E8D0] bg-white px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#261F12]"
              >
                <option value="newest">Newest</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F0E8D0] dark:divide-[#3A2F1C]">
          {filtered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<ShoppingBag className="h-6 w-6" />}
                title="No items found"
                description="Tap + to sell or give away an item."
              />
            </div>
          ) : (
            filtered.map((listing) => (
              <MarketplaceCard
                key={listing.id}
                listing={listing}
                selected={selected?.id === listing.id}
                onSelect={(item) => {
                  setSelectedId(item.id);
                  setMobileDetailOpen(true);
                }}
              />
            ))
          )}
        </div>
      </div>

      {/* Desktop Right Detail Pane */}
      <div className="hidden min-w-0 flex-1 flex-col bg-[#FFFBF0] lg:flex dark:bg-[#1B160C]">
        {selected ? (
          renderDetail(selected)
        ) : (
          <div className="flex flex-1 items-center justify-center p-10 text-[#6F6A5C] dark:text-[#B6A98D]">
            Select an item to view details.
          </div>
        )}
      </div>

      {/* Mobile Full-screen Detail */}
      {mobileDetailOpen && selected && (
        <div className="fixed inset-0 z-40 flex flex-col bg-white lg:hidden dark:bg-[#261F12]">
          {renderDetail(selected)}
        </div>
      )}

      {/* Round Green Floating Action Button */}
      <Link
        to="/marketplace/new"
        aria-label="Sell"
        title="Sell"
        className="fixed bottom-24 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFC107] text-[#3B2A00] shadow-lg transition-transform hover:scale-105 lg:bottom-6 lg:right-6"
      >
        <Plus className="h-7 w-7" />
      </Link>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete this listing?"
        description="This removes your item and all messages."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (deleteTargetId) {
            const res = await deleteMarketplaceListing(deleteTargetId);
            if (res.ok) {
              setSelectedId(null);
              setMobileDetailOpen(false);
            }
          }
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
