import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import { MarketplaceCard } from '../components/cards/MarketplaceCard';
import { ConfirmDialog, EmptyState } from '../components/ui/StateViews';
import { MARKETPLACE_CATEGORIES } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { MarketplaceListing } from '../types/campus';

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
  const [listingType, setListingType] = useState<'all' | 'sell' | 'exchange' | 'free'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<MarketplaceListing | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [offeredItem, setOfferedItem] = useState('');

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

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !inquiryMessage.trim()) return;
    const inquiryType =
      selected.listingType === 'free'
        ? 'claim'
        : selected.listingType === 'exchange'
        ? 'exchange'
        : 'buy';
    const res = await createMarketplaceInquiry({
      listingId: selected.id,
      inquiryType,
      message: inquiryMessage.trim(),
      offeredItem: offeredItem.trim() || undefined,
    });
    if (res.ok) {
      setInquiryMessage('');
      setOfferedItem('');
    }
  };

  const selectedInquiries = selected
    ? marketplaceInquiries.filter((i) => i.listingId === selected.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">Student Marketplace</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Buy, sell, exchange, or give away textbooks, calculators, lab gear, and equipment on campus.
          </p>
        </div>

        <Link
          to="/marketplace/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Create Listing
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['all', 'sell', 'exchange', 'free'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setListingType(t)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                listingType === t ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
              }`}
            >
              {t === 'all' ? 'All Types' : t}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by marketplace category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="all">All Categories</option>
            {MARKETPLACE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort marketplace items"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'price-asc' | 'price-desc')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A]"
          >
            <option value="newest">Newest First</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search textbooks, kits..."
              className="rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="h-5 w-5" />}
          title="No marketplace items found"
          description="Try clearing your filters or list an unused academic item for peers."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((listing) => (
            <MarketplaceCard key={listing.id} listing={listing} onSelect={setSelected} />
          ))}
        </div>
      )}

      {/* Item Detail & Seller Contact Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#2563EB]">
                  {selected.category} <span aria-hidden="true">·</span> {selected.condition}{' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="capitalize">{selected.listingType}</span>
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#172554]">
                  <Link
                    to={`/marketplace/${selected.id}`}
                    onClick={() => setSelected(null)}
                    className="hover:text-[#2563EB] hover:underline"
                  >
                    {selected.title}
                  </Link>
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close item details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected.imageUrls.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {selected.imageUrls.map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt={`${selected.title} ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-36 w-full rounded-lg object-cover border border-slate-200"
                  />
                ))}
              </div>
            )}

            <p className="mt-4 text-sm leading-relaxed text-[#64748B]">{selected.description}</p>

            {selected.exchangeFor && (
              <p className="mt-3 rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#0F172A]">
                <strong>Preferred exchange:</strong> {selected.exchangeFor}
              </p>
            )}

            {selected.category === 'Event Tickets' && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                Event ticket transfers must strictly comply with the event organizer&apos;s transfer
                and ID verification rules.
              </p>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-[#64748B]">
              <div>
                <p className="font-semibold text-[#0F172A]">{selected.sellerName}</p>
                <p>
                  {selected.sellerDepartment} · Sem {selected.sellerSemester}
                </p>
              </div>
              <span className="font-mono text-lg font-bold text-[#172554] tabular-nums">
                {selected.listingType === 'free'
                  ? 'Free'
                  : selected.listingType === 'exchange'
                  ? 'Exchange'
                  : `₹${selected.price.toLocaleString('en-IN')}`}
              </span>
            </div>

            {selected.sellerId === currentUser?.id ? (
              <div className="mt-5 space-y-3 border-t border-slate-200 pt-4">
                <p className="text-xs font-semibold text-[#0F172A]">Manage Listing Status</p>
                <div className="flex flex-wrap gap-2">
                  {(['available', 'reserved', 'sold'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        void updateMarketplaceStatus(selected.id, st);
                        setSelected({ ...selected, status: st });
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                        selected.status === st
                          ? 'bg-[#172554] text-white'
                          : 'border border-slate-200 text-[#64748B]'
                      }`}
                    >
                      Mark {st}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(selected.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Listing
                  </button>
                </div>
                {selectedInquiries.length > 0 && (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs font-semibold text-[#0F172A]">
                      Inquiries ({selectedInquiries.length})
                    </p>
                    {selectedInquiries.map((inq) => (
                      <div key={inq.id} className="rounded-lg bg-[#F8FAFC] p-3 text-xs">
                        <p className="font-semibold text-[#0F172A]">{inq.buyerName}</p>
                        {inq.offeredItem && (
                          <p className="text-[#2563EB]">Offered: {inq.offeredItem}</p>
                        )}
                        <p className="mt-1 text-[#64748B]">{inq.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleInquiry} className="mt-5 space-y-3 border-t border-slate-200 pt-4">
                <p className="text-xs font-semibold text-[#172554]">
                  {selected.listingType === 'exchange'
                    ? 'Propose an Exchange'
                    : selected.listingType === 'free'
                    ? 'Request Free Item'
                    : 'Contact Seller'}
                </p>
                {selected.listingType === 'exchange' && (
                  <input
                    type="text"
                    value={offeredItem}
                    onChange={(e) => setOfferedItem(e.target.value)}
                    placeholder="What item are you offering in exchange?"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                )}
                <textarea
                  rows={2}
                  value={inquiryMessage}
                  onChange={(e) => setInquiryMessage(e.target.value)}
                  placeholder="Write a message to coordinate pickup on campus..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={selected.status !== 'available'}
                  className="w-full rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500"
                >
                  {selected.status !== 'available' ? `Item is ${selected.status}` : 'Send Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete this marketplace listing?"
        description="This permanently removes your item and any associated inquiries."
        confirmLabel="Delete Listing"
        danger
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) {
            void deleteMarketplaceListing(deleteTargetId);
            setSelected(null);
          }
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
};
