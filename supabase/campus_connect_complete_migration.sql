-- ============================================================================
-- Campus Connect — Production-Hardened, Complete & Idempotent Supabase Migration
-- Core Tagline: One Campus. Everything Connected.
--
-- Target: Supabase PostgreSQL (fresh or existing project)
-- Preserves all 16 public tables, constraints, indexes, Storage & Realtime,
-- while enforcing strict database-level security and Rajagiri domain rules:
--   - @rajagiri.edu.in     -> Student accounts (role = 'student')
--   - @rajagiritech.edu.in -> Faculty & Event Club Organizers (role = 'organizer')
--   - Admin elevation      -> Trusted server/SQL admin process only
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 0. PRIVATE INTERNAL SCHEMA (Inaccessible via PostgREST / anon / authenticated)
-- ----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

-- ----------------------------------------------------------------------------
-- 1. UTILITY & EMAIL / PRIVILEGE HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.is_valid_rajagiri_email(email_input text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select lower(trim(coalesce(email_input, '')))
    ~ '^[a-z0-9._%+\-]+@(rajagiri\.edu\.in|rajagiritech\.edu\.in)$';
$$;

-- True when running inside trusted SQL admin session, Supabase service_role,
-- or internal SECURITY DEFINER auth/system trigger context.
create or replace function public.is_trusted_db_context()
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select (
    coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '') = 'service_role'
    or coalesce(
      nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
      ''
    ) = 'service_role'
    or (
      auth.uid() is null
      and current_user in ('postgres', 'supabase_admin', 'supabase_auth_admin', 'service_role')
    )
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. PROFILES & PROTECTED PRIVATE CONTACTS (Table 1 of 16 in public)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique check (
    lower(trim(email)) ~ '^[a-z0-9._%+\-]+@(rajagiri\.edu\.in|rajagiritech\.edu\.in)$'
  ),
  full_name text not null check (length(btrim(full_name)) >= 1),
  role text not null default 'student' check (role in ('student', 'organizer', 'admin')),
  organizer_approved boolean not null default false,
  college_verified boolean not null default false,
  onboarding_completed boolean not null default false,
  department text not null default '',
  semester integer check (semester is null or (semester >= 1 and semester <= 8)),
  gender text check (gender is null or gender in ('female', 'male', 'non_binary', 'prefer_not_to_say')),
  avatar_url text,
  bio text not null default '',
  technical_domains text[] not null default '{}',
  interests text[] not null default '{}',
  skills text[] not null default '{}',
  expertise text[] not null default '{}',
  projects jsonb not null default '[]'::jsonb,
  organizer_type text,
  designation text not null default '',
  faculty_advisor_email text,
  official_contact_email text,
  office_location text not null default '',
  typical_event_formats text[] not null default '{}',
  target_audience text[] not null default '{}',
  website_url text,
  phone_private text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_profiles_student_never_organizer check (
    lower(split_part(email, '@', 2)) <> 'rajagiri.edu.in'
    or (role = 'student' and organizer_approved = false)
    or role = 'admin'
  )
);

-- Idempotent additive columns for existing Supabase databases
alter table public.profiles
  add column if not exists gender text,
  add column if not exists organizer_type text,
  add column if not exists designation text not null default '',
  add column if not exists faculty_advisor_email text,
  add column if not exists official_contact_email text,
  add column if not exists office_location text not null default '',
  add column if not exists typical_event_formats text[] not null default '{}',
  add column if not exists target_audience text[] not null default '{}',
  add column if not exists website_url text;

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_department on public.profiles(department);
create index if not exists idx_profiles_domains on public.profiles using gin(technical_domains);
create index if not exists idx_profiles_skills on public.profiles using gin(skills);

-- Private vault for sensitive phone numbers (never readable from public.profiles)
create table if not exists private.profile_contacts (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  phone_private text,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table private.profile_contacts
  drop column if exists phone_verified,
  drop column if exists phone_verified_at;

-- Non-recursive role & immutability helpers (SECURITY DEFINER + pinned search_path)
create or replace function public.is_admin(user_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when user_uuid is null then false
    when auth.uid() is not null and user_uuid <> auth.uid() then false
    else exists (
      select 1 from public.profiles
      where id = user_uuid and role = 'admin'
    )
  end;
$$;

create or replace function public.is_approved_organizer(user_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when user_uuid is null then false
    when auth.uid() is not null and user_uuid <> auth.uid() then false
    else exists (
      select 1 from public.profiles
      where id = user_uuid
        and (
          role = 'admin'
          or (role = 'organizer' and organizer_approved = true)
        )
    )
  end;
$$;

-- Used inside profiles UPDATE policy WITH CHECK to prevent self-referential RLS recursion
create or replace function public.profile_immutable_fields_unchanged(
  target_id uuid,
  new_email text,
  new_role text,
  new_organizer_approved boolean,
  new_college_verified boolean
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = target_id
      and p.email = new_email
      and p.role = new_role
      and p.organizer_approved = new_organizer_approved
      and p.college_verified = new_college_verified
  );
$$;

-- Protects immutable profile columns, prevents self-promotion, and redacts phone_private
create or replace function public.guard_profile_write()
returns trigger
language plpgsql
security definer
set search_path = public, auth, private, pg_temp
as $$
declare
  email_domain text;
  is_trusted boolean;
  is_caller_admin boolean;
  auth_email_confirmed boolean := false;
begin
  new.email := lower(trim(coalesce(new.email, '')));
  new.full_name := coalesce(nullif(btrim(new.full_name), ''), split_part(new.email, '@', 1));
  new.faculty_advisor_email := nullif(lower(trim(coalesce(new.faculty_advisor_email, ''))), '');
  new.official_contact_email := nullif(lower(trim(coalesce(new.official_contact_email, ''))), '');
  new.website_url := nullif(btrim(coalesce(new.website_url, '')), '');
  new.designation := btrim(coalesce(new.designation, ''));
  new.office_location := btrim(coalesce(new.office_location, ''));
  new.organizer_type := nullif(btrim(coalesce(new.organizer_type, '')), '');
  new.gender := nullif(lower(btrim(coalesce(new.gender, ''))), '');

  if not public.is_valid_rajagiri_email(new.email) then
    raise exception 'Only @rajagiri.edu.in (students) and @rajagiritech.edu.in (faculty and event clubs) email addresses are permitted.';
  end if;

  is_trusted := public.is_trusted_db_context();
  is_caller_admin := public.is_admin(auth.uid());

  -- Capture any submitted phone_private transiently, then strip from public.profiles
  if new.phone_private is not null and btrim(new.phone_private) <> '' then
    perform set_config('campus_connect.pending_phone', btrim(new.phone_private), true);
  else
    perform set_config('campus_connect.pending_phone', '', true);
  end if;
  new.phone_private := null;

  if tg_op = 'INSERT' then
    if not is_trusted and not is_caller_admin then
      if auth.uid() is null or new.id <> auth.uid() then
        raise exception 'You can only create your own campus profile.';
      end if;

      if new.email <> lower(trim(coalesce(auth.jwt()->>'email', ''))) then
        raise exception 'Profile email must match your verified login email.';
      end if;

      email_domain := split_part(new.email, '@', 2);
      if new.role = 'admin' then
        raise exception 'Administrative privileges cannot be self-assigned.';
      elsif email_domain = 'rajagiri.edu.in' then
        if new.role <> 'student' or new.organizer_approved = true then
          raise exception 'Student accounts (@rajagiri.edu.in) cannot self-assign organizer privileges.';
        end if;
        new.organizer_type := null;
        new.faculty_advisor_email := null;
      elsif email_domain = 'rajagiritech.edu.in' then
        if new.role = 'student' then
          new.role := 'organizer';
        end if;
        if new.role <> 'organizer' then
          raise exception 'Invalid role for faculty/club domain.';
        end if;
        new.organizer_approved := true;
      end if;

      select exists (
        select 1 from auth.users u
        where u.id = new.id and u.email_confirmed_at is not null
      ) into auth_email_confirmed;
      new.college_verified := auth_email_confirmed;
    end if;
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if not is_trusted and not is_caller_admin then
    if new.id <> old.id
      or new.email <> old.email
      or new.role <> old.role
      or new.organizer_approved <> old.organizer_approved
      or new.college_verified <> old.college_verified
      or new.created_at <> old.created_at
    then
      raise exception 'Email, role, organizer approval, and verification status cannot be self-modified.';
    end if;

    if new.role = 'student' then
      new.organizer_type := null;
      new.faculty_advisor_email := null;
    elsif new.organizer_type = 'student_club'
      and new.onboarding_completed = true
      and (
        new.faculty_advisor_email is null
        or new.faculty_advisor_email !~ '^[a-z0-9._%+\-]+@rajagiritech\.edu\.in$'
      )
    then
      raise exception 'Student Clubs must specify a supervising Faculty Advisor email ending in @rajagiritech.edu.in.';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.sync_profile_private_contact()
returns trigger
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  pending_phone text;
begin
  pending_phone := nullif(current_setting('campus_connect.pending_phone', true), '');
  if pending_phone is not null then
    insert into private.profile_contacts (profile_id, phone_private, updated_at)
    values (new.id, pending_phone, timezone('utc', now()))
    on conflict (profile_id) do update
      set phone_private = excluded.phone_private,
          updated_at = excluded.updated_at;
    perform set_config('campus_connect.pending_phone', '', true);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard
  before insert or update on public.profiles
  for each row execute function public.guard_profile_write();

drop trigger if exists trg_profiles_sync_private_contact on public.profiles;
create trigger trg_profiles_sync_private_contact
  after insert or update on public.profiles
  for each row execute function public.sync_profile_private_contact();

-- Migrate any pre-existing plaintext phone numbers out of public.profiles into private.profile_contacts
insert into private.profile_contacts (profile_id, phone_private, updated_at)
select id, phone_private, timezone('utc', now())
from public.profiles
where phone_private is not null and btrim(phone_private) <> ''
on conflict (profile_id) do update
  set phone_private = excluded.phone_private,
      updated_at = excluded.updated_at;

-- Normalize legacy profile blanks/URLs, scrub plaintext phone_private, and repair @rajagiritech.edu.in roles
update public.profiles
set
  phone_private = null,
  gender = case
    when nullif(lower(btrim(gender)), '') in ('female', 'male', 'non_binary', 'prefer_not_to_say')
      then lower(btrim(gender))
    else null
  end,
  organizer_type = nullif(btrim(organizer_type), ''),
  faculty_advisor_email = nullif(lower(trim(faculty_advisor_email)), ''),
  official_contact_email = nullif(lower(trim(official_contact_email)), ''),
  website_url = case
    when nullif(btrim(website_url), '') is null then null
    when btrim(website_url) ~* '^https?://' then btrim(website_url)
    else 'https://' || btrim(website_url)
  end,
  role = case
    when lower(split_part(email, '@', 2)) = 'rajagiritech.edu.in' and role <> 'admin' then 'organizer'
    else role
  end,
  organizer_approved = case
    when lower(split_part(email, '@', 2)) = 'rajagiritech.edu.in' then true
    else organizer_approved
  end
where phone_private is not null
   or (gender is not null and gender not in ('female', 'male', 'non_binary', 'prefer_not_to_say'))
   or organizer_type = ''
   or faculty_advisor_email = ''
   or official_contact_email = ''
   or (website_url is not null and website_url !~* '^https?://')
   or (
     lower(split_part(email, '@', 2)) = 'rajagiritech.edu.in'
     and ((role <> 'organizer' and role <> 'admin') or organizer_approved <> true)
   );

-- If migrating an existing profiles table, ensure strict regex, domain & organizer field integrity
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_profiles_strict_rajagiri_email'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint chk_profiles_strict_rajagiri_email
      check (lower(trim(email)) ~ '^[a-z0-9._%+\-]+@(rajagiri\.edu\.in|rajagiritech\.edu\.in)$')
      not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_profiles_organizer_type'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint chk_profiles_organizer_type
      check (
        organizer_type is null
        or organizer_type in (
          'faculty_coordinator',
          'student_club',
          'department_association',
          'campus_cell'
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_profiles_faculty_advisor_email'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint chk_profiles_faculty_advisor_email
      check (
        faculty_advisor_email is null
        or lower(trim(faculty_advisor_email)) ~ '^[a-z0-9._%+\-]+@rajagiritech\.edu\.in$'
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_profiles_official_contact_email'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint chk_profiles_official_contact_email
      check (
        official_contact_email is null
        or lower(trim(official_contact_email)) ~ '^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$'
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_profiles_website_url'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint chk_profiles_website_url
      check (
        website_url is null
        or website_url ~* '^https?://'
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_profiles_gender'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint chk_profiles_gender
      check (
        gender is null
        or gender in ('female', 'male', 'non_binary', 'prefer_not_to_say')
      );
  end if;
end;
$$;

-- Safe self-service RPCs for a user's own private phone number
create or replace function public.get_my_private_phone()
returns text
language sql
stable
security definer
set search_path = public, private, pg_temp
as $$
  select phone_private
  from private.profile_contacts
  where profile_id = auth.uid();
$$;

create or replace function public.set_my_private_phone(new_phone text)
returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  if new_phone is null or btrim(new_phone) = '' then
    delete from private.profile_contacts where profile_id = auth.uid();
  else
    insert into private.profile_contacts (profile_id, phone_private, updated_at)
    values (auth.uid(), btrim(new_phone), timezone('utc', now()))
    on conflict (profile_id) do update
      set phone_private = excluded.phone_private,
          updated_at = excluded.updated_at;
  end if;
end;
$$;

drop function if exists public.get_my_phone_details();
drop function if exists public.sync_my_verified_phone();

-- Safe non-PII directory view for campus member discovery
drop view if exists public.campus_profiles;
create view public.campus_profiles
with (security_invoker = true)
as
select
  id,
  full_name,
  role,
  organizer_approved,
  college_verified,
  onboarding_completed,
  department,
  semester,
  avatar_url,
  bio,
  technical_domains,
  interests,
  skills,
  expertise,
  projects,
  organizer_type,
  designation,
  official_contact_email,
  office_location,
  typical_event_formats,
  target_audience,
  website_url,
  created_at,
  updated_at
from public.profiles;

-- Auth trigger: strictly validates Rajagiri email domain and ignores client role metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  normalized_email text;
  email_domain text;
  assigned_role text;
  assigned_approved boolean;
begin
  normalized_email := lower(trim(coalesce(new.email, '')));

  if not public.is_valid_rajagiri_email(normalized_email) then
    raise exception 'Only @rajagiri.edu.in (students) and @rajagiritech.edu.in (faculty and event clubs) email addresses are permitted.';
  end if;

  email_domain := split_part(normalized_email, '@', 2);

  if email_domain = 'rajagiri.edu.in' then
    assigned_role := 'student';
    assigned_approved := false;
  elsif email_domain = 'rajagiritech.edu.in' then
    assigned_role := 'organizer';
    assigned_approved := true;
  else
    raise exception 'Unauthorized college email domain.';
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    avatar_url,
    role,
    organizer_approved,
    college_verified
  )
  values (
    new.id,
    normalized_email,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      split_part(normalized_email, '@', 1)
    ),
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'avatar_url'), ''),
      nullif(trim(new.raw_user_meta_data->>'picture'), '')
    ),
    assigned_role,
    assigned_approved,
    new.email_confirmed_at is not null
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Sync verification state if email_confirmed_at updates on auth.users
create or replace function public.handle_user_email_verified()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.email_confirmed_at is distinct from old.email_confirmed_at then
    update public.profiles
    set college_verified = (new.email_confirmed_at is not null)
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_verified on auth.users;
create trigger on_auth_user_verified
  after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_email_verified();

-- ----------------------------------------------------------------------------
-- 3. EVENTS & EVENT DOMAINS (Tables 2 & 3 of 16)
-- ----------------------------------------------------------------------------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(btrim(title)) >= 2),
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
  contact_phone text not null default '',
  max_capacity integer check (max_capacity is null or max_capacity > 0),
  registration_link_clicks integer not null default 0 check (registration_link_clicks >= 0),
  status text not null default 'published' check (status in ('draft', 'published', 'cancelled', 'completed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_event_dates check (end_at >= start_at)
);

-- Idempotent additive columns & constraints when migrating an existing events table
alter table public.events
  add column if not exists banner_url text,
  add column if not exists target_departments text[] not null default '{}',
  add column if not exists target_semesters integer[] not null default '{}',
  add column if not exists eligibility text not null default 'Open to all engineering students',
  add column if not exists external_registration_url text,
  add column if not exists contact_phone text not null default '',
  add column if not exists max_capacity integer,
  add column if not exists registration_link_clicks integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_events_registration_link_clicks'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events
      add constraint chk_events_registration_link_clicks
      check (registration_link_clicks >= 0);
  end if;
end;
$$;

create index if not exists idx_events_organizer on public.events(organizer_id);
create index if not exists idx_events_status_start on public.events(status, start_at);
create index if not exists idx_events_type on public.events(event_type);
create index if not exists idx_events_departments on public.events using gin(target_departments);

create or replace function public.guard_event_ownership()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not public.is_trusted_db_context() and not public.is_admin(auth.uid()) then
    if new.organizer_id <> old.organizer_id or new.created_at <> old.created_at then
      raise exception 'Event organizer ownership cannot be reassigned.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
  before update on public.events
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_events_guard_ownership on public.events;
create trigger trg_events_guard_ownership
  before update on public.events
  for each row execute function public.guard_event_ownership();

create or replace function public.increment_event_link_click(target_event_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required.';
  end if;

  update public.events
  set registration_link_clicks = registration_link_clicks + 1
  where id = target_event_id
    and status = 'published'
  returning registration_link_clicks into next_count;

  if next_count is null then
    raise exception 'Published event not found.';
  end if;

  return next_count;
end;
$$;

revoke all on function public.increment_event_link_click(uuid) from public;
grant execute on function public.increment_event_link_click(uuid) to authenticated;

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
-- 4. EVENT REGISTRATIONS & BOOKMARKS (Tables 4 & 5 of 16)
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

create or replace function public.guard_event_registration()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  evt record;
  active_count integer;
  is_evt_organizer boolean := false;
begin
  if public.is_trusted_db_context() then
    return new;
  end if;

  select id, organizer_id, status, max_capacity
  into evt
  from public.events
  where id = new.event_id
  for update;

  if not found then
    raise exception 'Target event does not exist.';
  end if;

  is_evt_organizer := (
    public.is_admin(auth.uid())
    or (evt.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid()))
  );

  if tg_op = 'INSERT' then
    if new.student_id <> auth.uid() then
      raise exception 'Students can only register themselves.';
    end if;
    if new.status <> 'registered' then
      raise exception 'Initial registration status must be registered.';
    end if;
    if evt.status <> 'published' then
      raise exception 'Cannot register for an unpublished or cancelled event.';
    end if;
    if evt.max_capacity is not null then
      select count(*) into active_count
      from public.event_registrations
      where event_id = new.event_id and status <> 'cancelled';
      if active_count >= evt.max_capacity then
        raise exception 'Event has reached maximum capacity.';
      end if;
    end if;
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.event_id <> old.event_id
    or new.student_id <> old.student_id
    or new.registered_at <> old.registered_at
  then
    raise exception 'Registration identity fields cannot be modified.';
  end if;

  if not is_evt_organizer then
    if new.student_id <> auth.uid() then
      raise exception 'Only the registered student or event organizer may update this registration.';
    end if;
    if new.status = 'attended' then
      raise exception 'Students cannot mark their own attendance status.';
    end if;
    if old.status = 'attended' and new.status <> old.status then
      raise exception 'Attendance record cannot be altered by student.';
    end if;
    if old.status = 'cancelled' and new.status = 'registered' then
      if evt.status <> 'published' then
        raise exception 'Cannot re-register for an unpublished or cancelled event.';
      end if;
      if evt.max_capacity is not null then
        select count(*) into active_count
        from public.event_registrations
        where event_id = new.event_id and status <> 'cancelled' and id <> new.id;
        if active_count >= evt.max_capacity then
          raise exception 'Event has reached maximum capacity.';
        end if;
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_event_registrations_updated_at on public.event_registrations;
create trigger trg_event_registrations_updated_at
  before update on public.event_registrations
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_event_registrations_guard on public.event_registrations;
create trigger trg_event_registrations_guard
  before insert or update on public.event_registrations
  for each row execute function public.guard_event_registration();

create table if not exists public.event_bookmarks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (event_id, student_id)
);

create index if not exists idx_event_bookmarks_student on public.event_bookmarks(student_id);

-- ----------------------------------------------------------------------------
-- 5. NOTICES (Table 6 of 16)
-- ----------------------------------------------------------------------------
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(btrim(title)) >= 2),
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

create or replace function public.guard_notice_integrity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  is_trusted boolean;
  is_caller_admin boolean;
begin
  is_trusted := public.is_trusted_db_context();
  is_caller_admin := public.is_admin(auth.uid());

  if is_trusted or is_caller_admin then
    return new;
  end if;

  if not public.is_approved_organizer(auth.uid()) then
    raise exception 'Only approved organizers or administrators can publish or modify notices.';
  end if;

  if tg_op = 'INSERT' then
    if new.author_id <> auth.uid() then
      raise exception 'Notice author_id must match the authenticated organizer.';
    end if;
    -- Enforce verified flag strictly by official notice category (never client-forged on club notices)
    new.is_verified_official := (new.category in ('official', 'department', 'urgent'));
    return new;
  end if;

  -- tg_op = 'UPDATE'
  if new.author_id <> old.author_id or new.created_at <> old.created_at then
    raise exception 'Notice ownership cannot be reassigned.';
  end if;
  if new.is_verified_official <> old.is_verified_official then
    raise exception 'Verified notice attribute can only be modified by administrators.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notices_updated_at on public.notices;
create trigger trg_notices_updated_at
  before update on public.notices
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_notices_guard on public.notices;
create trigger trg_notices_guard
  before insert or update on public.notices
  for each row execute function public.guard_notice_integrity();

-- ----------------------------------------------------------------------------
-- 6. LOST AND FOUND REPORTS & PROTECTED MESSAGES (Tables 7 & 8 of 16)
-- ----------------------------------------------------------------------------
create table if not exists public.lost_found_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  report_type text not null check (report_type in ('lost', 'found')),
  item_name text not null check (length(btrim(item_name)) >= 2),
  description text not null,
  category text not null check (
    category in ('Electronics', 'Academic Items', 'ID Cards', 'Books', 'Accessories', 'Clothing', 'Other')
  ),
  location text not null,
  incident_at timestamptz not null,
  image_url text,
  contact_channel text not null default 'In-App Protected Relay',
  contact_phone text not null default '',
  status text not null default 'active' check (status in ('active', 'recovered', 'expired')),
  expires_at timestamptz not null default (timezone('utc', now()) + interval '30 days'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.lost_found_reports
  add column if not exists contact_phone text not null default '';

create index if not exists idx_lost_found_status_type on public.lost_found_reports(status, report_type);
create index if not exists idx_lost_found_category on public.lost_found_reports(category);

create or replace function public.guard_lost_found_ownership()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not public.is_trusted_db_context() and not public.is_admin(auth.uid()) then
    if new.reporter_id <> old.reporter_id or new.created_at <> old.created_at then
      raise exception 'Lost & Found report ownership cannot be reassigned.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lost_found_updated_at on public.lost_found_reports;
create trigger trg_lost_found_updated_at
  before update on public.lost_found_reports
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_lost_found_guard on public.lost_found_reports;
create trigger trg_lost_found_guard
  before update on public.lost_found_reports
  for each row execute function public.guard_lost_found_ownership();

create table if not exists public.lost_found_messages (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.lost_found_reports(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (length(btrim(message)) >= 1),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lost_found_messages_report on public.lost_found_messages(report_id, created_at);

-- ----------------------------------------------------------------------------
-- 7. MARKETPLACE LISTINGS & INQUIRIES (Tables 9 & 10 of 16)
-- ----------------------------------------------------------------------------
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(btrim(title)) >= 2),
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
  listing_type text not null check (listing_type in ('sell', 'free')),
  price numeric(10, 2) not null default 0 check (price >= 0),
  image_urls text[] not null default '{}',
  status text not null default 'available' check (status in ('available', 'reserved', 'sold')),
  organizer_rules_acknowledged boolean not null default false,
  contact_phone text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.marketplace_listings
  add column if not exists contact_phone text not null default '';

-- Idempotent migration: remove legacy 'exchange' listing type and exchange_for column
update public.marketplace_listings
set
  listing_type = 'sell',
  price = case when price <= 0 then 100 else price end
where listing_type = 'exchange';

do $$
declare
  con_name text;
begin
  for con_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.marketplace_listings'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%listing_type%'
  loop
    execute format('alter table public.marketplace_listings drop constraint if exists %I', con_name);
  end loop;

  alter table public.marketplace_listings
    add constraint chk_marketplace_listing_type
    check (listing_type in ('sell', 'free'));
end;
$$;

alter table public.marketplace_listings
  drop column if exists exchange_for;

create index if not exists idx_marketplace_category_status on public.marketplace_listings(category, status);
create index if not exists idx_marketplace_created on public.marketplace_listings(created_at desc);

create or replace function public.guard_marketplace_listing_ownership()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not public.is_trusted_db_context() and not public.is_admin(auth.uid()) then
    if new.seller_id <> old.seller_id or new.created_at <> old.created_at then
      raise exception 'Marketplace seller ownership cannot be reassigned.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_marketplace_updated_at on public.marketplace_listings;
create trigger trg_marketplace_updated_at
  before update on public.marketplace_listings
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_marketplace_guard on public.marketplace_listings;
create trigger trg_marketplace_guard
  before update on public.marketplace_listings
  for each row execute function public.guard_marketplace_listing_ownership();

create table if not exists public.marketplace_inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  inquiry_type text not null check (inquiry_type in ('buy', 'claim')),
  message text not null check (length(btrim(message)) >= 1),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default timezone('utc', now())
);

-- Idempotent migration: remove legacy 'exchange' inquiry type and offered_item column
update public.marketplace_inquiries
set inquiry_type = 'buy'
where inquiry_type = 'exchange';

do $$
declare
  con_name text;
begin
  for con_name in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.marketplace_inquiries'::regclass
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%inquiry_type%'
  loop
    execute format('alter table public.marketplace_inquiries drop constraint if exists %I', con_name);
  end loop;

  alter table public.marketplace_inquiries
    add constraint chk_marketplace_inquiry_type
    check (inquiry_type in ('buy', 'claim'));
end;
$$;

alter table public.marketplace_inquiries
  drop column if exists offered_item;

create index if not exists idx_marketplace_inquiries_listing on public.marketplace_inquiries(listing_id);

create or replace function public.guard_marketplace_inquiry()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  listing record;
begin
  if public.is_trusted_db_context() then
    return new;
  end if;

  select id, seller_id, status into listing
  from public.marketplace_listings
  where id = new.listing_id;

  if not found then
    raise exception 'Marketplace listing not found.';
  end if;

  if tg_op = 'INSERT' then
    if new.buyer_id <> auth.uid() then
      raise exception 'Inquiry buyer must match signed-in user.';
    end if;
    if listing.seller_id = auth.uid() then
      raise exception 'Sellers cannot create inquiries on their own listings.';
    end if;
    if listing.status <> 'available' then
      raise exception 'Inquiries can only be placed on available listings.';
    end if;
    if new.status <> 'pending' then
      raise exception 'New marketplace inquiries must start with pending status.';
    end if;
    return new;
  end if;

  -- tg_op = 'UPDATE' (only seller can change status)
  if listing.seller_id <> auth.uid() and not public.is_admin(auth.uid()) then
    raise exception 'Only the seller can accept or decline inquiries.';
  end if;

  if new.listing_id <> old.listing_id
    or new.buyer_id <> old.buyer_id
    or new.inquiry_type <> old.inquiry_type
    or new.message <> old.message
    or new.created_at <> old.created_at
  then
    raise exception 'Inquiry content and buyer identity cannot be modified.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_marketplace_inquiry_guard on public.marketplace_inquiries;
create trigger trg_marketplace_inquiry_guard
  before insert or update on public.marketplace_inquiries
  for each row execute function public.guard_marketplace_inquiry();

-- ----------------------------------------------------------------------------
-- 8. TRAVEL REQUESTS & JOIN REQUESTS (Tables 11 & 12 of 16)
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
  gender_preference text not null default 'any' check (gender_preference in ('any', 'female_only', 'male_only')),
  companion_requirements text not null default '',
  contact_phone text not null default '',
  notes text not null default '',
  status text not null default 'open' check (status in ('open', 'full', 'completed', 'cancelled', 'expired')),
  flagged_count integer not null default 0 check (flagged_count >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Idempotent additive/cleanup columns & constraints for existing travel_requests tables
alter table public.travel_requests
  add column if not exists gender_preference text not null default 'any',
  add column if not exists companion_requirements text not null default '',
  add column if not exists contact_phone text not null default '';

alter table public.travel_requests
  drop column if exists department_requirement;

update public.travel_requests
set
  gender_preference = case
    when gender_preference in ('any', 'female_only', 'male_only') then gender_preference
    else 'any'
  end,
  companion_requirements = coalesce(btrim(companion_requirements), '')
where gender_preference not in ('any', 'female_only', 'male_only')
   or companion_requirements is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'chk_travel_requests_gender_preference'
      and conrelid = 'public.travel_requests'::regclass
  ) then
    alter table public.travel_requests
      add constraint chk_travel_requests_gender_preference
      check (gender_preference in ('any', 'female_only', 'male_only'));
  end if;
end;
$$;

create index if not exists idx_travel_requests_date_dest on public.travel_requests(travel_date, destination);
create index if not exists idx_travel_requests_status on public.travel_requests(status);

create table if not exists private.travel_flag_voters (
  trip_id uuid not null references public.travel_requests(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (trip_id, voter_id)
);

create or replace function public.guard_travel_request_write()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  allow_flag_update boolean;
begin
  new.gender_preference := coalesce(nullif(lower(btrim(coalesce(new.gender_preference, ''))), ''), 'any');
  new.companion_requirements := btrim(coalesce(new.companion_requirements, ''));

  if public.is_trusted_db_context() or public.is_admin(auth.uid()) then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.flagged_count := 0;
    return new;
  end if;

  allow_flag_update := coalesce(current_setting('campus_connect.allow_flag_update', true), '') = 'on';

  if new.creator_id <> old.creator_id or new.created_at <> old.created_at then
    raise exception 'Travel request creator cannot be reassigned.';
  end if;

  if not allow_flag_update and new.flagged_count <> old.flagged_count then
    raise exception 'Moderation flag count cannot be directly modified.';
  end if;

  if new.available_seats < 0 then
    raise exception 'Available seats cannot be negative.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_travel_requests_updated_at on public.travel_requests;
create trigger trg_travel_requests_updated_at
  before update on public.travel_requests
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_travel_requests_guard on public.travel_requests;
create trigger trg_travel_requests_guard
  before insert or update on public.travel_requests
  for each row execute function public.guard_travel_request_write();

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

create or replace function public.guard_travel_join_request()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  trip record;
  requester_prof record;
  next_seats integer;
begin
  if public.is_trusted_db_context() then
    return new;
  end if;

  select id, creator_id, status, available_seats, gender_preference
  into trip
  from public.travel_requests
  where id = new.travel_request_id
  for update;

  if not found then
    raise exception 'Travel request not found.';
  end if;

  if tg_op = 'INSERT' then
    if new.requester_id <> auth.uid() then
      raise exception 'Travel join requester must match signed-in user.';
    end if;
    if trip.creator_id = auth.uid() then
      raise exception 'Trip creators cannot request to join their own trip.';
    end if;
    if trip.status <> 'open' then
      raise exception 'This travel request is no longer open for new companions.';
    end if;
    if trip.available_seats < new.seats_requested then
      raise exception 'Requested seats exceed available seats.';
    end if;
    if new.status <> 'pending' then
      raise exception 'New travel join requests must start with pending status.';
    end if;

    select gender
    into requester_prof
    from public.profiles
    where id = new.requester_id;

    if trip.gender_preference = 'female_only'
      and coalesce(requester_prof.gender, '') <> 'female'
    then
      raise exception 'This trip is restricted to female companions only. Set your gender in Profile to verify eligibility.';
    end if;

    if trip.gender_preference = 'male_only'
      and coalesce(requester_prof.gender, '') <> 'male'
    then
      raise exception 'This trip is restricted to male companions only. Set your gender in Profile to verify eligibility.';
    end if;

    return new;
  end if;

  -- tg_op = 'UPDATE' (only trip creator can accept or reject pending requests)
  if trip.creator_id <> auth.uid() and not public.is_admin(auth.uid()) then
    raise exception 'Only the trip creator can accept or reject join requests.';
  end if;

  if new.travel_request_id <> old.travel_request_id
    or new.requester_id <> old.requester_id
    or new.seats_requested <> old.seats_requested
    or new.message <> old.message
    or new.created_at <> old.created_at
  then
    raise exception 'Join request identity and seat request details cannot be altered.';
  end if;

  if old.status <> 'pending' then
    raise exception 'Only pending join requests can be decided.';
  end if;

  if new.status not in ('accepted', 'rejected') then
    raise exception 'Join request decision must be accepted or rejected.';
  end if;

  if new.status = 'accepted' then
    if trip.status <> 'open' or trip.available_seats < new.seats_requested then
      raise exception 'Not enough available seats remaining for this request.';
    end if;
    next_seats := trip.available_seats - new.seats_requested;
    update public.travel_requests
    set
      available_seats = next_seats,
      status = case when next_seats = 0 then 'full' else status end
    where id = trip.id;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_travel_join_requests_updated_at on public.travel_join_requests;
create trigger trg_travel_join_requests_updated_at
  before update on public.travel_join_requests
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_travel_join_requests_guard on public.travel_join_requests;
create trigger trg_travel_join_requests_guard
  before insert or update on public.travel_join_requests
  for each row execute function public.guard_travel_join_request();

-- Deduplicated moderation RPC to flag suspicious travel requests
create or replace function public.flag_travel_request(trip_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  new_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to flag a travel request.';
  end if;

  insert into private.travel_flag_voters (trip_id, voter_id)
  values (trip_id, auth.uid())
  on conflict (trip_id, voter_id) do nothing;

  if found then
    perform set_config('campus_connect.allow_flag_update', 'on', true);
    update public.travel_requests
    set flagged_count = flagged_count + 1
    where id = trip_id
    returning flagged_count into new_count;
    perform set_config('campus_connect.allow_flag_update', '', true);
  else
    select flagged_count into new_count
    from public.travel_requests
    where id = trip_id;
  end if;

  if new_count is null then
    raise exception 'Travel request not found.';
  end if;

  return new_count;
end;
$$;

-- Contact exchange helper: returns companion/creator campus email ONLY after join request acceptance
create or replace function public.get_accepted_travel_buddy_contact(trip_id uuid)
returns table (
  participant_id uuid,
  full_name text,
  campus_email text,
  department text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.full_name, p.email, p.department
  from public.travel_requests t
  join public.travel_join_requests j
    on j.travel_request_id = t.id and j.status = 'accepted'
  join public.profiles p
    on (
      (auth.uid() = t.creator_id and p.id = j.requester_id)
      or (auth.uid() = j.requester_id and p.id = t.creator_id)
    )
  where t.id = trip_id;
$$;

-- ----------------------------------------------------------------------------
-- 9. CONNECTIONS & INTEREST COMMUNITIES (Tables 13, 14 & 15 of 16)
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
create unique index if not exists idx_connections_unique_pair
  on public.connections (least(requester_id, recipient_id), greatest(requester_id, recipient_id));

create or replace function public.guard_connection_write()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if public.is_trusted_db_context() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.requester_id <> auth.uid() or new.requester_id = new.recipient_id then
      raise exception 'Connection requester must match signed-in user and cannot target self.';
    end if;
    if new.status <> 'pending' then
      raise exception 'New connection requests must start with pending status.';
    end if;
    return new;
  end if;

  -- tg_op = 'UPDATE' (recipient accepts or rejects; ownership & payload locked)
  if new.recipient_id <> auth.uid() then
    raise exception 'Only the intended recipient can accept or reject a connection request.';
  end if;

  if new.requester_id <> old.requester_id
    or new.recipient_id <> old.recipient_id
    or new.message <> old.message
    or new.created_at <> old.created_at
  then
    raise exception 'Connection ownership and message cannot be altered.';
  end if;

  if new.status not in ('accepted', 'rejected') then
    raise exception 'Connection response must be accepted or rejected.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_connections_updated_at on public.connections;
create trigger trg_connections_updated_at
  before update on public.connections
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_connections_guard on public.connections;
create trigger trg_connections_guard
  before insert or update on public.connections
  for each row execute function public.guard_connection_write();

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  name text not null unique check (length(btrim(name)) >= 2),
  domain text not null,
  description text not null,
  created_at timestamptz not null default timezone('utc', now())
);

create or replace function public.guard_community_ownership()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not public.is_trusted_db_context() and not public.is_admin(auth.uid()) then
    if new.creator_id <> old.creator_id or new.created_at <> old.created_at then
      raise exception 'Community creator ownership cannot be reassigned.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_communities_guard on public.communities;
create trigger trg_communities_guard
  before update on public.communities
  for each row execute function public.guard_community_ownership();

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  member_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default timezone('utc', now()),
  unique (community_id, member_id)
);

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS & SECURE TRIGGER GENERATION (Table 16 of 16)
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

create or replace function public.guard_notification_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not public.is_trusted_db_context() then
    if new.id <> old.id
      or new.user_id <> old.user_id
      or new.title <> old.title
      or new.body <> old.body
      or new.category <> old.category
      or new.link_path <> old.link_path
      or new.created_at <> old.created_at
    then
      raise exception 'Only notification read status (is_read) can be modified.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notifications_guard_update on public.notifications;
create trigger trg_notifications_guard_update
  before update on public.notifications
  for each row execute function public.guard_notification_update();

-- Server-side trigger functions to deliver cross-user notifications safely
create or replace function public.notify_on_travel_join_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  trip record;
  actor_name text;
begin
  select id, creator_id, destination, travel_date into trip
  from public.travel_requests where id = new.travel_request_id;

  if not found then
    return new;
  end if;

  if tg_op = 'INSERT' then
    select full_name into actor_name from public.profiles where id = new.requester_id;
    insert into public.notifications (user_id, title, body, category, link_path)
    values (
      trip.creator_id,
      'New Travel Buddy Request: ' || trip.destination,
      coalesce(actor_name, 'A student') || ' requested ' || new.seats_requested || ' seat(s) for ' || trip.travel_date::text || '.',
      'travel',
      '/travel'
    );
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('accepted', 'rejected') then
    select full_name into actor_name from public.profiles where id = trip.creator_id;
    insert into public.notifications (user_id, title, body, category, link_path)
    values (
      new.requester_id,
      case when new.status = 'accepted'
        then 'Travel Buddy Accepted: ' || trip.destination
        else 'Travel Request Declined: ' || trip.destination
      end,
      case when new.status = 'accepted'
        then coalesce(actor_name, 'Trip coordinator') || ' accepted your seat request. Coordinator contact is now unlocked.'
        else coalesce(actor_name, 'Trip coordinator') || ' declined your join request for ' || trip.travel_date::text || '.'
      end,
      'travel',
      '/travel'
    );
  end if;

  return new;
end;
$$;

create or replace function public.notify_on_connection_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_name text;
begin
  if tg_op = 'INSERT' then
    select full_name into actor_name from public.profiles where id = new.requester_id;
    insert into public.notifications (user_id, title, body, category, link_path)
    values (
      new.recipient_id,
      'New Teammate Request from ' || coalesce(actor_name, 'Campus Peer'),
      coalesce(nullif(btrim(new.message), ''), coalesce(actor_name, 'A student') || ' wants to connect with you on Campus Connect.'),
      'community',
      '/community'
    );
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status <> 'accepted' then
    select full_name into actor_name from public.profiles where id = new.recipient_id;
    insert into public.notifications (user_id, title, body, category, link_path)
    values (
      new.requester_id,
      coalesce(actor_name, 'Your peer') || ' accepted your teammate request',
      'You are now connected in Student Community.',
      'community',
      '/community'
    );
  end if;

  return new;
end;
$$;

create or replace function public.notify_on_marketplace_inquiry_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  listing record;
  actor_name text;
begin
  select id, seller_id, title into listing
  from public.marketplace_listings where id = new.listing_id;

  if not found then
    return new;
  end if;

  if tg_op = 'INSERT' then
    select full_name into actor_name from public.profiles where id = new.buyer_id;
    insert into public.notifications (user_id, title, body, category, link_path)
    values (
      listing.seller_id,
      'New Marketplace Inquiry: ' || listing.title,
      coalesce(actor_name, 'A student') || ' sent a ' || new.inquiry_type || ' inquiry.',
      'marketplace',
      '/marketplace/' || listing.id::text
    );
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('accepted', 'declined') then
    insert into public.notifications (user_id, title, body, category, link_path)
    values (
      new.buyer_id,
      'Marketplace Inquiry ' || initcap(new.status) || ': ' || listing.title,
      'The seller marked your inquiry as ' || new.status || '.',
      'marketplace',
      '/marketplace/' || listing.id::text
    );
  end if;

  return new;
end;
$$;

create or replace function public.notify_on_lost_found_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  rep record;
  sender_name text;
begin
  select id, reporter_id, item_name into rep
  from public.lost_found_reports where id = new.report_id;

  if found and rep.reporter_id <> new.sender_id then
    select full_name into sender_name from public.profiles where id = new.sender_id;
    if new.message like '[FOUND_IT_CONFIRMED]%' then
      insert into public.notifications (user_id, title, body, category, link_path)
      values (
        rep.reporter_id,
        'Item Found Confirmation: ' || rep.item_name,
        coalesce(sender_name, 'A student') || ' confirmed finding your item. ' ||
          replace(btrim(substring(new.message from length('[FOUND_IT_CONFIRMED]') + 1)), E'\n', ' · '),
        'lost_found',
        '/lost-found'
      );
    else
      insert into public.notifications (user_id, title, body, category, link_path)
      values (
        rep.reporter_id,
        'New Lost & Found Message: ' || rep.item_name,
        coalesce(sender_name, 'A student') || ' sent a protected handover message.',
        'lost_found',
        '/lost-found'
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_notify_travel_join_event on public.travel_join_requests;
create trigger trg_notify_travel_join_event
  after insert or update on public.travel_join_requests
  for each row execute function public.notify_on_travel_join_event();

drop trigger if exists trg_notify_connection_event on public.connections;
create trigger trg_notify_connection_event
  after insert or update on public.connections
  for each row execute function public.notify_on_connection_event();

drop trigger if exists trg_notify_marketplace_inquiry_event on public.marketplace_inquiries;
create trigger trg_notify_marketplace_inquiry_event
  after insert or update on public.marketplace_inquiries
  for each row execute function public.notify_on_marketplace_inquiry_event();

drop trigger if exists trg_notify_lost_found_message on public.lost_found_messages;
create trigger trg_notify_lost_found_message
  after insert on public.lost_found_messages
  for each row execute function public.notify_on_lost_found_message();

-- ----------------------------------------------------------------------------
-- 11. ROW LEVEL SECURITY (RLS) ON ALL 16 PUBLIC TABLES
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

-- ---- PROFILES ----
drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (
    auth.uid() = id
    and public.is_valid_rajagiri_email(email)
    and lower(trim(email)) = lower(trim(coalesce(auth.jwt()->>'email', '')))
    and role <> 'admin'
    and (
      (lower(split_part(email, '@', 2)) = 'rajagiri.edu.in' and role = 'student' and organizer_approved = false)
      or (lower(split_part(email, '@', 2)) = 'rajagiritech.edu.in' and role = 'organizer' and organizer_approved = true)
    )
  );

drop policy if exists "Users can update own profile without self-promoting role" on public.profiles;
create policy "Users can update own profile without self-promoting role"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and public.profile_immutable_fields_unchanged(
      id,
      email,
      role,
      organizer_approved,
      college_verified
    )
  );

drop policy if exists "Admins can update any profile" on public.profiles;
create policy "Admins can update any profile"
  on public.profiles for update
  to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- ---- EVENTS ----
drop policy if exists "Published events are readable" on public.events;
drop policy if exists "Anyone can view published events" on public.events;
create policy "Anyone can view published events"
  on public.events for select
  to anon, authenticated
  using (status = 'published');

drop policy if exists "Organizers and admins view unpublished events" on public.events;
create policy "Organizers and admins view unpublished events"
  on public.events for select
  to authenticated
  using (organizer_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Approved organizers can create events" on public.events;
create policy "Approved organizers can create events"
  on public.events for insert
  to authenticated
  with check (organizer_id = auth.uid() and public.is_approved_organizer(auth.uid()));

drop policy if exists "Organizers can update their own events" on public.events;
create policy "Organizers can update their own events"
  on public.events for update
  to authenticated
  using ((organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()))
  with check ((organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()));

drop policy if exists "Organizers can delete their own events" on public.events;
create policy "Organizers can delete their own events"
  on public.events for delete
  to authenticated
  using ((organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()));

-- ---- EVENT DOMAINS ----
drop policy if exists "Event domains readable with event" on public.event_domains;
create policy "Event domains readable with event"
  on public.event_domains for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id
        and (e.status = 'published' or e.organizer_id = auth.uid() or public.is_admin(auth.uid()))
    )
  );

drop policy if exists "Organizers manage domains on own events" on public.event_domains;
drop policy if exists "Organizers insert domains on own events" on public.event_domains;
create policy "Organizers insert domains on own events"
  on public.event_domains for insert
  to authenticated
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_id
        and ((e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()))
    )
  );

drop policy if exists "Organizers update domains on own events" on public.event_domains;
create policy "Organizers update domains on own events"
  on public.event_domains for update
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id
        and ((e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()))
    )
  )
  with check (
    exists (
      select 1 from public.events e
      where e.id = event_id
        and ((e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()))
    )
  );

drop policy if exists "Organizers delete domains on own events" on public.event_domains;
create policy "Organizers delete domains on own events"
  on public.event_domains for delete
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_id
        and ((e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()))
    )
  );

-- ---- EVENT REGISTRATIONS ----
drop policy if exists "Students read own registrations; organizers read their event registrations" on public.event_registrations;
create policy "Students read own registrations; organizers read their event registrations"
  on public.event_registrations for select
  to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin(auth.uid())
    or exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())
    )
  );

drop policy if exists "Students can register themselves" on public.event_registrations;
create policy "Students can register themselves"
  on public.event_registrations for insert
  to authenticated
  with check (
    student_id = auth.uid()
    and status = 'registered'
    and exists (
      select 1 from public.events e
      where e.id = event_id and e.status = 'published'
    )
  );

drop policy if exists "Students or event organizers can update registrations" on public.event_registrations;
drop policy if exists "Students can update or cancel own registration without altering attendance" on public.event_registrations;
create policy "Students can update or cancel own registration without altering attendance"
  on public.event_registrations for update
  to authenticated
  using (student_id = auth.uid())
  with check (
    student_id = auth.uid()
    and status in ('registered', 'cancelled')
  );

drop policy if exists "Event organizers update attendance on own events" on public.event_registrations;
create policy "Event organizers update attendance on own events"
  on public.event_registrations for update
  to authenticated
  using (
    public.is_admin(auth.uid())
    or exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())
    )
  )
  with check (
    public.is_admin(auth.uid())
    or exists (
      select 1 from public.events e
      where e.id = event_id and e.organizer_id = auth.uid() and public.is_approved_organizer(auth.uid())
    )
  );

-- ---- EVENT BOOKMARKS ----
drop policy if exists "Students manage own bookmarks" on public.event_bookmarks;
drop policy if exists "Students read own bookmarks" on public.event_bookmarks;
create policy "Students read own bookmarks"
  on public.event_bookmarks for select
  to authenticated
  using (student_id = auth.uid());

drop policy if exists "Students insert own bookmarks" on public.event_bookmarks;
create policy "Students insert own bookmarks"
  on public.event_bookmarks for insert
  to authenticated
  with check (student_id = auth.uid());

drop policy if exists "Students delete own bookmarks" on public.event_bookmarks;
create policy "Students delete own bookmarks"
  on public.event_bookmarks for delete
  to authenticated
  using (student_id = auth.uid());

-- ---- NOTICES ----
drop policy if exists "Notices readable by authenticated campus users" on public.notices;
create policy "Notices readable by authenticated campus users"
  on public.notices for select
  to authenticated
  using (true);

drop policy if exists "Approved organizers can create notices" on public.notices;
create policy "Approved organizers can create notices"
  on public.notices for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and public.is_approved_organizer(auth.uid())
  );

drop policy if exists "Notice authors can update or delete own notices" on public.notices;
drop policy if exists "Notice authors can update own notices" on public.notices;
create policy "Notice authors can update own notices"
  on public.notices for update
  to authenticated
  using ((author_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()))
  with check ((author_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()));

drop policy if exists "Notice authors can delete own notices" on public.notices;
create policy "Notice authors can delete own notices"
  on public.notices for delete
  to authenticated
  using ((author_id = auth.uid() and public.is_approved_organizer(auth.uid())) or public.is_admin(auth.uid()));

-- ---- LOST & FOUND ----
drop policy if exists "Lost and found reports readable by authenticated users" on public.lost_found_reports;
create policy "Lost and found reports readable by authenticated users"
  on public.lost_found_reports for select
  to authenticated
  using (true);

drop policy if exists "Students create own lost and found reports" on public.lost_found_reports;
create policy "Students create own lost and found reports"
  on public.lost_found_reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

drop policy if exists "Reporters update own lost and found reports" on public.lost_found_reports;
create policy "Reporters update own lost and found reports"
  on public.lost_found_reports for update
  to authenticated
  using (reporter_id = auth.uid() or public.is_admin(auth.uid()))
  with check (reporter_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Reporters delete own lost and found reports" on public.lost_found_reports;
create policy "Reporters delete own lost and found reports"
  on public.lost_found_reports for delete
  to authenticated
  using (reporter_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Participants read lost and found messages" on public.lost_found_messages;
create policy "Participants read lost and found messages"
  on public.lost_found_messages for select
  to authenticated
  using (
    sender_id = auth.uid()
    or exists (
      select 1 from public.lost_found_reports r
      where r.id = report_id and r.reporter_id = auth.uid()
    )
  );

drop policy if exists "Authenticated users send lost and found messages" on public.lost_found_messages;
create policy "Authenticated users send lost and found messages"
  on public.lost_found_messages for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.lost_found_reports r
      where r.id = report_id and r.status = 'active'
    )
  );

-- ---- MARKETPLACE ----
drop policy if exists "Marketplace listings readable by authenticated users" on public.marketplace_listings;
create policy "Marketplace listings readable by authenticated users"
  on public.marketplace_listings for select
  to authenticated
  using (true);

drop policy if exists "Users create own marketplace listings" on public.marketplace_listings;
create policy "Users create own marketplace listings"
  on public.marketplace_listings for insert
  to authenticated
  with check (seller_id = auth.uid());

drop policy if exists "Sellers update own marketplace listings" on public.marketplace_listings;
create policy "Sellers update own marketplace listings"
  on public.marketplace_listings for update
  to authenticated
  using (seller_id = auth.uid() or public.is_admin(auth.uid()))
  with check (seller_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Sellers delete own marketplace listings" on public.marketplace_listings;
create policy "Sellers delete own marketplace listings"
  on public.marketplace_listings for delete
  to authenticated
  using (seller_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Buyers and sellers read marketplace inquiries" on public.marketplace_inquiries;
create policy "Buyers and sellers read marketplace inquiries"
  on public.marketplace_inquiries for select
  to authenticated
  using (
    buyer_id = auth.uid()
    or exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id and l.seller_id = auth.uid()
    )
  );

drop policy if exists "Authenticated buyers create marketplace inquiries" on public.marketplace_inquiries;
create policy "Authenticated buyers create marketplace inquiries"
  on public.marketplace_inquiries for insert
  to authenticated
  with check (
    buyer_id = auth.uid()
    and status = 'pending'
    and exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id
        and l.seller_id <> auth.uid()
        and l.status = 'available'
    )
  );

drop policy if exists "Sellers update inquiry status" on public.marketplace_inquiries;
create policy "Sellers update inquiry status"
  on public.marketplace_inquiries for update
  to authenticated
  using (
    exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id and l.seller_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.marketplace_listings l
      where l.id = listing_id and l.seller_id = auth.uid()
    )
    and status in ('accepted', 'declined')
  );

-- ---- TRAVEL BUDDY ----
drop policy if exists "Travel requests readable by authenticated users" on public.travel_requests;
create policy "Travel requests readable by authenticated users"
  on public.travel_requests for select
  to authenticated
  using (true);

drop policy if exists "Users create own travel requests" on public.travel_requests;
create policy "Users create own travel requests"
  on public.travel_requests for insert
  to authenticated
  with check (creator_id = auth.uid());

drop policy if exists "Creators update own travel requests" on public.travel_requests;
create policy "Creators update own travel requests"
  on public.travel_requests for update
  to authenticated
  using (creator_id = auth.uid() or public.is_admin(auth.uid()))
  with check (creator_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Creators delete own travel requests" on public.travel_requests;
create policy "Creators delete own travel requests"
  on public.travel_requests for delete
  to authenticated
  using (creator_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Travel participants view join requests" on public.travel_join_requests;
create policy "Travel participants view join requests"
  on public.travel_join_requests for select
  to authenticated
  using (
    requester_id = auth.uid()
    or exists (
      select 1 from public.travel_requests t
      where t.id = travel_request_id and t.creator_id = auth.uid()
    )
  );

drop policy if exists "Students send travel join requests" on public.travel_join_requests;
create policy "Students send travel join requests"
  on public.travel_join_requests for insert
  to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'pending'
    and exists (
      select 1 from public.travel_requests t
      where t.id = travel_request_id
        and t.creator_id <> auth.uid()
        and t.status = 'open'
        and t.available_seats >= seats_requested
    )
  );

drop policy if exists "Trip creators update join request decisions" on public.travel_join_requests;
create policy "Trip creators update join request decisions"
  on public.travel_join_requests for update
  to authenticated
  using (
    exists (
      select 1 from public.travel_requests t
      where t.id = travel_request_id and t.creator_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.travel_requests t
      where t.id = travel_request_id and t.creator_id = auth.uid()
    )
    and status in ('accepted', 'rejected')
  );

-- ---- CONNECTIONS & COMMUNITIES ----
drop policy if exists "Users view own connections" on public.connections;
create policy "Users view own connections"
  on public.connections for select
  to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists "Users send connection requests" on public.connections;
create policy "Users send connection requests"
  on public.connections for insert
  to authenticated
  with check (
    requester_id = auth.uid()
    and requester_id <> recipient_id
    and status = 'pending'
  );

drop policy if exists "Connection recipients or requesters update connections" on public.connections;
drop policy if exists "Connection recipients update connections" on public.connections;
create policy "Connection recipients update connections"
  on public.connections for update
  to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid() and status in ('accepted', 'rejected'));

drop policy if exists "Connection participants delete connections" on public.connections;
create policy "Connection participants delete connections"
  on public.connections for delete
  to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists "Communities readable by authenticated users" on public.communities;
create policy "Communities readable by authenticated users"
  on public.communities for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users create communities" on public.communities;
create policy "Authenticated users create communities"
  on public.communities for insert
  to authenticated
  with check (creator_id = auth.uid());

drop policy if exists "Community creators update own communities" on public.communities;
create policy "Community creators update own communities"
  on public.communities for update
  to authenticated
  using (creator_id = auth.uid() or public.is_admin(auth.uid()))
  with check (creator_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Community creators delete own communities" on public.communities;
create policy "Community creators delete own communities"
  on public.communities for delete
  to authenticated
  using (creator_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "Community memberships readable by authenticated users" on public.community_members;
create policy "Community memberships readable by authenticated users"
  on public.community_members for select
  to authenticated
  using (true);

drop policy if exists "Users manage own community memberships" on public.community_members;
drop policy if exists "Users join communities as themselves" on public.community_members;
create policy "Users join communities as themselves"
  on public.community_members for insert
  to authenticated
  with check (member_id = auth.uid());

drop policy if exists "Users leave own community memberships" on public.community_members;
create policy "Users leave own community memberships"
  on public.community_members for delete
  to authenticated
  using (member_id = auth.uid());

-- ---- NOTIFICATIONS ----
drop policy if exists "Users view own notifications" on public.notifications;
create policy "Users view own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "System/authenticated insert notifications for target users" on public.notifications;
drop policy if exists "Users insert only self notifications" on public.notifications;
create policy "Users insert only self notifications"
  on public.notifications for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications"
  on public.notifications for delete
  to authenticated
  using (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 12. LEAST-PRIVILEGE GRANTS & REVOKES
-- ----------------------------------------------------------------------------
revoke all on schema public from public;
grant usage on schema public to anon, authenticated, service_role;

-- Clear default table & function privileges before issuing explicit grants
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

-- Anonymous health/preview read grants (RLS strictly limits rows: published events only, 0 profile rows)
grant select on table public.events, public.event_domains, public.profiles to anon;

-- Authenticated table grants (bounded per operation & guarded by RLS + triggers)
grant select, insert, update on table public.profiles to authenticated;
grant select on table public.campus_profiles to authenticated;
grant select, insert, update, delete on table public.events to authenticated;
grant select, insert, update, delete on table public.event_domains to authenticated;
grant select, insert, update on table public.event_registrations to authenticated;
grant select, insert, delete on table public.event_bookmarks to authenticated;
grant select, insert, update, delete on table public.notices to authenticated;
grant select, insert, update, delete on table public.lost_found_reports to authenticated;
grant select, insert on table public.lost_found_messages to authenticated;
grant select, insert, update, delete on table public.marketplace_listings to authenticated;
grant select, insert, update on table public.marketplace_inquiries to authenticated;
grant select, insert, update, delete on table public.travel_requests to authenticated;
grant select, insert, update on table public.travel_join_requests to authenticated;
grant select, insert, update, delete on table public.connections to authenticated;
grant select, insert, update, delete on table public.communities to authenticated;
grant select, insert, delete on table public.community_members to authenticated;
grant select, insert, update, delete on table public.notifications to authenticated;

-- Service role retains full administrative privileges
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
grant all on table private.profile_contacts, private.travel_flag_voters to service_role;

-- Explicit RPC / helper function EXECUTE grants (no PUBLIC or anon execution)
grant execute on function public.is_valid_rajagiri_email(text) to authenticated, service_role;
grant execute on function public.is_trusted_db_context() to authenticated, service_role;
grant execute on function public.is_admin(uuid) to authenticated, service_role;
grant execute on function public.is_approved_organizer(uuid) to authenticated, service_role;
grant execute on function public.profile_immutable_fields_unchanged(uuid, text, text, boolean, boolean) to authenticated, service_role;
grant execute on function public.flag_travel_request(uuid) to authenticated, service_role;
grant execute on function public.get_my_private_phone() to authenticated, service_role;
grant execute on function public.set_my_private_phone(text) to authenticated, service_role;
grant execute on function public.get_accepted_travel_buddy_contact(uuid) to authenticated, service_role;
grant execute on function public.increment_event_link_click(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 13. STORAGE BUCKET & HARDENED OBJECT POLICIES (`campus-media`)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'campus-media',
  'campus-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read access to campus media" on storage.objects;
create policy "Public read access to campus media"
  on storage.objects for select
  using (bucket_id = 'campus-media');

drop policy if exists "Authenticated users upload campus media to own folder" on storage.objects;
create policy "Authenticated users upload campus media to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'campus-media'
    and auth.uid()::text = (storage.foldername(name))[1]
    and (storage.foldername(name))[2] in ('event-banners', 'events', 'lost-found', 'marketplace', 'avatars', 'healthcheck')
    and lower(coalesce(storage.extension(name), '')) in ('jpg', 'jpeg', 'png', 'webp', 'gif')
    and coalesce(nullif(metadata->>'size', '')::bigint, 0) <= 5242880
  );

drop policy if exists "Authenticated users update own campus media" on storage.objects;
create policy "Authenticated users update own campus media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'campus-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'campus-media'
    and auth.uid()::text = (storage.foldername(name))[1]
    and (storage.foldername(name))[2] in ('event-banners', 'events', 'lost-found', 'marketplace', 'avatars', 'healthcheck')
    and lower(coalesce(storage.extension(name), '')) in ('jpg', 'jpeg', 'png', 'webp', 'gif')
    and coalesce(nullif(metadata->>'size', '')::bigint, 0) <= 5242880
  );

drop policy if exists "Authenticated users delete own campus media" on storage.objects;
create policy "Authenticated users delete own campus media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'campus-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- ----------------------------------------------------------------------------
-- 14. REALTIME PUBLICATIONS (Idempotent)
-- ----------------------------------------------------------------------------
do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array['events', 'notices', 'notifications', 'lost_found_reports', 'lost_found_messages', 'travel_join_requests', 'connections']
    loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      exception
        when duplicate_object then
          null;
      end;
    end loop;
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 15. RELOAD POSTGREST SCHEMA CACHE
-- ----------------------------------------------------------------------------
notify pgrst, 'reload schema';
