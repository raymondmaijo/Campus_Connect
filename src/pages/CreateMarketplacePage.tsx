import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone, Upload, X } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import { MARKETPLACE_CATEGORIES, MARKETPLACE_CONDITIONS } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { MarketplaceCategory } from '../types/campus';
import { normalizeMobileNumber } from '../utils/phone';

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

export const CreateMarketplacePage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, createMarketplaceListing } = useApp();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<MarketplaceCategory>('Textbooks');
  const [condition, setCondition] = useState<'New' | 'Like New' | 'Good' | 'Fair'>('Good');
  const [listingType, setListingType] = useState<'sell' | 'free'>('sell');
  const [price, setPrice] = useState('350');
  const [contactPhone, setContactPhone] = useState(currentUser?.phoneNumber ?? '');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [ticketRulesAck, setTicketRulesAck] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!contactPhone && currentUser?.phoneNumber) {
      setContactPhone(currentUser.phoneNumber);
    }
  }, [currentUser?.phoneNumber, contactPhone]);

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
    const numericPrice = Number(price);
    if (
      listingType === 'sell' &&
      (!Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 99999999)
    ) {
      setError('Please enter a valid positive price (up to ₹9,99,99,999) for Sell listings.');
      return;
    }
    if (category === 'Event Tickets' && !ticketRulesAck) {
      setError('You must confirm compliance with the event organizer’s ticket transfer rules.');
      return;
    }

    const phoneCheck = normalizeMobileNumber(contactPhone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'A valid contact mobile phone number is required.');
      return;
    }

    setSaving(true);
    const res = await createMarketplaceListing({
      title: title.trim(),
      description: description.trim(),
      category,
      condition,
      listingType,
      price: listingType === 'sell' ? Math.round(numericPrice * 100) / 100 : 0,
      imageUrls,
      organizerRulesAcknowledged: category === 'Event Tickets' ? ticketRulesAck : false,
      contactPhone: phoneCheck.e164,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to publish listing.');
      return;
    }

    navigate('/marketplace');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-5 sm:px-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[15px] font-medium text-[#4A3300] hover:bg-white dark:text-[#FFC107] dark:hover:bg-[#261F12]"
      >
        <ArrowLeft className="h-5 w-5" />
        Back to Marketplace
      </button>

      <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
          Sell or give away
        </h1>
        <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
          Post textbooks, calculators, lab coats, or kits for students on campus.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            {(['sell', 'free'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setListingType(t)}
                className={`min-h-[46px] rounded-full border text-[15px] font-semibold capitalize transition-colors ${
                  listingType === t
                    ? 'border-[#FFC107] bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                    : 'border-[#F0E8D0] text-[#6F6A5C] dark:border-[#3A2F1C] dark:text-[#B6A98D]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Item title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Operating System Concepts 10th Edition"
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                className={inputClass}
              >
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Condition
              </label>
              <select
                value={condition}
                onChange={(e) =>
                  setCondition(e.target.value as 'New' | 'Like New' | 'Good' | 'Fair')
                }
                className={inputClass}
              >
                {MARKETPLACE_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c === 'Like New' ? 'Like new' : c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {listingType === 'sell' && (
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Price (₹)
              </label>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Details
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include edition, included accessories, or pickup spot..."
              className="mt-1.5 w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          <div>
            <label
              htmlFor="mp-contact-phone"
              className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
            >
              Mobile number *
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
              <input
                id="mp-contact-phone"
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
              />
            </div>
            <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              Required so buyers can call or arrange pickup on campus.
            </p>
          </div>

          {category === 'Event Tickets' && (
            <label className="flex items-start gap-2.5 rounded-xl border border-[#F5A623]/40 bg-[#F5A623]/10 p-3.5 text-sm text-[#8A5300] dark:text-[#F5A623]">
              <input
                type="checkbox"
                checked={ticketRulesAck}
                onChange={(e) => setTicketRulesAck(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-[#F5A623]"
              />
              <span>
                I confirm this ticket transfer follows the organizer&apos;s transfer rules and is
                not listed above face value.
              </span>
            </label>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Photos (up to 4)
            </label>
            <label className="mt-1.5 flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#4A3300]/50 bg-[#FFFBF0] px-4 py-3 text-sm font-medium text-[#4A3300] hover:bg-[#FFF3C4]/40 dark:bg-[#1B160C] dark:text-[#FFC107]">
              <Upload className="h-4 w-4" />
              {uploading ? 'Uploading...' : `${imageUrls.length} / 4 added · Tap to add`}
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
                    className="relative overflow-hidden rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] dark:border-[#3A2F1C]"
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
                      className="absolute right-1 top-1 rounded-full bg-[#1F1A0F]/75 p-1 text-white hover:bg-[#EA0038]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="min-h-[46px] rounded-full border border-[#F0E8D0] px-5 py-2 text-[15px] font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-[46px] rounded-full bg-[#FFC107] px-6 py-2 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
            >
              {uploading ? 'Uploading...' : saving ? 'Posting...' : 'Post listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
