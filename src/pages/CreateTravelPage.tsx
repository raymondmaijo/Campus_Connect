import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Phone } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import { TRANSPORT_PREFERENCES, TRAVEL_GENDER_OPTIONS } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { TravelGenderPreference } from '../types/campus';
import { normalizeMobileNumber } from '../utils/phone';

const DESTINATION_SUGGESTIONS = [
  'Aluva Railway Station',
  'Kochi International Airport (COK)',
  'Ernakulam South Railway Station',
  'Ernakulam North Railway Station',
  'Hometown (Thrissur / Kozhikode / Trivandrum)',
];

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

export const CreateTravelPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, createTravelRequest } = useApp();

  const [startingLocation, setStartingLocation] = useState('Rajagiri Main Gate, Kakkanad');
  const [destination, setDestination] = useState('Aluva Railway Station');
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  });
  const [approximateTime, setApproximateTime] = useState('5:30 pm');
  const [transportPreference, setTransportPreference] = useState(TRANSPORT_PREFERENCES[0]);
  const [availableSeats, setAvailableSeats] = useState(2);
  const [genderPreference, setGenderPreference] = useState<TravelGenderPreference>('any');
  const [companionRequirements, setCompanionRequirements] = useState('');
  const [contactPhone, setContactPhone] = useState(currentUser?.phoneNumber ?? '');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!contactPhone && currentUser?.phoneNumber) {
      setContactPhone(currentUser.phoneNumber);
    }
  }, [currentUser?.phoneNumber, contactPhone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!startingLocation.trim() || !destination.trim() || !travelDate || !approximateTime.trim()) {
      setError('Starting location, destination, date, and departure time are required.');
      return;
    }
    if (Number.isNaN(Date.parse(travelDate))) {
      setError('Please select a valid travel date.');
      return;
    }
    if (!Number.isInteger(availableSeats) || availableSeats < 1 || availableSeats > 10) {
      setError('Available seats must be a whole number between 1 and 10.');
      return;
    }

    const phoneCheck = normalizeMobileNumber(contactPhone);
    if (!phoneCheck.valid) {
      setError(phoneCheck.error || 'A valid contact mobile phone number is required.');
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
      genderPreference,
      companionRequirements: companionRequirements.trim() || undefined,
      contactPhone: phoneCheck.e164,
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
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-5 sm:px-6">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[15px] font-medium text-[#4A3300] hover:bg-white dark:text-[#FFC107] dark:hover:bg-[#261F12]"
      >
        <ArrowLeft className="h-5 w-5" />
        Back to Travel
      </button>

      <div className="rounded-2xl border border-[#F0E8D0] bg-white p-5 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
        <h1 className="text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">Post trip</h1>
        <p className="mt-1 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
          Find people to share a ride with. Your contact is shown after you approve a request.
        </p>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} onDismiss={() => setError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                From
              </label>
              <input
                type="text"
                value={startingLocation}
                onChange={(e) => setStartingLocation(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                To
              </label>
              <input
                type="text"
                list="travel-destinations"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className={inputClass}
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
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Date
              </label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Time
              </label>
              <input
                type="text"
                value={approximateTime}
                onChange={(e) => setApproximateTime(e.target.value)}
                placeholder="5:30 pm"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Seats left
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={Number.isFinite(availableSeats) ? availableSeats : ''}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  setAvailableSeats(Number.isNaN(parsed) ? 1 : Math.min(10, Math.max(1, parsed)));
                }}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Travel mode
            </label>
            <select
              value={transportPreference}
              onChange={(e) => setTransportPreference(e.target.value)}
              className={inputClass}
            >
              {TRANSPORT_PREFERENCES.map((pref) => (
                <option key={pref} value={pref}>
                  {pref}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-4 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
            <div>
              <h2 className="text-[15px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                Who can join
              </h2>
              <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                Pick who is welcome on this ride and anything they should bring.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Who can join
              </label>
              <select
                value={genderPreference}
                onChange={(e) => setGenderPreference(e.target.value as TravelGenderPreference)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-white px-4 py-2.5 text-[16px] text-[#1F1A0F] focus:border-[#4A3300] focus:outline-none dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
              >
                {TRAVEL_GENDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                Bring (optional)
              </label>
              <input
                type="text"
                value={companionRequirements}
                onChange={(e) => setCompanionRequirements(e.target.value)}
                placeholder="e.g., Light bag only, split UPI fare, college ID"
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-white px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:outline-none dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="travel-contact-phone"
              className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
            >
              Mobile number *
            </label>
            <div className="relative mt-1.5">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
              <input
                id="travel-contact-phone"
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
              />
            </div>
            <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              Contact shown after approval.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
              Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Train or flight number, bags, or meeting gate..."
              className="mt-1.5 w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
            <button
              type="button"
              onClick={() => navigate('/travel')}
              className="min-h-[46px] rounded-full border border-[#F0E8D0] px-5 py-2 text-[15px] font-medium text-[#1F1A0F] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:text-[#FAF3E0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[46px] rounded-full bg-[#FFC107] px-6 py-2 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
            >
              {saving ? 'Posting...' : 'Post trip'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
