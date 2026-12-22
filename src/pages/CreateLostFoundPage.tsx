import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone, Trash2, Upload } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import { COMMON_CAMPUS_LOCATIONS, LOST_FOUND_CATEGORIES } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { LostFoundCategory } from '../types/campus';
import { normalizeMobileNumber } from '../utils/phone';

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

export const CreateLostFoundPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, createLostFoundReport } = useApp();

  const [reportType, setReportType] = useState<'lost' | 'found'>('lost');
  const [itemName, setItemName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<LostFoundCategory>('Academic Items');
  const [location, setLocation] = useState(COMMON_CAMPUS_LOCATIONS[0]);
  const [incidentAt, setIncidentAt] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  });
  const [contactPhone, setContactPhone] = useState(currentUser?.phoneNumber ?? '');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!contactPhone && currentUser?.phoneNumber) {
      setContactPhone(currentUser.phoneNumber);
    }
  }, [currentUser?.phoneNumber, contactPhone]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!currentUser) {
      setError('Please sign in before uploading an image.');
      return;
    }
    setUploading(true);
    setError(null);
    const res = await uploadCampusImage(file, 'lost-found', currentUser.id);
    setUploading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setImageUrl(res.url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (itemName.trim().length < 3 || description.trim().length < 10 || !location.trim()) {
      setError('Please enter item name, campus location, and a clear description.');
      return;
    }

    const parsedIncident = new Date(incidentAt);
    if (!incidentAt || Number.isNaN(parsedIncident.getTime())) {
      setError('Please select a valid date and time for the incident.');
      return;
    }

    const phoneCheck = normalizeMobileNumber(contactPhone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'A valid contact mobile phone number is required.');
      return;
    }

    setSaving(true);
    const res = await createLostFoundReport({
      reportType,
      itemName: itemName.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      incidentAt: parsedIncident.toISOString(),
      imageUrl: imageUrl || undefined,
      contactChannel: 'Protected In-App Relay',
      contactPhone: phoneCheck.e164,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to submit report.');
      return;
    }

    navigate('/lost-found');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-5 sm:px-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[15px] font-medium text-[#4A3300] hover:bg-white dark:text-[#FFC107] dark:hover:bg-[#261F12]"
      >
        <ArrowLeft className="h-5 w-5" />
        Back to Lost and Found
      </button>

      <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">Report item</h1>
        <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
          Reports stay up for 30 days. Add your mobile number so the owner or finder can reach you.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setReportType('lost')}
              className={`min-h-[48px] rounded-full border text-[15px] font-semibold transition-colors ${
                reportType === 'lost'
                  ? 'border-[#EA0038] bg-[#EA0038]/10 text-[#EA0038]'
                  : 'border-[#F0E8D0] text-[#6F6A5C] dark:border-[#3A2F1C] dark:text-[#B6A98D]'
              }`}
            >
              I lost something
            </button>
            <button
              type="button"
              onClick={() => setReportType('found')}
              className={`min-h-[48px] rounded-full border text-[15px] font-semibold transition-colors ${
                reportType === 'found'
                  ? 'border-[#FFC107] bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                  : 'border-[#F0E8D0] text-[#6F6A5C] dark:border-[#3A2F1C] dark:text-[#B6A98D]'
              }`}
            >
              I found something
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Item name
            </label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Casio fx-991EX calculator"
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
                onChange={(e) => setCategory(e.target.value as LostFoundCategory)}
                className={inputClass}
              >
                {LOST_FOUND_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Date and time
              </label>
              <input
                type="datetime-local"
                value={incidentAt}
                onChange={(e) => setIncidentAt(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Place on campus
            </label>
            <input
              type="text"
              list="campus-locations"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Central Library, 2nd floor"
              className={inputClass}
            />
            <datalist id="campus-locations">
              {COMMON_CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Details
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Color, brand, stickers, or where exactly you saw it..."
              className="mt-1.5 w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          <div>
            <label
              htmlFor="lf-contact-phone"
              className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
            >
              Mobile number *
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
              <input
                id="lf-contact-phone"
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
              />
            </div>
            <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              Required so the owner or finder can contact you directly.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Photo (optional)
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <label className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#4A3300]/50 bg-[#FFFBF0] px-4 py-3 text-sm font-medium text-[#4A3300] hover:bg-[#FFF3C4]/40 dark:bg-[#1B160C] dark:text-[#FFC107]">
                <Upload className="h-4 w-4" />
                {uploading ? 'Uploading...' : imageUrl ? 'Change photo' : 'Upload photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="inline-flex min-h-[48px] items-center gap-1 rounded-xl border border-[#EA0038]/30 px-3.5 text-sm font-medium text-[#EA0038] hover:bg-[#EA0038]/10"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              )}
            </div>
            {imageUrl && (
              <div className="mt-2.5 flex justify-center rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] p-3 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
                <img
                  src={imageUrl}
                  alt="Item preview"
                  className="block h-auto max-h-[520px] w-auto max-w-full rounded-lg object-contain"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
            <button
              type="button"
              onClick={() => navigate('/lost-found')}
              className="min-h-[46px] rounded-full border border-[#F0E8D0] px-5 py-2 text-[15px] font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-[46px] rounded-full bg-[#FFC107] px-6 py-2 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
            >
              {uploading ? 'Uploading...' : saving ? 'Posting...' : 'Post report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
