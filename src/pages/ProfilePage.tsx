import React, { useState } from 'react';
import { Check, Plus, Trash2, Upload } from 'lucide-react';
import { ErrorBanner } from '../components/ui/StateViews';
import { ENGINEERING_DEPARTMENTS, SEMESTERS, TECHNICAL_DOMAINS } from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { StudentProject, TechnicalDomain } from '../types/campus';

export const ProfilePage: React.FC = () => {
  const { currentUser, updateProfile } = useApp();

  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [department, setDepartment] = useState(
    currentUser?.department || ENGINEERING_DEPARTMENTS[0]
  );
  const [semester, setSemester] = useState(currentUser?.semester || 1);
  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [domains, setDomains] = useState<TechnicalDomain[]>(
    currentUser?.technicalDomains ?? []
  );
  const [skillsText, setSkillsText] = useState(currentUser?.skills.join(', ') ?? '');
  const [interestsText, setInterestsText] = useState(currentUser?.interests.join(', ') ?? '');
  const [expertiseText, setExpertiseText] = useState(currentUser?.expertise.join(', ') ?? '');
  const [projects, setProjects] = useState<StudentProject[]>(currentUser?.projects ?? []);

  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl ?? '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjSummary, setNewProjSummary] = useState('');
  const [newProjStack, setNewProjStack] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;
    setUploadingAvatar(true);
    setError(null);
    const res = await uploadCampusImage(file, 'avatars', currentUser.id);
    setUploadingAvatar(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setAvatarUrl(res.url);
  };

  const toggleDomain = (d: TechnicalDomain) => {
    setDomains((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const addProject = () => {
    if (!newProjTitle.trim() || !newProjSummary.trim()) return;
    setProjects((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        title: newProjTitle.trim(),
        summary: newProjSummary.trim(),
        techStack: newProjStack
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
    ]);
    setNewProjTitle('');
    setNewProjSummary('');
    setNewProjStack('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Full name cannot be empty.');
      return;
    }

    const parse = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    setSaving(true);
    const res = await updateProfile({
      fullName: fullName.trim(),
      department,
      semester,
      avatarUrl: avatarUrl || undefined,
      bio: bio.trim(),
      technicalDomains: domains,
      skills: parse(skillsText),
      interests: parse(interestsText),
      expertise: parse(expertiseText),
      projects,
      onboardingCompleted: true,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error || 'Could not save profile.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172554]">My Student Profile</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Keep your department, technical domains, and projects updated to improve event matching
          and teammate discovery.
        </p>
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-5">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={fullName || 'Student avatar'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarUrl('')}
              className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#172554] font-display text-lg font-bold text-white">
              {(fullName || 'CC')
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
          )}
          <div>
            <p className="text-sm font-semibold text-[#0F172A]">Profile Picture</p>
            <label className="mt-1.5 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#172554] hover:border-[#2563EB]">
              <Upload className="h-3.5 w-3.5 text-[#2563EB]" />
              {uploadingAvatar ? 'Uploading...' : 'Upload Photo'}
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">College Email</label>
            <input
              type="text"
              disabled
              value={currentUser?.email ?? ''}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#64748B]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {ENGINEERING_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#0F172A]">Biography</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-[#0F172A]">
            Selected Technical Domains ({domains.length})
          </span>
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {TECHNICAL_DOMAINS.map((dom) => {
              const active = domains.includes(dom);
              return (
                <button
                  key={dom}
                  type="button"
                  onClick={() => toggleDomain(dom)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium ${
                    active
                      ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                      : 'border-slate-200 text-[#64748B]'
                  }`}
                >
                  <span className="pr-2">{dom}</span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Skills</label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Interests</label>
            <input
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">Areas of Expertise</label>
            <input
              type="text"
              value={expertiseText}
              onChange={(e) => setExpertiseText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Projects */}
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#172554]">Projects</h2>
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="flex items-start justify-between gap-3 rounded-xl bg-[#F8FAFC] p-4"
            >
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">{proj.title}</p>
                <p className="mt-1 text-xs text-[#64748B]">{proj.summary}</p>
                <p className="mt-1 font-mono text-[11px] text-[#2563EB]">
                  {proj.techStack.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProjects((prev) => prev.filter((p) => p.id !== proj.id))}
                aria-label="Remove project"
                className="rounded p-1.5 text-slate-400 hover:text-[#DC2626]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          <div className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-3">
            <input
              type="text"
              value={newProjTitle}
              onChange={(e) => setNewProjTitle(e.target.value)}
              placeholder="Project title"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newProjStack}
              onChange={(e) => setNewProjStack(e.target.value)}
              placeholder="Tech stack (React, Python...)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={addProject}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-[#172554] hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Project
            </button>
            <input
              type="text"
              value={newProjSummary}
              onChange={(e) => setNewProjSummary(e.target.value)}
              placeholder="One-line project summary..."
              className="sm:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
