import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, X } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import { MARKETPLACE_CATEGORIES, MARKETPLACE_CONDITIONS } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { MarketplaceCategory } from '../types/campus';

export const CreateMarketplacePage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, createMarketplaceListing } = useApp();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MarketplaceCategory>('Textbooks');
  const [condition, setCondition] = useState<'New' | 'Like New' | 'Good' | 'Fair'>('Good');
  const [listingType, setListingType] = useState<'sell' | 'exchange' | 'free'>('sell');
  const [price, setPrice] = useState('350');
  const [exchangeFor, setExchangeFor] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [ticketRulesAck, setTicketRulesAck] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4);
    e.target.value = '';
    if (files.length === 0) return;
    if (!currentUser) {
      setError('Please sign in before uploading product images.');
      return;
    }
    setUploading(true);
    setError(null);
    const uploaded: string[] = [];
    for (const file of files) {
      const res = await uploadCampusImage(file, 'marketplace', currentUser.id);
      if (res.error) {
        setError(res.error);
        setUploading(false);
        return;
      }
      uploaded.push(res.url);
    }
    setImageUrls((prev) => [...prev, ...uploaded].slice(0, 4));
    setUploading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3 || description.trim().length < 10) {
      setError('Please enter a clear product name and description.');
      return;
    }
    if (listingType === 'sell' && (Number.isNaN(Number(price)) || Number(price) <= 0)) {
      setError('Please enter a valid positive price for Sell listings.');
      return;
    }
    if (listingType === 'exchange' && !exchangeFor.trim()) {
      setError('Specify what item you are looking to exchange for.');
      return;
    }
    if (category === 'Event Tickets' && !ticketRulesAck) {
      setError('You must confirm compliance with the event organizer’s ticket transfer rules.');
      return;
    }

    setSaving(true);
    const res = await createMarketplaceListing({
      title: title.trim(),
      description: description.trim(),
      category,
      condition,
      listingType,
      price: listingType === 'sell' ? Number(price) : 0,
      exchangeFor: listingType === 'exchange' ? exchangeFor.trim() : undefined,
      imageUrls,
      organizerRulesAcknowledged: category === 'Event Tickets' ? ticketRulesAck : false,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to publish listing.');
      return;
    }

    navigate('/marketplace');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Marketplace
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Create Marketplace Listing
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          List textbooks, calculators, lab coats, or hardware kits to sell, exchange, or give free.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-3 gap-2.5">
            {(['sell', 'exchange', 'free'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setListingType(t)}
                className={`rounded-xl border py-2.5 text-sm font-semibold capitalize transition-colors ${
                  listingType === t
                    ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                    : 'border-slate-200 text-[#64748B]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Item Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Operating System Concepts 10th Edition"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Condition</label>
              <select
                value={condition}
                onChange={(e) =>
                  setCondition(e.target.value as 'New' | 'Like New' | 'Good' | 'Fair')
                }
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {MARKETPLACE_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {listingType === 'sell' && (
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Price (INR)</label>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {listingType === 'exchange' && (
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                What would you like in exchange?
              </label>
              <input
                type="text"
                value={exchangeFor}
                onChange={(e) => setExchangeFor(e.target.value)}
                placeholder="e.g., Arduino Mega or Sem 5 Algorithms textbook"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include edition, included accessories, or pickup convenience..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          {category === 'Event Tickets' && (
            <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <input
                type="checkbox"
                checked={ticketRulesAck}
                onChange={(e) => setTicketRulesAck(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-amber-400"
              />
              <span>
                I confirm this ticket transfer complies with the official event organizer&apos;s
                transfer rules and is not listed above face value.
              </span>
            </label>
          )}

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">
              Photos (up to 4 images)
            </label>
            <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-[#172554] hover:border-[#2563EB]">
              <Upload className="h-4 w-4 text-[#2563EB]" />
              {uploading
                ? 'Optimizing & uploading...'
                : `${imageUrls.length} / 4 image(s) attached — Click to add`}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                disabled={uploading || imageUrls.length >= 4}
                onChange={handleImages}
                className="hidden"
              />
            </label>
            {imageUrls.length > 0 && (
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {imageUrls.map((url, idx) => (
                  <div
                    key={`${url.slice(0, 24)}-${idx}`}
                    className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                  >
                    <img
                      src={url}
                      alt={`Listing upload ${idx + 1}`}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setImageUrls((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                      }
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-1 text-white hover:bg-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#0F172A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {uploading ? 'Uploading Photos...' : saving ? 'Publishing...' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
