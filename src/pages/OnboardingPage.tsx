import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Sparkles } from 'lucide-react';
import { DemoModeBanner, ErrorBanner } from '../components/ui/StateViews';
import { ENGINEERING_DEPARTMENTS, SEMESTERS, TECHNICAL_DOMAINS } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { TechnicalDomain } from '../types/campus';

export const OnboardingPage: React.FC = () => {
  const { currentUser, updateProfile } = useApp();
  const navigate = useNavigate();

  const [department, setDepartment] = useState(
    currentUser?.department || ENGINEERING_DEPARTMENTS[0]
  );
  const [semester, setSemester] = useState<number>(currentUser?.semester || 3);
  const [selectedDomains, setSelectedDomains] = useState<TechnicalDomain[]>(
    currentUser?.technicalDomains.length
      ? currentUser.technicalDomains
      : ['Artificial Intelligence and Machine Learning', 'Web Development']
  );
  const [skillsInput, setSkillsInput] = useState(
    currentUser?.skills.join(', ') || 'Python, TypeScript, React'
  );
  const [interestsInput, setInterestsInput] = useState(
    currentUser?.interests.join(', ') || 'Hackathons, Open Source'
  );
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleDomain = (domain: TechnicalDomain) => {
    setSelectedDomains((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!department) {
      setError('Please select your engineering department.');
      return;
    }
    if (selectedDomains.length === 0) {
      setError('Select at least one technical domain so we can personalize your event recommendations.');
      return;
    }

    const parseTags = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    setSaving(true);
    const res = await updateProfile({
      department,
      semester,
      technicalDomains: selectedDomains,
      skills: parseTags(skillsInput),
      interests: parseTags(interestsInput),
      bio: bio.trim(),
      onboardingCompleted: true,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Could not save onboarding profile.');
      return;
    }

    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoModeBanner />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
            <Sparkles className="h-4 w-4 text-[#06B6D4]" />
            Personalize Campus Connect
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#172554]">
            Welcome, {currentUser?.fullName || 'Student'}
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Choose your department, semester, and technical domains. Campus Connect uses this to
            prioritize relevant workshops, hackathons, notices, and peer teammates.
          </p>

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="onb-dept" className="block text-sm font-medium text-[#0F172A]">
                  Department
                </label>
                <select
                  id="onb-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  {ENGINEERING_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="onb-sem" className="block text-sm font-medium text-[#0F172A]">
                  Current Semester
                </label>
                <select
                  id="onb-sem"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                >
                  {SEMESTERS.map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#0F172A]">
                Technical Domains ({selectedDomains.length} selected)
              </span>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Select all domains you want prioritized in your Events & Recommendations feed.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {TECHNICAL_DOMAINS.map((domain) => {
                  const active = selectedDomains.includes(domain);
                  return (
                    <button
                      key={domain}
                      type="button"
                      onClick={() => toggleDomain(domain)}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                          : 'border-slate-200 bg-white text-[#64748B] hover:border-slate-300 hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="pr-2">{domain}</span>
                      {active && <Check className="h-4 w-4 shrink-0 text-[#2563EB]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="onb-skills" className="block text-sm font-medium text-[#0F172A]">
                  Technical Skills (comma-separated)
                </label>
                <input
                  id="onb-skills"
                  type="text"
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  placeholder="Python, React, KiCad, SQL"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="onb-interests" className="block text-sm font-medium text-[#0F172A]">
                  Interests & Activities (comma-separated)
                </label>
                <input
                  id="onb-interests"
                  type="text"
                  value={interestsInput}
                  onChange={(e) => setInterestsInput(e.target.value)}
                  placeholder="Hackathons, Kaggle, Robotics"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="onb-bio" className="block text-sm font-medium text-[#0F172A]">
                Short Biography
              </label>
              <textarea
                id="onb-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share what you are building or hoping to collaborate on this semester..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? 'Saving profile...' : 'Save & Open Dashboard'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
