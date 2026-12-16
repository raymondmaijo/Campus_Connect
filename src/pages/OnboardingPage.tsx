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
  formatDepartmentWithCode,
  getOrganizerTypeLabel,
  inferIdentityFromRajagiriEmail,
  inferOrganizerTypeFromEmail,
  normalizeDepartmentName,
  parseRajagiriEmailRole,
} from '../constants/campus';
import { useApp } from '../context/AppContext';
import { uploadCampusImage } from '../lib/supabase';
import { OrganizerType, TechnicalDomain } from '../types/campus';
import { normalizeExternalUrlInput } from '../utils/recommendations';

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
  const [designation, setDesignation] = useState(currentUser?.designation ?? '');

  // Authority & verification fields (Organizers)
  const [facultyAdvisorEmail, setFacultyAdvisorEmail] = useState(
    currentUser?.facultyAdvisorEmail ?? ''
  );
  const [officialContactEmail, setOfficialContactEmail] = useState(
    currentUser?.officialContactEmail ?? ''
  );
  const [officeLocation, setOfficeLocation] = useState(currentUser?.officeLocation ?? '');

  // Domains & targeting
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

  // Student-only text inputs
  const [skillsInput, setSkillsInput] = useState(
    currentUser?.skills.join(', ') || 'Python, TypeScript, React'
  );
  const [interestsInput, setInterestsInput] = useState(
    currentUser?.interests.join(', ') || 'Hackathons, Open Source'
  );

  // Public Organizer / Student profile
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [websiteUrl, setWebsiteUrl] = useState(currentUser?.websiteUrl || '');

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleDomain = (domain: TechnicalDomain) => {
    setSelectedDomains((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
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
        if (!facultyAdvisorEmail.trim() || !advisorCheck.valid || advisorCheck.accountType !== 'organizer') {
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
      ? 'Club / Chapter Official Name *'
      : organizerType === 'department_association'
      ? 'Department Association Name *'
      : organizerType === 'campus_cell'
      ? 'Campus Cell / Office Name *'
      : 'Official Display Name *';

  const displayNamePlaceholder =
    organizerType === 'student_club'
      ? 'e.g., IEEE Student Branch RSET'
      : organizerType === 'department_association'
      ? 'e.g., RSET CSE Association'
      : organizerType === 'campus_cell'
      ? 'e.g., Placement & Career Guidance Cell'
      : 'e.g., Dr. A. Menon (Faculty Coordinator)';

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <DemoModeBanner />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2563EB]">
            <Sparkles className="h-4 w-4 text-[#06B6D4]" />
            {isClubOrFaculty ? 'Verified Organizer Onboarding' : 'Personalize Campus Connect'}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#172554]">
            Welcome, {fullName || detected.inferredName}
          </h1>
          <p className="mt-1.5 text-sm text-[#64748B]">
            {isClubOrFaculty
              ? 'Confirm whether this @rajagiritech.edu.in account belongs to a Faculty Coordinator, Student Club, Department Association, or Campus Cell, and set up your public organizer profile.'
              : 'We automatically identified your Rajagiri account details below. Review or adjust your profile before entering Campus Connect.'}
          </p>

          {/* Auto-detected Account Identity Card */}
          <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#172554] text-white">
                  {isClubOrFaculty && isClubEntity ? (
                    <Building2 className="h-5 w-5 text-[#06B6D4]" />
                  ) : isClubOrFaculty ? (
                    <ShieldCheck className="h-5 w-5 text-[#06B6D4]" />
                  ) : (
                    <GraduationCap className="h-5 w-5 text-[#06B6D4]" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#2563EB]">
                    {isClubOrFaculty
                      ? `Verified @rajagiritech.edu.in · ${getOrganizerTypeLabel(organizerType)}`
                      : `Auto-Identified as ${detected.classificationLabel}`}
                  </p>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {fullName || detected.inferredName}
                  </p>
                  <p className="font-mono text-xs text-[#64748B]">{currentUser?.email}</p>
                </div>
              </div>

              <div className="text-xs text-[#64748B]">
                {detected.inferredDepartment && (
                  <p>
                    Suggested Dept:{' '}
                    <strong className="text-[#0F172A]">{detected.inferredDepartment}</strong>
                  </p>
                )}
                {detected.inferredSemester && !isClubOrFaculty && (
                  <p>
                    Estimated Semester:{' '}
                    <strong className="text-[#0F172A]">Semester {detected.inferredSemester}</strong>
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
              {/* SECTION 1: Account & Role Identity */}
              <section className="space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="font-display text-base font-semibold text-[#172554]">
                    1. Account &amp; Role Identity
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Specify whether this account represents a Faculty Coordinator or a Club / Campus
                    body.
                  </p>
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#0F172A]">
                    Organizer Type *
                  </span>
                  <div className="mt-2 grid gap-2.5 sm:grid-cols-2" role="radiogroup" aria-label="Organizer Type">
                    {ORGANIZER_TYPES.map((option) => {
                      const active = organizerType === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleOrganizerTypeChange(option.value)}
                          className={`flex items-start justify-between gap-2 rounded-xl border p-3.5 text-left transition-colors ${
                            active
                              ? 'border-[#2563EB] bg-[#2563EB]/[0.06] ring-1 ring-[#2563EB]/20'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold ${
                                active ? 'text-[#172554]' : 'text-[#0F172A]'
                              }`}
                            >
                              {option.label}
                            </p>
                            <p className="mt-0.5 text-xs text-[#64748B]">{option.description}</p>
                          </div>
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              active
                                ? 'border-[#2563EB] bg-[#2563EB] text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {active && <Check className="h-2.5 w-2.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="onb-org-name" className="block text-sm font-medium text-[#0F172A]">
                    {displayNameLabel}
                  </label>
                  <input
                    id="onb-org-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={displayNamePlaceholder}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="onb-dept" className="block text-sm font-medium text-[#0F172A]">
                      Parent Department / Affiliation *
                    </label>
                    <select
                      id="onb-dept"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    >
                      {departmentChoices.map((dept) => (
                        <option key={dept} value={dept}>
                          {formatDepartmentWithCode(dept)}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      Central clubs like IEEE, ACM, or Sports/Cultural clubs can pick General — All
                      Campus / Interdisciplinary.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="onb-designation" className="block text-sm font-medium text-[#0F172A]">
                      Designation / Role Title
                    </label>
                    <input
                      id="onb-designation"
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g., Assistant Professor & Club Advisor, General Secretary"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* SECTION 2: Organizer Authority & Verification */}
              <section className="space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="font-display text-base font-semibold text-[#172554]">
                    2. Organizer Authority &amp; Verification
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Accountability and public student support details for your official organizer
                    badge.
                  </p>
                </div>

                {organizerType === 'student_club' && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                    <label
                      htmlFor="onb-advisor-email"
                      className="block text-sm font-medium text-[#172554]"
                    >
                      Faculty Advisor / In-Charge Email *
                    </label>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Links a student-run club to a supervising faculty member&apos;s{' '}
                      <span className="font-mono">@{FACULTY_CLUB_EMAIL_DOMAIN}</span> address for
                      accountability.
                    </p>
                    <div className="relative mt-2">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="onb-advisor-email"
                        type="email"
                        value={facultyAdvisorEmail}
                        onChange={(e) => setFacultyAdvisorEmail(e.target.value)}
                        placeholder={`faculty.advisor@${FACULTY_CLUB_EMAIL_DOMAIN}`}
                        className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="onb-official-email"
                      className="block text-sm font-medium text-[#0F172A]"
                    >
                      Official Contact / Desk Email
                    </label>
                    <div className="relative mt-1.5">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="onb-official-email"
                        type="email"
                        value={officialContactEmail}
                        onChange={(e) => setOfficialContactEmail(e.target.value)}
                        placeholder="e.g., ieee@rajagiritech.edu.in"
                        className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      Public-facing email for student queries, separate from your login email.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="onb-office-loc"
                      className="block text-sm font-medium text-[#0F172A]"
                    >
                      Office / Club Room Location
                    </label>
                    <div className="relative mt-1.5">
                      <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="onb-office-loc"
                        type="text"
                        value={officeLocation}
                        onChange={(e) => setOfficeLocation(e.target.value)}
                        placeholder="e.g., KE Block, Room 304 or CCF Lab 2"
                        className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      Helps students find you for passes, offline verifications, or Lost &amp; Found
                      handovers.
                    </p>
                  </div>
                </div>
              </section>

              {/* SECTION 3: Event & Notice Targeting */}
              <section className="space-y-5">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="font-display text-base font-semibold text-[#172554]">
                    3. Event &amp; Notice Targeting
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Structured tags that directly power the Campus Connect recommendation engine.
                  </p>
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#0F172A]">
                    Organizer Focus Domains ({selectedDomains.length} selected) *
                  </span>
                  <p className="mt-1 text-xs font-medium text-[#64748B]">
                    Engineering &amp; Technical Domains
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {TECHNICAL_DOMAINS.map((domain) => {
                      const active = selectedDomains.includes(domain);
                      return (
                        <button
                          key={domain}
                          type="button"
                          onClick={() => toggleDomain(domain)}
                          className={`flex items-center justify-between rounded-lg border px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                              : 'border-slate-200 bg-white text-[#64748B] hover:border-slate-300 hover:text-[#0F172A]'
                          }`}
                        >
                          <span className="pr-2">{domain}</span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />}
                        </button>
                      );
                    })}
                  </div>

                  <p className="mt-3 text-xs font-medium text-[#64748B]">
                    Campus, Cultural, Sports &amp; Career Categories
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {CAMPUS_NON_TECH_DOMAINS.map((domain) => {
                      const active = selectedDomains.includes(domain);
                      return (
                        <button
                          key={domain}
                          type="button"
                          onClick={() => toggleDomain(domain)}
                          className={`flex items-center justify-between rounded-lg border px-3.5 py-2 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#172554]'
                              : 'border-slate-200 bg-white text-[#64748B] hover:border-slate-300 hover:text-[#0F172A]'
                          }`}
                        >
                          <span className="pr-2">{domain}</span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#0F172A]">
                    Typical Event Formats ({typicalEventFormats.length} selected) *
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {TYPICAL_EVENT_FORMATS.map((fmt) => {
                      const active = typicalEventFormats.includes(fmt);
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => toggleFormat(fmt)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#172554] bg-[#172554] text-white'
                              : 'border-slate-200 bg-white text-[#64748B] hover:border-slate-300 hover:text-[#0F172A]'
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
                  <span className="block text-sm font-medium text-[#0F172A]">
                    Target Audience ({targetAudience.length} selected) *
                  </span>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {TARGET_AUDIENCE_OPTIONS.map((aud) => (
                      <label
                        key={aud}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] hover:border-slate-300"
                      >
                        <input
                          type="checkbox"
                          checked={targetAudience.includes(aud)}
                          onChange={() => toggleAudience(aud)}
                          className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                        />
                        <span>{aud}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </section>

              {/* SECTION 4: Public Organizer Profile */}
              <section className="space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="font-display text-base font-semibold text-[#172554]">
                    4. Public Organizer Profile
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Displayed alongside your campus events and official notices.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={fullName || 'Organizer logo'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarUrl('')}
                      className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#172554] font-display text-base font-bold text-white">
                      {(fullName || 'CC')
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      Logo / Profile Photo (Optional)
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Shown on Event Cards &amp; Official Notices so students recognize verified campus
                      bodies.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#172554] hover:border-[#2563EB]">
                        <Upload className="h-3.5 w-3.5 text-[#2563EB]" />
                        {uploadingLogo ? 'Uploading...' : avatarUrl ? 'Change Logo' : 'Upload Logo'}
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
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626]"
                        >
                          <X className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="onb-bio" className="block text-sm font-medium text-[#0F172A]">
                    About the Club / Coordinator
                  </label>
                  <textarea
                    id="onb-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Briefly describe your club's mission, regular activities, or the types of notices your office publishes..."
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="onb-website" className="block text-sm font-medium text-[#0F172A]">
                    Primary Social / Website Link (Optional)
                  </label>
                  <div className="relative mt-1.5">
                    <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="onb-website"
                      type="text"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      placeholder="https://ieee.rajagiritech.ac.in or Instagram / LinkedIn URL"
                      className="w-full rounded-lg border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="submit"
                  disabled={saving || uploadingLogo}
                  className="rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? 'Saving organizer profile...' : 'Save & Open Organizer Console'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-6">
              <div>
                <label htmlFor="onb-name" className="block text-sm font-medium text-[#0F172A]">
                  Student Full Name
                </label>
                <input
                  id="onb-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:outline-none"
                />
              </div>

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
                    {departmentChoices.map((dept) => (
                      <option key={dept} value={dept}>
                        {formatDepartmentWithCode(dept)}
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
                  Select all domains relevant to your events, notices, and campus collaboration.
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
                    Interests &amp; Activities (comma-separated)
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
          )}
        </div>
      </main>
    </div>
  );
};
