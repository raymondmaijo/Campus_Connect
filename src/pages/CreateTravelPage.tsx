import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import { TRANSPORT_PREFERENCES } from '../constants/campus';
import { useApp } from '../context/AppContext';

const DESTINATION_SUGGESTIONS = [
  'Aluva Railway Station',
  'Kochi International Airport (COK)',
  'Ernakulam South Railway Station',
  'Ernakulam North Railway Station',
  'Hometown (Thrissur / Kozhikode / Trivandrum)',
];

export const CreateTravelPage: React.FC = () => {
  const navigate = useNavigate();
  const { createTravelRequest } = useApp();

  const [startingLocation, setStartingLocation] = useState('Rajagiri Main Gate, Kakkanad');
  const [destination, setDestination] = useState('Aluva Railway Station');
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  });
  const [approximateTime, setApproximateTime] = useState('05:30 PM');
  const [transportPreference, setTransportPreference] = useState(TRANSPORT_PREFERENCES[0]);
  const [availableSeats, setAvailableSeats] = useState(2);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!startingLocation.trim() || !destination.trim() || !travelDate || !approximateTime.trim()) {
      setError('Starting location, destination, date, and departure time are required.');
      return;
    }

    setSaving(true);
    const res = await createTravelRequest({
      startingLocation: startingLocation.trim(),
      destination: destination.trim(),
      travelDate,
      approximateTime: approximateTime.trim(),
      transportPreference,
      availableSeats,
      notes: notes.trim() || 'Looking for student companions along this route.',
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Failed to publish travel request.');
      return;
    }

    navigate('/travel');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Travel Buddy
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-[#172554]">
          Post Travel Request
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Student companion coordination only—your contact details remain private until you accept
          a join request.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Starting Location</label>
              <input
                type="text"
                value={startingLocation}
                onChange={(e) => setStartingLocation(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Destination</label>
              <input
                type="text"
                list="travel-destinations"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <datalist id="travel-destinations">
                {DESTINATION_SUGGESTIONS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Travel Date</label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Approx. Time</label>
              <input
                type="text"
                value={approximateTime}
                onChange={(e) => setApproximateTime(e.target.value)}
                placeholder="05:30 PM"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">Available Seats</label>
              <input
                type="number"
                min={0}
                max={8}
                value={availableSeats}
                onChange={(e) => setAvailableSeats(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">
              Transport Preference
            </label>
            <select
              value={transportPreference}
              onChange={(e) => setTransportPreference(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {TRANSPORT_PREFERENCES.map((pref) => (
                <option key={pref} value={pref}>
                  {pref}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Additional Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Train/flight number, luggage details, or meeting gate..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => navigate('/travel')}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Publishing...' : 'Publish Travel Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
