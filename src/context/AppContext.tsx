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
  InterestCommunity,
  LostFoundMessage,
  LostFoundReport,
  MarketplaceInquiry,
  MarketplaceListing,
  Profile,
  TechnicalDomain,
  TravelJoinRequest,
  TravelRequest,
} from '../types/campus';

const DEMO_STORAGE_KEY = 'campus_connect_demo_state_v1';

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
        return parsed;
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
  currentUser: Profile | null;
  isOrganizer: boolean;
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
  signIn: (email: string, password: string) => Promise<ActionResult>;
  signUp: (payload: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<ActionResult<{ needsEmailVerification: boolean }>>;
  signInDemo: (preset: 'student' | 'organizer' | 'new-student') => void;
  signOut: () => Promise<void>;
  resetDemoWorkspace: () => void;

  // Profile & Onboarding
  updateProfile: (updates: Partial<Profile>) => Promise<ActionResult>;

  // Events & Notices
  createEvent: (
    payload: Omit<CampusEvent, 'id' | 'organizerId' | 'organizerName' | 'registrationCount' | 'createdAt'>
  ) => Promise<ActionResult<CampusEvent>>;
  updateEvent: (eventId: string, updates: Partial<CampusEvent>) => Promise<ActionResult>;
  deleteEvent: (eventId: string) => Promise<ActionResult>;
  toggleEventBookmark: (eventId: string) => Promise<ActionResult>;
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
  sendLostFoundMessage: (reportId: string, message: string) => Promise<ActionResult>;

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
  createMarketplaceInquiry: (payload: {
    listingId: string;
    inquiryType: MarketplaceInquiry['inquiryType'];
    message: string;
    offeredItem?: string;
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
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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

  // Persist Demo Mode state safely to localStorage
  useEffect(() => {
    if (mode === 'demo') {
      try {
        localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoState));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [demoState, mode]);

  // Load Supabase data when configured and authenticated
  const refreshSupabaseData = useCallback(
    async (userId: string | null) => {
      if (!supabase || mode !== 'supabase') return;
      setLoading(true);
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
          supabase.from('notices').select('*').order('is_pinned', { ascending: false }).order('created_at', { ascending: false }),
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

        const mappedProfiles: Profile[] = (profRes.data ?? []).map((p: Record<string, unknown>) => ({
          id: String(p.id),
          email: String(p.email ?? ''),
          fullName: String(p.full_name ?? ''),
          role: (p.role as Profile['role']) ?? 'student',
          organizerApproved: Boolean(p.organizer_approved),
          collegeVerified: Boolean(p.college_verified),
          onboardingCompleted: Boolean(p.onboarding_completed),
          department: String(p.department ?? ''),
          semester: Number(p.semester ?? 1),
          avatarUrl: p.avatar_url ? String(p.avatar_url) : undefined,
          bio: String(p.bio ?? ''),
          technicalDomains: (p.technical_domains as TechnicalDomain[]) ?? [],
          interests: (p.interests as string[]) ?? [],
          skills: (p.skills as string[]) ?? [],
          expertise: (p.expertise as string[]) ?? [],
          projects: Array.isArray(p.projects) ? (p.projects as Profile['projects']) : [],
          createdAt: String(p.created_at ?? new Date().toISOString()),
          isDemo: false,
        }));

        const profileMap = new Map(mappedProfiles.map((p) => [p.id, p]));
        setSbProfiles(mappedProfiles);
        setSbCurrentUser(userId ? profileMap.get(userId) ?? null : null);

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

        setSbEvents(
          (evtRes.data ?? []).map((e: Record<string, unknown>) => {
            const org = profileMap.get(String(e.organizer_id));
            return {
              id: String(e.id),
              organizerId: String(e.organizer_id),
              organizerName: org?.fullName ?? 'Campus Organizer',
              title: String(e.title ?? ''),
              description: String(e.description ?? ''),
              eventType: e.event_type as CampusEvent['eventType'],
              domains: domainsByEvent.get(String(e.id)) ?? [],
              venue: String(e.venue ?? ''),
              startAt: String(e.start_at),
              endAt: String(e.end_at),
              registrationDeadline: String(e.registration_deadline),
              bannerUrl: e.banner_url ? String(e.banner_url) : undefined,
              targetDepartments: (e.target_departments as string[]) ?? [],
              targetSemesters: (e.target_semesters as number[]) ?? [],
              eligibility: String(e.eligibility ?? ''),
              externalRegistrationUrl: e.external_registration_url
                ? String(e.external_registration_url)
                : undefined,
              maxCapacity: e.max_capacity ? Number(e.max_capacity) : undefined,
              registrationCount: regCountByEvent.get(String(e.id)) ?? 0,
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
              title: String(n.title ?? ''),
              content: String(n.content ?? ''),
              category: (n.category as CampusNotice['category']) ?? 'official',
              isVerifiedOfficial: Boolean(n.is_verified_official),
              targetDepartments: (n.target_departments as string[]) ?? [],
              targetDomains: (n.target_domains as TechnicalDomain[]) ?? [],
              isPinned: Boolean(n.is_pinned),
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
              listingType: (m.listing_type as MarketplaceListing['listingType']) ?? 'sell',
              price: Number(m.price ?? 0),
              exchangeFor: m.exchange_for ? String(m.exchange_for) : undefined,
              imageUrls: (m.image_urls as string[]) ?? [],
              status: (m.status as MarketplaceListing['status']) ?? 'available',
              organizerRulesAcknowledged: Boolean(m.organizer_rules_acknowledged),
              createdAt: String(m.created_at),
              isDemo: false,
            };
          })
        );

        setSbMarketplaceInq(
          (mktInqRes.data ?? []).map((i: Record<string, unknown>) => ({
            id: String(i.id),
            listingId: String(i.listing_id),
            buyerId: String(i.buyer_id),
            buyerName: profileMap.get(String(i.buyer_id))?.fullName ?? 'Student',
            inquiryType: (i.inquiry_type as MarketplaceInquiry['inquiryType']) ?? 'buy',
            message: String(i.message ?? ''),
            offeredItem: i.offered_item ? String(i.offered_item) : undefined,
            status: (i.status as MarketplaceInquiry['status']) ?? 'pending',
            createdAt: String(i.created_at),
          }))
        );

        setSbTravel(
          (trvRes.data ?? []).map((t: Record<string, unknown>) => {
            const creator = profileMap.get(String(t.creator_id));
            return {
              id: String(t.id),
              creatorId: String(t.creator_id),
              creatorName: creator?.fullName ?? 'Student',
              creatorDepartment: creator?.department ?? '',
              creatorContactMasked: 'Accepted buddies only',
              creatorContactUnlocked: creator?.email ?? 'In-app contact unlocked',
              startingLocation: String(t.starting_location ?? ''),
              destination: String(t.destination ?? ''),
              travelDate: String(t.travel_date ?? ''),
              approximateTime: String(t.approximate_time ?? ''),
              transportPreference: String(t.transport_preference ?? ''),
              availableSeats: Number(t.available_seats ?? 1),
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
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to load data from Supabase.');
      } finally {
        setLoading(false);
      }
    },
    [mode]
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

      const { data: sessionData } = await client.auth.getSession();
      if (!active) return;
      await refreshSupabaseData(sessionData.session?.user?.id ?? null);

      const { data: authSub } = client.auth.onAuthStateChange((_event, session) => {
        refreshSupabaseData(session?.user?.id ?? null);
      });
      authUnsubscribe = () => authSub.subscription.unsubscribe();

      const channel = client
        .channel('campus-connect-realtime')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => {
          client.auth.getSession().then(({ data }) => refreshSupabaseData(data.session?.user?.id ?? null));
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notices' }, () => {
          client.auth.getSession().then(({ data }) => refreshSupabaseData(data.session?.user?.id ?? null));
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
          client.auth.getSession().then(({ data }) => refreshSupabaseData(data.session?.user?.id ?? null));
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
      };
      if (res.ok && data.ok && data.connected) {
        return {
          ok: true,
          message: `Live Supabase connection verified (${data.publishedEventsAccessible ?? 0} accessible events).`,
        };
      }
      return {
        ok: false,
        message: data.message || 'Supabase credentials are missing or database schema is not initialized.',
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

  const profiles = mode === 'supabase' ? sbProfiles : demoState.profiles;
  const events = mode === 'supabase' ? sbEvents : demoState.events;
  const registrations = mode === 'supabase' ? sbRegistrations : demoState.registrations;
  const bookmarks = mode === 'supabase' ? sbBookmarks : demoState.bookmarks;
  const notices = mode === 'supabase' ? sbNotices : demoState.notices;
  const lostFoundReports = mode === 'supabase' ? sbLostFound : demoState.lostFoundReports;
  const lostFoundMessages = mode === 'supabase' ? sbLostFoundMsgs : demoState.lostFoundMessages;
  const marketplaceListings = mode === 'supabase' ? sbMarketplace : demoState.marketplaceListings;
  const marketplaceInquiries =
    mode === 'supabase' ? sbMarketplaceInq : demoState.marketplaceInquiries;
  const travelRequests = mode === 'supabase' ? sbTravel : demoState.travelRequests;
  const travelJoinRequests = mode === 'supabase' ? sbTravelJoins : demoState.travelJoinRequests;
  const connections = mode === 'supabase' ? sbConnections : demoState.connections;
  const communities = mode === 'supabase' ? sbCommunities : demoState.communities;
  const notifications = useMemo(() => {
    const raw = mode === 'supabase' ? sbNotifications : demoState.notifications;
    return currentUser ? raw.filter((n) => n.userId === currentUser.id) : [];
  }, [mode, sbNotifications, demoState.notifications, currentUser]);

  // --------------------------------------------------------------------------
  // AUTH ACTIONS
  // --------------------------------------------------------------------------
  const signIn = async (email: string, password: string): Promise<ActionResult> => {
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      pushToast('Signed in via Supabase Auth.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const match = demoState.profiles.find(
      (p) => p.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!match) {
      return {
        ok: false,
        error: 'No demo profile found with that email. Use a quick Demo Sign-In option or register a new demo student.',
        persistedTo: 'demo-local',
      };
    }
    setDemoState((prev) => ({ ...prev, currentUserId: match.id }));
    pushToast(`Signed in as ${match.fullName} (Demo Mode).`, 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const signUp = async ({
    email,
    password,
    fullName,
  }: {
    email: string;
    password: string;
    fullName: string;
  }): Promise<ActionResult<{ needsEmailVerification: boolean }>> => {
    const normalizedEmail = email.trim().toLowerCase();
    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      const needsEmailVerification = !data.session;
      return {
        ok: true,
        data: { needsEmailVerification },
        persistedTo: 'supabase',
      };
    }

    if (demoState.profiles.some((p) => p.email.toLowerCase() === normalizedEmail)) {
      return {
        ok: false,
        error: 'An account with this college email already exists in Demo Mode.',
        persistedTo: 'demo-local',
      };
    }

    const newProfile: Profile = {
      id: `demo-student-${crypto.randomUUID().slice(0, 8)}`,
      email: normalizedEmail,
      fullName: fullName.trim(),
      role: 'student',
      organizerApproved: false,
      collegeVerified: true,
      onboardingCompleted: false,
      department: '',
      semester: 1,
      bio: '',
      technicalDomains: [],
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
          body: 'Complete your department and technical domain preferences to unlock personalized event matching.',
          category: 'system',
          linkPath: '/onboarding',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.notifications,
      ],
    }));

    pushToast('Demo student account created locally.', 'info');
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
      pushToast('Signed in as Dr. Karthik Menon (Approved Organizer Demo).', 'info');
      return;
    }
    const freshId = 'demo-student-new';
    setDemoState((prev) => {
      const exists = prev.profiles.some((p) => p.id === freshId);
      const freshProfile: Profile = {
        id: freshId,
        email: 'kavya.s@mec.ac.in',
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

  // --------------------------------------------------------------------------
  // PROFILE
  // --------------------------------------------------------------------------
  const updateProfile = async (updates: Partial<Profile>): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: updates.fullName ?? currentUser.fullName,
          department: updates.department ?? currentUser.department,
          semester: updates.semester ?? currentUser.semester,
          avatar_url: updates.avatarUrl ?? currentUser.avatarUrl ?? null,
          bio: updates.bio ?? currentUser.bio,
          technical_domains: updates.technicalDomains ?? currentUser.technicalDomains,
          interests: updates.interests ?? currentUser.interests,
          skills: updates.skills ?? currentUser.skills,
          expertise: updates.expertise ?? currentUser.expertise,
          projects: updates.projects ?? currentUser.projects,
          onboarding_completed: updates.onboardingCompleted ?? currentUser.onboardingCompleted,
        })
        .eq('id', currentUser.id);

      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      await refreshSupabaseData(currentUser.id);
      pushToast('Profile saved to Supabase.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === currentUser.id ? { ...p, ...updates } : p
      ),
    }));
    pushToast('Profile updated locally (Demo Mode).', 'success');
    return { ok: true, persistedTo: 'demo-local' };
  };

  // --------------------------------------------------------------------------
  // EVENTS & NOTICES
  // --------------------------------------------------------------------------
  const createEvent = async (
    payload: Omit<CampusEvent, 'id' | 'organizerId' | 'organizerName' | 'registrationCount' | 'createdAt'>
  ): Promise<ActionResult<CampusEvent>> => {
    if (!currentUser || !isOrganizer) {
      return {
        ok: false,
        error: 'Only approved organizers or administrators can create campus events.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    if (mode === 'supabase' && supabase) {
      const { data, error } = await supabase
        .from('events')
        .insert({
          organizer_id: currentUser.id,
          title: payload.title,
          description: payload.description,
          event_type: payload.eventType,
          venue: payload.venue,
          start_at: payload.startAt,
          end_at: payload.endAt,
          registration_deadline: payload.registrationDeadline,
          banner_url: payload.bannerUrl ?? null,
          target_departments: payload.targetDepartments,
          target_semesters: payload.targetSemesters,
          eligibility: payload.eligibility,
          external_registration_url: payload.externalRegistrationUrl ?? null,
          max_capacity: payload.maxCapacity ?? null,
          status: payload.status,
        })
        .select()
        .single();

      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Failed to create event.', persistedTo: 'supabase' };
      }

      if (payload.domains.length > 0) {
        await supabase.from('event_domains').insert(
          payload.domains.map((domain) => ({ event_id: data.id, domain }))
        );
      }

      await refreshSupabaseData(currentUser.id);
      pushToast('Event published to Supabase.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          ...payload,
          id: String(data.id),
          organizerId: currentUser.id,
          organizerName: currentUser.fullName,
          registrationCount: 0,
          createdAt: String(data.created_at),
        },
      };
    }

    const created: CampusEvent = {
      ...payload,
      id: `evt-${crypto.randomUUID().slice(0, 8)}`,
      organizerId: currentUser.id,
      organizerName: currentUser.fullName,
      registrationCount: 0,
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

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('events')
        .update({
          title: updates.title,
          description: updates.description,
          event_type: updates.eventType,
          venue: updates.venue,
          start_at: updates.startAt,
          end_at: updates.endAt,
          registration_deadline: updates.registrationDeadline,
          banner_url: updates.bannerUrl,
          target_departments: updates.targetDepartments,
          target_semesters: updates.targetSemesters,
          eligibility: updates.eligibility,
          external_registration_url: updates.externalRegistrationUrl,
          max_capacity: updates.maxCapacity,
          status: updates.status,
        })
        .eq('id', eventId);

      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
      if (updates.domains) {
        await supabase.from('event_domains').delete().eq('event_id', eventId);
        if (updates.domains.length > 0) {
          await supabase
            .from('event_domains')
            .insert(updates.domains.map((domain) => ({ event_id: eventId, domain })));
        }
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Event updated in Supabase.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    setDemoState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? { ...e, ...updates } : e)),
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
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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

    const existing = bookmarks.find(
      (b) => b.eventId === eventId && b.studentId === currentUser.id
    );

    if (mode === 'supabase' && supabase) {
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
    pushToast(existing ? 'Removed bookmark (Demo Mode).' : 'Event bookmarked (Demo Mode).', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const registerForEvent = async (eventId: string, notes = ''): Promise<ActionResult> => {
    if (!currentUser) {
      return {
        ok: false,
        error: 'Sign in to register for events.',
        persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local',
      };
    }

    if (mode === 'supabase' && supabase) {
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
      await refreshSupabaseData(currentUser.id);
      pushToast('Registration confirmed in Supabase.', 'success');
      return { ok: true, persistedTo: 'supabase' };
    }

    const existing = demoState.registrations.find(
      (r) => r.eventId === eventId && r.studentId === currentUser.id
    );
    const targetEvent = demoState.events.find((e) => e.id === eventId);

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
      events:
        existing && existing.status !== 'cancelled'
          ? prev.events
          : prev.events.map((e) =>
              e.id === eventId ? { ...e, registrationCount: e.registrationCount + 1 } : e
            ),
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

    if (mode === 'supabase' && supabase) {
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
      events: prev.events.map((e) =>
        e.id === eventId
          ? { ...e, registrationCount: Math.max(0, e.registrationCount - 1) }
          : e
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
          is_pinned: payload.isPinned,
          expires_at: payload.expiresAt ?? null,
        })
        .select()
        .single();
      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Failed to publish notice.', persistedTo: 'supabase' };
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
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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
          contact_channel: payload.contactChannel,
          expires_at: expiresAt,
        })
        .select()
        .single();
      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Failed to post report.', persistedTo: 'supabase' };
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
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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

  const sendLostFoundMessage = async (reportId: string, message: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('lost_found_messages').insert({
        report_id: reportId,
        sender_id: currentUser.id,
        message: message.trim(),
      });
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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
          exchange_for: payload.exchangeFor ?? null,
          image_urls: payload.imageUrls,
          organizer_rules_acknowledged: Boolean(payload.organizerRulesAcknowledged),
        })
        .select()
        .single();
      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Failed to publish listing.', persistedTo: 'supabase' };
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
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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

  const createMarketplaceInquiry = async (payload: {
    listingId: string;
    inquiryType: MarketplaceInquiry['inquiryType'];
    message: string;
    offeredItem?: string;
  }): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('marketplace_inquiries').insert({
        listing_id: payload.listingId,
        buyer_id: currentUser.id,
        inquiry_type: payload.inquiryType,
        message: payload.message,
        offered_item: payload.offeredItem ?? null,
      });
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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
      offeredItem: payload.offeredItem,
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
          notes: payload.notes,
        })
        .select()
        .single();
      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Failed to publish travel request.', persistedTo: 'supabase' };
      }
      await refreshSupabaseData(currentUser.id);
      pushToast('Travel request published to Supabase.', 'success');
      return {
        ok: true,
        persistedTo: 'supabase',
        data: {
          ...payload,
          id: String(data.id),
          creatorId: currentUser.id,
          creatorName: currentUser.fullName,
          creatorDepartment: currentUser.department,
          creatorContactMasked: 'Accepted buddies only',
          creatorContactUnlocked: currentUser.email,
          status: 'open',
          flaggedCount: 0,
          createdAt: String(data.created_at),
        },
      };
    }

    const created: TravelRequest = {
      ...payload,
      id: `trv-${crypto.randomUUID().slice(0, 8)}`,
      creatorId: currentUser.id,
      creatorName: currentUser.fullName,
      creatorDepartment: currentUser.department || 'Engineering',
      creatorContactMasked: 'Accepted buddies only',
      creatorContactUnlocked: `${currentUser.email} (Unlocked for accepted companions)`,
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

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase.from('travel_join_requests').upsert(
        {
          travel_request_id: travelRequestId,
          requester_id: currentUser.id,
          seats_requested: seatsRequested,
          message,
          status: 'pending',
        },
        { onConflict: 'travel_request_id,requester_id' }
      );
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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
      const { error } = await supabase
        .from('travel_join_requests')
        .update({ status: decision })
        .eq('id', joinRequestId);
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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

  const flagTravelRequest = async (travelRequestId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: 'Sign in required.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };
    const target = travelRequests.find((t) => t.id === travelRequestId);
    if (!target) return { ok: false, error: 'Trip not found.', persistedTo: mode === 'supabase' ? 'supabase' : 'demo-local' };

    if (mode === 'supabase' && supabase) {
      const { error } = await supabase
        .from('travel_requests')
        .update({ flagged_count: target.flaggedCount + 1 })
        .eq('id', travelRequestId);
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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
      const { error } = await supabase.from('connections').insert({
        requester_id: currentUser.id,
        recipient_id: recipientId,
        message,
      });
      if (error) return { ok: false, error: error.message, persistedTo: 'supabase' };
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
        await supabase
          .from('community_members')
          .delete()
          .eq('community_id', communityId)
          .eq('member_id', currentUser.id);
      } else {
        await supabase
          .from('community_members')
          .insert({ community_id: communityId, member_id: currentUser.id });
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
    if (mode === 'supabase' && supabase) {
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
    setDemoState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === currentUser.id ? { ...n, isRead: true } : n
      ),
    }));
    pushToast('All notifications marked as read.', 'info');
    return { ok: true, persistedTo: 'demo-local' };
  };

  const value: AppContextValue = {
    mode,
    missingEnvVars,
    loading,
    authError,
    currentUser,
    isOrganizer,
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
    signIn,
    signUp,
    signInDemo,
    signOut,
    resetDemoWorkspace,
    updateProfile,
    createEvent,
    updateEvent,
    deleteEvent,
    toggleEventBookmark,
    registerForEvent,
    cancelEventRegistration,
    updateRegistrationStatus,
    createNotice,
    deleteNotice,
    createLostFoundReport,
    markLostFoundRecovered,
    sendLostFoundMessage,
    createMarketplaceListing,
    updateMarketplaceStatus,
    createMarketplaceInquiry,
    createTravelRequest,
    requestToJoinTravel,
    respondToTravelJoinRequest,
    cancelTravelRequest,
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
