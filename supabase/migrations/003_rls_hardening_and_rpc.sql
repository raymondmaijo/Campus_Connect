-- ============================================================================
-- Incremental Migration 003: Tighten Join/Connection RLS & Safe Moderation RPC
-- ============================================================================

-- 1. Only trip creators can accept or reject travel join requests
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
  );

-- 2. Only connection recipients can accept or reject incoming connection requests
drop policy if exists "Connection recipients or requesters update connections" on public.connections;
create policy "Connection recipients update connections"
  on public.connections for update
  to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- 3. Allow any authenticated campus member to flag a suspicious travel request
--    without opening up arbitrary UPDATEs on travel_requests rows.
create or replace function public.flag_travel_request(trip_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to flag a travel request.';
  end if;

  update public.travel_requests
  set flagged_count = flagged_count + 1
  where id = trip_id
  returning flagged_count into new_count;

  if new_count is null then
    raise exception 'Travel request not found.';
  end if;

  return new_count;
end;
$$;

revoke all on function public.flag_travel_request(uuid) from public;
grant execute on function public.flag_travel_request(uuid) to authenticated;
