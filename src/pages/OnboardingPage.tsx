import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Check,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { DomainSelector } from '../components/ui/DomainSelector';
import { DemoModeBanner, ErrorBanner } from '../components/ui/StateViews';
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
  getOrganizerTypeLabel,
  inferIdentityFromRajagiriEmail,
  inferOrganizerTypeFromEmail,
  normalizeDepartmentName,
  parseRajagiriEmailRole,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { GenderOption, OrganizerType, TechnicalDomain } from '../types/campus';
import { normalizeExternalUrlInput } from '../utils/recommendations';

const inputClass =
  'mt-1.5 min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-2.5 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0] dark:placeholder:text-[#B6A98D]';

export const OnboardingPage: React.FC = () => {
  const { currentUser, isOrganizer, updateProfile } = useApp();
  const navigate = useNavigate();

  const detected = useMemo(
    () => inferIdentityFromRajagiriEmail(currentUser?.email ?? '', currentUser?.fullName),
    [currentUser?.email, currentUser?.fullName]
  );

  const isClubOrFaculty =
    detected.accountType === 'organizer' ||
    isOrganizer ||
    currentUser?.role === 'organizer' ||
    currentUser?.role === 'admin';

  const initialOrganizerType: OrganizerType =
    currentUser?.organizerType ??
    inferOrganizerTypeFromEmail(currentUser?.email ?? '', currentUser?.fullName);

  const [organizerType, setOrganizerType] = useState<OrganizerType>(initialOrganizerType);
  const [fullName, setFullName] = useState(
    currentUser?.fullName?.trim() || detected.inferredName
  );
  const [department, setDepartment] = useState(
    normalizeDepartmentName(currentUser?.department) ||
      detected.inferredDepartment ||
      (isClubOrFaculty ? ALL_CAMPUS_DEPARTMENT : ENGINEERING_DEPARTMENTS[0])
  );
  const [semester, setSemester] = useState<number>(
    (!currentUser?.onboardingCompleted && detected.inferredSemester) ||
      currentUser?.semester ||
      detected.inferredSemester ||
      (isClubOrFaculty ? 8 : 2)
  );
  const [gender, setGender] = useState<GenderOption | ''>(currentUser?.gender ?? '');
  const [designation, setDesignation] = useState(currentUser?.designation ?? '');

  const [facultyAdvisorEmail, setFacultyAdvisorEmail] = useState(
    currentUser?.facultyAdvisorEmail ?? ''
  );
  const [officialContactEmail, setOfficialContactEmail] = useState(
    currentUser?.officialContactEmail ?? ''
  );
  const [officeLocation, setOfficeLocation] = useState(currentUser?.officeLocation ?? '');

  const [selectedDomains, setSelectedDomains] = useState<TechnicalDomain[]>(
    currentUser?.technicalDomains.length
      ? currentUser.technicalDomains
      : detected.inferredDomains.length
      ? detected.inferredDomains
      : ['Artificial Intelligence and Machine Learning', 'Web Development']
  );
  const [typicalEventFormats, setTypicalEventFormats] = useState<string[]>(
    currentUser?.typicalEventFormats?.length
      ? currentUser.typicalEventFormats
      : ['Workshops', 'Tech Talks / Seminars']
  );
  const [targetAudience, setTargetAudience] = useState<string[]>(
    currentUser?.targetAudience?.length ? currentUser.targetAudience : ['All Undergraduate']
  );

  const [skillsInput, setSkillsInput] = useState(
    currentUser?.skills.join(', ') || 'Python, TypeScript, React'
  );
  const [interestsInput, setInterestsInput] = useState(
    currentUser?.interests.join(', ') || 'Hackathons, Open Source'
  );

  const [bio, setBio] = useState(currentUser?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [websiteUrl, setWebsiteUrl] = useState(currentUser?.websiteUrl || '');

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const handleOrganizerTypeChange = (nextType: OrganizerType) => {
    setOrganizerType(nextType);
    if (
      (nextType === 'student_club' || nextType === 'campus_cell') &&
      !detected.inferredDepartment &&
      !currentUser?.department
    ) {
      setDepartment(ALL_CAMPUS_DEPARTMENT);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;
    setUploadingLogo(true);
    setError(null);
    const res = await uploadCampusImage(file, 'avatars', currentUser.id);
    setUploadingLogo(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setAvatarUrl(res.url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError(
        isClubOrFaculty
          ? organizerType === 'student_club'
            ? 'Please enter your official club or chapter name.'
            : 'Please confirm your official organizer display name.'
          : 'Please confirm your full name.'
      );
      return;
    }

    if (!department) {
      setError('Please select a department or interdisciplinary scope.');
      return;
    }

    if (selectedDomains.length === 0) {
      setError('Select at least one domain to personalize your Campus Connect feed.');
      return;
    }

    if (isClubOrFaculty) {
      if (organizerType === 'student_club') {
        const advisorCheck = parseRajagiriEmailRole(facultyAdvisorEmail);
        if (
          !facultyAdvisorEmail.trim() ||
          !advisorCheck.valid ||
          advisorCheck.accountType !== 'organizer'
        ) {
          setError(
            `Student Clubs must link a supervising Faculty Advisor using an official @${FACULTY_CLUB_EMAIL_DOMAIN} email address.`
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

      if (typicalEventFormats.length === 0) {
        setError('Select at least one Typical Event Format your body publishes.');
        return;
      }

      if (targetAudience.length === 0) {
        setError('Select at least one Target Audience group.');
        return;
      }

      const normalizedWebsite = websiteUrl.trim()
        ? normalizeExternalUrlInput(websiteUrl)
        : null;
      if (websiteUrl.trim() && !normalizedWebsite) {
        setError('Primary Social / Website Link must be a valid http:// or https:// URL.');
        return;
      }

      setSaving(true);
      const res = await updateProfile({
        organizerType,
        fullName: fullName.trim(),
        department,
        semester: 8,
        designation: designation.trim(),
        facultyAdvisorEmail:
          organizerType === 'student_club'
            ? facultyAdvisorEmail.trim().toLowerCase()
            : undefined,
        officialContactEmail: officialContactEmail.trim().toLowerCase() || undefined,
        officeLocation: officeLocation.trim(),
        technicalDomains: selectedDomains,
        typicalEventFormats,
        targetAudience,
        skills: typicalEventFormats,
        interests: targetAudience,
        bio: bio.trim(),
        avatarUrl: avatarUrl || undefined,
        websiteUrl: normalizedWebsite ?? undefined,
        onboardingCompleted: true,
      });
      setSaving(false);

      if (!res.ok) {
        setError(res.error || 'Could not save organizer onboarding profile.');
        return;
      }

      navigate('/organizer', { replace: true });
      return;
    }

    const parseTags = (raw: string) =>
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

    navigate('/dashboard', { replace: true });
  };

  const departmentChoices = isClubOrFaculty
    ? ORGANIZER_DEPARTMENT_OPTIONS
    : ENGINEERING_DEPARTMENTS;

  const isClubEntity =
    organizerType === 'student_club' ||
    organizerType === 'department_association' ||
    organizerType === 'campus_cell';

  const displayNameLabel =
    organizerType === 'student_club'
      ? 'Club name *'
      : organizerType === 'department_association'
      ? 'Association name *'
      : organizerType === 'campus_cell'
      ? 'Cell or office name *'
      : 'Display name *';

  const displayNamePlaceholder =
    organizerType === 'student_club'
      ? 'e.g., IEEE Student Branch RSET'
      : organizerType === 'department_association'
      ? 'e.g., RSET CSE Association'
      : organizerType === 'campus_cell'
      ? 'e.g., Placement & Career Guidance Cell'
      : 'e.g., Dr. A. Menon';

  return (
    <div className="min-h-screen bg-[#FFFBF0] dark:bg-[#1B160C]">
      <DemoModeBanner />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[#F0E8D0] bg-white p-6 sm:p-8 dark:border-[#3A2F1C] dark:bg-[#261F12]">
          <div className="flex items-center gap-2 text-sm font-medium text-[#4A3300] dark:text-[#FFC107]">
            <Sparkles className="h-4 w-4" />
            {isClubOrFaculty ? 'Organizer setup' : 'Update my interests'}
          </div>
          <h1 className="mt-2 text-2xl font-bold text-[#4A3300] dark:text-[#FAF3E0]">
            Welcome, {fullName || detected.inferredName}
          </h1>
          <p className="mt-1.5 text-[15px] text-[#6F6A5C] dark:text-[#B6A98D]">
            {isClubOrFaculty
              ? 'Confirm your organizer details and set up your public profile.'
              : 'Review your profile details so Campus Connect can highlight the best events for you.'}
          </p>

          <div className="mt-5 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-4 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#4A3300] text-white">
                  {isClubOrFaculty && isClubEntity ? (
                    <Building2 className="h-5 w-5 text-[#FFF3C4]" />
                  ) : isClubOrFaculty ? (
                    <ShieldCheck className="h-5 w-5 text-[#FFF3C4]" />
                  ) : (
                    <GraduationCap className="h-5 w-5 text-[#FFF3C4]" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium text-[#4A3300] dark:text-[#FFC107]">
                    {isClubOrFaculty
                      ? getOrganizerTypeLabel(organizerType)
                      : 'College email'}
                  </p>
                  <p className="text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                    {fullName || detected.inferredName}
                  </p>
                  <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">{currentUser?.email}</p>
                </div>
              </div>

              <div className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                {detected.inferredDepartment && (
                  <p>
                    Branch:{' '}
                    <strong className="text-[#1F1A0F] dark:text-[#FAF3E0]">
                      {detected.inferredDepartment}
                    </strong>
                  </p>
                )}
                {detected.inferredSemester && !isClubOrFaculty && (
                  <p>
                    Semester:{' '}
                    <strong className="text-[#1F1A0F] dark:text-[#FAF3E0]">
                      S{detected.inferredSemester}
                    </strong>
                  </p>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          {isClubOrFaculty ? (
            <form onSubmit={handleSubmit} className="mt-6 space-y-8">
              <section className="space-y-4">
                <div className="border-b border-[#F0E8D0] pb-2 dark:border-[#3A2F1C]">
                  <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                    1. Account details
                  </h2>
                  <p className="text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                    Choose whether this account is for faculty, a club, or a campus office.
                  </p>
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                    Organizer type *
                  </span>
                  <div
                    className="mt-2 grid gap-2.5 sm:grid-cols-2"
                    role="radiogroup"
                    aria-label="Organizer type"
                  >
                    {ORGANIZER_TYPES.map((option) => {
                      const active = organizerType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleOrganizerTypeChange(option.value)}
                          className={`flex items-start justify-between gap-2 rounded-2xl border p-4 text-left transition-colors ${
                            active
                              ? 'border-[#FFC107] bg-[#FFF3C4]/60 dark:bg-[#FFC107]/20'
                              : 'border-[#F0E8D0] bg-white hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                              {option.label}
                            </p>
                            <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                              {option.description}
                            </p>
                          </div>
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'border-[#FFC107] bg-[#FFC107] text-[#3B2A00]'
                                : 'border-[#6F6A5C]/40 bg-white dark:bg-[#261F12]'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onb-org-name"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    {displayNameLabel}
                  </label>
                  <input
                    id="onb-org-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={displayNamePlaceholder}
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="onb-dept"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      Branch or scope *
                    </label>
                    <select
                      id="onb-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className={inputClass}
                    >
                      {departmentChoices.map((dept) => (
                        <option key={dept} value={dept}>
                          {formatDepartmentWithCode(dept)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="onb-designation"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      Role title
                    </label>
                    <input
                      id="onb-designation"
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g., Faculty Advisor, Secretary"
                      className={inputClass}
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="border-b border-[#F0E8D0] pb-2 dark:border-[#3A2F1C]">
                  <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                    2. Contact and verification
                  </h2>
                </div>

                {organizerType === 'student_club' && (
                  <div className="rounded-2xl bg-[#FFF3C4]/50 p-4 dark:bg-[#FFC107]/15">
                    <label
                      htmlFor="onb-advisor-email"
                      className="block text-sm font-semibold text-[#4A3300] dark:text-[#FFC107]"
                    >
                      Faculty advisor email *
                    </label>
                    <p className="mt-0.5 text-sm text-[#6F6A5C] dark:text-[#B6A98D]">
                      Must use @{FACULTY_CLUB_EMAIL_DOMAIN}.
                    </p>
                    <div className="relative mt-2">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                      <input
                        id="onb-advisor-email"
                        type="email"
                        value={facultyAdvisorEmail}
                        onChange={(e) => setFacultyAdvisorEmail(e.target.value)}
                        placeholder={`faculty.advisor@${FACULTY_CLUB_EMAIL_DOMAIN}`}
                        className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-white py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] focus:border-[#4A3300] focus:outline-none dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FAF3E0]"
                      />
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="onb-official-email"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      Public contact email
                    </label>
                    <div className="relative mt-1.5">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                      <input
                        id="onb-official-email"
                        type="email"
                        value={officialContactEmail}
                        onChange={(e) => setOfficialContactEmail(e.target.value)}
                        placeholder="e.g., ieee@rajagiritech.edu.in"
                        className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="onb-office-loc"
                      className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                    >
                      Office or room
                    </label>
                    <div className="relative mt-1.5">
                      <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                      <input
                        id="onb-office-loc"
                        type="text"
                        value={officeLocation}
                        onChange={(e) => setOfficeLocation(e.target.value)}
                        placeholder="e.g., KE Block, Room 304"
                        className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-5">
                <div className="border-b border-[#F0E8D0] pb-2 dark:border-[#3A2F1C]">
                  <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                    3. Topics and audience
                  </h2>
                </div>

                <DomainSelector
                  title="Topics *"
                  sections={[
                    { label: 'Technical topics', domains: TECHNICAL_DOMAINS },
                    {
                      label: 'Campus, cultural, sports & career',
                      domains: CAMPUS_NON_TECH_DOMAINS,
                    },
                  ]}
                  selectedDomains={selectedDomains}
                  onChange={setSelectedDomains}
                  columnsClassName="sm:grid-cols-2"
                  inputId="onb-org-other-domain"
                  otherPlaceholder="Add another topic (e.g., Cloud, Photography)"
                />

                <div>
                  <span className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                    Event formats ({typicalEventFormats.length} selected) *
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {TYPICAL_EVENT_FORMATS.map((fmt) => {
                      const active = typicalEventFormats.includes(fmt);
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => toggleFormat(fmt)}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                            active
                              ? 'border-[#FFC107] bg-[#FFF3C4] text-[#4A3300] dark:bg-[#FFC107]/25 dark:text-[#FFC107]'
                              : 'border-[#F0E8D0] bg-white text-[#6F6A5C] hover:bg-[#FFFBF0] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#B6A98D]'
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
                  <span className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]">
                    Target audience ({targetAudience.length} selected) *
                  </span>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {TARGET_AUDIENCE_OPTIONS.map((aud) => (
                      <label
                        key={aud}
                        className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-3 py-2 text-sm text-[#1F1A0F] dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                      >
                        <input
                          type="checkbox"
                          checked={targetAudience.includes(aud)}
                          onChange={() => toggleAudience(aud)}
                          className="h-4 w-4 rounded accent-[#FFC107]"
                        />
                        <span>{aud}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </section>

              <section className="space-y-4">
                <div className="border-b border-[#F0E8D0] pb-2 dark:border-[#3A2F1C]">
                  <h2 className="text-[16px] font-semibold text-[#4A3300] dark:text-[#FAF3E0]">
                    4. Public profile
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#F0E8D0] bg-[#FFFBF0] p-4 dark:border-[#3A2F1C] dark:bg-[#1B160C]">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={fullName || 'Logo'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarUrl('')}
                      className="h-16 w-16 rounded-full border border-[#F0E8D0] bg-white object-cover dark:border-[#3A2F1C]"
                    />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#4A3300] text-lg font-bold text-white">
                      {(fullName || 'CC')
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-[200px] flex-1">
                    <p className="text-[15px] font-semibold text-[#1F1A0F] dark:text-[#FAF3E0]">
                      Logo or photo (optional)
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[#F0E8D0] bg-white px-4 py-1.5 text-sm font-medium text-[#4A3300] hover:border-[#4A3300] dark:border-[#3A2F1C] dark:bg-[#261F12] dark:text-[#FFC107]">
                        <Upload className="h-4 w-4" />
                        {uploadingLogo ? 'Uploading...' : avatarUrl ? 'Change photo' : 'Upload photo'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setAvatarUrl('')}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#F0E8D0] bg-white px-3.5 py-1.5 text-sm font-medium text-[#EA0038] dark:border-[#3A2F1C] dark:bg-[#261F12]"
                        >
                          <X className="h-4 w-4" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onb-bio"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    About
                  </label>
                  <textarea
                    id="onb-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Briefly describe your club or office..."
                    className="mt-1.5 w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onb-website"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    Website or social link (optional)
                  </label>
                  <div className="relative mt-1.5">
                    <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F6A5C]" />
                    <input
                      id="onb-website"
                      type="text"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://..."
                      className="min-h-[46px] w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] py-2.5 pl-10 pr-4 text-[16px] text-[#1F1A0F] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                    />
                  </div>
                </div>
              </section>

              <div className="flex items-center justify-end gap-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
                <button
                  type="submit"
                  disabled={saving || uploadingLogo}
                  className="min-h-[48px] rounded-full bg-[#FFC107] px-7 py-2.5 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save and continue'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
              <div>
                <label
                  htmlFor="onb-name"
                  className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                >
                  Full name
                </label>
                <input
                  id="onb-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onb-dept"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    Branch
                  </label>
                  <select
                    id="onb-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className={inputClass}
                  >
                    {departmentChoices.map((dept) => (
                      <option key={dept} value={dept}>
                        {formatDepartmentWithCode(dept)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="onb-sem"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    Semester
                  </label>
                  <select
                    id="onb-sem"
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className={inputClass}
                  >
                    {SEMESTERS.map((sem) => (
                      <option key={sem} value={sem}>
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="onb-gender"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    Gender
                  </label>
                  <select
                    id="onb-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as GenderOption | '')}
                    className={inputClass}
                  >
                    <option value="">Select gender (optional)</option>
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

              <DomainSelector
                title="Tech topics"
                helperText="Pick the topics you want to see first."
                sections={[{ domains: TECHNICAL_DOMAINS }]}
                selectedDomains={selectedDomains}
                onChange={setSelectedDomains}
                columnsClassName="sm:grid-cols-2"
                inputId="onb-student-other-domain"
                otherPlaceholder="Add another topic (e.g., Cloud Native, Quantum)"
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="onb-skills"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    Skills
                  </label>
                  <input
                    id="onb-skills"
                    type="text"
                    value={skillsInput}
                    onChange={(e) => setSkillsInput(e.target.value)}
                    placeholder="Python, React, KiCad, SQL"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="onb-interests"
                    className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                  >
                    Hobbies
                  </label>
                  <input
                    id="onb-interests"
                    type="text"
                    value={interestsInput}
                    onChange={(e) => setInterestsInput(e.target.value)}
                    placeholder="Hackathons, Kaggle, Robotics"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="onb-bio"
                  className="block text-sm font-medium text-[#1F1A0F] dark:text-[#FAF3E0]"
                >
                  About
                </label>
                <textarea
                  id="onb-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share what you're building or interested in..."
                  className="mt-1.5 w-full rounded-xl border border-[#F0E8D0] bg-[#FFFBF0] px-4 py-3 text-[16px] text-[#1F1A0F] placeholder:text-[#6F6A5C] focus:border-[#4A3300] focus:bg-white focus:outline-none dark:border-[#3A2F1C] dark:bg-[#1B160C] dark:text-[#FAF3E0]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[#F0E8D0] pt-4 dark:border-[#3A2F1C]">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[48px] rounded-full bg-[#FFC107] px-7 py-2.5 text-[15px] font-semibold text-[#3B2A00] hover:bg-[#E59F00] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save and continue'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};
