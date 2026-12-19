import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, Upload } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import { COMMON_CAMPUS_LOCATIONS, LOST_FOUND_CATEGORIES } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { LostFoundCategory } from '../types/campus';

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
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to submit report.');
      return;
    }

    navigate('/lost-found');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Lost & Found
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Create Lost or Found Report
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Your report expires automatically after 30 days and keeps personal contact info private.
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
              className={`rounded-xl border py-3 text-sm font-semibold transition-colors ${
                reportType === 'lost'
                  ? 'border-[#DC2626] bg-red-50 text-[#DC2626]'
                  : 'border-slate-200 text-[#64748B]'
              }`}
            >
              I Lost Something
            </button>
            <button
              type="button"
              onClick={() => setReportType('found')}
              className={`rounded-xl border py-3 text-sm font-semibold transition-colors ${
                reportType === 'found'
                  ? 'border-[#16A34A] bg-green-50 text-[#16A34A]'
                  : 'border-slate-200 text-[#64748B]'
              }`}
            >
              I Found Something
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Item Name</label>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Casio fx-991EX Scientific Calculator"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as LostFoundCategory)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {LOST_FOUND_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Approximate Date & Time</label>
              <input
                type="datetime-local"
                value={incidentAt}
                onChange={(e) => setIncidentAt(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Campus Location</label>
            <input
              type="text"
              list="campus-locations"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Central Library · 2nd Floor"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <datalist id="campus-locations">
              {COMMON_CAMPUS_LOCATIONS.map((loc) => (
                <option key={loc} value={loc} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Color, brand, stickers, or where exactly it was seen..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Item Photo (optional)</label>
            <div className="mt-1.5 flex items-center gap-2">
              <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-[#172554] hover:border-[#2563EB]">
                <Upload className="h-4 w-4 text-[#2563EB]" />
                {uploading ? 'Optimizing & uploading...' : imageUrl ? 'Change Photo' : 'Upload Photo'}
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
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-3 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
            {imageUrl && (
              <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                <img src={imageUrl} alt="Item preview" className="h-36 w-full object-cover" />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => navigate('/lost-found')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#0F172A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {uploading ? 'Uploading Photo...' : saving ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
