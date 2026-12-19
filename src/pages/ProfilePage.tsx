import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Globe, Mail, MapPin, Plus, Trash2, Upload, X } from 'lucide-react';
import { DomainSelector } from '../components/ui/DomainSelector';
import { ErrorBanner } from '../components/ui/StateViews';
import {
  ALL_CAMPUS_DEPARTMENT,
  CAMPUS_NON_TECH_DOMAINS,
  ENGINEERING_DEPARTMENTS,
  FACULTY_CLUB_EMAIL_DOMAIN,
  ORGANIZER_DEPARTMENT_OPTIONS,
  ORGANIZER_TYPES,
  SEMESTERS,
  TARGET_AUDIENCE_OPTIONS,
  TECHNICAL_DOMAINS,
  TYPICAL_EVENT_FORMATS,
  USER_GENDER_OPTIONS,
  formatDepartmentWithCode,
  inferIdentityFromRajagiriEmail,
  inferOrganizerTypeFromEmail,
  normalizeDepartmentName,
  parseRajagiriEmailRole,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { GenderOption, OrganizerType, StudentProject, TechnicalDomain } from '../types/campus';
import { normalizeExternalUrlInput } from '../utils/recommendations';

export const ProfilePage: React.FC = () => {
  const { currentUser, isOrganizer, updateProfile } = useApp();

  const detected = useMemo(
    () => inferIdentityFromRajagiriEmail(currentUser?.email ?? '', currentUser?.fullName),
    [currentUser?.email, currentUser?.fullName]
  );

  const isOrganizerAccount =
    isOrganizer ||
    detected.accountType === 'organizer' ||
    currentUser?.role === 'organizer' ||
    currentUser?.role === 'admin';

  const [organizerType, setOrganizerType] = useState<OrganizerType>(
    currentUser?.organizerType ??
      inferOrganizerTypeFromEmail(currentUser?.email ?? '', currentUser?.fullName)
  );
  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [department, setDepartment] = useState(
    normalizeDepartmentName(currentUser?.department) ||
      (isOrganizerAccount ? ALL_CAMPUS_DEPARTMENT : ENGINEERING_DEPARTMENTS[0])
  );
  const [semester, setSemester] = useState(currentUser?.semester || 1);
  const [gender, setGender] = useState<GenderOption | ''>(currentUser?.gender ?? '');
  const [designation, setDesignation] = useState(currentUser?.designation ?? '');
  const [facultyAdvisorEmail, setFacultyAdvisorEmail] = useState(
    currentUser?.facultyAdvisorEmail ?? ''
  );
  const [officialContactEmail, setOfficialContactEmail] = useState(
    currentUser?.officialContactEmail ?? ''
  );
  const [officeLocation, setOfficeLocation] = useState(currentUser?.officeLocation ?? '');
  const [typicalEventFormats, setTypicalEventFormats] = useState<string[]>(
    currentUser?.typicalEventFormats ?? []
  );
  const [targetAudience, setTargetAudience] = useState<string[]>(
    currentUser?.targetAudience ?? []
  );
  const [websiteUrl, setWebsiteUrl] = useState(currentUser?.websiteUrl ?? '');

  const [bio, setBio] = useState(currentUser?.bio ?? '');
  const [domains, setDomains] = useState<TechnicalDomain[]>(currentUser?.technicalDomains ?? []);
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
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setGender(currentUser?.gender ?? '');
  }, [currentUser?.id, currentUser?.gender]);

  useEffect(() => {
    setDomains(currentUser?.technicalDomains ?? []);
  }, [currentUser?.id, currentUser?.technicalDomains]);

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

  const toggleFormat = (fmt: string) => {
    setTypicalEventFormats((prev) =>
      prev.includes(fmt) ? prev.filter((f) => f !== fmt) : [...prev, fmt]
    );
  };

  const toggleAudience = (aud: string) => {
    setTargetAudience((prev) =>
      prev.includes(aud) ? prev.filter((a) => a !== aud) : [...prev, aud]
    );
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
    setSaved(false);
    if (fullName.trim().length < 2) {
      setError(
        isOrganizerAccount
          ? 'Official display name or club name cannot be empty.'
          : 'Full name cannot be empty.'
      );
      return;
    }

    if (isOrganizerAccount) {
      if (organizerType === 'student_club') {
        const advisorCheck = parseRajagiriEmailRole(facultyAdvisorEmail);
        if (
          !facultyAdvisorEmail.trim() ||
          !advisorCheck.valid ||
          advisorCheck.accountType !== 'organizer'
        ) {
          setError(
            `Student Clubs must specify a supervising Faculty Advisor email ending in @${FACULTY_CLUB_EMAIL_DOMAIN}.`
          );
          return;
        }
      }

      if (
        officialContactEmail.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialContactEmail.trim())
      ) {
        setError('Please enter a valid Official Contact / Desk Email address.');
        return;
      }

      const normalizedWebsite = websiteUrl.trim()
        ? normalizeExternalUrlInput(websiteUrl)
        : null;
      if (websiteUrl.trim() && !normalizedWebsite) {
        setError('Primary Social / Website Link must start with https:// or http://.');
        return;
      }

      setSaving(true);
      const res = await updateProfile({
        organizerType,
        fullName: fullName.trim(),
        department,
        semester: 8,
        gender: gender || undefined,
        designation: designation.trim(),
        facultyAdvisorEmail:
          organizerType === 'student_club'
            ? facultyAdvisorEmail.trim().toLowerCase()
            : undefined,
        officialContactEmail: officialContactEmail.trim().toLowerCase() || undefined,
        officeLocation: officeLocation.trim(),
        avatarUrl: avatarUrl || undefined,
        bio: bio.trim(),
        technicalDomains: domains,
        typicalEventFormats,
        targetAudience,
        skills: typicalEventFormats,
        interests: targetAudience,
        websiteUrl: normalizedWebsite ?? undefined,
        onboardingCompleted: true,
      });
      setSaving(false);
      if (!res.ok) {
        setError(res.error || 'Could not save organizer profile.');
      } else {
        setSaved(true);
      }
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
      gender: gender || undefined,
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
    } else {
      setSaved(true);
    }
  };

  if (isOrganizerAccount) {
    const displayNameLabel =
      organizerType === 'student_club'
        ? 'Club / Chapter Name'
        : organizerType === 'department_association'
        ? 'Department Association Name'
        : organizerType === 'campus_cell'
        ? 'Campus Cell / Office Name'
        : 'Official Display Name';

    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#172554]">
            Organizer &amp; Club Profile
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Manage your official campus identity, faculty verification details, logo, and event
            targeting tags.
          </p>
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        {saved && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-[#16A34A]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Profile saved successfully.
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="space-y-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName || 'Organizer logo'}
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
              <p className="text-sm font-semibold text-[#0F172A]">Club Logo / Profile Photo</p>
              <p className="text-xs text-[#64748B]">
                Displayed on Event Cards and Official Notices across Campus Connect.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-1.5 text-xs font-semibold text-[#172554] hover:border-[#2563EB]">
                  <Upload className="h-3.5 w-3.5 text-[#2563EB]" />
                  {uploadingAvatar ? 'Uploading...' : avatarUrl ? 'Change Logo' : 'Upload Logo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-[#0F172A]">Organizer Type</span>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              {ORGANIZER_TYPES.map((option) => {
                const active = organizerType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setOrganizerType(option.value)}
                    className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#2563EB] bg-[#2563EB]/[0.06]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#172554]">{option.label}</p>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">{option.description}</p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[#2563EB]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">{displayNameLabel}</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Login Email (@rajagiritech.edu.in)
              </label>
              <input
                type="text"
                disabled
                value={currentUser?.email ?? ''}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#64748B]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Parent Department / Affiliation
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                {ORGANIZER_DEPARTMENT_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {formatDepartmentWithCode(d)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Designation / Role Title
              </label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g., Assistant Professor & Club Advisor, General Secretary"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="org-profile-gender" className="block text-sm font-medium text-[#0F172A]">
                Gender (Optional — for Travel Buddy companion eligibility)
              </label>
              <select
                id="org-profile-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderOption | '')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="">Not specified</option>
                {USER_GENDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            {organizerType === 'student_club' && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[#0F172A]">
                  Faculty Advisor / In-Charge Email (@rajagiritech.edu.in) *
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={facultyAdvisorEmail}
                    onChange={(e) => setFacultyAdvisorEmail(e.target.value)}
                    placeholder={`advisor@${FACULTY_CLUB_EMAIL_DOMAIN}`}
                    className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Official Contact / Desk Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={officialContactEmail}
                  onChange={(e) => setOfficialContactEmail(e.target.value)}
                  placeholder="e.g., ieee@rajagiritech.edu.in"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Office / Club Room Location
              </label>
              <div className="relative mt-1.5">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={officeLocation}
                  onChange={(e) => setOfficeLocation(e.target.value)}
                  placeholder="e.g., KE Block, Room 304 or CCF Lab 2"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <DomainSelector
              title="Organizer Focus Domains"
              sections={[
                { label: 'Engineering & Technical Domains', domains: TECHNICAL_DOMAINS },
                {
                  label: 'Campus, Cultural, Sports & Career Categories',
                  domains: CAMPUS_NON_TECH_DOMAINS,
                },
              ]}
              selectedDomains={domains}
              onChange={setDomains}
              inputId="org-profile-other-domain"
              otherPlaceholder="Enter custom domain & click + (e.g., Cloud Computing, Debate)"
            />

            <div>
              <span className="block text-sm font-medium text-[#0F172A]">
                Typical Event Formats
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {TYPICAL_EVENT_FORMATS.map((fmt) => {
                  const active = typicalEventFormats.includes(fmt);
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => toggleFormat(fmt)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? 'border-[#172554] bg-[#172554] text-white'
                          : 'border-slate-200 text-[#64748B]'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {fmt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#0F172A]">Target Audience</span>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {TARGET_AUDIENCE_OPTIONS.map((aud) => (
                  <label
                    key={aud}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
                  >
                    <input
                      type="checkbox"
                      checked={targetAudience.includes(aud)}
                      onChange={() => toggleAudience(aud)}
                      className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                    />
                    {aud}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                About the Club / Coordinator
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Briefly describe your club's mission, regular activities, or the types of notices your office publishes..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#0F172A]">
                Primary Social / Website Link (Optional)
              </label>
              <div className="relative mt-1.5">
                <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://ieee.rajagiritech.ac.in or Instagram / LinkedIn URL"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving || uploadingAvatar}
              className="rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Organizer Profile'}
            </button>
          </div>
        </form>
      </div>
    );
  }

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
      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-[#16A34A]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Profile saved successfully.
        </div>
      )}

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
            <label className="block text-sm font-medium text-[#0F172A]">Official Rajagiri Email</label>
            <input
              type="text"
              disabled
              value={currentUser?.email ?? ''}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#64748B]"
            />
            <p className="mt-1 text-[11px] text-[#64748B]">
              Identified as {detected.classificationLabel} ({currentUser?.email ?? ''})
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0F172A]">B.Tech Engineering Domain</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              {ENGINEERING_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {formatDepartmentWithCode(d)}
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
          <div className="sm:col-span-2">
            <label htmlFor="student-profile-gender" className="block text-sm font-medium text-[#0F172A]">
              Gender (used for Travel Buddy companion requirements)
            </label>
            <select
              id="student-profile-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as GenderOption | '')}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">Not specified</option>
              {USER_GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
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

        <DomainSelector
          title="Selected Technical Domains"
          sections={[{ domains: TECHNICAL_DOMAINS }]}
          selectedDomains={domains}
          onChange={setDomains}
          inputId="student-profile-other-domain"
          otherPlaceholder="Enter custom domain & click + (e.g., Cloud Native, Game Dev)"
        />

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
