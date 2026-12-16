import {
  EventCategory,
  LostFoundCategory,
  MarketplaceCategory,
  NoticeCategory,
  TechnicalDomain,
} from '../types/campus';

export const COLLEGE_NAME = 'Govt. Model Engineering College (Campus Connect)';
export const COLLEGE_EMAIL_DOMAINS = ['.edu', '.ac.in', 'mec.ac.in', 'campusconnect.edu'];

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

export const ENGINEERING_DEPARTMENTS: string[] = [
  'Computer Science & Engineering',
  'Artificial Intelligence & Data Science',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical Engineering',
  'Robotics & Automation',
  'Civil Engineering',
  'Information Technology',
];

export const SEMESTERS: number[] = [1, 2, 3, 4, 5, 6, 7, 8];

export const NOTICE_CATEGORIES: { value: NoticeCategory; label: string }[] = [
  { value: 'official', label: 'Official College Announcement' },
  { value: 'department', label: 'Department Announcement' },
  { value: 'club', label: 'Club Announcement' },
  { value: 'urgent', label: 'Urgent Notice' },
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
