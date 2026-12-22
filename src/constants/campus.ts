import {
  EventCategory,
  GenderOption,
  LostFoundCategory,
  MarketplaceCategory,
  NoticeCategory,
  OrganizerType,
  Profile,
  TechnicalDomain,
  TravelGenderPreference,
} from '../types/campus';

export const COLLEGE_NAME = 'Rajagiri School of Engineering & Technology (Campus Connect)';
export const STUDENT_EMAIL_DOMAIN = 'rajagiri.edu.in';
export const FACULTY_CLUB_EMAIL_DOMAIN = 'rajagiritech.edu.in';
export const COLLEGE_EMAIL_DOMAINS = [
  `@${STUDENT_EMAIL_DOMAIN}`,
  `@${FACULTY_CLUB_EMAIL_DOMAIN}`,
] as const;

export interface RajagiriEmailCheck {
  valid: boolean;
  normalizedEmail: string;
  domain: string;
  accountType: 'student' | 'organizer' | null;
  error?: string;
}

export function parseRajagiriEmailRole(rawEmail: string): RajagiriEmailCheck {
  const normalizedEmail = rawEmail.trim().toLowerCase();
  const parts = normalizedEmail.split('@');
  if (parts.length !== 2) {
    return {
      valid: false,
      normalizedEmail,
      domain: '',
      accountType: null,
      error: `Enter a valid Rajagiri email address (@${STUDENT_EMAIL_DOMAIN} for students or @${FACULTY_CLUB_EMAIL_DOMAIN} for faculty and event clubs).`,
    };
  }

  const [localPart, domain] = parts;
  if (!localPart || !/^[a-z0-9._+-]+$/i.test(localPart)) {
    return {
      valid: false,
      normalizedEmail,
      domain,
      accountType: null,
      error: 'Please enter a valid email username before @.',
    };
  }

  if (domain === STUDENT_EMAIL_DOMAIN) {
    return {
      valid: true,
      normalizedEmail,
      domain,
      accountType: 'student',
    };
  }

  if (domain === FACULTY_CLUB_EMAIL_DOMAIN) {
    return {
      valid: true,
      normalizedEmail,
      domain,
      accountType: 'organizer',
    };
  }

  return {
    valid: false,
    normalizedEmail,
    domain,
    accountType: null,
    error: `Only official Rajagiri email IDs are permitted: @${STUDENT_EMAIL_DOMAIN} for students and @${FACULTY_CLUB_EMAIL_DOMAIN} for faculty and event clubs.`,
  };
}

export type MemberClassification = 'student' | 'club' | 'faculty';

export interface InferredRajagiriIdentity {
  valid: boolean;
  email: string;
  domain: string;
  accountType: 'student' | 'organizer' | null;
  classification: MemberClassification | null;
  classificationLabel: string;
  inferredName: string;
  inferredDepartment?: string;
  inferredSemester?: number;
  inferredDomains: TechnicalDomain[];
}

const UPPERCASE_ACRONYMS = new Set([
  'ieee',
  'iedc',
  'acm',
  'csi',
  'gdsc',
  'gdg',
  'nss',
  'ncc',
  'sae',
  'asme',
  'rset',
  'ai',
  'ml',
  'iot',
  'foss',
  'ui',
  'ux',
  'ae',
  'aei',
  'ad',
  'aids',
  'ce',
  'cu',
  'cs',
  'csbs',
  'cse',
  'ee',
  'eee',
  'ec',
  'ece',
  'it',
  'me',
  'sig',
]);

export interface AcademicDomainInfo {
  code: 'AE' | 'AD' | 'CE' | 'CU' | 'CS' | 'EE' | 'EC' | 'IT' | 'ME';
  name: string;
}

export const RSET_BTECH_DOMAINS: AcademicDomainInfo[] = [
  { code: 'AE', name: 'Applied Electronics & Instrumentation Engineering' },
  { code: 'AD', name: 'Artificial Intelligence & Data Science' },
  { code: 'CE', name: 'Civil Engineering' },
  { code: 'CU', name: 'Computer Science & Business Systems' },
  { code: 'CS', name: 'Computer Science & Engineering' },
  { code: 'EE', name: 'Electrical & Electronics Engineering' },
  { code: 'EC', name: 'Electronics & Communication Engineering' },
  { code: 'IT', name: 'Information Technology' },
  { code: 'ME', name: 'Mechanical Engineering' },
];

export const ENGINEERING_DEPARTMENTS: string[] = RSET_BTECH_DOMAINS.map((d) => d.name);

export const ALL_CAMPUS_DEPARTMENT = 'All Campus / Interdisciplinary';

export const ORGANIZER_DEPARTMENT_OPTIONS: string[] = [
  ALL_CAMPUS_DEPARTMENT,
  ...ENGINEERING_DEPARTMENTS,
];

const DEPARTMENT_CODE_MAP = new Map<string, string>(
  RSET_BTECH_DOMAINS.map((d) => [d.name, d.code])
);

const LEGACY_DEPARTMENT_ALIASES: Record<string, string> = {
  ae: 'Applied Electronics & Instrumentation Engineering',
  aei: 'Applied Electronics & Instrumentation Engineering',
  'applied electronics & instrumentation': 'Applied Electronics & Instrumentation Engineering',
  'applied electronics & instrumentation engineering':
    'Applied Electronics & Instrumentation Engineering',
  ad: 'Artificial Intelligence & Data Science',
  aids: 'Artificial Intelligence & Data Science',
  'ai & ds': 'Artificial Intelligence & Data Science',
  'ai & data science': 'Artificial Intelligence & Data Science',
  'artificial intelligence & data science': 'Artificial Intelligence & Data Science',
  ce: 'Civil Engineering',
  'civil engineering': 'Civil Engineering',
  cu: 'Computer Science & Business Systems',
  csbs: 'Computer Science & Business Systems',
  'computer science & business systems': 'Computer Science & Business Systems',
  cs: 'Computer Science & Engineering',
  cse: 'Computer Science & Engineering',
  'computer science & engineering': 'Computer Science & Engineering',
  ee: 'Electrical & Electronics Engineering',
  eee: 'Electrical & Electronics Engineering',
  'electrical & electronics': 'Electrical & Electronics Engineering',
  'electrical & electronics engineering': 'Electrical & Electronics Engineering',
  ec: 'Electronics & Communication Engineering',
  ece: 'Electronics & Communication Engineering',
  'electronics & communication': 'Electronics & Communication Engineering',
  'electronics & communication engineering': 'Electronics & Communication Engineering',
  'robotics & automation': 'Electronics & Communication Engineering',
  it: 'Information Technology',
  'information technology': 'Information Technology',
  me: 'Mechanical Engineering',
  mech: 'Mechanical Engineering',
  'mechanical engineering': 'Mechanical Engineering',
  general: ALL_CAMPUS_DEPARTMENT,
  'general (across all departments)': ALL_CAMPUS_DEPARTMENT,
  'across all departments': ALL_CAMPUS_DEPARTMENT,
  'all departments': ALL_CAMPUS_DEPARTMENT,
  'all departments (campus-wide)': ALL_CAMPUS_DEPARTMENT,
  'all campus / interdisciplinary': ALL_CAMPUS_DEPARTMENT,
  'general — all campus / interdisciplinary': ALL_CAMPUS_DEPARTMENT,
};

export function normalizeDepartmentName(raw?: string | null): string {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return '';
  const withoutCode = trimmed.replace(/\s*\([A-Z]{2,4}\)\s*$/, '').trim();
  const alias = LEGACY_DEPARTMENT_ALIASES[withoutCode.toLowerCase()];
  return alias ?? trimmed;
}

export function formatDepartmentWithCode(department: string): string {
  const normalized = normalizeDepartmentName(department);
  if (normalized === ALL_CAMPUS_DEPARTMENT) {
    return 'General — All Campus / Interdisciplinary (Across All Departments)';
  }
  const code = DEPARTMENT_CODE_MAP.get(normalized);
  return code ? `${normalized} (${code})` : department;
}

const SPECIAL_CASE_TOKENS: Record<string, string> = {
  tinkerhub: 'TinkerHub',
  cybersec: 'CyberSec',
  devfest: 'DevFest',
  dr: 'Dr.',
  prof: 'Prof.',
};

function formatNameFromEmailLocal(localPart: string): string {
  const cleaned = localPart
    .replace(/^(?:u|b|m)\d{6,8}[._-]?/i, '')
    .replace(/[._-]+/g, ' ')
    .replace(/\b\d{2,4}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const source = cleaned || localPart.replace(/[._-]+/g, ' ').trim();
  if (!source) return 'Rajagiri Member';

  return source
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      if (SPECIAL_CASE_TOKENS[lower]) return SPECIAL_CASE_TOKENS[lower];
      if (UPPERCASE_ACRONYMS.has(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

export function inferIdentityFromRajagiriEmail(
  rawEmail: string,
  providedName?: string
): InferredRajagiriIdentity {
  const check = parseRajagiriEmailRole(rawEmail);
  if (!check.valid || !check.accountType) {
    return {
      valid: false,
      email: check.normalizedEmail,
      domain: check.domain,
      accountType: null,
      classification: null,
      classificationLabel: 'Unverified',
      inferredName: providedName?.trim() || 'Campus Member',
      inferredDomains: [],
    };
  }

  const [localPart] = check.normalizedEmail.split('@');
  const trimmedProvided = providedName?.trim() ?? '';
  const hasRealProvidedName =
    Boolean(trimmedProvided) && trimmedProvided.toLowerCase() !== localPart.toLowerCase();
  const inferredName = hasRealProvidedName
    ? trimmedProvided
    : formatNameFromEmailLocal(localPart);

  const combinedText = `${localPart} ${inferredName}`.toLowerCase();

  // Identify student vs faculty vs event club
  let classification: MemberClassification = 'student';
  let classificationLabel = 'Student';

  if (check.accountType === 'organizer') {
    const hasPersonalTitle = /^(dr\.?|prof\.?|hod|dean|principal)\b/i.test(inferredName);
    const hasClubKeywords =
      /(?:^|[._\s-])(ieee|iedc|tinkerhub|gdsc|gdg|nss|ncc|acm|csi|sae|asme|club|society|cell|chapter|council|fest|hackathon|robotics|cyber|cybersec|foss|placement|sports|arts|cultural|studentbranch|branch|guild|collective|sig|association|committee|forum|team|official)(?:$|[._\s-])/i.test(
        combinedText
      );

    if (hasPersonalTitle) {
      classification = 'faculty';
      classificationLabel = 'Faculty Coordinator';
    } else if (hasClubKeywords) {
      classification = 'club';
      classificationLabel = 'Event Club / Society';
    } else {
      classification = 'faculty';
      classificationLabel = 'Faculty Coordinator';
    }
  }

  // Infer RSET B.Tech engineering domain from email/club/roll-number codes
  let inferredDepartment: string | undefined;
  const deptRules: Array<[RegExp, string]> = [
    [
      /(?:^|[._\s0-9-])(ae|aei|instrumentation|appliedelectronics)(?:$|[._\s0-9-])/,
      'Applied Electronics & Instrumentation Engineering',
    ],
    [
      /(?:^|[._\s0-9-])(ad|aids|ads|datascience)(?:$|[._\s0-9-])/,
      'Artificial Intelligence & Data Science',
    ],
    [
      /(?:^|[._\s0-9-])(cu|csbs|businesssystems)(?:$|[._\s0-9-])/,
      'Computer Science & Business Systems',
    ],
    [/(?:^|[._\s0-9-])(cse|cs|computer)(?:$|[._\s0-9-])/, 'Computer Science & Engineering'],
    [/(?:^|[._\s0-9-])(ece|ec|electronics)(?:$|[._\s0-9-])/, 'Electronics & Communication Engineering'],
    [/(?:^|[._\s0-9-])(eee|ee|electrical)(?:$|[._\s0-9-])/, 'Electrical & Electronics Engineering'],
    [/(?:^|[._\s0-9-])(mech|me|mechanical)(?:$|[._\s0-9-])/, 'Mechanical Engineering'],
    [/(?:^|[._\s0-9-])(ce|civil)(?:$|[._\s0-9-])/, 'Civil Engineering'],
    [/(?:^|[._\s0-9-])(it|infotech)(?:$|[._\s0-9-])/, 'Information Technology'],
  ];
  for (const [pattern, dept] of deptRules) {
    if (pattern.test(combinedText)) {
      inferredDepartment = dept;
      break;
    }
  }

  // Infer even semester for students from roll number prefix (u260 -> S2, u250 -> S4, u240 -> S6, u230 -> S8)
  let inferredSemester: number | undefined;
  if (classification === 'student') {
    if (/^u260/i.test(localPart)) {
      inferredSemester = 2;
    } else if (/^u250/i.test(localPart)) {
      inferredSemester = 4;
    } else if (/^u240/i.test(localPart)) {
      inferredSemester = 6;
    } else if (/^u230/i.test(localPart)) {
      inferredSemester = 8;
    } else {
      const rollMatch = localPart.match(/(?:^|[a-z])(202[0-9]|2[0-9])(?=\d{3,}|[a-z]|$)/i);
      if (rollMatch) {
        const rawYear = rollMatch[1];
        const admitYear = rawYear.length === 2 ? 2000 + Number(rawYear) : Number(rawYear);
        const estimatedEven = (2026 - admitYear + 1) * 2;
        if (estimatedEven >= 2 && estimatedEven <= 8) {
          inferredSemester = estimatedEven;
        }
      }
    }
  }

  // Suggest technical domains from club or username keywords
  const domainSet = new Set<TechnicalDomain>();
  if (/\b(ai|ml|genai|data|datathon|kaggle)\b/i.test(combinedText)) {
    domainSet.add('Artificial Intelligence and Machine Learning');
    domainSet.add('Data Science');
  }
  if (/\b(robot|ros|iot|hardware|embedded|sae|ieee)\b/i.test(combinedText)) {
    domainSet.add('Robotics');
    domainSet.add('Internet of Things');
  }
  if (/\b(cyber|cybersec|ctf|sec|foss|linux)\b/i.test(combinedText)) {
    domainSet.add('Cybersecurity');
  }
  if (/\b(web|tinkerhub|gdsc|gdg|app|flutter|dev)\b/i.test(combinedText)) {
    domainSet.add('Web Development');
    domainSet.add('App Development');
  }
  if (/\b(iedc|startup|founder|entrepreneur|ecell|csbs)\b/i.test(combinedText)) {
    domainSet.add('Entrepreneurship');
  }
  if (/\b(design|ui|ux|figma|arts|creative)\b/i.test(combinedText)) {
    domainSet.add('Design and UI/UX');
  }
  if (/\b(acm|icpc|algo|cp|coding)\b/i.test(combinedText)) {
    domainSet.add('Competitive Programming');
  }

  return {
    valid: true,
    email: check.normalizedEmail,
    domain: check.domain,
    accountType: check.accountType,
    classification,
    classificationLabel,
    inferredName,
    inferredDepartment,
    inferredSemester,
    inferredDomains: Array.from(domainSet),
  };
}

export interface OrganizerTypeOption {
  value: OrganizerType;
  label: string;
  shortLabel: string;
  description: string;
}

export const ORGANIZER_TYPES: OrganizerTypeOption[] = [
  {
    value: 'faculty_coordinator',
    label: 'Faculty Coordinator',
    shortLabel: 'Faculty',
    description: 'Faculty member, HoD, or academic advisor',
  },
  {
    value: 'student_club',
    label: 'Student Club / Chapter',
    shortLabel: 'Student Club',
    description: 'IEEE, ACM, TinkerHub, GDG, cultural or sports club',
  },
  {
    value: 'department_association',
    label: 'Department Association',
    shortLabel: 'Dept. Association',
    description: 'Department-level student technical body',
  },
  {
    value: 'campus_cell',
    label: 'Campus Cell (Placement / EDC / NSS)',
    shortLabel: 'Campus Cell',
    description: 'Placement cell, IEDC, NSS, NCC, or central office',
  },
];

export const SELECTABLE_ORGANIZER_TYPES: OrganizerTypeOption[] = ORGANIZER_TYPES.filter(
  (option) => option.value !== 'department_association'
);

export function getOrganizerTypeLabel(type?: OrganizerType | null): string {
  return ORGANIZER_TYPES.find((o) => o.value === type)?.label ?? 'Verified Organizer';
}

export function inferOrganizerTypeFromEmail(
  rawEmail: string,
  providedName?: string
): OrganizerType {
  const combined = `${rawEmail} ${providedName ?? ''}`.toLowerCase();
  if (/(?:^|[._\s-])(dr\.?|prof\.?|hod|dean|principal|faculty)(?:$|[._\s-])/i.test(combined)) {
    return 'faculty_coordinator';
  }
  if (/(?:^|[._\s-])(placement|edc|iedc|nss|ncc|cell|exam|office|dean|library)(?:$|[._\s-])/i.test(combined)) {
    return 'campus_cell';
  }
  if (/(?:^|[._\s-])(association|assoc|society)(?:$|[._\s-])/i.test(combined)) {
    return 'student_club';
  }
  const detected = inferIdentityFromRajagiriEmail(rawEmail, providedName);
  return detected.classification === 'club' ? 'student_club' : 'faculty_coordinator';
}

export function isFacultyUser(
  profile: Pick<Profile, 'email' | 'fullName' | 'organizerType'> | null | undefined
): boolean {
  if (!profile) return false;
  const check = parseRajagiriEmailRole(profile.email);
  if (!check.valid || check.accountType !== 'organizer') {
    return false;
  }
  if (profile.organizerType === 'faculty_coordinator') {
    return true;
  }
  if (
    profile.organizerType === 'student_club' ||
    profile.organizerType === 'department_association' ||
    profile.organizerType === 'campus_cell'
  ) {
    return false;
  }
  return inferIdentityFromRajagiriEmail(profile.email, profile.fullName).classification === 'faculty';
}

export const TECHNICAL_DOMAINS: TechnicalDomain[] = [
  'Artificial Intelligence and Machine Learning',
  'Data Science',
  'Web Development',
  'App Development',
  'Cybersecurity',
  'Blockchain',
  'Robotics',
  'Internet of Things',
  'Competitive Programming',
  'Entrepreneurship',
  'Design and UI/UX',
  'General Technical Events',
];

export const CAMPUS_NON_TECH_DOMAINS: TechnicalDomain[] = [
  'Cultural & Arts',
  'Sports & Athletics',
  'Social & Volunteering (NSS / NCC)',
  'Career & Placements',
  'Academic & Research',
];

export const ORGANIZER_FOCUS_DOMAINS: TechnicalDomain[] = [
  ...TECHNICAL_DOMAINS,
  ...CAMPUS_NON_TECH_DOMAINS,
];

export function parseCustomDomains(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function mergeDomainSelections(
  selectedPresets: TechnicalDomain[],
  otherEnabled: boolean,
  otherText: string
): TechnicalDomain[] {
  const seen = new Set<string>();
  const combined: TechnicalDomain[] = [];
  const pushUnique = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(trimmed);
    }
  };
  for (const d of selectedPresets) {
    pushUnique(d);
  }
  if (otherEnabled) {
    for (const custom of parseCustomDomains(otherText)) {
      pushUnique(custom);
    }
  }
  return combined;
}

export const TYPICAL_EVENT_FORMATS: string[] = [
  'Workshops',
  'Hackathons',
  'Tech Talks / Seminars',
  'Competitions',
  'Cultural Fests',
  'Official Notices / Circulars',
];

export const TARGET_AUDIENCE_OPTIONS: string[] = [
  '1st Years',
  '2nd Years',
  '3rd Years',
  '4th Years',
  'All Undergraduate',
  'Postgraduate (M.Tech / MCA / MBA)',
];

export const EVENT_CATEGORIES: EventCategory[] = [
  'Workshops',
  'Hackathons',
  'Competitions',
  'Technical Talks',
  'Seminars',
  'Club Activities',
  'Cultural Events',
  'Placement and Career Opportunities',
];

export const SEMESTERS: number[] = [1, 2, 3, 4, 5, 6, 7, 8];
export const EVEN_SEMESTERS: number[] = [2, 4, 6, 8];

export const NOTICE_CATEGORIES: { value: NoticeCategory; label: string }[] = [
  { value: 'official', label: 'Official' },
  { value: 'department', label: 'Department' },
  { value: 'club', label: 'Club' },
  { value: 'urgent', label: 'Urgent' },
];

export const LOST_FOUND_CATEGORIES: LostFoundCategory[] = [
  'Electronics',
  'Academic Items',
  'ID Cards',
  'Books',
  'Accessories',
  'Clothing',
  'Other',
];

export const MARKETPLACE_CATEGORIES: MarketplaceCategory[] = [
  'Textbooks',
  'Calculators',
  'Lab Coats',
  'Electronics',
  'Stationery',
  'Accessories',
  'Engineering Equipment',
  'Event Tickets',
  'Other',
];

export const MARKETPLACE_CONDITIONS: Array<'New' | 'Like New' | 'Good' | 'Fair'> = [
  'New',
  'Like New',
  'Good',
  'Fair',
];

export const TRANSPORT_PREFERENCES: string[] = [
  'Shared Auto / Cab',
  'Metro + Feeder',
  'KSRTC / Campus Bus',
  'Train / Carpool',
  'Personal Two-Wheeler (Helmet Included)',
];

export const USER_GENDER_OPTIONS: Array<{ value: GenderOption; label: string }> = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export const TRAVEL_GENDER_OPTIONS: Array<{
  value: TravelGenderPreference;
  label: string;
  shortLabel: string;
}> = [
  { value: 'any', label: 'Anyone can join', shortLabel: 'Anyone' },
  { value: 'female_only', label: 'Women only', shortLabel: 'Women only' },
  { value: 'male_only', label: 'Men only', shortLabel: 'Men only' },
];

export function getTravelGenderLabel(
  pref?: TravelGenderPreference | null,
  variant: 'full' | 'short' = 'short'
): string {
  const found = TRAVEL_GENDER_OPTIONS.find((opt) => opt.value === pref) ?? TRAVEL_GENDER_OPTIONS[0];
  return variant === 'full' ? found.label : found.shortLabel;
}

export const COMMON_CAMPUS_LOCATIONS: string[] = [
  'Main Academic Block',
  'Central Library',
  'Innovation & Robotics Lab',
  'Auditorium',
  'Student Canteen',
  'CS Department Corridor',
  'Hostel Block A / B',
  'Sports Complex',
];
