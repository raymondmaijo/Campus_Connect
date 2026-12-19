export type UserRole = 'student' | 'organizer' | 'admin';

export type GenderOption = 'female' | 'male' | 'non_binary' | 'prefer_not_to_say';

export type TravelGenderPreference = 'any' | 'female_only' | 'male_only';

export type OrganizerType =
  | 'faculty_coordinator'
  | 'student_club'
  | 'department_association'
  | 'campus_cell';

export type TechnicalDomain =
  | 'Artificial Intelligence and Machine Learning'
  | 'Data Science'
  | 'Web Development'
  | 'App Development'
  | 'Cybersecurity'
  | 'Blockchain'
  | 'Robotics'
  | 'Internet of Things'
  | 'Competitive Programming'
  | 'Entrepreneurship'
  | 'Design and UI/UX'
  | 'General Technical Events'
  | 'Cultural & Arts'
  | 'Sports & Athletics'
  | 'Social & Volunteering (NSS / NCC)'
  | 'Career & Placements'
  | 'Academic & Research'
  | (string & {});

export type EventCategory =
  | 'Workshops'
  | 'Hackathons'
  | 'Competitions'
  | 'Technical Talks'
  | 'Seminars'
  | 'Club Activities'
  | 'Cultural Events'
  | 'Placement and Career Opportunities';

export type NoticeCategory = 'official' | 'department' | 'club' | 'urgent';

export type LostFoundCategory =
  | 'Electronics'
  | 'Academic Items'
  | 'ID Cards'
  | 'Books'
  | 'Accessories'
  | 'Clothing'
  | 'Other';

export type MarketplaceCategory =
  | 'Textbooks'
  | 'Calculators'
  | 'Lab Coats'
  | 'Electronics'
  | 'Stationery'
  | 'Accessories'
  | 'Engineering Equipment'
  | 'Event Tickets'
  | 'Other';

export interface StudentProject {
  id: string;
  title: string;
  summary: string;
  techStack: string[];
  link?: string;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  organizerApproved: boolean;
  collegeVerified: boolean;
  onboardingCompleted: boolean;
  department: string;
  semester: number;
  gender?: GenderOption;
  phoneNumber?: string;
  avatarUrl?: string;
  bio: string;
  technicalDomains: TechnicalDomain[];
  interests: string[];
  skills: string[];
  expertise: string[];
  projects: StudentProject[];
  organizerType?: OrganizerType;
  designation?: string;
  facultyAdvisorEmail?: string;
  officialContactEmail?: string;
  officeLocation?: string;
  typicalEventFormats?: string[];
  targetAudience?: string[];
  websiteUrl?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface CampusEvent {
  id: string;
  organizerId: string;
  organizerName: string;
  organizerAvatarUrl?: string;
  organizerType?: OrganizerType;
  organizerOfficeLocation?: string;
  organizerOfficialEmail?: string;
  organizerWebsiteUrl?: string;
  title: string;
  description: string;
  eventType: EventCategory;
  domains: TechnicalDomain[];
  venue: string;
  startAt: string;
  endAt: string;
  registrationDeadline: string;
  bannerUrl?: string;
  targetDepartments: string[];
  targetSemesters: number[];
  eligibility: string;
  externalRegistrationUrl?: string;
  contactPhone?: string;
  maxCapacity?: number;
  registrationLinkClicks: number;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  createdAt: string;
  isDemo?: boolean;
}

export interface EventRecommendation {
  event: CampusEvent;
  score: number;
  isRecommended: boolean;
  reasons: string[];
  summaryReason: string;
}

export interface EventRegistration {
  id: string;
  eventId: string;
  studentId: string;
  studentName?: string;
  studentEmail?: string;
  studentDepartment?: string;
  studentSemester?: number;
  status: 'registered' | 'attended' | 'cancelled';
  notes?: string;
  registeredAt: string;
}

export interface EventBookmark {
  id: string;
  eventId: string;
  studentId: string;
  createdAt: string;
}

export interface CampusNotice {
  id: string;
  authorId: string;
  authorName: string;
  authorRoleLabel: string;
  authorAvatarUrl?: string;
  authorOrganizerType?: OrganizerType;
  authorOfficeLocation?: string;
  title: string;
  content: string;
  category: NoticeCategory;
  isVerifiedOfficial: boolean;
  targetDepartments: string[];
  targetDomains: TechnicalDomain[];
  expiresAt?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface LostFoundReport {
  id: string;
  reporterId: string;
  reporterName: string;
  reportType: 'lost' | 'found';
  itemName: string;
  description: string;
  category: LostFoundCategory;
  location: string;
  incidentAt: string;
  imageUrl?: string;
  contactPhone?: string;
  contactChannel: string;
  status: 'active' | 'recovered' | 'expired';
  expiresAt: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface LostFoundMessage {
  id: string;
  reportId: string;
  senderId: string;
  senderName: string;
  message: string;
  createdAt: string;
}

export interface MarketplaceListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerDepartment: string;
  sellerSemester: number;
  title: string;
  description: string;
  category: MarketplaceCategory;
  condition: 'New' | 'Like New' | 'Good' | 'Fair';
  listingType: 'sell' | 'free';
  price: number;
  imageUrls: string[];
  contactPhone?: string;
  status: 'available' | 'reserved' | 'sold';
  organizerRulesAcknowledged?: boolean;
  createdAt: string;
  isDemo?: boolean;
}

export interface MarketplaceInquiry {
  id: string;
  listingId: string;
  buyerId: string;
  buyerName: string;
  inquiryType: 'buy' | 'claim';
  message: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface TravelRequest {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorDepartment: string;
  creatorContactMasked: string;
  creatorContactUnlocked: string;
  contactPhone?: string;
  startingLocation: string;
  destination: string;
  travelDate: string;
  approximateTime: string;
  transportPreference: string;
  availableSeats: number;
  genderPreference: TravelGenderPreference;
  companionRequirements?: string;
  notes: string;
  status: 'open' | 'full' | 'completed' | 'cancelled' | 'expired';
  flaggedCount: number;
  createdAt: string;
  isDemo?: boolean;
}

export interface TravelJoinRequest {
  id: string;
  travelRequestId: string;
  requesterId: string;
  requesterName: string;
  requesterDepartment: string;
  requesterContactMasked: string;
  requesterContactUnlocked: string;
  seatsRequested: number;
  message: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface Connection {
  id: string;
  requesterId: string;
  recipientId: string;
  status: 'pending' | 'accepted' | 'rejected';
  message: string;
  createdAt: string;
}

export interface InterestCommunity {
  id: string;
  creatorId: string;
  name: string;
  domain: TechnicalDomain;
  description: string;
  memberIds: string[];
  createdAt: string;
  isDemo?: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'event' | 'notice' | 'lost_found' | 'travel' | 'marketplace' | 'community' | 'system';
  linkPath: string;
  isRead: boolean;
  createdAt: string;
}
