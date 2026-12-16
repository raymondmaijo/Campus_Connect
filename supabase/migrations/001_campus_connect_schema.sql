-- ============================================================================
-- Campus Connect — Normalized PostgreSQL & Supabase Migration
-- Core Tagline: One Campus. Everything Connected.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: Automatic updated_at timestamp trigger
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'student' check (role in ('student', 'organizer', 'admin')),
  organizer_approved boolean not null default false,
  college_verified boolean not null default false,
  onboarding_completed boolean not null default false,
  department text not null default '',
  semester integer check (semester is null or (semester >= 1 and semester <= 8)),
  avatar_url text,
  bio text not null default '',
  technical_domains text[] not null default '{}',
  interests text[] not null default '{}',
  skills text[] not null default '{}',
  expertise text[] not null default '{}',
  projects jsonb not null default '[]'::jsonb,
  phone_private text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_department on public.profiles(department);
create index if not exists idx_profiles_domains on public.profiles using gin(technical_domains);
create index if not exists idx_profiles_skills on public.profiles using gin(skills);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Helper function to check approved organizer / admin privileges securely in RLS
create or replace function public.is_approved_organizer(user_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = user_uuid
      and (
        role = 'admin'
        or (role = 'organizer' and organizer_approved = true)
      )
  );
$$;

-- Auto-create profile stub on auth.users signup (defaults to student role)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, college_verified)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'student'), '@', 1)),
    'student',
    new.email_confirmed_at is not null
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. EVENTS & EVENT DOMAINS
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  event_type text not null check (
    event_type in (
      'Workshops',
      'Hackathons',
      'Competitions',
      'Technical Talks',
      'Seminars',
      'Club Activities',
      'Cultural Events',
      'Placement and Career Opportunities'
    )
  ),
  venue text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  registration_deadline timestamptz not null,
  banner_url text,
  target_departments text[] not null default '{}',
  target_semesters integer[] not null default '{}',
  eligibility text not null default 'Open to all engineering students',
  external_registration_url text,
  max_capacity integer check (max_capacity is null or max_capacity > 0),
  status text not null default 'published' check (status in ('draft', 'published', 'cancelled', 'completed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_event_dates check (end_at >= start_at)
);

create index if not exists idx_events_organizer on public.events(organizer_id);
create index if not exists idx_events_status_start on public.events(status, start_at);
create index if not exists idx_events_type on public.events(event_type);
create index if not exists idx_events_departments on public.events using gin(target_departments);

create trigger trg_events_updated_at
  before update on public.events
  for each row execute function public.handle_updated_at();

create table if not exists public.event_domains (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  domain text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (event_id, domain)
);

create index if not exists idx_event_domains_event on public.event_domains(event_id);
create index if not exists idx_event_domains_domain on public.event_domains(domain);

-- ----------------------------------------------------------------------------
-- 3. EVENT REGISTRATIONS & BOOKMARKS
-- ----------------------------------------------------------------------------
create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'registered' check (status in ('registered', 'attended', 'cancelled')),
  notes text not null default '',
  registered_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (event_id, student_id)
);

create index if not exists idx_event_registrations_event on public.event_registrations(event_id);
create index if not exists idx_event_registrations_student on public.event_registrations(student_id);

create trigger trg_event_registrations_updated_at
  before update on public.event_registrations
  for each row execute function public.handle_updated_at();

create table if not exists public.event_bookmarks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (event_id, student_id)
);

create index if not exists idx_event_bookmarks_student on public.event_bookmarks(student_id);

-- ----------------------------------------------------------------------------
-- 4. NOTICES
-- ----------------------------------------------------------------------------
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  content text not null,
  category text not null check (category in ('official', 'department', 'club', 'urgent')),
  is_verified_official boolean not null default false,
  target_departments text[] not null default '{}',
  target_domains text[] not null default '{}',
  is_pinned boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notices_category on public.notices(category, created_at desc);
create index if not exists idx_notices_departments on public.notices using gin(target_departments);

create trigger trg_notices_updated_at
  before update on public.notices
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 5. LOST AND FOUND REPORTS & IN-APP MESSAGES
-- ----------------------------------------------------------------------------
create table if not exists public.lost_found_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  report_type text not null check (report_type in ('lost', 'found')),
  item_name text not null,
  description text not null,
  category text not null check (
    category in ('Electronics', 'Academic Items', 'ID Cards', 'Books', 'Accessories', 'Clothing', 'Other')
  ),
  location text not null,
  incident_at timestamptz not null,
  image_url text,
  contact_channel text not null default 'In-App Protected Relay',
  status text not null default 'active' check (status in ('active', 'recovered', 'expired')),
  expires_at timestamptz not null default (timezone('utc', now()) + interval '30 days'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lost_found_status_type on public.lost_found_reports(status, report_type);
create index if not exists idx_lost_found_category on public.lost_found_reports(category);

create trigger trg_lost_found_updated_at
  before update on public.lost_found_reports
  for each row execute function public.handle_updated_at();

create table if not exists public.lost_found_messages (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.lost_found_reports(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lost_found_messages_report on public.lost_found_messages(report_id, created_at);

-- ----------------------------------------------------------------------------
-- 6. MARKETPLACE LISTINGS & INQUIRIES
-- ----------------------------------------------------------------------------
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null,
  category text not null check (
    category in (
      'Textbooks',
      'Calculators',
      'Lab Coats',
      'Electronics',
      'Stationery',
      'Accessories',
      'Engineering Equipment',
      'Event Tickets',
      'Other'
    )
  ),
  condition text not null check (condition in ('New', 'Like New', 'Good', 'Fair')),
  listing_type text not null check (listing_type in ('sell', 'exchange', 'free')),
  price numeric(10, 2) not null default 0 check (price >= 0),
  exchange_for text,
  image_urls text[] not null default '{}',
  status text not null default 'available' check (status in ('available', 'reserved', 'sold')),
  organizer_rules_acknowledged boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_marketplace_category_status on public.marketplace_listings(category, status);
create index if not exists idx_marketplace_created on public.marketplace_listings(created_at desc);

create trigger trg_marketplace_updated_at
  before update on public.marketplace_listings
  for each row execute function public.handle_updated_at();

create table if not exists public.marketplace_inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  inquiry_type text not null check (inquiry_type in ('buy', 'exchange', 'claim')),
  message text not null,
  offered_item text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_marketplace_inquiries_listing on public.marketplace_inquiries(listing_id);

-- ----------------------------------------------------------------------------
-- 7. TRAVEL REQUESTS & JOIN REQUESTS
-- ----------------------------------------------------------------------------
create table if not exists public.travel_requests (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  starting_location text not null,
  destination text not null,
  travel_date date not null,
  approximate_time text not null,
  transport_preference text not null,
  available_seats integer not null default 1 check (available_seats >= 0 and available_seats <= 10),
  notes text not null default '',
  status text not null default 'open' check (status in ('open', 'full', 'completed', 'cancelled', 'expired')),
  flagged_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_travel_requests_date_dest on public.travel_requests(travel_date, destination);
create index if not exists idx_travel_requests_status on public.travel_requests(status);

create trigger trg_travel_requests_updated_at
  before update on public.travel_requests
  for each row execute function public.handle_updated_at();

create table if not exists public.travel_join_requests (
  id uuid primary key default gen_random_uuid(),
  travel_request_id uuid not null references public.travel_requests(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  seats_requested integer not null default 1 check (seats_requested >= 1 and seats_requested <= 4),
  message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (travel_request_id, requester_id)
);

create index if not exists idx_travel_join_requests_trip on public.travel_join_requests(travel_request_id);
create index if not exists idx_travel_join_requests_user on public.travel_join_requests(requester_id);

create trigger trg_travel_join_requests_updated_at
  before update on public.travel_join_requests
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 8. CONNECTIONS & INTEREST COMMUNITIES
-- ----------------------------------------------------------------------------
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  message text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_no_self_connection check (requester_id <> recipient_id),
  unique (requester_id, recipient_id)
);

create index if not exists idx_connections_requester on public.connections(requester_id, status);
create index if not exists idx_connections_recipient on public.connections(recipient_id, status);

create trigger trg_connections_updated_at
  before update on public.connections
  for each row execute function public.handle_updated_at();

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  name text not null unique,
  domain text not null,
  description text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default timezone('utc', now()),
  unique (community_id, member_id)
);

-- ----------------------------------------------------------------------------
-- 9. NOTIFICATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null check (category in ('event', 'notice', 'lost_found', 'travel', 'marketplace', 'community', 'system')),
  link_path text not null default '/dashboard',
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_user_read on public.notifications(user_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_domains enable row level security;
alter table public.event_registrations enable row level security;
alter table public.event_bookmarks enable row level security;
alter table public.notices enable row level security;
alter table public.lost_found_reports enable row level security;
alter table public.lost_found_messages enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.marketplace_inquiries enable row level security;
alter table public.travel_requests enable row level security;
alter table public.travel_join_requests enable row level security;
alter table public.connections enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.notifications enable row level security;

-- Profiles: authenticated campus members can view campus profiles (sensitive phone_private protected via app/view)
create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Users can update own profile without self-promoting role"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
    and organizer_approved = (select organizer_approved from public.profiles where id = auth.uid())
  );

-- Events: anyone authenticated (or public landing preview for published events) can read published; organizers manage own or admin manages all
create policy "Published events are readable"
  on public.events for select
  using (status = 'published' or organizer_id = auth.uid() or public.is_approved_organizer(auth.uid()));

create policy "Approved organizers can create events"
  on public.events for insert
  to authenticated
  with check (organizer_id = auth.uid() and public.is_approved_organizer(auth.uid()));

create policy "Organizers can update their own events"
  on public.events for update
  to authenticated
  using (organizer_id = auth.uid() and public.is_approved_organizer(auth.uid()))
  with check (organizer_id = auth.uid() and public.is_approved_organizer(auth.uid()));

create policy "Organizers can delete their own events"
  on public.events for delete
  to authenticated
  using (organizer_id = auth.uid() and public.is_approved_organizer(auth.uid()));

-- Event Domains
create policy "Event domains readable with event"
  on public.event_domains for select
  using (true);

create policy "Organizers manage domains on own events"
  on public.event_domains for all
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())
    )
  );

-- Event Registrations
create policy "Students read own registrations; organizers read their event registrations"
  on public.event_registrations for select
  to authenticated
  using (
    student_id = auth.uid()
    or exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid())
  );

create policy "Students can register themselves"
  on public.event_registrations for insert
  to authenticated
  with check (student_id = auth.uid());

create policy "Students or event organizers can update registrations"
  on public.event_registrations for update
  to authenticated
  using (
    student_id = auth.uid()
    or exists (select 1 from public.events e where e.id = event_id and e.organizer_id = auth.uid())
  );

-- Event Bookmarks
create policy "Students manage own bookmarks"
  on public.event_bookmarks for all
  to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- Notices: only approved organizers can publish verified official/department/urgent notices
create policy "Notices readable by authenticated campus users"
  on public.notices for select
  to authenticated
  using (true);

create policy "Approved organizers can create notices"
  on public.notices for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and public.is_approved_organizer(auth.uid())
  );

create policy "Notice authors can update or delete own notices"
  on public.notices for update
  to authenticated
  using (author_id = auth.uid() and public.is_approved_organizer(auth.uid()));

create policy "Notice authors can delete own notices"
  on public.notices for delete
  to authenticated
  using (author_id = auth.uid() and public.is_approved_organizer(auth.uid()));

-- Lost & Found
create policy "Lost and found reports readable by authenticated users"
  on public.lost_found_reports for select
  to authenticated
  using (true);

create policy "Students create own lost and found reports"
  on public.lost_found_reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "Reporters update own lost and found reports"
  on public.lost_found_reports for update
  to authenticated
  using (reporter_id = auth.uid());

create policy "Reporters delete own lost and found reports"
  on public.lost_found_reports for delete
  to authenticated
  using (reporter_id = auth.uid());

create policy "Participants read lost and found messages"
  on public.lost_found_messages for select
  to authenticated
  using (
    sender_id = auth.uid()
    or exists (select 1 from public.lost_found_reports r where r.id = report_id and r.reporter_id = auth.uid())
  );

create policy "Authenticated users send lost and found messages"
  on public.lost_found_messages for insert
  to authenticated
  with check (sender_id = auth.uid());

-- Marketplace
create policy "Marketplace listings readable by authenticated users"
  on public.marketplace_listings for select
  to authenticated
  using (true);

create policy "Users create own marketplace listings"
  on public.marketplace_listings for insert
  to authenticated
  with check (seller_id = auth.uid());

create policy "Sellers update own marketplace listings"
  on public.marketplace_listings for update
  to authenticated
  using (seller_id = auth.uid());

create policy "Sellers delete own marketplace listings"
  on public.marketplace_listings for delete
  to authenticated
  using (seller_id = auth.uid());

create policy "Buyers and sellers read marketplace inquiries"
  on public.marketplace_inquiries for select
  to authenticated
  using (
    buyer_id = auth.uid()
    or exists (select 1 from public.marketplace_listings l where l.id = listing_id and l.seller_id = auth.uid())
  );

create policy "Authenticated buyers create marketplace inquiries"
  on public.marketplace_inquiries for insert
  to authenticated
  with check (buyer_id = auth.uid());

create policy "Sellers update inquiry status"
  on public.marketplace_inquiries for update
  to authenticated
  using (
    exists (select 1 from public.marketplace_listings l where l.id = listing_id and l.seller_id = auth.uid())
  );

-- Travel Requests & Join Requests
create policy "Travel requests readable by authenticated users"
  on public.travel_requests for select
  to authenticated
  using (true);

create policy "Users create own travel requests"
  on public.travel_requests for insert
  to authenticated
  with check (creator_id = auth.uid());

create policy "Creators update own travel requests"
  on public.travel_requests for update
  to authenticated
  using (creator_id = auth.uid());

create policy "Creators delete own travel requests"
  on public.travel_requests for delete
  to authenticated
  using (creator_id = auth.uid());

create policy "Travel participants view join requests"
  on public.travel_join_requests for select
  to authenticated
  using (
    requester_id = auth.uid()
    or exists (select 1 from public.travel_requests t where t.id = travel_request_id and t.creator_id = auth.uid())
  );

create policy "Students send travel join requests"
  on public.travel_join_requests for insert
  to authenticated
  with check (requester_id = auth.uid());

create policy "Trip creators update join request decisions"
  on public.travel_join_requests for update
  to authenticated
  using (
    requester_id = auth.uid()
    or exists (select 1 from public.travel_requests t where t.id = travel_request_id and t.creator_id = auth.uid())
  );

-- Connections & Communities
create policy "Users view own connections"
  on public.connections for select
  to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid());

create policy "Users send connection requests"
  on public.connections for insert
  to authenticated
  with check (requester_id = auth.uid());

create policy "Connection recipients or requesters update connections"
  on public.connections for update
  to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid());

create policy "Communities readable by authenticated users"
  on public.communities for select
  to authenticated
  using (true);

create policy "Authenticated users create communities"
  on public.communities for insert
  to authenticated
  with check (creator_id = auth.uid());

create policy "Community memberships readable by authenticated users"
  on public.community_members for select
  to authenticated
  using (true);

create policy "Users manage own community memberships"
  on public.community_members for all
  to authenticated
  using (member_id = auth.uid())
  with check (member_id = auth.uid());

-- Notifications
create policy "Users view own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

create policy "Users update own notifications"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid());

create policy "System/authenticated insert notifications for target users"
  on public.notifications for insert
  to authenticated
  with check (auth.uid() is not null);

-- ----------------------------------------------------------------------------
-- 11. STORAGE BUCKET FOR CAMPUS MEDIA (Event Banners, Lost & Found, Marketplace, Avatars)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('campus-media', 'campus-media', true)
on conflict (id) do nothing;

create policy "Public read access to campus media"
  on storage.objects for select
  using (bucket_id = 'campus-media');

create policy "Authenticated users upload campus media to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'campus-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Authenticated users delete own campus media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'campus-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ----------------------------------------------------------------------------
-- 12. REALTIME PUBLICATIONS
-- ----------------------------------------------------------------------------
alter publication supabase_realtime add table public.events;
alter publication supabase_realtime add table public.notices;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.travel_join_requests;
alter publication supabase_realtime add table public.connections;
