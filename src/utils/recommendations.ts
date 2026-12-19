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

export function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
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
    reasons.push(`Matches your domain interest in ${shortList}`);
  }

  const normalizedInterests = profile.interests.map((i) => i.toLowerCase());
  const eventText = `${event.title} ${event.description} ${event.eventType}`.toLowerCase();
  const matchedInterests = normalizedInterests.filter(
    (interest) => interest.length >= 3 && eventText.includes(interest)
  );
  if (matchedInterests.length > 0) {
    score += Math.min(20, matchedInterests.length * 10);
    reasons.push(`Aligns with your interest in ${matchedInterests[0]}`);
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
    reasons.push(`Eligible for S${profile.semester}`);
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
      : `Open to even-semester students (${allowedSemesters.map((s) => `S${s}`).join(', ')})`;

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
      reasons.push(
        'Female companions only — set your gender in Profile to verify eligibility'
      );
    } else if (profile.gender !== 'female') {
      reasons.push('Female travel companions only');
    }
  } else if (trip.genderPreference === 'male_only') {
    if (!profile.gender || profile.gender === 'prefer_not_to_say') {
      needsGenderProfile = true;
      reasons.push(
        'Male companions only — set your gender in Profile to verify eligibility'
      );
    } else if (profile.gender !== 'male') {
      reasons.push('Male travel companions only');
    }
  }

  return {
    eligible: reasons.length === 0,
    isOwner: false,
    reasons,
    needsGenderProfile,
  };
}
