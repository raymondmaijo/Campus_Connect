import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_BOOKMARKS,
  DEMO_COMMUNITIES,
  DEMO_CONNECTIONS,
  DEMO_EVENTS,
  DEMO_LOST_FOUND,
  DEMO_LOST_FOUND_MESSAGES,
  DEMO_MARKETPLACE,
  DEMO_MARKETPLACE_INQUIRIES,
  DEMO_NOTICES,
  DEMO_NOTIFICATIONS,
  DEMO_PROFILES,
  DEMO_REGISTRATIONS,
  DEMO_TRAVEL_JOIN_REQUESTS,
  DEMO_TRAVEL_REQUESTS,
} from '../data/demoData';
import {
  initializeSupabaseClient,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import {
  AppNotification,
  CampusEvent,
  CampusNotice,
  Connection,
  EventBookmark,
  EventRegistration,
  GenderOption,
  InterestCommunity,
  LostFoundMessage,
  LostFoundReport,
  MarketplaceInquiry,
  MarketplaceListing,
  OrganizerType,
  Profile,
  TechnicalDomain,
  TravelGenderPreference,
  TravelJoinRequest,
  TravelRequest,
} from '../types/campus';
import {
  EVEN_SEMESTERS,
  FACULTY_CLUB_EMAIL_DOMAIN,
  STUDENT_EMAIL_DOMAIN,
  inferIdentityFromRajagiriEmail,
  inferOrganizerTypeFromEmail,
  isFacultyUser,
  normalizeDepartmentName,
  parseRajagiriEmailRole,
} from '../constants/campus';
import {
  evaluateTravelEligibility,
  normalizeExternalUrlInput,
} from '../utils/recommendations';
import { formatFoundConfirmationMessage } from '../utils/lostFound';
import { maskMobileNumber, normalizeMobileNumber } from '../utils/phone';

const DEMO_STORAGE_KEY = 'campus_connect_demo_state_v5';
const EVENT_LINK_CLICKS_KEY = 'campus_connect_event_link_clicks_v1';

function readStoredLinkClicks(): Record<string, number> {
  try {
    const raw = localStorage.getItem(EVENT_LINK_CLICKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        clean[key] = val;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  persistedTo: 'supabase' | 'demo-local';
}

export interface ToastMessage {
  id: string;
  title: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface PersistedDemoState {
  currentUserId: string | null;
  profiles: Profile[];
  events: CampusEvent[];
  registrations: EventRegistration[];
  bookmarks: EventBookmark[];
  notices: CampusNotice[];
  lostFoundReports: LostFoundReport[];
  lostFoundMessages: LostFoundMessage[];
  marketplaceListings: MarketplaceListing[];
  marketplaceInquiries: MarketplaceInquiry[];
  travelRequests: TravelRequest[];
  travelJoinRequests: TravelJoinRequest[];
  connections: Connection[];
  communities: InterestCommunity[];
  notifications: AppNotification[];
}

function getInitialDemoState(): PersistedDemoState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedDemoState;
      if (parsed && Array.isArray(parsed.events) && Array.isArray(parsed.profiles)) {
        const demoProfileMap = new Map(DEMO_PROFILES.map((p) => [p.id, p]));
        const removedSeedIds = new Set([
          'evt-1', 'evt-2', 'evt-3', 'evt-4', 'evt-5', 'evt-6', 'evt-7', 'evt-8',
          'evt-9', 'evt-10', 'evt-11', 'evt-12', 'evt-13', 'evt-14', 'evt-15',
          'lf-1', 'lf-2', 'lf-3', 'lf-4', 'lf-5', 'lf-6', 'lf-7', 'lf-8', 'lf-9',
          'lfm-1',
          'mkt-1', 'mkt-2', 'mkt-3', 'mkt-4', 'mkt-5', 'mkt-6',
          'trv-1', 'trv-2', 'trv-3', 'trv-4', 'trv-5', 'trv-6',
          'tjr-1',
          'reg-1',
          'bmk-1', 'bmk-2',
        ]);
        const keepLocal = <T extends { id: string; isDemo?: boolean }>(items?: T[]) =>
          (items ?? []).filter((item) => !item.isDemo && !removedSeedIds.has(item.id));
        const keptEvents = keepLocal(parsed.events);
        const keptLostFound = keepLocal(parsed.lostFoundReports);
        const keptMarketplace = keepLocal(parsed.marketplaceListings);
        const keptTravel = keepLocal(parsed.travelRequests);

        return {
          ...parsed,
          profiles: parsed.profiles.map((p) => ({
            ...p,
            gender: p.gender ?? demoProfileMap.get(p.id)?.gender,
          })),
          events: keptEvents,
          registrations: (parsed.registrations ?? []).filter((r) => !removedSeedIds.has(r.id)),
          bookmarks: (parsed.bookmarks ?? []).filter((b) => !removedSeedIds.has(b.id)),
          lostFoundReports: keptLostFound,
          lostFoundMessages: (parsed.lostFoundMessages ?? []).filter((m) => !removedSeedIds.has(m.id)),
          marketplaceListings: keptMarketplace.map((item) => {
            const rawType = (item as unknown as { listingType?: string }).listingType;
            return {
              ...item,
              listingType: rawType === 'free' ? ('free' as const) : ('sell' as const),
              price: rawType === 'exchange' && item.price <= 0 ? 500 : item.price,
            };
          }),
          marketplaceInquiries: (parsed.marketplaceInquiries ?? []).map((inq) => {
            const rawType = (inq as unknown as { inquiryType?: string }).inquiryType;
            return {
              ...inq,
              inquiryType: rawType === 'claim' ? ('claim' as const) : ('buy' as const),
            };
          }),
          travelRequests: keptTravel.map((trip) => ({
            ...trip,
            genderPreference: trip.genderPreference ?? 'any',
            companionRequirements: trip.companionRequirements,
          })),
          travelJoinRequests: (parsed.travelJoinRequests ?? []).filter((j) => !removedSeedIds.has(j.id)),
        };
      }
    }
  } catch {
    // Ignore corrupted storage and reset cleanly
  }

  return {
    currentUserId: null,
    profiles: DEMO_PROFILES,
    events: DEMO_EVENTS,
    registrations: DEMO_REGISTRATIONS,
    bookmarks: DEMO_BOOKMARKS,
    notices: DEMO_NOTICES,
    lostFoundReports: DEMO_LOST_FOUND,
    lostFoundMessages: DEMO_LOST_FOUND_MESSAGES,
    marketplaceListings: DEMO_MARKETPLACE,
    marketplaceInquiries: DEMO_MARKETPLACE_INQUIRIES,
    travelRequests: DEMO_TRAVEL_REQUESTS,
    travelJoinRequests: DEMO_TRAVEL_JOIN_REQUESTS,
    connections: DEMO_CONNECTIONS,
    communities: DEMO_COMMUNITIES,
    notifications: DEMO_NOTIFICATIONS,
  };
}

interface AppContextValue {
  mode: 'supabase' | 'demo';
  missingEnvVars: string[];
  loading: boolean;
  authError: string | null;
  isPasswordRecovery: boolean;
  currentUser: Profile | null;
  isOrganizer: boolean;
  isFaculty: boolean;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, tone?: ToastMessage['tone']) => void;
  testSupabaseConnection: () => Promise<{ ok: boolean; message: string }>;

  // Data collections
  profiles: Profile[];
  events: CampusEvent[];
  registrations: EventRegistration[];
  bookmarks: EventBookmark[];
  notices: CampusNotice[];
  lostFoundReports: LostFoundReport[];
  lostFoundMessages: LostFoundMessage[];
  marketplaceListings: MarketplaceListing[];
  marketplaceInquiries: MarketplaceInquiry[];
  travelRequests: TravelRequest[];
  travelJoinRequests: TravelJoinRequest[];
  connections: Connection[];
  communities: InterestCommunity[];
  notifications: AppNotification[];

  // Auth actions
  clearAuthError: () => void;
  signIn: (email: string, password: string) => Promise<ActionResult<Profile>>;
  signUp: (payload: {
    email: string;
    password: string;
    fullName?: string;
  }) => Promise<ActionResult<{ needsEmailVerification: boolean }>>;
  signInDemo: (preset: 'student' | 'organizer' | 'new-student') => void;
  signOut: () => Promise<void>;
  resetDemoWorkspace: () => void;
  requestPasswordReset: (email: string) => Promise<ActionResult>;
  updatePassword: (newPassword: string) => Promise<ActionResult>;

  // Profile & Onboarding
  updateProfile: (updates: Partial<Profile>) => Promise<ActionResult>;

  // Events & Notices
  createEvent: (
    payload: Omit<CampusEvent, 'id' | 'organizerId' | 'organizerName' | 'registrationLinkClicks' | 'createdAt'>
  ) => Promise<ActionResult<CampusEvent>>;
  updateEvent: (eventId: string, updates: Partial<CampusEvent>) => Promise<ActionResult>;
  deleteEvent: (eventId: string) => Promise<ActionResult>;
  toggleEventBookmark: (eventId: string) => Promise<ActionResult>;
  recordEventLinkClick: (eventId: string) => Promise<ActionResult<number>>;
  registerForEvent: (eventId: string, notes?: string) => Promise<ActionResult>;
  cancelEventRegistration: (eventId: string) => Promise<ActionResult>;
  updateRegistrationStatus: (
    registrationId: string,
    status: EventRegistration['status']
  ) => Promise<ActionResult>;
  createNotice: (
    payload: Omit<
      CampusNotice,
      'id' | 'authorId' | 'authorName' | 'authorRoleLabel' | 'isVerifiedOfficial' | 'createdAt'
    >
  ) => Promise<ActionResult<CampusNotice>>;
  deleteNotice: (noticeId: string) => Promise<ActionResult>;

  // Lost & Found
  createLostFoundReport: (
    payload: Omit<LostFoundReport, 'id' | 'reporterId' | 'reporterName' | 'status' | 'expiresAt' | 'createdAt'>
  ) => Promise<ActionResult<LostFoundReport>>;
  markLostFoundRecovered: (reportId: string) => Promise<ActionResult>;
  deleteLostFoundReport: (reportId: string) => Promise<ActionResult>;
  sendLostFoundMessage: (reportId: string, message: string) => Promise<ActionResult>;
  confirmLostItemFound: (
    reportId: string,
    payload: { contactDetails: string; note: string }
  ) => Promise<ActionResult>;

  // Marketplace
  createMarketplaceListing: (
    payload: Omit<
      MarketplaceListing,
      'id' | 'sellerId' | 'sellerName' | 'sellerDepartment' | 'sellerSemester' | 'status' | 'createdAt'
    >
  ) => Promise<ActionResult<MarketplaceListing>>;
  updateMarketplaceStatus: (
    listingId: string,
    status: MarketplaceListing['status']
  ) => Promise<ActionResult>;
  deleteMarketplaceListing: (listingId: string) => Promise<ActionResult>;
  createMarketplaceInquiry: (payload: {
    listingId: string;
    inquiryType: MarketplaceInquiry['inquiryType'];
    message: string;
  }) => Promise<ActionResult>;

  // Travel Buddy
  createTravelRequest: (
    payload: Omit<
      TravelRequest,
      | 'id'
      | 'creatorId'
      | 'creatorName'
      | 'creatorDepartment'
      | 'creatorContactMasked'
      | 'creatorContactUnlocked'
      | 'status'
      | 'flaggedCount'
      | 'createdAt'
    >
  ) => Promise<ActionResult<TravelRequest>>;
  requestToJoinTravel: (
    travelRequestId: string,
    seatsRequested: number,
    message: string
  ) => Promise<ActionResult>;
  respondToTravelJoinRequest: (
    joinRequestId: string,
    decision: 'accepted' | 'rejected'
  ) => Promise<ActionResult>;
  cancelTravelRequest: (travelRequestId: string) => Promise<ActionResult>;
  deleteTravelRequest: (travelRequestId: string) => Promise<ActionResult>;
  flagTravelRequest: (travelRequestId: string) => Promise<ActionResult>;

  // Community & Connections
  sendConnectionRequest: (recipientId: string, message: string) => Promise<ActionResult>;
  respondToConnection: (
    connectionId: string,
    decision: 'accepted' | 'rejected'
  ) => Promise<ActionResult>;
  createCommunity: (payload: {
    name: string;
    domain: TechnicalDomain;
    description: string;
  }) => Promise<ActionResult<InterestCommunity>>;
  toggleCommunityMembership: (communityId: string) => Promise<ActionResult>;

  // Notifications
  markNotificationRead: (notificationId: string) => Promise<ActionResult>;
  markAllNotificationsRead: () => Promise<ActionResult>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<'supabase' | 'demo'>(() =>
    isSupabaseConfigured && supabase ? 'supabase' : 'demo'
  );
  const [missingEnvVars, setMissingEnvVars] = useState<string[]>(
    isSupabaseConfigured ? [] : ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']
  );

  const [demoState, setDemoState] = useState<PersistedDemoState>(() => getInitialDemoState());
  const [sbProfiles, setSbProfiles] = useState<Profile[]>([]);
  const [sbCurrentUser, setSbCurrentUser] = useState<Profile | null>(null);
  const [sbEvents, setSbEvents] = useState<CampusEvent[]>([]);
  const [sbRegistrations, setSbRegistrations] = useState<EventRegistration[]>([]);
  const [sbBookmarks, setSbBookmarks] = useState<EventBookmark[]>([]);
  const [sbNotices, setSbNotices] = useState<CampusNotice[]>([]);
  const [sbLostFound, setSbLostFound] = useState<LostFoundReport[]>([]);
  const [sbLostFoundMsgs, setSbLostFoundMsgs] = useState<LostFoundMessage[]>([]);
  const [sbMarketplace, setSbMarketplace] = useState<MarketplaceListing[]>([]);
  const [sbMarketplaceInq, setSbMarketplaceInq] = useState<MarketplaceInquiry[]>([]);
  const [sbTravel, setSbTravel] = useState<TravelRequest[]>([]);
  const [sbTravelJoins, setSbTravelJoins] = useState<TravelJoinRequest[]>([]);
  const [sbConnections, setSbConnections] = useState<Connection[]>([]);
  const [sbCommunities, setSbCommunities] = useState<InterestCommunity[]>([]);
  const [sbNotifications, setSbNotifications] = useState<AppNotification[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [localEventClicks, setLocalEventClicks] = useState<Record<string, number>>(() =>
    readStoredLinkClicks()
  );

  useEffect(() => {
    try {
      localStorage.setItem(EVENT_LINK_CLICKS_KEY, JSON.stringify(localEventClicks));
    } catch {
      // Ignore storage quota errors
    }
  }, [localEventClicks]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, tone: ToastMessage['tone'] = 'info') => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), { id, title, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const formatSupabaseWriteError = useCallback((rawMessage?: string | null, fallback = 'Database operation failed.') => {
    const msg = (rawMessage || '').trim();
    if (!msg) return fallback;
    if (/permission denied|does not exist|column .* of relation .* does not exist|could not find the/i.test(msg)) {
      return `${msg} Run supabase/campus_connect_complete_migration.sql in your Supabase SQL Editor.`;
    }
    return msg;
  }, []);

  // Persist Demo Mode / sample showcase interactions safely to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoState));
    } catch {
      // Ignore storage quota errors
    }
  }, [demoState]);

  const mapProfileRow = useCallback((p: Record<string, unknown>): Profile => {
    const email = String(p.email ?? '');
    const rawName = String(p.full_name ?? '');
    const inferred = inferIdentityFromRajagiriEmail(email, rawName);
    const role = (p.role as Profile['role']) ?? 'student';
    const rawOrganizerType = p.organizer_type ? String(p.organizer_type) : '';
    const validOrganizerType =
      rawOrganizerType === 'faculty_coordinator' ||
      rawOrganizerType === 'student_club' ||
      rawOrganizerType === 'department_association' ||
      rawOrganizerType === 'campus_cell'
        ? (rawOrganizerType as OrganizerType)
        : role === 'organizer' || role === 'admin'
        ? inferOrganizerTypeFromEmail(email, rawName)
        : undefined;

    const rawGender = p.gender ? String(p.gender) : '';
    const validGender: GenderOption | undefined =
      rawGender === 'female' ||
      rawGender === 'male' ||
      rawGender === 'non_binary' ||
      rawGender === 'prefer_not_to_say'
        ? (rawGender as GenderOption)
        : undefined;

    return {
      id: String(p.id),
      email,
      fullName: rawName || inferred.inferredName,
      role,
      organizerApproved: Boolean(p.organizer_approved),
      collegeVerified: Boolean(p.college_verified),
      onboardingCompleted: Boolean(p.onboarding_completed),
      department: normalizeDepartmentName(String(p.department ?? '')) || inferred.inferredDepartment || '',
      semester:
        !Boolean(p.onboarding_completed) && inferred.inferredSemester
          ? inferred.inferredSemester
          : Number(p.semester ?? inferred.inferredSemester ?? (role === 'student' ? 2 : 8)),
      gender: validGender,
      avatarUrl: p.avatar_url ? String(p.avatar_url) : undefined,
      bio: String(p.bio ?? ''),
      technicalDomains: (p.technical_domains as TechnicalDomain[]) ?? [],
      interests: (p.interests as string[]) ?? [],
      skills: (p.skills as string[]) ?? [],
      expertise: (p.expertise as string[]) ?? [],
      projects: Array.isArray(p.projects) ? (p.projects as Profile['projects']) : [],
      organizerType: validOrganizerType,
      designation: p.designation ? String(p.designation) : '',
      facultyAdvisorEmail: p.faculty_advisor_email ? String(p.faculty_advisor_email) : undefined,
      officialContactEmail: p.official_contact_email ? String(p.official_contact_email) : undefined,
      officeLocation: p.office_location ? String(p.office_location) : '',
      typicalEventFormats: Array.isArray(p.typical_event_formats)
        ? (p.typical_event_formats as string[])
        : [],
      targetAudience: Array.isArray(p.target_audience) ? (p.target_audience as string[]) : [],
      websiteUrl: p.website_url ? String(p.website_url) : undefined,
      createdAt: String(p.created_at ?? new Date().toISOString()),
      isDemo: false,
    };
  }, []);

  // Load Supabase data when configured and authenticated
  const refreshSupabaseData = useCallback(
    async (
      userId: string | null,
      options?: {
        authUser?: {
          id: string;
          email?: string | null;
          email_confirmed_at?: string | null;
          phone?: string | null;
          phone_confirmed_at?: string | null;
          user_metadata?: Record<string, unknown>;
        } | null;
        accessToken?: string | null;
        showGlobalLoading?: boolean;
      }
    ): Promise<Profile | null> => {
      if (!supabase || !isSupabaseConfigured) return null;
      if (options?.showGlobalLoading) {
        setLoading(true);
      }
      try {
        const [
          profRes,
          evtRes,
          domRes,
          regRes,
          bmkRes,
          notRes,
          lfRes,
          lfmRes,
          mktRes,
          mktInqRes,
          trvRes,
          trvJoinRes,
          connRes,
          commRes,
          commMemRes,
          notifRes,
        ] = await Promise.all([
          supabase.from('profiles').select('*'),
          supabase.from('events').select('*').order('start_at', { ascending: true }),
          supabase.from('event_domains').select('*'),
          supabase.from('event_registrations').select('*'),
          userId
            ? supabase.from('event_bookmarks').select('*').eq('student_id', userId)
            : Promise.resolve({ data: [], error: null }),
          supabase.from('notices').select('*').order('created_at', { ascending: false }),
          supabase.from('lost_found_reports').select('*').order('created_at', { ascending: false }),
          supabase.from('lost_found_messages').select('*').order('created_at', { ascending: true }),
          supabase.from('marketplace_listings').select('*').order('created_at', { ascending: false }),
          supabase.from('marketplace_inquiries').select('*').order('created_at', { ascending: false }),
          supabase.from('travel_requests').select('*').order('travel_date', { ascending: true }),
          supabase.from('travel_join_requests').select('*').order('created_at', { ascending: false }),
          supabase.from('connections').select('*'),
          supabase.from('communities').select('*').order('created_at', { ascending: false }),
          supabase.from('community_members').select('*'),
          userId
            ? supabase
                .from('notifications')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: false })
            : Promise.resolve({ data: [], error: null }),
        ]);

        const coreTableErrors = [
          profRes.error ? `profiles: ${profRes.error.message}` : null,
          evtRes.error ? `events: ${evtRes.error.message}` : null,
          domRes.error ? `event_domains: ${domRes.error.message}` : null,
          userId && notRes.error ? `notices: ${notRes.error.message}` : null,
          userId && lfRes.error ? `lost_found_reports: ${lfRes.error.message}` : null,
          userId && mktRes.error ? `marketplace_listings: ${mktRes.error.message}` : null,
          userId && trvRes.error ? `travel_requests: ${trvRes.error.message}` : null,
        ].filter((msg): msg is string => Boolean(msg));

        if (profRes.error && userId) {
          setAuthError(
            formatSupabaseWriteError(
              profRes.error.message,
              'Failed to load campus profile from Supabase.'
            )
          );
        } else if (coreTableErrors.length > 0 && userId) {
          setAuthError(
            formatSupabaseWriteError(
              coreTableErrors[0],
              'Failed to synchronize Campus Connect tables from Supabase.'
            )
          );
        }

        const mappedProfiles: Profile[] = (profRes.data ?? []).map((p: Record<string, unknown>) =>
          mapProfileRow(p)
        );
        const profileMap = new Map(mappedProfiles.map((p) => [p.id, p]));

        let resolvedCurrentUser: Profile | null = userId ? profileMap.get(userId) ?? null : null;

        // If authenticated in Supabase Auth but missing a public.profiles row, create/ensure it
        if (userId && !resolvedCurrentUser) {
          let authUser = options?.authUser ?? null;
          let accessToken = options?.accessToken ?? null;

          if (!authUser) {
            const { data: userLookup } = await supabase.auth.getUser();
            authUser = userLookup.user ?? null;
          }
          if (!accessToken) {
            const { data: sessionLookup } = await supabase.auth.getSession();
            accessToken = sessionLookup.session?.access_token ?? null;
          }

          const emailCheck = parseRajagiriEmailRole(authUser?.email ?? '');
          if (emailCheck.valid && emailCheck.accountType) {
            const meta = (authUser?.user_metadata ?? {}) as Record<string, unknown>;
            const rawMetaName =
              (typeof meta.full_name === 'string' && meta.full_name) ||
              (typeof meta.name === 'string' && meta.name) ||
              undefined;
            const inferred = inferIdentityFromRajagiriEmail(
              emailCheck.normalizedEmail,
              rawMetaName
            );
            const isOrg = emailCheck.accountType === 'organizer';

            const { data: upsertedRow, error: upsertErr } = await supabase
              .from('profiles')
              .upsert(
                {
                  id: userId,
                  email: emailCheck.normalizedEmail,
                  full_name: rawMetaName?.trim() || inferred.inferredName,
                  role: isOrg ? 'organizer' : 'student',
                  organizer_approved: isOrg,
                  college_verified: Boolean(authUser?.email_confirmed_at),
                  onboarding_completed: false,
                  department: inferred.inferredDepartment || '',
                  semester: inferred.inferredSemester || (isOrg ? 8 : 2),
                  technical_domains: inferred.inferredDomains,
                  organizer_type: isOrg
                    ? inferOrganizerTypeFromEmail(emailCheck.normalizedEmail, rawMetaName)
                    : null,
                },
                { onConflict: 'id' }
              )
              .select('*')
              .single();

            if (!upsertErr && upsertedRow) {
              resolvedCurrentUser = mapProfileRow(upsertedRow as Record<string, unknown>);
            } else if (accessToken) {
              try {
                const ensureRes = await fetch('/api/auth/ensure-profile', {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${accessToken}`,
                    'Content-Type': 'application/json',
                  },
                  credentials: 'same-origin',
                });
                const ensurePayload = (await ensureRes.json()) as {
                  ok?: boolean;
                  profile?: Record<string, unknown>;
                  error?: string;
                };
                if (ensureRes.ok && ensurePayload.ok && ensurePayload.profile) {
                  resolvedCurrentUser = mapProfileRow(ensurePayload.profile);
                } else if (ensurePayload.error) {
                  setAuthError(ensurePayload.error);
                }
              } catch (ensureErr) {
                setAuthError(
                  ensureErr instanceof Error
                    ? ensureErr.message
                    : 'Unable to initialize your Supabase profile.'
                );
              }
            } else if (upsertErr) {
              setAuthError(`Profile setup failed in Supabase: ${upsertErr.message}`);
            }

            if (resolvedCurrentUser) {
              profileMap.set(resolvedCurrentUser.id, resolvedCurrentUser);
              mappedProfiles.unshift(resolvedCurrentUser);
            }
          }
        }

        if (userId && resolvedCurrentUser) {
          let phoneNumber = resolvedCurrentUser.phoneNumber;

          try {
            const { data: legacyPhone, error: legacyErr } = await supabase.rpc(
              'get_my_private_phone'
            );
            if (!legacyErr && typeof legacyPhone === 'string' && legacyPhone.trim()) {
              phoneNumber = legacyPhone.trim();
            }
          } catch {
            // Optional RPC before migration is run
          }

          const authObj = options?.authUser ?? null;
          if (!phoneNumber && authObj?.phone) {
            const authNorm = normalizeMobileNumber(authObj.phone);
            if (authNorm.valid) {
              phoneNumber = authNorm.e164;
            }
          }

          resolvedCurrentUser = {
            ...resolvedCurrentUser,
            phoneNumber,
          };
          profileMap.set(resolvedCurrentUser.id, resolvedCurrentUser);
          const idx = mappedProfiles.findIndex((p) => p.id === resolvedCurrentUser!.id);
          if (idx >= 0) mappedProfiles[idx] = resolvedCurrentUser;
        }

        if (resolvedCurrentUser && coreTableErrors.length === 0) {
          setAuthError(null);
        }

        setSbProfiles(mappedProfiles);
        setSbCurrentUser(resolvedCurrentUser);

        const domainsByEvent = new Map<string, TechnicalDomain[]>();
        for (const row of domRes.data ?? []) {
          const eid = String((row as Record<string, unknown>).event_id);
          const dom = (row as Record<string, unknown>).domain as TechnicalDomain;
          domainsByEvent.set(eid, [...(domainsByEvent.get(eid) ?? []), dom]);
        }

        const regCountByEvent = new Map<string, number>();
        const mappedRegs: EventRegistration[] = (regRes.data ?? []).map((r: Record<string, unknown>) => {
          const eid = String(r.event_id);
          if (r.status !== 'cancelled') {
            regCountByEvent.set(eid, (regCountByEvent.get(eid) ?? 0) + 1);
          }
          const stu = profileMap.get(String(r.student_id));
          return {
            id: String(r.id),
            eventId: eid,
            studentId: String(r.student_id),
            studentName: stu?.fullName,
            studentEmail: stu?.email,
            studentDepartment: stu?.department,
            studentSemester: stu?.semester,
            status: (r.status as EventRegistration['status']) ?? 'registered',
            notes: r.notes ? String(r.notes) : undefined,
            registeredAt: String(r.registered_at ?? new Date().toISOString()),
          };
        });
        setSbRegistrations(mappedRegs);

        let serverClickMap: Record<string, number> = {};
        try {
          const clickRes = await fetch('/api/events/link-clicks');
          if (clickRes.ok) {
            const clickJson = (await clickRes.json()) as { counts?: Record<string, number> };
            serverClickMap = clickJson.counts ?? {};
          }
        } catch {
          // Ignore optional server click fallback error
        }

        const localClickSnapshot = readStoredLinkClicks();

        setSbEvents(
          (evtRes.data ?? []).map((e: Record<string, unknown>) => {
            const org = profileMap.get(String(e.organizer_id));
            const eid = String(e.id);
            const hasDbClicks = typeof e.registration_link_clicks === 'number';
            const fallbackClicks = Math.max(
              serverClickMap[eid] ?? 0,
              localClickSnapshot[eid] ?? 0
            );
            return {
              id: eid,
              organizerId: String(e.organizer_id),
              organizerName: org?.fullName ?? 'Campus Organizer',
              organizerAvatarUrl: org?.avatarUrl,
              organizerType: org?.organizerType,
              organizerOfficeLocation: org?.officeLocation,
              organizerOfficialEmail: org?.officialContactEmail,
              organizerWebsiteUrl: org?.websiteUrl,
              title: String(e.title ?? ''),
              description: String(e.description ?? ''),
              eventType: e.event_type as CampusEvent['eventType'],
              domains: domainsByEvent.get(eid) ?? [],
              venue: String(e.venue ?? ''),
              startAt: String(e.start_at),
              endAt: String(e.end_at),
              registrationDeadline: String(e.registration_deadline),
              bannerUrl: e.banner_url ? String(e.banner_url) : undefined,
              targetDepartments: ((e.target_departments as string[]) ?? []).map((d) =>
                normalizeDepartmentName(d)
              ),
              targetSemesters: (() => {
                const even = ((e.target_semesters as number[]) ?? []).filter((s) =>
                  EVEN_SEMESTERS.includes(s)
                );
                return even.length > 0 ? even : EVEN_SEMESTERS;
              })(),
              eligibility: String(e.eligibility ?? ''),
              externalRegistrationUrl: e.external_registration_url
                ? String(e.external_registration_url)
                : undefined,
              contactPhone: e.contact_phone ? String(e.contact_phone) : undefined,
              maxCapacity: e.max_capacity ? Number(e.max_capacity) : undefined,
              registrationLinkClicks: hasDbClicks
                ? Number(e.registration_link_clicks)
                : fallbackClicks,
              status: (e.status as CampusEvent['status']) ?? 'published',
              createdAt: String(e.created_at),
              isDemo: false,
            };
          })
        );

        setSbBookmarks(
          (bmkRes.data ?? []).map((b: Record<string, unknown>) => ({
            id: String(b.id),
            eventId: String(b.event_id),
            studentId: String(b.student_id),
            createdAt: String(b.created_at),
          }))
        );

        setSbNotices(
          (notRes.data ?? []).map((n: Record<string, unknown>) => {
            const author = profileMap.get(String(n.author_id));
            return {
              id: String(n.id),
              authorId: String(n.author_id),
              authorName: author?.fullName ?? 'Campus Administration',
              authorRoleLabel: n.is_verified_official ? 'Verified Official Notice' : 'Club Announcement',
              authorAvatarUrl: author?.avatarUrl,
              authorOrganizerType: author?.organizerType,
              authorOfficeLocation: author?.officeLocation,
              title: String(n.title ?? ''),
              content: String(n.content ?? ''),
              category: (n.category as CampusNotice['category']) ?? 'official',
              isVerifiedOfficial: Boolean(n.is_verified_official),
              targetDepartments: ((n.target_departments as string[]) ?? []).map((d) =>
                normalizeDepartmentName(d)
              ),
              targetDomains: (n.target_domains as TechnicalDomain[]) ?? [],
              expiresAt: n.expires_at ? String(n.expires_at) : undefined,
              createdAt: String(n.created_at),
              isDemo: false,
            };
          })
        );

        setSbLostFound(
          (lfRes.data ?? []).map((r: Record<string, unknown>) => ({
            id: String(r.id),
            reporterId: String(r.reporter_id),
            reporterName: profileMap.get(String(r.reporter_id))?.fullName ?? 'Campus Student',
            reportType: (r.report_type as 'lost' | 'found') ?? 'lost',
            itemName: String(r.item_name ?? ''),
            description: String(r.description ?? ''),
            category: r.category as LostFoundReport['category'],
            location: String(r.location ?? ''),
            incidentAt: String(r.incident_at),
            imageUrl: r.image_url ? String(r.image_url) : undefined,
            contactPhone: r.contact_phone ? String(r.contact_phone) : undefined,
            contactChannel: String(r.contact_channel ?? 'Protected In-App Relay'),
            status: (r.status as LostFoundReport['status']) ?? 'active',
            expiresAt: String(r.expires_at),
            createdAt: String(r.created_at),
            isDemo: false,
          }))
        );

        setSbLostFoundMsgs(
          (lfmRes.data ?? []).map((m: Record<string, unknown>) => ({
            id: String(m.id),
            reportId: String(m.report_id),
            senderId: String(m.sender_id),
            senderName: profileMap.get(String(m.sender_id))?.fullName ?? 'Student',
            message: String(m.message ?? ''),
            createdAt: String(m.created_at),
          }))
        );

        setSbMarketplace(
          (mktRes.data ?? []).map((m: Record<string, unknown>) => {
            const seller = profileMap.get(String(m.seller_id));
            const rawListingType = String(m.listing_type ?? 'sell');
            const listingType: MarketplaceListing['listingType'] =
              rawListingType === 'free' ? 'free' : 'sell';
            return {
              id: String(m.id),
              sellerId: String(m.seller_id),
              sellerName: seller?.fullName ?? 'Student Seller',
              sellerDepartment: seller?.department ?? '',
              sellerSemester: seller?.semester ?? 1,
              title: String(m.title ?? ''),
              description: String(m.description ?? ''),
              category: m.category as MarketplaceListing['category'],
              condition: (m.condition as MarketplaceListing['condition']) ?? 'Good',
              listingType,
              price: Number(m.price ?? 0),
              imageUrls: (m.image_urls as string[]) ?? [],
              contactPhone: m.contact_phone ? String(m.contact_phone) : undefined,
              status: (m.status as MarketplaceListing['status']) ?? 'available',
              organizerRulesAcknowledged: Boolean(m.organizer_rules_acknowledged),
              createdAt: String(m.created_at),
              isDemo: false,
            };
          })
        );

        setSbMarketplaceInq(
          (mktInqRes.data ?? []).map((i: Record<string, unknown>) => {
            const rawInquiryType = String(i.inquiry_type ?? 'buy');
            const inquiryType: MarketplaceInquiry['inquiryType'] =
              rawInquiryType === 'claim' ? 'claim' : 'buy';
            return {
              id: String(i.id),
              listingId: String(i.listing_id),
              buyerId: String(i.buyer_id),
              buyerName: profileMap.get(String(i.buyer_id))?.fullName ?? 'Student',
              inquiryType,
              message: String(i.message ?? ''),
              status: (i.status as MarketplaceInquiry['status']) ?? 'pending',
              createdAt: String(i.created_at),
            };
          })
        );

        setSbTravel(
          (trvRes.data ?? []).map((t: Record<string, unknown>) => {
            const creator = profileMap.get(String(t.creator_id));
            const rawGenderPref = String(t.gender_preference ?? 'any');
            const genderPreference: TravelGenderPreference =
              rawGenderPref === 'female_only' || rawGenderPref === 'male_only'
                ? (rawGenderPref as TravelGenderPreference)
                : 'any';

            const contactPhone = t.contact_phone ? String(t.contact_phone) : undefined;
            const creatorEmail = creator?.email ?? 'In-app contact unlocked';
            return {
              id: String(t.id),
              creatorId: String(t.creator_id),
              creatorName: creator?.fullName ?? 'Student',
              creatorDepartment: creator?.department ?? '',
              creatorContactMasked: contactPhone
                ? maskMobileNumber(contactPhone)
                : 'Accepted buddies only',
              creatorContactUnlocked: contactPhone ? `${contactPhone} · ${creatorEmail}` : creatorEmail,
              contactPhone,
              startingLocation: String(t.starting_location ?? ''),
              destination: String(t.destination ?? ''),
              travelDate: String(t.travel_date ?? ''),
              approximateTime: String(t.approximate_time ?? ''),
              transportPreference: String(t.transport_preference ?? ''),
              availableSeats: Number(t.available_seats ?? 1),
              genderPreference,
              companionRequirements: t.companion_requirements
                ? String(t.companion_requirements)
                : undefined,
              notes: String(t.notes ?? ''),
              status: (t.status as TravelRequest['status']) ?? 'open',
              flaggedCount: Number(t.flagged_count ?? 0),
              createdAt: String(t.created_at),
              isDemo: false,
            };
          })
        );

        setSbTravelJoins(
          (trvJoinRes.data ?? []).map((j: Record<string, unknown>) => {
            const reqUser = profileMap.get(String(j.requester_id));
            return {
              id: String(j.id),
              travelRequestId: String(j.travel_request_id),
              requesterId: String(j.requester_id),
              requesterName: reqUser?.fullName ?? 'Student',
              requesterDepartment: reqUser?.department ?? '',
              requesterContactMasked: 'Pending approval',
              requesterContactUnlocked: reqUser?.email ?? 'Unlocked on acceptance',
              seatsRequested: Number(j.seats_requested ?? 1),
              message: String(j.message ?? ''),
              status: (j.status as TravelJoinRequest['status']) ?? 'pending',
              createdAt: String(j.created_at),
            };
          })
        );

        setSbConnections(
          (connRes.data ?? []).map((c: Record<string, unknown>) => ({
            id: String(c.id),
            requesterId: String(c.requester_id),
            recipientId: String(c.recipient_id),
            status: (c.status as Connection['status']) ?? 'pending',
            message: String(c.message ?? ''),
            createdAt: String(c.created_at),
          }))
        );

        const membersByComm = new Map<string, string[]>();
        for (const m of commMemRes.data ?? []) {
          const cid = String((m as Record<string, unknown>).community_id);
          const mid = String((m as Record<string, unknown>).member_id);
          membersByComm.set(cid, [...(membersByComm.get(cid) ?? []), mid]);
        }
        setSbCommunities(
          (commRes.data ?? []).map((c: Record<string, unknown>) => ({
            id: String(c.id),
            creatorId: String(c.creator_id),
            name: String(c.name ?? ''),
            domain: c.domain as TechnicalDomain,
            description: String(c.description ?? ''),
            memberIds: membersByComm.get(String(c.id)) ?? [],
            createdAt: String(c.created_at),
            isDemo: false,
          }))
        );

        setSbNotifications(
          (notifRes.data ?? []).map((n: Record<string, unknown>) => ({
            id: String(n.id),
            userId: String(n.user_id),
            title: String(n.title ?? ''),
            body: String(n.body ?? ''),
            category: (n.category as AppNotification['category']) ?? 'system',
            linkPath: String(n.link_path ?? '/dashboard'),
            isRead: Boolean(n.is_read),
            createdAt: String(n.created_at),
          }))
        );

        return resolvedCurrentUser;
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to load data from Supabase.');
        return null;
      } finally {
        if (options?.showGlobalLoading) {
          setLoading(false);
        }
      }
    },
    [mapProfileRow]
  );

  useEffect(() => {
    let active = true;
    let authUnsubscribe: (() => void) | null = null;
    let realtimeCleanup: (() => void) | null = null;

    async function bootstrap() {
      const result = await initializeSupabaseClient();
      if (!active) return;

      setMissingEnvVars(result.missingVars);
      if (!result.configured || !result.client) {
        setMode('demo');
        setLoading(false);
        return;
      }

      const client = result.client;
      setMode('supabase');

      const handleSessionUser = async (
        sessionUser: {
          id: string;
          email?: string | null;
          email_confirmed_at?: string | null;
          phone?: string | null;
          phone_confirmed_at?: string | null;
          user_metadata?: Record<string, unknown>;
        } | null,
        accessToken: string | null,
        showGlobalLoading: boolean
      ) => {
        if (!active) return;
        if (!sessionUser?.id) {
          await refreshSupabaseData(null, { showGlobalLoading });
          return;
        }
        const emailCheck = parseRajagiriEmailRole(sessionUser.email ?? '');
        if (!emailCheck.valid) {
          await client.auth.signOut();
          if (!active) return;
          setSbCurrentUser(null);
          setAuthError(
            emailCheck.error ||
              `Only @${STUDENT_EMAIL_DOMAIN} and @${FACULTY_CLUB_EMAIL_DOMAIN} email addresses are allowed.`
          );
          if (showGlobalLoading) setLoading(false);
          return;
        }
        await refreshSupabaseData(sessionUser.id, {
          authUser: sessionUser,
          accessToken,
          showGlobalLoading,
        });
      };

      const urlParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(
        window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash
      );
      if (urlParams.get('type') === 'recovery' || hashParams.get('type') === 'recovery') {
        setIsPasswordRecovery(true);
      }

      const { data: authSub } = client.auth.onAuthStateChange((event, session) => {
        if (event === 'INITIAL_SESSION') return;
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
        }
        void handleSessionUser(
          session?.user ?? null,
          session?.access_token ?? null,
          false
        );
      });
      authUnsubscribe = () => authSub.subscription.unsubscribe();

      const { data: sessionData } = await client.auth.getSession();
      if (!active) return;
      await handleSessionUser(
        sessionData.session?.user ?? null,
        sessionData.session?.access_token ?? null,
        true
      );

      const channel = client
        .channel('campus-connect-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
          client.auth.getSession().then(({ data }) =>
            refreshSupabaseData(data.session?.user?.id ?? null, {
              authUser: data.session?.user ?? null,
              accessToken: data.session?.access_token ?? null,
            })
          );
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, () => {
          client.auth.getSession().then(({ data }) =>
            refreshSupabaseData(data.session?.user?.id ?? null, {
              authUser: data.session?.user ?? null,
              accessToken: data.session?.access_token ?? null,
            })
          );
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
          client.auth.getSession().then(({ data }) =>
            refreshSupabaseData(data.session?.user?.id ?? null, {
              authUser: data.session?.user ?? null,
              accessToken: data.session?.access_token ?? null,
            })
          );
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'lost_found_reports' }, () => {
          client.auth.getSession().then(({ data }) =>
            refreshSupabaseData(data.session?.user?.id ?? null, {
              authUser: data.session?.user ?? null,
              accessToken: data.session?.access_token ?? null,
            })
          );
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'lost_found_messages' }, () => {
          client.auth.getSession().then(({ data }) =>
            refreshSupabaseData(data.session?.user?.id ?? null, {
              authUser: data.session?.user ?? null,
              accessToken: data.session?.access_token ?? null,
            })
          );
        })
        .subscribe();
      realtimeCleanup = () => {
        client.removeChannel(channel);
      };
    }

    bootstrap();

    return () => {
      active = false;
      authUnsubscribe?.();
      realtimeCleanup?.();
    };
  }, [refreshSupabaseData]);

  const testSupabaseConnection = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    try {
      const res = await fetch('/api/health/supabase', { credentials: 'same-origin' });
      const data = (await res.json()) as {
        ok?: boolean;
        connected?: boolean;
        message?: string;
        publishedEventsAccessible?: number;
        secretKeyConfigured?: boolean;
      };
      if (!res.ok || !data.ok || !data.connected) {
        return {
          ok: false,
          message:
            data.message || 'Supabase credentials are missing or database schema is not initialized.',
        };
      }

      if (data.secretKeyConfigured) {
        const verifyRes = await fetch('/api/health/supabase-verify', {
          method: 'POST',
          credentials: 'same-origin',
        });
        if (verifyRes.status !== 429) {
          const verifyData = (await verifyRes.json()) as {
            ok?: boolean;
            verifiedReadWrite?: boolean;
            message?: string;
          };
          if (!verifyRes.ok || !verifyData.ok || !verifyData.verifiedReadWrite) {
            return {
              ok: false,
              message: verifyData.message || 'Supabase read/write verification failed.',
            };
          }
          return {
            ok: true,
            message: `${verifyData.message} (${data.publishedEventsAccessible ?? 0} accessible events).`,
          };
        }
      }

      return {
        ok: true,
        message: `Live Supabase read connection verified (${data.publishedEventsAccessible ?? 0} accessible events).`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to reach /api/health/supabase.',
      };
    }
  }, []);

  const currentUser = useMemo(() => {
    if (mode === 'supabase') return sbCurrentUser;
    if (!demoState.currentUserId) return null;
    return demoState.profiles.find((p) => p.id === demoState.currentUserId) ?? null;
  }, [mode, sbCurrentUser, demoState.currentUserId, demoState.profiles]);

  const isOrganizer = Boolean(
    currentUser &&
      (currentUser.role === 'admin' ||
        (currentUser.role === 'organizer' && currentUser.organizerApproved))
  );

  const isFaculty = useMemo(() => isFacultyUser(currentUser), [currentUser]);

  const demoProfileMap = useMemo(
    () => new Map(demoState.profiles.map((p) => [p.id, p])),
    [demoState.profiles]
  );

  const enrichedDemoEvents = useMemo(
    () =>
      demoState.events.map((evt) => {
        const org = demoProfileMap.get(evt.organizerId);
        if (!org) return evt;
        return {
          ...evt,
          organizerAvatarUrl: evt.organizerAvatarUrl ?? org.avatarUrl,
          organizerType: evt.organizerType ?? org.organizerType,
          organizerOfficeLocation: evt.organizerOfficeLocation ?? org.officeLocation,
          organizerOfficialEmail: evt.organizerOfficialEmail ?? org.officialContactEmail,
          organizerWebsiteUrl: evt.organizerWebsiteUrl ?? org.websiteUrl,
        };
      }),
    [demoState.events, demoProfileMap]
  );

  const enrichedDemoNotices = useMemo(
    () =>
      demoState.notices.map((notice) => {
        const author = demoProfileMap.get(notice.authorId);
        if (!author) return notice;
        return {
          ...notice,
          authorAvatarUrl: notice.authorAvatarUrl ?? author.avatarUrl,
          authorOrganizerType: notice.authorOrganizerType ?? author.organizerType,
          authorOfficeLocation: notice.authorOfficeLocation ?? author.officeLocation,
        };
      }),
    [demoState.notices, demoProfileMap]
  );

  const profiles = useMemo(() => {
    if (mode !== 'supabase') return demoState.profiles;
    const sbIds = new Set(sbProfiles.map((p) => p.id));
    return [...sbProfiles, ...demoState.profiles.filter((p) => !sbIds.has(p.id))];
  }, [mode, sbProfiles, demoState.profiles]);

  const events = mode === 'supabase' ? sbEvents : enrichedDemoEvents;
  const registrations = mode === 'supabase' ? sbRegistrations : demoState.registrations;
  const bookmarks = mode === 'supabase' ? sbBookmarks : demoState.bookmarks;

  const notices = useMemo(() => {
    if (mode !== 'supabase') return enrichedDemoNotices;
    const sbIds = new Set(sbNotices.map((n) => n.id));
    return [...sbNotices, ...enrichedDemoNotices.filter((n) => !sbIds.has(n.id))];
  }, [mode, sbNotices, enrichedDemoNotices]);

  const lostFoundReports = mode === 'supabase' ? sbLostFound : demoState.lostFoundReports;
  const lostFoundMessages = mode === 'supabase' ? sbLostFoundMsgs : demoState.lostFoundMessages;
  const marketplaceListings = mode === 'supabase' ? sbMarketplace : demoState.marketplaceListings;
  const marketplaceInquiries = mode === 'supabase' ? sbMarketplaceInq : demoState.marketplaceInquiries;
  const travelRequests = mode === 'supabase' ? sbTravel : demoState.travelRequests;
  const travelJoinRequests = mode === 'supabase' ? sbTravelJoins : demoState.travelJoinRequests;

  const connections = mode === 'supabase' ? sbConnections : demoState.connections;
  const communities = mode === 'supabase' ? sbCommunities : demoState.communities;
  const notifications = useMemo(() => {
    if (!currentUser) return [];
    if (mode !== 'supabase') {
      return demoState.notifications.filter((n) => n.userId === currentUser.id);
    }
    const sbIds = new Set(sbNotifications.map((n) => n.id));
    return [
      ...sbNotifications,
      ...demoState.notifications.filter((n) => !sbIds.has(n.id)),
    ].filter((n) => n.userId === currentUser.id);
  }, [mode, sbNotifications, demoState.notifications, currentUser]);

  // --------------------------------------------------------------------------
  // AUTH ACTIONS (RAJAGIRI EMAIL + PASSWORD + DEMO MODE)
  // --------------------------------------------------------------------------
  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signIn = async (email: string, password: string): Promise<ActionResult<Profile>> => {
    setAuthError(null);
    const emailCheck = parseRajagiriEmailRole(email);
    if (!emailCheck.valid) {
      return {
        ok: false,
        error: emailCheck.error,
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailCheck.normalizedEmail,
        password,
      });
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      if (!data.user) {
        return {
          ok: false,
          error: 'Supabase authentication succeeded, but no user session was returned.',
          persistedTo: 'supabase',
        };
      }

      const hydratedProfile = await refreshSupabaseData(data.user.id, {
        authUser: data.user,
        accessToken: data.session?.access_token ?? null,
      });

      if (!hydratedProfile) {
        return {
          ok: false,
          error:
            'Signed in to Supabase Auth, but your campus profile could not be loaded from the database. Ensure the Campus Connect SQL migrations are applied.',
          persistedTo: 'supabase',
        };
      }

      pushToast('Signed in via Supabase Auth.', 'success');
      return { ok: true, data: hydratedProfile, persistedTo: 'supabase' };
    }

    const match = demoState.profiles.find(
      (p) => p.email.toLowerCase() === emailCheck.normalizedEmail
    );
    if (!match) {
      return {
        ok: false,
        error:
          'No demo account found with that Rajagiri email. Register below or use a Demo Workspace preset.',
        persistedTo: 'demo-local',
      };
    }
    setDemoState((prev) => ({ ...prev, currentUserId: match.id }));
    pushToast(`Signed in as ${match.fullName} (Demo Mode).`, 'info');
    return { ok: true, data: match, persistedTo: 'demo-local' };
  };

  const signUp = async ({
    email,
    password,
    fullName,
  }: {
    email: string;
    password: string;
    fullName?: string;
  }): Promise<ActionResult<{ needsEmailVerification: boolean }>> => {
    setAuthError(null);
    const emailCheck = parseRajagiriEmailRole(email);
    if (!emailCheck.valid || !emailCheck.accountType) {
      return {
        ok: false,
        error: emailCheck.error,
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const inferred = inferIdentityFromRajagiriEmail(emailCheck.normalizedEmail, fullName);
    const resolvedName = fullName?.trim() || inferred.inferredName;

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: emailCheck.normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            full_name: resolvedName,
          },
        },
      });
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      const needsEmailVerification = !data.session;
      if (data.session && data.user) {
        await refreshSupabaseData(data.user.id, {
          authUser: data.user,
          accessToken: data.session.access_token,
        });
      }
      return {
        ok: true,
        data: { needsEmailVerification },
        persistedTo: 'supabase',
      };
    }

    if (demoState.profiles.some((p) => p.email.toLowerCase() === emailCheck.normalizedEmail)) {
      return {
        ok: false,
        error: 'An account with this Rajagiri email already exists in Demo Mode.',
        persistedTo: 'demo-local',
      };
    }

    const isFacultyOrClub = emailCheck.accountType === 'organizer';
    const newProfile: Profile = {
      id: `${isFacultyOrClub ? 'demo-org' : 'demo-student'}-${crypto.randomUUID().slice(0, 8)}`,
      email: emailCheck.normalizedEmail,
      fullName: resolvedName,
      role: isFacultyOrClub ? 'organizer' : 'student',
      organizerApproved: isFacultyOrClub,
      collegeVerified: true,
      onboardingCompleted: false,
      department: inferred.inferredDepartment || '',
      semester: inferred.inferredSemester || (isFacultyOrClub ? 8 : 2),
      bio: '',
      technicalDomains: inferred.inferredDomains,
      interests: [],
      skills: [],
      expertise: [],
      projects: [],
      createdAt: new Date().toISOString(),
      isDemo: true,
    };

    setDemoState((prev) => ({
      ...prev,
      profiles: [newProfile, ...prev.profiles],
      currentUserId: newProfile.id,
      notifications: [
        {
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          userId: newProfile.id,
          title: 'Welcome to Campus Connect',
          body: `Identified as ${inferred.classificationLabel}. Complete your profile setup to unlock Campus Connect.`,
          category: 'system',
          linkPath: '/onboarding',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
    }));

    pushToast(`Demo ${inferred.classificationLabel} account created locally.`, 'info');
    return { ok: true, data: { needsEmailVerification: false }, persistedTo: 'demo-local' };
  };

  const signInDemo = (preset: 'student' | 'organizer' | 'new-student') => {
    if (mode === 'supabase') return;
    if (preset === 'student') {
      setDemoState((prev) => ({ ...prev, currentUserId: 'demo-student-1' }));
      pushToast('Signed in as Ananya Nair (Student Demo).', 'info');
      return;
    }
    if (preset === 'organizer') {
      setDemoState((prev) => ({ ...prev, currentUserId: 'demo-organizer-1' }));
      pushToast('Signed in as IEEE Student Branch RSET (Approved Organizer Demo).', 'info');
      return;
    }
    const freshId = 'demo-student-new';
    setDemoState((prev) => {
      const exists = prev.profiles.some((p) => p.id === freshId);
      const freshProfile: Profile = {
        id: freshId,
        email: 'kavya.s@rajagiri.edu.in',
        fullName: 'Kavya S.',
        role: 'student',
        organizerApproved: false,
        collegeVerified: true,
        onboardingCompleted: false,
        department: '',
        semester: 3,
        bio: '',
        technicalDomains: [],
        interests: [],
        skills: [],
        expertise: [],
        projects: [],
        createdAt: new Date().toISOString(),
        isDemo: true,
      };
      return {
        ...prev,
        profiles: exists ? prev.profiles : [freshProfile, ...prev.profiles],
        currentUserId: freshId,
      };
    });
    pushToast('Started fresh student onboarding session (Demo Mode).', 'info');
  };

  const signOut = async () => {
    if (mode === 'supabase' && supabase) {
      await supabase.auth.signOut();
      setSbCurrentUser(null);
      pushToast('Signed out.', 'info');
      return;
    }
    setDemoState((prev) => ({ ...prev, currentUserId: null }));
    pushToast('Signed out of Demo Mode.', 'info');
  };

  const resetDemoWorkspace = () => {
    if (mode !== 'demo') return;
    localStorage.removeItem(DEMO_STORAGE_KEY);
    setDemoState({
      currentUserId: 'demo-student-1',
      profiles: DEMO_PROFILES,
      events: DEMO_EVENTS,
      registrations: DEMO_REGISTRATIONS,
      bookmarks: DEMO_BOOKMARKS,
      notices: DEMO_NOTICES,
      lostFoundReports: DEMO_LOST_FOUND,
      lostFoundMessages: DEMO_LOST_FOUND_MESSAGES,
      marketplaceListings: DEMO_MARKETPLACE,
      marketplaceInquiries: DEMO_MARKETPLACE_INQUIRIES,
      travelRequests: DEMO_TRAVEL_REQUESTS,
      travelJoinRequests: DEMO_TRAVEL_JOIN_REQUESTS,
      connections: DEMO_CONNECTIONS,
      communities: DEMO_COMMUNITIES,
      notifications: DEMO_NOTIFICATIONS,
    });
    pushToast('Demo workspace restored to default campus dataset.', 'info');
  };

  const requestPasswordReset = async (email: string): Promise<ActionResult> => {
    const emailCheck = parseRajagiriEmailRole(email);
    if (!emailCheck.valid) {
      return {
        ok: false,
        error: emailCheck.error || 'Enter a valid official Rajagiri email ID.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(emailCheck.normalizedEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        return { ok: false, error: error.message, persistedTo: 'supabase' };
      }
      pushToast('Password reset link sent to your Rajagiri email.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const exists = demoState.profiles.some(
      (p) => p.email.toLowerCase() === emailCheck.normalizedEmail
    );
    if (!exists) {
      return {
        ok: false,
        error: 'No account found with that email in Demo Mode.',
        persistedTo: 'demo-local',
      };
    }
    pushToast('Demo Mode: password reset simulated (no email sent).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const updatePassword = async (newPassword: string): Promise<ActionResult> => {
    if (newPassword.length < 8) {
      return {
        ok: false,
        error: 'Password must be at least 8 characters long.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, error: error.message, persistedTo: 'supabase' };
      }
      setIsPasswordRecovery(false);
      pushToast('Password updated successfully.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setIsPasswordRecovery(false);
    pushToast('Password updated (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // PROFILE
  // --------------------------------------------------------------------------
  const updateProfile = async (updates: Partial<Profile>): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };

    const nextGender =
      'gender' in updates ? updates.gender || null : currentUser.gender ?? null;
    const nextAvatarUrl =
      updates.avatarUrl !== undefined ? updates.avatarUrl || null : currentUser.avatarUrl ?? null;
    const nextOrganizerType =
      updates.organizerType !== undefined
        ? updates.organizerType || null
        : currentUser.organizerType ?? null;
    const nextAdvisorEmail =
      updates.facultyAdvisorEmail !== undefined
        ? updates.facultyAdvisorEmail.trim() || null
        : currentUser.facultyAdvisorEmail?.trim() || null;
    const nextOfficialEmail =
      updates.officialContactEmail !== undefined
        ? updates.officialContactEmail.trim() || null
        : currentUser.officialContactEmail?.trim() || null;
    const nextWebsiteUrl =
      updates.websiteUrl !== undefined
        ? updates.websiteUrl.trim() || null
        : currentUser.websiteUrl?.trim() || null;

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: updates.fullName ?? currentUser.fullName,
          department: normalizeDepartmentName(updates.department ?? currentUser.department),
          semester: updates.semester ?? currentUser.semester,
          gender: nextGender,
          avatar_url: nextAvatarUrl,
          bio: updates.bio ?? currentUser.bio,
          technical_domains: updates.technicalDomains ?? currentUser.technicalDomains,
          interests: updates.interests ?? currentUser.interests,
          skills: updates.skills ?? currentUser.skills,
          expertise: updates.expertise ?? currentUser.expertise,
          projects: updates.projects ?? currentUser.projects,
          organizer_type: nextOrganizerType,
          designation: updates.designation ?? currentUser.designation ?? '',
          faculty_advisor_email: nextAdvisorEmail,
          official_contact_email: nextOfficialEmail,
          office_location: updates.officeLocation ?? currentUser.officeLocation ?? '',
          typical_event_formats:
            updates.typicalEventFormats ?? currentUser.typicalEventFormats ?? [],
          target_audience: updates.targetAudience ?? currentUser.targetAudience ?? [],
          website_url: nextWebsiteUrl,
          onboarding_completed: updates.onboardingCompleted ?? currentUser.onboardingCompleted,
        })
        .eq('id', currentUser.id);

      if (error) return { ok: false, error: formatSupabaseWriteError(error.message, 'Failed to update profile.'), persistedTo: 'supabase' };
      await refreshSupabaseData(currentUser.id);
      pushToast('Profile saved to Supabase.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === currentUser.id
          ? {
              ...p,
              ...updates,
              department: normalizeDepartmentName(updates.department ?? p.department),
              gender: (nextGender as GenderOption | null) ?? undefined,
              avatarUrl: nextAvatarUrl ?? undefined,
              organizerType: nextOrganizerType ?? undefined,
              facultyAdvisorEmail: nextAdvisorEmail ?? undefined,
              officialContactEmail: nextOfficialEmail ?? undefined,
              websiteUrl: nextWebsiteUrl ?? undefined,
            }
          : p
      ),
    }));
    pushToast('Profile updated locally (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // EVENTS & NOTICES
  // --------------------------------------------------------------------------
  const createEvent = async (
    payload: Omit<CampusEvent, 'id' | 'organizerId' | 'organizerName' | 'registrationLinkClicks' | 'createdAt'>
  ): Promise<ActionResult<CampusEvent>> => {
    if (!currentUser || !isOrganizer) {
      return {
        ok: false,
        error: 'Only approved organizers or administrators can create campus events.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const normalizedRegistrationUrl = normalizeExternalUrlInput(payload.externalRegistrationUrl);
    if (!normalizedRegistrationUrl) {
      return {
        ok: false,
        error: 'Please enter a valid registration link (for example, https://forms.gle/...).',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const evenTargets = payload.targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s));
    const safeTargetSemesters = evenTargets.length > 0 ? evenTargets : EVEN_SEMESTERS;
    const sanitizedPayload = {
      ...payload,
      externalRegistrationUrl: normalizedRegistrationUrl,
      targetSemesters: safeTargetSemesters,
    };

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('events')
        .insert({
          organizer_id: currentUser.id,
          title: sanitizedPayload.title,
          description: sanitizedPayload.description,
          event_type: sanitizedPayload.eventType,
          venue: sanitizedPayload.venue,
          start_at: sanitizedPayload.startAt,
          end_at: sanitizedPayload.endAt,
          registration_deadline: sanitizedPayload.registrationDeadline,
          banner_url: sanitizedPayload.bannerUrl ?? null,
          target_departments: sanitizedPayload.targetDepartments,
          target_semesters: sanitizedPayload.targetSemesters,
          eligibility: sanitizedPayload.eligibility,
          external_registration_url: sanitizedPayload.externalRegistrationUrl ?? null,
          contact_phone: sanitizedPayload.contactPhone ?? '',
          max_capacity: sanitizedPayload.maxCapacity ?? null,
          status: sanitizedPayload.status,
        })
        .select()
        .single();

      if (error || !data) {
        const errMsg = formatSupabaseWriteError(error?.message, 'Failed to create event.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }

      if (sanitizedPayload.domains.length > 0) {
        const { error: domError } = await supabase.from('event_domains').insert(
          sanitizedPayload.domains.map((domain) => ({ event_id: data.id, domain }))
        );
        if (domError) {
          await supabase.from('events').delete().eq('id', data.id);
          const errMsg = formatSupabaseWriteError(domError.message, 'Failed to save event domains.');
          pushToast(errMsg, 'error');
          return { ok: false, error: errMsg, persistedTo: 'supabase' };
        }
      }

      await refreshSupabaseData(currentUser.id);
      pushToast('Event published to Supabase.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          ...sanitizedPayload,
          id: String(data.id),
          organizerId: currentUser.id,
          organizerName: currentUser.fullName,
          registrationLinkClicks: Number(data.registration_link_clicks ?? 0),
          createdAt: String(data.created_at),
        },
      };
    }

    const created: CampusEvent = {
      ...sanitizedPayload,
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      organizerId: currentUser.id,
      organizerName: currentUser.fullName,
      registrationLinkClicks: 0,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };

    setDemoState((prev) => ({
      ...prev,
      events: [created, ...prev.events],
    }));
    pushToast('Event created locally (Demo Mode).', 'success');
    return { ok: true, data: created, persistedTo: 'demo-local' };
  };

  const updateEvent = async (
    eventId: string,
    updates: Partial<CampusEvent>
  ): Promise<ActionResult> => {
    if (!currentUser || !isOrganizer) {
      return {
        ok: false,
        error: 'Organizer permission required.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const nextTargetSemesters = updates.targetSemesters
      ? (() => {
          const even = updates.targetSemesters.filter((s) => EVEN_SEMESTERS.includes(s));
          return even.length > 0 ? even : EVEN_SEMESTERS;
        })()
      : undefined;
    const sanitizedUpdates = nextTargetSemesters
      ? { ...updates, targetSemesters: nextTargetSemesters }
      : updates;

    if (mode === 'supabase' && supabase) {
      const updatePayload: Record<string, unknown> = {};
      if ('title' in sanitizedUpdates && sanitizedUpdates.title !== undefined) {
        updatePayload.title = sanitizedUpdates.title;
      }
      if ('description' in sanitizedUpdates && sanitizedUpdates.description !== undefined) {
        updatePayload.description = sanitizedUpdates.description;
      }
      if ('eventType' in sanitizedUpdates && sanitizedUpdates.eventType !== undefined) {
        updatePayload.event_type = sanitizedUpdates.eventType;
      }
      if ('venue' in sanitizedUpdates && sanitizedUpdates.venue !== undefined) {
        updatePayload.venue = sanitizedUpdates.venue;
      }
      if ('startAt' in sanitizedUpdates && sanitizedUpdates.startAt !== undefined) {
        updatePayload.start_at = sanitizedUpdates.startAt;
      }
      if ('endAt' in sanitizedUpdates && sanitizedUpdates.endAt !== undefined) {
        updatePayload.end_at = sanitizedUpdates.endAt;
      }
      if ('registrationDeadline' in sanitizedUpdates && sanitizedUpdates.registrationDeadline !== undefined) {
        updatePayload.registration_deadline = sanitizedUpdates.registrationDeadline;
      }
      if ('bannerUrl' in sanitizedUpdates) {
        updatePayload.banner_url = sanitizedUpdates.bannerUrl || null;
      }
      if ('targetDepartments' in sanitizedUpdates && sanitizedUpdates.targetDepartments !== undefined) {
        updatePayload.target_departments = sanitizedUpdates.targetDepartments;
      }
      if ('targetSemesters' in sanitizedUpdates && sanitizedUpdates.targetSemesters !== undefined) {
        updatePayload.target_semesters = sanitizedUpdates.targetSemesters;
      }
      if ('eligibility' in sanitizedUpdates && sanitizedUpdates.eligibility !== undefined) {
        updatePayload.eligibility = sanitizedUpdates.eligibility;
      }
      if ('externalRegistrationUrl' in sanitizedUpdates) {
        const normalizedUrl = normalizeExternalUrlInput(sanitizedUpdates.externalRegistrationUrl);
        if (!normalizedUrl) {
          return {
            ok: false,
            error: 'Please enter a valid registration link (for example, https://forms.gle/...).',
            persistedTo: 'supabase',
          };
        }
        updatePayload.external_registration_url = normalizedUrl;
      }
      if ('contactPhone' in sanitizedUpdates) {
        updatePayload.contact_phone = sanitizedUpdates.contactPhone || '';
      }
      if ('maxCapacity' in sanitizedUpdates) {
        updatePayload.max_capacity = sanitizedUpdates.maxCapacity ?? null;
      }
      if ('status' in sanitizedUpdates && sanitizedUpdates.status !== undefined) {
        updatePayload.status = sanitizedUpdates.status;
      }

      if (Object.keys(updatePayload).length > 0) {
        const { error } = await supabase
          .from('events')
          .update(updatePayload)
          .eq('id', eventId);

        if (error) {
          const errMsg = formatSupabaseWriteError(error.message, 'Failed to update event.');
          pushToast(errMsg, 'error');
          return { ok: false, error: errMsg, persistedTo: 'supabase' };
        }
      }

      if (updates.domains) {
        const { error: delDomErr } = await supabase
          .from('event_domains')
          .delete()
          .eq('event_id', eventId);
        if (delDomErr) {
          const errMsg = formatSupabaseWriteError(delDomErr.message, 'Failed to update event domains.');
          pushToast(errMsg, 'error');
          return { ok: false, error: errMsg, persistedTo: 'supabase' };
        }
        if (updates.domains.length > 0) {
          const { error: insDomErr } = await supabase
            .from('event_domains')
            .insert(updates.domains.map((domain) => ({ event_id: eventId, domain })));
          if (insDomErr) {
            const errMsg = formatSupabaseWriteError(insDomErr.message, 'Failed to save event domains.');
            pushToast(errMsg, 'error');
            return { ok: false, error: errMsg, persistedTo: 'supabase' };
          }
        }
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Event updated in Supabase.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    if ('externalRegistrationUrl' in sanitizedUpdates) {
      const normalizedUrl = normalizeExternalUrlInput(sanitizedUpdates.externalRegistrationUrl);
      if (!normalizedUrl) {
        return {
          ok: false,
          error: 'Please enter a valid registration link (for example, https://forms.gle/...).',
          persistedTo: 'demo-local',
        };
      }
      sanitizedUpdates.externalRegistrationUrl = normalizedUrl;
    }

    setDemoState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? { ...e, ...sanitizedUpdates } : e)),
    }));
    pushToast('Event updated locally (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const deleteEvent = async (eventId: string): Promise<ActionResult> => {
    if (!currentUser || !isOrganizer) {
      return {
        ok: false,
        error: 'Organizer permission required.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('events').delete().eq('id', eventId);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to delete event.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Event deleted from Supabase.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== eventId),
      registrations: prev.registrations.filter((r) => r.eventId !== eventId),
      bookmarks: prev.bookmarks.filter((b) => b.eventId !== eventId),
    }));
    pushToast('Event deleted locally (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const toggleEventBookmark = async (eventId: string): Promise<ActionResult> => {
    if (!currentUser) {
      return {
        ok: false,
        error: 'Sign in to bookmark events.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const targetEvent = events.find((e) => e.id === eventId);
    const existing = bookmarks.find(
      (b) => b.eventId === eventId && b.studentId === currentUser.id
    );

    if (mode === 'supabase' && supabase && !targetEvent?.isDemo) {
      if (existing) {
        const { error } = await supabase.from('event_bookmarks').delete().eq('id', existing.id);
        if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      } else {
        const { error } = await supabase
          .from('event_bookmarks')
          .insert({ event_id: eventId, student_id: currentUser.id });
        if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast(existing ? 'Removed bookmark.' : 'Event bookmarked.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      bookmarks: existing
        ? prev.bookmarks.filter((b) => b.id !== existing.id)
        : [
            ...prev.bookmarks,
            {
              id: `bmk-${crypto.randomUUID().slice(0, 8)}`,
              eventId,
              studentId: currentUser.id,
              createdAt: new Date().toISOString(),
            },
          ],
    }));
    pushToast(existing ? 'Removed bookmark.' : 'Event bookmarked.', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

    const recordEventLinkClick = async (eventId: string): Promise<ActionResult<number>> => {
      if (!currentUser) {
        return {
          ok: false,
          error: 'Sign in to open event registration links.',
          persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
        };
      }
      if (isFaculty) {
        return {
          ok: false,
          error: 'Event registration links are disabled for faculty email accounts.',
          persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
        };
      }

      const targetEvent = events.find((e) => e.id === eventId);
      const nextFallbackCount = (targetEvent?.registrationLinkClicks ?? 0) + 1;

      if (mode === 'supabase' && supabase && !targetEvent?.isDemo) {
        setSbEvents((prev) =>
          prev.map((e) =>
            e.id === eventId ? { ...e, registrationLinkClicks: e.registrationLinkClicks + 1 } : e
          )
        );
        setLocalEventClicks((prev) => ({
          ...prev,
          [eventId]: Math.max((prev[eventId] ?? 0) + 1, nextFallbackCount),
        }));

        const { data: rpcCount, error: rpcErr } = await supabase.rpc('increment_event_link_click', {
          target_event_id: eventId,
        });

        if (!rpcErr && typeof rpcCount === 'number') {
          setSbEvents((prev) =>
            prev.map((e) => (e.id === eventId ? { ...e, registrationLinkClicks: rpcCount } : e))
          );
          return { ok: true, data: rpcCount, persistedTo: 'supabase' };
        }

        try {
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData.session?.access_token;
          if (token) {
            const clickRes = await fetch(`/api/events/${encodeURIComponent(eventId)}/link-click`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
              credentials: 'same-origin',
            });
            if (clickRes.ok) {
              const payload = (await clickRes.json()) as {
                clicks?: number;
                persistedTo?: string;
              };
              if (typeof payload.clicks === 'number') {
                setSbEvents((prev) =>
                  prev.map((e) =>
                    e.id === eventId ? { ...e, registrationLinkClicks: payload.clicks! } : e
                  )
                );
                return {
                  ok: true,
                  data: payload.clicks,
                  persistedTo: payload.persistedTo === 'supabase' ? 'supabase' : 'demo-local',
                };
              }
            }
          }
        } catch {
          // Local click state already updated optimistically
        }

        return { ok: true, data: nextFallbackCount, persistedTo: 'demo-local' };
      }

      setDemoState((prev) => ({
        ...prev,
        events: prev.events.map((e) =>
          e.id === eventId ? { ...e, registrationLinkClicks: e.registrationLinkClicks + 1 } : e
        ),
      }));
      return { ok: true, data: nextFallbackCount, persistedTo: 'demo-local' };
    };

    const registerForEvent = async (eventId: string, notes = ''): Promise<ActionResult> => {
    if (!currentUser) {
      return {
        ok: false,
        error: 'Sign in to register for events.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const targetEvent = events.find((e) => e.id === eventId);
    if (targetEvent && currentUser.role === 'student') {
      const evenTargets = targetEvent.targetSemesters.filter((s) =>
        EVEN_SEMESTERS.includes(s)
      );
      const allowedSemesters = evenTargets.length > 0 ? evenTargets : EVEN_SEMESTERS;
      if (!allowedSemesters.includes(currentUser.semester)) {
        const message = `This event is open to even-semester students (${allowedSemesters
          .map((s) => `S${s}`)
          .join(', ')}) only.`;
        pushToast(message, 'warning');
        return {
          ok: false,
          error: message,
          persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
        };
      }
    }

    if (mode === 'supabase' && supabase && !targetEvent?.isDemo) {
      const { error } = await supabase.from('event_registrations').upsert(
        {
          event_id: eventId,
          student_id: currentUser.id,
          status: 'registered',
          notes,
        },
        { onConflict: 'event_id,student_id' }
      );
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };

      await supabase.from('notifications').insert({
        user_id: currentUser.id,
        title: `Registered: ${targetEvent?.title ?? 'Campus Event'}`,
        body: `Your seat is reserved at ${targetEvent?.venue ?? 'Campus Venue'}.`,
        category: 'event',
        link_path: `/events/${eventId}`,
      });

      await refreshSupabaseData(currentUser.id);
      pushToast('Registration confirmed in Supabase.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const existing = demoState.registrations.find(
      (r) => r.eventId === eventId && r.studentId === currentUser.id
    );

    setDemoState((prev) => ({
      ...prev,
      registrations: existing
        ? prev.registrations.map((r) =>
            r.id === existing.id ? { ...r, status: 'registered', notes } : r
          )
        : [
            {
              id: `reg-${crypto.randomUUID().slice(0, 8)}`,
              eventId,
              studentId: currentUser.id,
              studentName: currentUser.fullName,
              studentEmail: currentUser.email,
              studentDepartment: currentUser.department,
              studentSemester: currentUser.semester,
              status: 'registered',
              notes,
              registeredAt: new Date().toISOString(),
            },
            ...prev.registrations,
          ],
      notifications: [
        {
          id: `notif-${crypto.randomUUID().slice(0, 8)}`,
          userId: currentUser.id,
          title: `Registered: ${targetEvent?.title ?? 'Campus Event'}`,
          body: `Your seat is reserved at ${targetEvent?.venue ?? 'Campus Venue'}.`,
          category: 'event',
          linkPath: `/events/${eventId}`,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
    }));
    pushToast('Registered for event locally (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const cancelEventRegistration = async (eventId: string): Promise<ActionResult> => {
    if (!currentUser) {
      return {
        ok: false,
        error: 'Sign in required.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const targetEvent = events.find((e) => e.id === eventId);
    if (mode === 'supabase' && supabase && !targetEvent?.isDemo) {
      const { error } = await supabase
        .from('event_registrations')
        .update({ status: 'cancelled' })
        .eq('event_id', eventId)
        .eq('student_id', currentUser.id);
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      await refreshSupabaseData(currentUser.id);
      pushToast('Registration cancelled.', 'info');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      registrations: prev.registrations.map((r) =>
        r.eventId === eventId && r.studentId === currentUser.id
          ? { ...r, status: 'cancelled' }
          : r
      ),
    }));
    pushToast('Registration cancelled locally (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const updateRegistrationStatus = async (
    registrationId: string,
    status: EventRegistration['status']
  ): Promise<ActionResult> => {
    if (!currentUser || !isOrganizer) {
      return {
        ok: false,
        error: 'Organizer permission required.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('event_registrations')
        .update({ status })
        .eq('id', registrationId);
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      await refreshSupabaseData(currentUser.id);
      pushToast('Attendance status updated.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      registrations: prev.registrations.map((r) =>
        r.id === registrationId ? { ...r, status } : r
      ),
    }));
    pushToast('Registration status updated (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const createNotice = async (
    payload: Omit<
      CampusNotice,
      'id' | 'authorId' | 'authorName' | 'authorRoleLabel' | 'isVerifiedOfficial' | 'createdAt'
    >
  ): Promise<ActionResult<CampusNotice>> => {
    if (!currentUser || !isOrganizer) {
      return {
        ok: false,
        error: 'Only approved organizers or admins can publish official campus notices.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const isOfficial = payload.category === 'official' || payload.category === 'urgent' || payload.category === 'department';
    const roleLabel =
      payload.category === 'urgent'
        ? 'Urgent Official Alert'
        : isOfficial
        ? 'Verified Official Notice'
        : 'Club Announcement';

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('notices')
        .insert({
          author_id: currentUser.id,
          title: payload.title,
          content: payload.content,
          category: payload.category,
          is_verified_official: isOfficial,
          target_departments: payload.targetDepartments,
          target_domains: payload.targetDomains,
          expires_at: payload.expiresAt ?? null,
        })
        .select()
        .single();
      if (error || !data) {
        const errMsg = formatSupabaseWriteError(error?.message, 'Failed to publish notice.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Notice published to Supabase.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          ...payload,
          id: String(data.id),
          authorId: currentUser.id,
          authorName: currentUser.fullName,
          authorRoleLabel: roleLabel,
          isVerifiedOfficial: isOfficial,
          createdAt: String(data.created_at),
        },
      };
    }

    const created: CampusNotice = {
      ...payload,
      id: `not-${crypto.randomUUID().slice(0, 8)}`,
      authorId: currentUser.id,
      authorName: currentUser.fullName,
      authorRoleLabel: roleLabel,
      isVerifiedOfficial: isOfficial,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };

    setDemoState((prev) => ({
      ...prev,
      notices: [created, ...prev.notices],
    }));
    pushToast('Notice published locally (Demo Mode).', 'success');
    return { ok: true, data: created, persistedTo: 'demo-local' };
  };

  const deleteNotice = async (noticeId: string): Promise<ActionResult> => {
    if (!currentUser || !isOrganizer) {
      return {
        ok: false,
        error: 'Organizer permission required.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('notices').delete().eq('id', noticeId);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to remove notice.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Notice removed.', 'info');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      notices: prev.notices.filter((n) => n.id !== noticeId),
    }));
    pushToast('Notice deleted locally (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // LOST & FOUND
  // --------------------------------------------------------------------------
  const createLostFoundReport = async (
    payload: Omit<LostFoundReport, 'id' | 'reporterId' | 'reporterName' | 'status' | 'expiresAt' | 'createdAt'>
  ): Promise<ActionResult<LostFoundReport>> => {
    if (!currentUser) {
      return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    }
    if (isFaculty) {
      return { ok: false, error: 'Lost & Found is not available for faculty accounts.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    }

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('lost_found_reports')
        .insert({
          reporter_id: currentUser.id,
          report_type: payload.reportType,
          item_name: payload.itemName,
          description: payload.description,
          category: payload.category,
          location: payload.location,
          incident_at: payload.incidentAt,
          image_url: payload.imageUrl ?? null,
          contact_phone: payload.contactPhone ?? '',
          contact_channel: payload.contactChannel,
          expires_at: expiresAt,
        })
        .select()
        .single();
      if (error || !data) {
        const errMsg = formatSupabaseWriteError(error?.message, 'Failed to post report.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Report published to Supabase.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          ...payload,
          id: String(data.id),
          reporterId: currentUser.id,
          reporterName: currentUser.fullName,
          status: 'active',
          expiresAt,
          createdAt: String(data.created_at),
        },
      };
    }

    const created: LostFoundReport = {
      ...payload,
      id: `lf-${crypto.randomUUID().slice(0, 8)}`,
      reporterId: currentUser.id,
      reporterName: currentUser.fullName,
      status: 'active',
      expiresAt,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };

    setDemoState((prev) => ({
      ...prev,
      lostFoundReports: [created, ...prev.lostFoundReports],
    }));
    pushToast('Lost & Found report saved locally (Demo Mode).', 'success');
    return { ok: true, data: created, persistedTo: 'demo-local' };
  };

  const markLostFoundRecovered = async (reportId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('lost_found_reports')
        .update({ status: 'recovered' })
        .eq('id', reportId);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to update report status.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Marked as recovered.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      lostFoundReports: prev.lostFoundReports.map((r) =>
        r.id === reportId ? { ...r, status: 'recovered' } : r
      ),
    }));
    pushToast('Marked as recovered (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const deleteLostFoundReport = async (reportId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('lost_found_reports')
        .delete()
        .eq('id', reportId)
        .eq('reporter_id', currentUser.id);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to remove report.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Report removed.', 'info');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      lostFoundReports: prev.lostFoundReports.filter((r) => r.id !== reportId),
      lostFoundMessages: prev.lostFoundMessages.filter((m) => m.reportId !== reportId),
    }));
    pushToast('Report removed locally (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const sendLostFoundMessage = async (reportId: string, message: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    const targetReport = lostFoundReports.find((r) => r.id === reportId);
    if (mode === 'supabase' && supabase && !targetReport?.isDemo) {
      const { error } = await supabase.from('lost_found_messages').insert({
        report_id: reportId,
        sender_id: currentUser.id,
        message: message.trim(),
      });
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to send message.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Protected message sent.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }
    const created: LostFoundMessage = {
      id: `lfm-${crypto.randomUUID().slice(0, 8)}`,
      reportId,
      senderId: currentUser.id,
      senderName: currentUser.fullName,
      message: message.trim(),
      createdAt: new Date().toISOString(),
    };
    setDemoState((prev) => ({
      ...prev,
      lostFoundMessages: [...prev.lostFoundMessages, created],
    }));
    pushToast('Protected message sent (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const confirmLostItemFound = async (
    reportId: string,
    payload: { contactDetails: string; note: string }
  ): Promise<ActionResult> => {
    if (!currentUser) {
      return {
        ok: false,
        error: 'Sign in required.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }
    if (isFaculty) {
      return {
        ok: false,
        error: 'Lost & Found is not available for faculty accounts.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const targetReport = lostFoundReports.find((r) => r.id === reportId);
    if (!targetReport) {
      return {
        ok: false,
        error: 'Lost item report not found.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }
    if (targetReport.reportType !== 'lost') {
      return {
        ok: false,
        error: 'Only lost item reports can be marked as found by another user.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }
    if (targetReport.status !== 'active') {
      return {
        ok: false,
        error: 'This lost item report is no longer active.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }
    if (targetReport.reporterId === currentUser.id) {
      return {
        ok: false,
        error: 'Use "Mark as Recovered / Returned" on your own lost item report.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const cleanContact = payload.contactDetails.trim();
    const cleanNote = payload.note.trim();
    if (!cleanContact) {
      return {
        ok: false,
        error: 'Please enter your contact details so the owner can reach you.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }
    if (!cleanNote) {
      return {
        ok: false,
        error: 'Please provide a short note about where the item was found or how to collect it.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    const formatted = formatFoundConfirmationMessage(cleanContact, cleanNote);

    if (mode === 'supabase' && supabase && !targetReport.isDemo) {
      const { error } = await supabase.from('lost_found_messages').insert({
        report_id: reportId,
        sender_id: currentUser.id,
        message: formatted,
      });
      if (error) {
        const errMsg = formatSupabaseWriteError(
          error.message,
          'Failed to send found confirmation.'
        );
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast(`Found confirmation & contact details sent to ${targetReport.reporterName}.`, 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const created: LostFoundMessage = {
      id: `lfm-${crypto.randomUUID().slice(0, 8)}`,
      reportId,
      senderId: currentUser.id,
      senderName: currentUser.fullName,
      message: formatted,
      createdAt: new Date().toISOString(),
    };
    const ownerNotification: AppNotification = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId: targetReport.reporterId,
      title: `Item Found Confirmation: ${targetReport.itemName}`,
      body: `${currentUser.fullName} confirmed finding your item. Contact: ${cleanContact} — Note: ${cleanNote}`,
      category: 'lost_found',
      linkPath: '/lost-found',
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    setDemoState((prev) => ({
      ...prev,
      lostFoundMessages: [...prev.lostFoundMessages, created],
      notifications: [ownerNotification, ...prev.notifications],
    }));
    pushToast(
      `Found confirmation & contact details sent to ${targetReport.reporterName} (Demo Mode).`,
      'success'
    );
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // MARKETPLACE
  // --------------------------------------------------------------------------
  const createMarketplaceListing = async (
    payload: Omit<
      MarketplaceListing,
      'id' | 'sellerId' | 'sellerName' | 'sellerDepartment' | 'sellerSemester' | 'status' | 'createdAt'
    >
  ): Promise<ActionResult<MarketplaceListing>> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (isFaculty) {
      return { ok: false, error: 'Marketplace is not available for faculty accounts.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    }

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('marketplace_listings')
        .insert({
          seller_id: currentUser.id,
          title: payload.title,
          description: payload.description,
          category: payload.category,
          condition: payload.condition,
          listing_type: payload.listingType,
          price: payload.listingType === 'sell' ? payload.price : 0,
          image_urls: payload.imageUrls,
          contact_phone: payload.contactPhone ?? '',
          organizer_rules_acknowledged: Boolean(payload.organizerRulesAcknowledged),
        })
        .select()
        .single();
      if (error || !data) {
        const errMsg = formatSupabaseWriteError(error?.message, 'Failed to publish listing.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Marketplace listing published to Supabase.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          ...payload,
          id: String(data.id),
          sellerId: currentUser.id,
          sellerName: currentUser.fullName,
          sellerDepartment: currentUser.department,
          sellerSemester: currentUser.semester,
          status: 'available',
          createdAt: String(data.created_at),
        },
      };
    }

    const created: MarketplaceListing = {
      ...payload,
      id: `mkt-${crypto.randomUUID().slice(0, 8)}`,
      sellerId: currentUser.id,
      sellerName: currentUser.fullName,
      sellerDepartment: currentUser.department || 'Engineering',
      sellerSemester: currentUser.semester || 1,
      status: 'available',
      createdAt: new Date().toISOString(),
      isDemo: false,
    };

    setDemoState((prev) => ({
      ...prev,
      marketplaceListings: [created, ...prev.marketplaceListings],
    }));
    pushToast('Listing added locally (Demo Mode).', 'success');
    return { ok: true, data: created, persistedTo: 'demo-local' };
  };

  const updateMarketplaceStatus = async (
    listingId: string,
    status: MarketplaceListing['status']
  ): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('marketplace_listings')
        .update({ status })
        .eq('id', listingId)
        .eq('seller_id', currentUser.id);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to update listing status.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Listing status updated.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      marketplaceListings: prev.marketplaceListings.map((l) =>
        l.id === listingId ? { ...l, status } : l
      ),
    }));
    pushToast('Listing status updated (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const deleteMarketplaceListing = async (listingId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('marketplace_listings')
        .delete()
        .eq('id', listingId)
        .eq('seller_id', currentUser.id);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to delete listing.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Listing deleted.', 'info');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      marketplaceListings: prev.marketplaceListings.filter((l) => l.id !== listingId),
      marketplaceInquiries: prev.marketplaceInquiries.filter((i) => i.listingId !== listingId),
    }));
    pushToast('Listing deleted locally (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const createMarketplaceInquiry = async (payload: {
    listingId: string;
    inquiryType: MarketplaceInquiry['inquiryType'];
    message: string;
  }): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    const targetListing = marketplaceListings.find((l) => l.id === payload.listingId);
    if (mode === 'supabase' && supabase && !targetListing?.isDemo) {
      const { error } = await supabase.from('marketplace_inquiries').insert({
        listing_id: payload.listingId,
        buyer_id: currentUser.id,
        inquiry_type: payload.inquiryType,
        message: payload.message,
      });
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to send inquiry.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Inquiry sent to seller.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const inquiry: MarketplaceInquiry = {
      id: `minq-${crypto.randomUUID().slice(0, 8)}`,
      listingId: payload.listingId,
      buyerId: currentUser.id,
      buyerName: currentUser.fullName,
      inquiryType: payload.inquiryType,
      message: payload.message,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setDemoState((prev) => ({
      ...prev,
      marketplaceInquiries: [inquiry, ...prev.marketplaceInquiries],
    }));
    pushToast('Inquiry sent locally (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // TRAVEL BUDDY
  // --------------------------------------------------------------------------
  const createTravelRequest = async (
    payload: Omit<
      TravelRequest,
      | 'id'
      | 'creatorId'
      | 'creatorName'
      | 'creatorDepartment'
      | 'creatorContactMasked'
      | 'creatorContactUnlocked'
      | 'status'
      | 'flaggedCount'
      | 'createdAt'
    >
  ): Promise<ActionResult<TravelRequest>> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };

    const safeGenderPref: TravelGenderPreference =
      payload.genderPreference === 'female_only' || payload.genderPreference === 'male_only'
        ? payload.genderPreference
        : 'any';
    const safeCompanionReq = payload.companionRequirements?.trim() || '';

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('travel_requests')
        .insert({
          creator_id: currentUser.id,
          starting_location: payload.startingLocation,
          destination: payload.destination,
          travel_date: payload.travelDate,
          approximate_time: payload.approximateTime,
          transport_preference: payload.transportPreference,
          available_seats: payload.availableSeats,
          gender_preference: safeGenderPref,
          companion_requirements: safeCompanionReq,
          contact_phone: payload.contactPhone ?? '',
          notes: payload.notes,
        })
        .select()
        .single();
      if (error || !data) {
        const errMsg = formatSupabaseWriteError(error?.message, 'Failed to publish travel request.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Travel request published to Supabase.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          ...payload,
          genderPreference: safeGenderPref,
          companionRequirements: safeCompanionReq || undefined,
          contactPhone: payload.contactPhone,
          id: String(data.id),
          creatorId: currentUser.id,
          creatorName: currentUser.fullName,
          creatorDepartment: currentUser.department,
          creatorContactMasked: payload.contactPhone
            ? maskMobileNumber(payload.contactPhone)
            : 'Accepted buddies only',
          creatorContactUnlocked: payload.contactPhone
            ? `${payload.contactPhone} · ${currentUser.email}`
            : currentUser.email,
          status: 'open',
          flaggedCount: 0,
          createdAt: String(data.created_at),
        },
      };
    }

    const created: TravelRequest = {
      ...payload,
      genderPreference: safeGenderPref,
      companionRequirements: safeCompanionReq || undefined,
      contactPhone: payload.contactPhone,
      id: `trv-${crypto.randomUUID().slice(0, 8)}`,
      creatorId: currentUser.id,
      creatorName: currentUser.fullName,
      creatorDepartment: currentUser.department || 'Engineering',
      creatorContactMasked: payload.contactPhone
        ? maskMobileNumber(payload.contactPhone)
        : 'Accepted buddies only',
      creatorContactUnlocked: payload.contactPhone
        ? `${payload.contactPhone} · ${currentUser.email}`
        : `${currentUser.email} (Unlocked for accepted companions)`,
      status: 'open',
      flaggedCount: 0,
      createdAt: new Date().toISOString(),
      isDemo: false,
    };

    setDemoState((prev) => ({
      ...prev,
      travelRequests: [created, ...prev.travelRequests],
    }));
    pushToast('Travel request posted locally (Demo Mode).', 'success');
    return { ok: true, data: created, persistedTo: 'demo-local' };
  };

  const requestToJoinTravel = async (
    travelRequestId: string,
    seatsRequested: number,
    message: string
  ): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    const targetTrip = travelRequests.find((t) => t.id === travelRequestId);
    if (targetTrip) {
      const eligibility = evaluateTravelEligibility(targetTrip, currentUser);
      if (!eligibility.eligible) {
        const msg = eligibility.reasons[0] || 'You do not meet the companion requirements for this trip.';
        pushToast(msg, 'warning');
        return {
          ok: false,
          error: msg,
          persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
        };
      }
    }

    if (mode === 'supabase' && supabase && !targetTrip?.isDemo) {
      const { error } = await supabase.from('travel_join_requests').insert({
        travel_request_id: travelRequestId,
        requester_id: currentUser.id,
        seats_requested: seatsRequested,
        message,
        status: 'pending',
      });
      if (error) {
        const errMsg =
          error.code === '23505'
            ? 'You already sent a join request for this trip.'
            : formatSupabaseWriteError(error.message, 'Failed to send join request.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Join request sent.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const existing = demoState.travelJoinRequests.find(
      (j) => j.travelRequestId === travelRequestId && j.requesterId === currentUser.id
    );
    if (existing) {
      return { ok: false, error: 'You already sent a join request for this trip.', persistedTo: 'demo-local' };
    }

    const created: TravelJoinRequest = {
      id: `tjr-${crypto.randomUUID().slice(0, 8)}`,
      travelRequestId,
      requesterId: currentUser.id,
      requesterName: currentUser.fullName,
      requesterDepartment: currentUser.department || 'Engineering',
      requesterContactMasked: 'Pending approval',
      requesterContactUnlocked: currentUser.email,
      seatsRequested,
      message,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    setDemoState((prev) => ({
      ...prev,
      travelJoinRequests: [created, ...prev.travelJoinRequests],
    }));
    pushToast('Travel join request sent (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const respondToTravelJoinRequest = async (
    joinRequestId: string,
    decision: 'accepted' | 'rejected'
  ): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };

    if (mode === 'supabase' && supabase) {
      // guard_travel_join_request() and notify_on_travel_join_event() DB triggers
      // atomically decrement available_seats and send the notification.
      const { error } = await supabase
        .from('travel_join_requests')
        .update({ status: decision })
        .eq('id', joinRequestId);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to update join request.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }

      await refreshSupabaseData(currentUser.id);
      pushToast(`Companion request ${decision}.`, 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => {
      const req = prev.travelJoinRequests.find((j) => j.id === joinRequestId);
      if (!req) return prev;
      return {
        ...prev,
        travelJoinRequests: prev.travelJoinRequests.map((j) =>
          j.id === joinRequestId ? { ...j, status: decision } : j
        ),
        travelRequests:
          decision === 'accepted'
            ? prev.travelRequests.map((t) => {
                if (t.id !== req.travelRequestId) return t;
                const remaining = Math.max(0, t.availableSeats - req.seatsRequested);
                return {
                  ...t,
                  availableSeats: remaining,
                  status: remaining === 0 ? 'full' : t.status,
                };
              })
            : prev.travelRequests,
      };
    });
    pushToast(`Companion request ${decision} (Demo Mode).`, 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const cancelTravelRequest = async (travelRequestId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('travel_requests')
        .update({ status: 'cancelled' })
        .eq('id', travelRequestId)
        .eq('creator_id', currentUser.id);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to cancel travel request.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Travel request cancelled.', 'info');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      travelRequests: prev.travelRequests.map((t) =>
        t.id === travelRequestId ? { ...t, status: 'cancelled' } : t
      ),
    }));
    pushToast('Travel request cancelled (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const deleteTravelRequest = async (travelRequestId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('travel_requests')
        .delete()
        .eq('id', travelRequestId)
        .eq('creator_id', currentUser.id);
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to delete travel request.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Travel request deleted.', 'info');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      travelRequests: prev.travelRequests.filter((t) => t.id !== travelRequestId),
      travelJoinRequests: prev.travelJoinRequests.filter(
        (j) => j.travelRequestId !== travelRequestId
      ),
    }));
    pushToast('Travel request deleted locally (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const flagTravelRequest = async (travelRequestId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    const target = travelRequests.find((t) => t.id === travelRequestId);
    if (!target) return { ok: false, error: 'Trip not found.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };

    if (mode === 'supabase' && supabase && !target.isDemo) {
      const { error: rpcError } = await supabase.rpc('flag_travel_request', {
        trip_id: travelRequestId,
      });
      if (rpcError) {
        const errMsg = formatSupabaseWriteError(rpcError.message, 'Failed to submit report.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Report submitted for moderation review.', 'warning');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      travelRequests: prev.travelRequests.map((t) =>
        t.id === travelRequestId ? { ...t, flaggedCount: t.flaggedCount + 1 } : t
      ),
    }));
    pushToast('Report logged locally for review (Demo Mode).', 'warning');
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // COMMUNITY & CONNECTIONS
  // --------------------------------------------------------------------------
  const sendConnectionRequest = async (recipientId: string, message: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (recipientId === currentUser.id) return { ok: false, error: 'Cannot connect with yourself.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };

    if (mode === 'supabase' && supabase) {
      // notify_on_connection_event() DB trigger creates the notification safely.
      const { error } = await supabase.from('connections').insert({
        requester_id: currentUser.id,
        recipient_id: recipientId,
        message,
      });
      if (error) {
        const errMsg = formatSupabaseWriteError(error.message, 'Failed to send connection request.');
        pushToast(errMsg, 'error');
        return { ok: false, error: errMsg, persistedTo: 'supabase' };
      }

      await refreshSupabaseData(currentUser.id);
      pushToast('Connection request sent.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const exists = demoState.connections.some(
      (c) =>
        (c.requesterId === currentUser.id && c.recipientId === recipientId) ||
        (c.recipientId === currentUser.id && c.requesterId === recipientId)
    );
    if (exists) {
      return { ok: false, error: 'Connection request already exists.', persistedTo: 'demo-local' };
    }

    const created: Connection = {
      id: `conn-${crypto.randomUUID().slice(0, 8)}`,
      requesterId: currentUser.id,
      recipientId,
      status: 'pending',
      message,
      createdAt: new Date().toISOString(),
    };
    setDemoState((prev) => ({
      ...prev,
      connections: [created, ...prev.connections],
    }));
    pushToast('Connection request sent (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const respondToConnection = async (
    connectionId: string,
    decision: 'accepted' | 'rejected'
  ): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('connections')
        .update({ status: decision })
        .eq('id', connectionId);
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      await refreshSupabaseData(currentUser.id);
      pushToast(`Connection ${decision}.`, 'success');
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      connections: prev.connections.map((c) =>
        c.id === connectionId ? { ...c, status: decision } : c
      ),
    }));
    pushToast(`Connection ${decision} (Demo Mode).`, 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const createCommunity = async (payload: {
    name: string;
    domain: TechnicalDomain;
    description: string;
  }): Promise<ActionResult<InterestCommunity>> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('communities')
        .insert({
          creator_id: currentUser.id,
          name: payload.name,
          domain: payload.domain,
          description: payload.description,
        })
        .select()
        .single();
      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Failed to create community.', persistedTo: 'supabase' };
      }
      await supabase
        .from('community_members')
        .insert({ community_id: data.id, member_id: currentUser.id });
      await refreshSupabaseData(currentUser.id);
      pushToast('Interest community created.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          id: String(data.id),
          creatorId: currentUser.id,
          name: payload.name,
          domain: payload.domain,
          description: payload.description,
          memberIds: [currentUser.id],
          createdAt: String(data.created_at),
        },
      };
    }

    const created: InterestCommunity = {
      id: `comm-${crypto.randomUUID().slice(0, 8)}`,
      creatorId: currentUser.id,
      name: payload.name,
      domain: payload.domain,
      description: payload.description,
      memberIds: [currentUser.id],
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    setDemoState((prev) => ({
      ...prev,
      communities: [created, ...prev.communities],
    }));
    pushToast('Interest community created (Demo Mode).', 'success');
    return { ok: true, data: created, persistedTo: 'demo-local' };
  };

  const toggleCommunityMembership = async (communityId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    const comm = communities.find((c) => c.id === communityId);
    if (!comm) return { ok: false, error: 'Community not found.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    const isMember = comm.memberIds.includes(currentUser.id);

    if (mode === 'supabase' && supabase) {
      if (isMember) {
        const { error } = await supabase
          .from('community_members')
          .delete()
          .eq('community_id', communityId)
          .eq('member_id', currentUser.id);
        if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      } else {
        const { error } = await supabase
          .from('community_members')
          .insert({ community_id: communityId, member_id: currentUser.id });
        if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast(isMember ? 'Left community.' : 'Joined community.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      communities: prev.communities.map((c) =>
        c.id === communityId
          ? {
              ...c,
              memberIds: isMember
                ? c.memberIds.filter((id) => id !== currentUser.id)
                : [...c.memberIds, currentUser.id],
            }
          : c
      ),
    }));
    pushToast(isMember ? 'Left community (Demo Mode).' : 'Joined community (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // NOTIFICATIONS
  // --------------------------------------------------------------------------
  const markNotificationRead = async (notificationId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase && !notificationId.startsWith('notif-')) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
        .eq('user_id', currentUser.id);
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      await refreshSupabaseData(currentUser.id);
      return { ok: true, persistedTo: 'supabase' };
    }
    setDemoState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n
      ),
    }));
    return { ok: true, persistedTo: 'demo-local' };
  };

  const markAllNotificationsRead = async (): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    setDemoState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === currentUser.id ? { ...n, isRead: true } : n
      ),
    }));
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', currentUser.id)
        .eq('is_read', false);
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      await refreshSupabaseData(currentUser.id);
      return { ok: true, persistedTo: 'supabase' };
    }
    pushToast('All notifications marked as read.', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const value: AppContextValue = {
    mode,
    missingEnvVars,
    loading,
    authError,
    isPasswordRecovery,
    currentUser,
    isOrganizer,
    isFaculty,
    globalSearch,
    setGlobalSearch,
    toasts,
    dismissToast,
    pushToast,
    testSupabaseConnection,
    profiles,
    events,
    registrations,
    bookmarks,
    notices,
    lostFoundReports,
    lostFoundMessages,
    marketplaceListings,
    marketplaceInquiries,
    travelRequests,
    travelJoinRequests,
    connections,
    communities,
    notifications,
    clearAuthError,
    signIn,
    signUp,
    signInDemo,
    signOut,
    resetDemoWorkspace,
    requestPasswordReset,
    updatePassword,
    updateProfile,
    createEvent,
    updateEvent,
    deleteEvent,
    toggleEventBookmark,
    recordEventLinkClick,
    registerForEvent,
    cancelEventRegistration,
    updateRegistrationStatus,
    createNotice,
    deleteNotice,
    createLostFoundReport,
    markLostFoundRecovered,
    deleteLostFoundReport,
    sendLostFoundMessage,
    confirmLostItemFound,
    createMarketplaceListing,
    updateMarketplaceStatus,
    deleteMarketplaceListing,
    createMarketplaceInquiry,
    createTravelRequest,
    requestToJoinTravel,
    respondToTravelJoinRequest,
    cancelTravelRequest,
    deleteTravelRequest,
    flagTravelRequest,
    sendConnectionRequest,
    respondToConnection,
    createCommunity,
    toggleCommunityMembership,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
