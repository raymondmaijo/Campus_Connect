import {
  ALL_CAMPUS_DEPARTMENT,
  EVEN_SEMESTERS,
  normalizeDepartmentName,
} from '../constants/campus';
import {
  CampusEvent,
  EventRecommendation,
  LostFoundReport,
  Profile,
  TravelRequest,
} from '../types/campus';

/**
 * Validates external URLs so untrusted links cannot execute javascript: or data: URIs.
 */
export function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeExternalUrlInput(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return getSafeExternalUrl(candidate);
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatClock(date: Date): string {
  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours24 >= 12 ? 'pm' : 'am';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const mm = String(minutes).padStart(2, '0');
  return `${hours12}:${mm} ${suffix}`;
}

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

export function formatDateOnly(rawDate: string): string {
  if (!rawDate) return 'TBD';
  // Parse YYYY-MM-DD safely in local time so dates never shift a day
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawDate.trim());
  if (match) {
    const day = Number(match[3]);
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${day} ${SHORT_MONTHS[monthIndex]}`;
    }
  }
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return rawDate;
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

export function formatTimeString(rawTime: string): string {
  if (!rawTime) return '';
  const match = /^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i.exec(rawTime.trim());
  if (!match) return rawTime;
  let hours = Number(match[1]);
  const minutes = match[2];
  const explicit = match[3]?.toLowerCase();
  if (explicit) {
    return `${hours}:${minutes} ${explicit}`;
  }
  const suffix = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 === 0 ? 12 : hours % 12;
  return `${hours}:${minutes} ${suffix}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}, ${formatClock(date)}`;
}

export function formatTripSchedule(travelDate: string, travelTime: string): string {
  const d = formatDateOnly(travelDate);
  const t = formatTimeString(travelTime);
  return t ? `${d}, ${t}` : d;
}

export function isDeadlinePassed(iso: string): boolean {
  const time = new Date(iso).getTime();
  return !Number.isNaN(time) && time < Date.now();
}

/**
 * Calculates personalized event relevance based on student's technical domains,
 * interests, department, semester, and eligibility.
 */
export function calculateEventRecommendation(
  event: CampusEvent,
  profile: Profile | null
): EventRecommendation {
  if (!profile) {
    return {
      event,
      score: 0,
      isRecommended: false,
      reasons: [],
      summaryReason: 'Published campus event',
    };
  }

  let score = 0;
  const reasons: string[] = [];

  const userDomainSet = new Set(profile.technicalDomains.map((d) => d.trim().toLowerCase()));
  const matchedDomains = event.domains.filter((domain) =>
    userDomainSet.has(domain.trim().toLowerCase())
  );
  if (matchedDomains.length > 0) {
    score += matchedDomains.length * 40;
    const shortList =
      matchedDomains.length === 1
        ? matchedDomains[0]
        : `${matchedDomains[0]} + ${matchedDomains.length - 1} more`;
    reasons.push(`Matches your interest: ${shortList}`);
  }

  const normalizedInterests = profile.interests.map((i) => i.toLowerCase());
  const eventText = `${event.title} ${event.description} ${event.eventType}`.toLowerCase();
  const matchedInterests = normalizedInterests.filter(
    (interest) => interest.length >= 3 && eventText.includes(interest)
  );
  if (matchedInterests.length > 0) {
    score += Math.min(20, matchedInterests.length * 10);
    reasons.push(`Matches your hobby: ${matchedInterests[0]}`);
  }

  const normalizedUserDept = normalizeDepartmentName(profile.department);
  const normalizedTargetDepts = event.targetDepartments.map((d) => normalizeDepartmentName(d));

  const departmentOpen =
    normalizedTargetDepts.length === 0 ||
    normalizedTargetDepts.includes('All Departments') ||
    normalizedTargetDepts.includes(ALL_CAMPUS_DEPARTMENT) ||
    (normalizedUserDept && normalizedTargetDepts.includes(normalizedUserDept));

  if (normalizedUserDept && normalizedTargetDepts.includes(normalizedUserDept)) {
    score += 25;
    reasons.push(`Open for ${normalizedUserDept}`);
  } else if (departmentOpen) {
    score += 5;
  } else {
    score -= 20;
  }

  const evenTargets = event.targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s));
  const allowedSemesters = evenTargets.length > 0 ? evenTargets : EVEN_SEMESTERS;
  const semesterEligible =
    profile.role !== 'student' || allowedSemesters.includes(profile.semester);

  if (profile.role === 'student' && semesterEligible) {
    score += 20;
    reasons.push(`Sem ${profile.semester}`);
  } else if (profile.role === 'student' && !semesterEligible) {
    score -= 25;
  }

  // Slight priority for upcoming events with open registration
  const now = Date.now();
  const start = new Date(event.startAt).getTime();
  const deadline = new Date(event.registrationDeadline).getTime();
  if (start > now && deadline > now && event.status === 'published') {
    score += 5;
  }

  const isRecommended = semesterEligible && score >= 35 && matchedDomains.length > 0;
  const summaryReason =
    reasons.length > 0
      ? reasons.slice(0, 2).join(' · ')
      : `Open to ${allowedSemesters.map((s) => `S${s}`).join(', ')}`;

  return {
    event,
    score: Math.max(0, score),
    isRecommended,
    reasons,
    summaryReason,
  };
}

export function rankEventsForStudent(
  events: CampusEvent[],
  profile: Profile | null
): EventRecommendation[] {
  return events
    .map((event) => calculateEventRecommendation(event, profile))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(a.event.startAt).getTime() - new Date(b.event.startAt).getTime();
    });
}

/**
 * Matches opposite-type Lost & Found reports (lost <-> found) using category,
 * item name keywords, description overlap, and location similarity.
 */
export function findPotentialLostFoundMatches(
  target: LostFoundReport,
  allReports: LostFoundReport[]
): Array<{ report: LostFoundReport; confidence: number; matchReasons: string[] }> {
  const oppositeType = target.reportType === 'lost' ? 'found' : 'lost';
  const tokenize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length >= 3);

  const targetTitleTokens = new Set(tokenize(target.itemName));
  const targetDescTokens = new Set(tokenize(target.description));
  const targetLocTokens = new Set(tokenize(target.location));

  return allReports
    .filter(
      (candidate) =>
        candidate.id !== target.id &&
        candidate.reportType === oppositeType &&
        candidate.status === 'active'
    )
    .map((candidate) => {
      let score = 0;
      const matchReasons: string[] = [];

      if (candidate.category === target.category) {
        score += 35;
        matchReasons.push(`Same category (${candidate.category})`);
      }

      const candTitleTokens = tokenize(candidate.itemName);
      const titleOverlap = candTitleTokens.filter((t) => targetTitleTokens.has(t));
      if (titleOverlap.length > 0) {
        score += Math.min(35, titleOverlap.length * 18);
        matchReasons.push(`Matching item keywords (${titleOverlap.slice(0, 2).join(', ')})`);
      }

      const candDescTokens = tokenize(candidate.description);
      const descOverlap = candDescTokens.filter((t) => targetDescTokens.has(t));
      if (descOverlap.length > 0) {
        score += Math.min(15, descOverlap.length * 5);
      }

      const candLocTokens = tokenize(candidate.location);
      const locOverlap = candLocTokens.filter((t) => targetLocTokens.has(t));
      if (locOverlap.length > 0) {
        score += 15;
        matchReasons.push(`Near ${candidate.location}`);
      }

      return { report: candidate, confidence: Math.min(99, score), matchReasons };
    })
    .filter((item) => item.confidence >= 40)
    .sort((a, b) => b.confidence - a.confidence);
}

export interface TravelEligibilityResult {
  eligible: boolean;
  isOwner: boolean;
  reasons: string[];
  needsGenderProfile: boolean;
}

export function evaluateTravelEligibility(
  trip: TravelRequest,
  profile: Profile | null
): TravelEligibilityResult {
  if (!profile) {
    return {
      eligible: false,
      isOwner: false,
      reasons: ['Sign in with a verified Rajagiri campus account to request seats.'],
      needsGenderProfile: false,
    };
  }

  if (trip.creatorId === profile.id) {
    return {
      eligible: true,
      isOwner: true,
      reasons: [],
      needsGenderProfile: false,
    };
  }

  const reasons: string[] = [];
  let needsGenderProfile = false;

  if (trip.genderPreference === 'female_only') {
    if (!profile.gender || profile.gender === 'prefer_not_to_say') {
      needsGenderProfile = true;
      reasons.push('Women only — set your gender in Profile');
    } else if (profile.gender !== 'female') {
      reasons.push('Women only');
    }
  } else if (trip.genderPreference === 'male_only') {
    if (!profile.gender || profile.gender === 'prefer_not_to_say') {
      needsGenderProfile = true;
      reasons.push('Men only — set your gender in Profile');
    } else if (profile.gender !== 'male') {
      reasons.push('Men only');
    }
  }

  return {
    eligible: reasons.length === 0,
    isOwner: false,
    reasons,
    needsGenderProfile,
  };
}
