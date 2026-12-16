-- ============================================================================
-- Incremental Migration 002: Enforce Rajagiri Email Domains & Role Mapping
-- Students: @rajagiri.edu.in
-- Faculty & Event Clubs: @rajagiritech.edu.in
-- ============================================================================

alter table public.profiles
  drop constraint if exists chk_profiles_rajagiri_email;

alter table public.profiles
  add constraint chk_profiles_rajagiri_email
  check (lower(split_part(email, '@', 2)) in ('rajagiri.edu.in', 'rajagiritech.edu.in'))
  not valid;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_email text;
  email_domain text;
  assigned_role text;
  assigned_approved boolean;
begin
  normalized_email := lower(trim(coalesce(new.email, '')));
  email_domain := split_part(normalized_email, '@', 2);

  if email_domain = 'rajagiri.edu.in' then
    assigned_role := 'student';
    assigned_approved := false;
  elsif email_domain = 'rajagiritech.edu.in' then
    assigned_role := 'organizer';
    assigned_approved := true;
  else
    raise exception 'Only @rajagiri.edu.in (students) and @rajagiritech.edu.in (faculty and event clubs) email addresses are permitted.';
  end if;

  insert into public.profiles (id, email, full_name, avatar_url, role, organizer_approved, college_verified)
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

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (
    auth.uid() = id
    and lower(split_part(email, '@', 2)) in ('rajagiri.edu.in', 'rajagiritech.edu.in')
    and (
      (lower(split_part(email, '@', 2)) = 'rajagiri.edu.in' and role = 'student' and organizer_approved = false)
      or (lower(split_part(email, '@', 2)) = 'rajagiritech.edu.in' and role = 'organizer')
    )
  );

drop policy if exists "Users can update own profile without self-promoting role" on public.profiles;
create policy "Users can update own profile without self-promoting role"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and email = (select email from public.profiles where id = auth.uid())
    and role = (select role from public.profiles where id = auth.uid())
    and organizer_approved = (select organizer_approved from public.profiles where id = auth.uid())
  );
