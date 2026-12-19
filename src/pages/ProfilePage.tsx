import React, { useEffect, useMemo, useState } from 'react';
import { Camera, Check, CheckCircle2, Globe, Mail, MapPin, Plus, Trash2, X } from 'lucide-react';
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
      setError('Name cannot be empty.');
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
            `Please enter a Faculty Advisor email ending in @${FACULTY_CLUB_EMAIL_DOMAIN}.`
          );
          return;
        }
      }

      if (
        officialContactEmail.trim() &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(officialContactEmail.trim())
      ) {
        setError('Please enter a valid contact email.');
        return;
      }

      const normalizedWebsite = websiteUrl.trim()
        ? normalizeExternalUrlInput(websiteUrl)
        : null;
      if (websiteUrl.trim() && !normalizedWebsite) {
        setError('Website link must start with https:// or http://.');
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
        setError(res.error || 'Could not save profile.');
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

  const inputClass =
    'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 px-4 py-2.5 text-[15px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]';
  const labelClass = 'block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]';

  const initials = (fullName || 'CC')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const renderWhatsAppAvatarHeader = () => (
    <div className="flex flex-col items-center py-6 text-center">
      <div className="relative">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={fullName || 'Profile photo'}
            referrerPolicy="no-referrer"
            onError={() => setAvatarUrl('')}
            className="h-32 w-32 rounded-full object-cover ring-4 ring-[#FFF3C4] shadow-sm dark:ring-[#FFC107]/30"
          />
        ) : (
          <div className="flex h-32 w-32 items-center justify-center rounded-full bg-[#4A3300] text-4xl font-bold text-white ring-4 ring-[#FFF3C4] shadow-sm dark:bg-[#FFC107] dark:text-[#3B2A00] dark:ring-[#FFC107]/30">
            {initials}
          </div>
        )}
        <label
          title="Change photo"
          className="absolute bottom-0 right-0 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#FFC107] text-[#3B2A00] shadow-md transition-transform hover:scale-105"
        >
          <Camera className="h-5 w-5" />
          <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
        </label>
      </div>
      <h1 className="mt-4 text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
        {fullName || 'Profile'}
      </h1>
      <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
        {uploadingAvatar ? 'Uploading photo...' : currentUser?.email}
      </p>
      {avatarUrl && (
        <button
          type="button"
          onClick={() => setAvatarUrl('')}
          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#6F6A5C] hover:text-[#EA0038]"
        >
          <X className="h-3.5 w-3.5" />
          Remove photo
        </button>
      )}
    </div>
  );

  if (isOrganizerAccount) {
    const displayNameLabel =
      organizerType === 'student_club'
        ? 'Club name'
        : organizerType === 'department_association'
        ? 'Association name'
        : organizerType === 'campus_cell'
        ? 'Office name'
        : 'Display name';

    return (
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-2xl bg-white px-5 pb-2 shadow-xs dark:bg-[#261F12]">
          {renderWhatsAppAvatarHeader()}
        </div>

        {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
        {saved && (
          <div className="flex items-center gap-2 rounded-2xl bg-[#FFF3C4] px-4 py-3 text-sm font-medium text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Profile saved.
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-6 rounded-2xl bg-white p-5 sm:p-6 shadow-xs dark:bg-[#261F12]">
          <div>
            <span className={labelClass}>Organizer type</span>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {ORGANIZER_TYPES.map((option) => {
                const active = organizerType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setOrganizerType(option.value)}
                    className={`flex min-h-[52px] items-start justify-between gap-2 rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#FFC107] bg-[#FFF3C4] dark:border-[#FFC107] dark:bg-[#FFC107]/25'
                        : 'border-[#F0E8D0] bg-white hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                        {option.label}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                        {option.description}
                      </p>
                    </div>
                    {active && <Check className="h-4 w-4 shrink-0 text-[#4A3300] dark:text-[#FFC107]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{displayNameLabel}</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>College email</label>
              <input
                type="text"
                disabled
                value={currentUser?.email ?? ''}
                className={`${inputClass} opacity-75`}
              />
            </div>

            <div>
              <label className={labelClass}>Branch</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className={inputClass}
              >
                {ORGANIZER_DEPARTMENT_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {formatDepartmentWithCode(d)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Role title</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g., Faculty Advisor"
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="org-profile-gender" className={labelClass}>
                Gender
              </label>
              <select
                id="org-profile-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderOption | '')}
                className={inputClass}
              >
                <option value="">Not specified</option>
                {USER_GENDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
                Used to check which Travel Buddy trips you can join.
              </p>
            </div>
          </div>

          <div className="grid gap-4 border-t border-[#F0E8D0] pt-5 sm:grid-cols-2 dark:border-[#3A2F1C]">
            {organizerType === 'student_club' && (
              <div className="sm:col-span-2">
                <label className={labelClass}>Faculty advisor email *</label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                  <input
                    type="email"
                    value={facultyAdvisorEmail}
                    onChange={(e) => setFacultyAdvisorEmail(e.target.value)}
                    placeholder={`advisor@${FACULTY_CLUB_EMAIL_DOMAIN}`}
                    className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 py-2.5 pl-10 pr-4 text-[15px] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className={labelClass}>Contact email</label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                <input
                  type="email"
                  value={officialContactEmail}
                  onChange={(e) => setOfficialContactEmail(e.target.value)}
                  placeholder="ieee@rajagiritech.edu.in"
                  className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 py-2.5 pl-10 pr-4 text-[15px] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C]"
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Office or room</label>
              <div className="relative mt-1.5">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                <input
                  type="text"
                  value={officeLocation}
                  onChange={(e) => setOfficeLocation(e.target.value)}
                  placeholder="KE Block, Room 304"
                  className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 py-2.5 pl-10 pr-4 text-[15px] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-[#F0E8D0] pt-5 dark:border-[#3A2F1C]">
            <DomainSelector
              title="Tech topics"
              sections={[
                { label: 'Tech', domains: TECHNICAL_DOMAINS },
                { label: 'Campus', domains: CAMPUS_NON_TECH_DOMAINS },
              ]}
              selectedDomains={domains}
              onChange={setDomains}
              inputId="org-profile-other-domain"
              otherPlaceholder="Type a topic and tap +"
            />

            <div>
              <span className={labelClass}>Event types</span>
              <div className="mt-2 flex flex-wrap gap-2">
                {TYPICAL_EVENT_FORMATS.map((fmt) => {
                  const active = typicalEventFormats.includes(fmt);
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => toggleFormat(fmt)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium ${
                        active
                          ? 'bg-[#FFC107] text-[#3B2A00]'
                          : 'bg-[#FFFBF0] text-[#6F6A5C] dark:bg-[#3A2F1C] dark:text-[#B6A98D]'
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
              <span className={labelClass}>Audience</span>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {TARGET_AUDIENCE_OPTIONS.map((aud) => (
                  <label
                    key={aud}
                    className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 px-3 py-2 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                  >
                    <input
                      type="checkbox"
                      checked={targetAudience.includes(aud)}
                      onChange={() => toggleAudience(aud)}
                      className="h-4 w-4 accent-[#FFC107]"
                    />
                    {aud}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-[#F0E8D0] pt-5 dark:border-[#3A2F1C]">
            <div>
              <label className={labelClass}>About</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Write a short note about your club or office..."
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Website link</label>
              <div className="relative mt-1.5">
                <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                <input
                  type="text"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://..."
                  className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 py-2.5 pl-10 pr-4 text-[15px] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C]"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving || uploadingAvatar}
              className="min-h-[48px] w-full rounded-full bg-[#FFC107] px-8 py-2.5 text-[16px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60 sm:w-auto"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="rounded-2xl bg-white px-5 pb-2 shadow-xs dark:bg-[#261F12]">
        {renderWhatsAppAvatarHeader()}
      </div>

      {error && <ErrorBanner message={error} onDismiss={() => setError(null)} />}
      {saved && (
        <div className="flex items-center gap-2 rounded-2xl bg-[#FFF3C4] px-4 py-3 text-sm font-medium text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Profile saved.
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6 rounded-2xl bg-white p-5 sm:p-6 shadow-xs dark:bg-[#261F12]">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>College email</label>
            <input
              type="text"
              disabled
              value={currentUser?.email ?? ''}
              className={`${inputClass} opacity-75`}
            />
          </div>
          <div>
            <label className={labelClass}>Branch</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className={inputClass}
            >
              {ENGINEERING_DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {formatDepartmentWithCode(d)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className={inputClass}
            >
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="student-profile-gender" className={labelClass}>
              Gender
            </label>
            <select
              id="student-profile-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value as GenderOption | '')}
              className={inputClass}
            >
              <option value="">Not specified</option>
              {USER_GENDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-[#6F6A5C] dark:text-[#B6A98D]">
              Used to check which Travel Buddy trips you can join.
            </p>
          </div>
        </div>

        <div>
          <label className={labelClass}>About</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Write a short bio..."
            className={inputClass}
          />
        </div>

        <DomainSelector
          title="Tech topics"
          sections={[{ domains: TECHNICAL_DOMAINS }]}
          selectedDomains={domains}
          onChange={setDomains}
          inputId="student-profile-other-domain"
          otherPlaceholder="Type a topic and tap +"
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={labelClass}>Skills</label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="React, Python"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Hobbies</label>
            <input
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Music, Gaming"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Strong at</label>
            <input
              type="text"
              value={expertiseText}
              onChange={(e) => setExpertiseText(e.target.value)}
              placeholder="Frontend, ML"
              className={inputClass}
            />
          </div>
        </div>

        {/* Projects */}
        <div className="border-t border-[#F0E8D0] pt-5 space-y-3 dark:border-[#3A2F1C]">
          <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">Projects</h2>
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="flex items-start justify-between gap-3 rounded-2xl bg-[#FFFBF0] p-4 dark:bg-[#1B160C]"
            >
              <div>
                <p className="text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                  {proj.title}
                </p>
                <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">{proj.summary}</p>
                <p className="mt-1 text-xs font-medium text-[#4A3300] dark:text-[#FFC107]">
                  {proj.techStack.join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProjects((prev) => prev.filter((p) => p.id !== proj.id))}
                aria-label="Remove project"
                className="rounded-full p-1.5 text-[#6F6A5C] hover:bg-[#EA0038]/10 hover:text-[#EA0038]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          <div className="grid gap-2.5 rounded-2xl border border-[#F0E8D0] p-4 sm:grid-cols-3 dark:border-[#3A2F1C]">
            <input
              type="text"
              value={newProjTitle}
              onChange={(e) => setNewProjTitle(e.target.value)}
              placeholder="Project title"
              className="min-h-[42px] rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#1B160C]"
            />
            <input
              type="text"
              value={newProjStack}
              onChange={(e) => setNewProjStack(e.target.value)}
              placeholder="Tools used"
              className="min-h-[42px] rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#1B160C]"
            />
            <button
              type="button"
              onClick={addProject}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-[#F0E8D0] px-4 text-sm font-semibold text-[#4A3300] hover:bg-[#FFF3C4]/60 dark:border-[#3A2F1C] dark:text-[#FFC107]"
            >
              <Plus className="h-4 w-4" />
              Add project
            </button>
            <input
              type="text"
              value={newProjSummary}
              onChange={(e) => setNewProjSummary(e.target.value)}
              placeholder="Short description"
              className="min-h-[42px] sm:col-span-3 rounded-xl border border-[#F0E8D0] bg-[#FFFBF0]/60 px-3 text-sm dark:border-[#3A2F1C] dark:bg-[#1B160C]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] w-full rounded-full bg-[#FFC107] px-8 py-2.5 text-[16px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60 sm:w-auto"
          >
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
