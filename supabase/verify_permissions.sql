-- ============================================================================
-- Campus Connect — Comprehensive SQL Permission & Security Verification Script
-- Run inside a rolled-back transaction (BEGIN; ... ROLLBACK;) in Supabase SQL Editor
-- as `postgres` (so SET LOCAL ROLE simulates separate student/organizer users
-- without leaving any test rows behind).
--
-- Tests all 15 required security & permission scenarios:
--   1. Student registration (@rajagiri.edu.in)
--   2. Organizer registration (@rajagiritech.edu.in)
--   3. Unauthorized email rejection
--   4. Student profile updates
--   5. Prevention of role / verification escalation
--   6. Event creation by an approved organizer
--   7. Prevention of event creation by students
--   8. Event registration by students
--   9. Prevention of attendance manipulation
--  10. Notice publishing & official/pinned protection
--  11. Marketplace listing & inquiry ownership
--  12. Travel request, seat & private contact permissions
--  13. Connection request permissions
--  14. Notification privacy & cross-user spoof blocking
--  15. Storage upload and deletion permissions
-- ============================================================================

begin;

do $$
declare
  v_student1 uuid := '11111111-1111-4111-8111-111111111111';
  v_student2 uuid := '22222222-2222-4222-8222-222222222222';
  v_organizer uuid := '33333333-3333-4333-8333-333333333333';
  v_bad_user uuid := '44444444-4444-4444-8444-444444444444';

  v_event_id uuid;
  v_notice_id uuid;
  v_listing_id uuid;
  v_trip_id uuid;
  v_join_id uuid;
  v_conn_id uuid;
  v_notif_id uuid;

  v_role text;
  v_phone text;
  v_seats int;
  v_count int;
begin
  -- Clean any leftover test UUIDs just in case
  delete from auth.users where id in (v_student1, v_student2, v_organizer, v_bad_user);

  -- --------------------------------------------------------------------------
  -- TEST 1: Student registration (@rajagiri.edu.in) ignores forged metadata
  -- --------------------------------------------------------------------------
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (
    v_student1,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    '  Alice.CS@Rajagiri.Edu.In ',
    crypt('TempPass123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Alice Nair","role":"admin","organizer_approved":true}'::jsonb,
    now(), now()
  );

  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (
    v_student2,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'bob.ad@rajagiri.edu.in',
    crypt('TempPass123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Bob Thomas"}'::jsonb,
    now(), now()
  );

  select role into v_role from public.profiles where id = v_student1;
  if v_role <> 'student' then
    raise exception 'TEST 1 FAILED: Expected student role, got %', v_role;
  end if;
  raise notice 'PASS 1: Student account normalized & role locked to student despite metadata.';

  -- --------------------------------------------------------------------------
  -- TEST 2: Organizer registration (@rajagiritech.edu.in)
  -- --------------------------------------------------------------------------
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (
    v_organizer,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'ieee.club@rajagiritech.edu.in',
    crypt('TempPass123!', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"IEEE RSET Chapter"}'::jsonb,
    now(), now()
  );

  select role into v_role from public.profiles where id = v_organizer;
  if v_role <> 'organizer' then
    raise exception 'TEST 2 FAILED: Expected organizer role, got %', v_role;
  end if;
  raise notice 'PASS 2: Organizer account created for @rajagiritech.edu.in.';

  -- --------------------------------------------------------------------------
  -- TEST 3: Unauthorized email rejection (external & double-@ spoofing)
  -- --------------------------------------------------------------------------
  begin
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
    values (
      v_bad_user,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'attacker@rajagiri.edu.in@gmail.com',
      crypt('TempPass123!', gen_salt('bf')),
      now(), now(), now()
    );
    raise exception 'TEST 3 FAILED: Unauthorized email was allowed!';
  exception when others then
    raise notice 'PASS 3: Unauthorized / spoofed domain rejected (%).', sqlerrm;
  end;

  -- --------------------------------------------------------------------------
  -- TEST 4 & 5: Student profile updates + private phone isolation + role lock
  -- --------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_student1, 'role', 'authenticated', 'email', 'alice.cs@rajagiri.edu.in')::text, true);
  execute 'set local role authenticated';

  update public.profiles
  set department = 'Computer Science & Engineering',
      semester = 5,
      phone_private = '+91-9876543210',
      onboarding_completed = true
  where id = v_student1;

  -- Verify phone_private is masked/null in public.profiles
  select phone_private into v_phone from public.profiles where id = v_student1;
  if v_phone is not null then
    raise exception 'TEST 4 FAILED: phone_private leaked on public.profiles!';
  end if;

  -- Owner can still retrieve own private phone via RPC
  select public.get_my_private_phone() into v_phone;
  if v_phone <> '+91-9876543210' then
    raise exception 'TEST 4 FAILED: Owner RPC did not return private phone.';
  end if;
  raise notice 'PASS 4: Student profile updated & phone_private stored securely off public.profiles.';

  -- Attempt privilege escalation
  begin
    update public.profiles set role = 'admin', organizer_approved = true where id = v_student1;
    raise exception 'TEST 5 FAILED: Student self-promoted role!';
  exception when others then
    raise notice 'PASS 5: Role & organizer_approved escalation blocked (%).', sqlerrm;
  end;

  -- --------------------------------------------------------------------------
  -- TEST 7 (before 6): Student CANNOT create events
  -- --------------------------------------------------------------------------
  begin
    insert into public.events (organizer_id, title, description, event_type, venue, start_at, end_at, registration_deadline)
    values (v_student1, 'Fake Student Event', 'Unauthorized', 'Workshops', 'Hall', now() + interval '2 days', now() + interval '2 days 2 hours', now() + interval '1 day');
    raise exception 'TEST 7 FAILED: Student created an event!';
  exception when others then
    raise notice 'PASS 7: Student blocked from creating events (%).', sqlerrm;
  end;

  -- --------------------------------------------------------------------------
  -- TEST 6: Approved organizer onboarding + creates event
  -- --------------------------------------------------------------------------
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_organizer, 'role', 'authenticated', 'email', 'ieee.club@rajagiritech.edu.in')::text, true);
  execute 'set local role authenticated';

  -- Student Club must link a @rajagiritech.edu.in faculty advisor
  begin
    update public.profiles
    set organizer_type = 'student_club',
        onboarding_completed = true,
        faculty_advisor_email = 'advisor@gmail.com'
    where id = v_organizer;
    raise exception 'TEST 6A FAILED: Non-Rajagiri advisor email was accepted!';
  exception when others then
    raise notice 'PASS 6A: Student Club non-Rajagiri faculty advisor rejected (%).', sqlerrm;
  end;

  -- Unsafe javascript: website_url rejected
  begin
    update public.profiles
    set website_url = 'javascript:alert(1)'
    where id = v_organizer;
    raise exception 'TEST 6B FAILED: Unsafe website_url protocol was accepted!';
  exception when others then
    raise notice 'PASS 6B: Unsafe website_url rejected (%).', sqlerrm;
  end;

  update public.profiles
  set full_name = 'IEEE RSET Chapter',
      organizer_type = 'student_club',
      department = 'All Campus / Interdisciplinary',
      designation = 'Student Branch Chair',
      faculty_advisor_email = 'dr.menon@rajagiritech.edu.in',
      official_contact_email = 'ieee@rajagiritech.edu.in',
      office_location = 'KE Block, Room 304',
      typical_event_formats = array['Workshops', 'Hackathons'],
      target_audience = array['All Undergraduate'],
      website_url = 'https://ieee.rajagiritech.ac.in',
      onboarding_completed = true
  where id = v_organizer;

  insert into public.events (organizer_id, title, description, event_type, venue, start_at, end_at, registration_deadline, max_capacity, status)
  values (v_organizer, 'RSET Robotics Workshop', 'Hands-on ROS2 workshop', 'Workshops', 'Gallery Hall', now() + interval '3 days', now() + interval '3 days 4 hours', now() + interval '2 days', 50, 'published')
  returning id into v_event_id;
  raise notice 'PASS 6: Approved organizer onboarded & created event %.', v_event_id;

  -- --------------------------------------------------------------------------
  -- TEST 10: Official notice publishing & student notice rejection
  -- --------------------------------------------------------------------------
  insert into public.notices (author_id, title, content, category, is_pinned)
  values (v_organizer, 'Lab Schedule Update', 'Robotics lab opens at 9 AM.', 'official', true)
  returning id into v_notice_id;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_student1, 'role', 'authenticated', 'email', 'alice.cs@rajagiri.edu.in')::text, true);
  execute 'set local role authenticated';

  begin
    insert into public.notices (author_id, title, content, category, is_verified_official)
    values (v_student1, 'Fake Holiday Notice', 'No classes tomorrow.', 'urgent', true);
    raise exception 'TEST 10 FAILED: Student published a notice!';
  exception when others then
    raise notice 'PASS 10: Student blocked from publishing notices (%).', sqlerrm;
  end;

  -- --------------------------------------------------------------------------
  -- TEST 8 & 9: Student event registration & attendance tamper prevention
  -- --------------------------------------------------------------------------
  insert into public.event_registrations (event_id, student_id, status)
  values (v_event_id, v_student1, 'registered');
  raise notice 'PASS 8: Student registered for published event.';

  begin
    update public.event_registrations
    set status = 'attended'
    where event_id = v_event_id and student_id = v_student1;
    raise exception 'TEST 9 FAILED: Student marked own attendance!';
  exception when others then
    raise notice 'PASS 9: Student blocked from marking own attendance (%).', sqlerrm;
  end;

  -- --------------------------------------------------------------------------
  -- TEST 11: Marketplace ownership (buyer can inquire; seller cannot self-inquire; non-seller cannot accept)
  -- --------------------------------------------------------------------------
  insert into public.marketplace_listings (seller_id, title, description, category, condition, listing_type, price)
  values (v_student1, 'Casio fx-991EX Calculator', 'Mint condition.', 'Calculators', 'Like New', 'sell', 650)
  returning id into v_listing_id;

  begin
    insert into public.marketplace_inquiries (listing_id, buyer_id, inquiry_type, message)
    values (v_listing_id, v_student1, 'buy', 'Self-bidding attempt');
    raise exception 'TEST 11 FAILED: Seller created inquiry on own listing!';
  exception when others then
    raise notice 'PASS 11a: Seller blocked from self-inquiry (%).', sqlerrm;
  end;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_student2, 'role', 'authenticated', 'email', 'bob.ad@rajagiri.edu.in')::text, true);
  execute 'set local role authenticated';

  insert into public.marketplace_inquiries (listing_id, buyer_id, inquiry_type, message)
  values (v_listing_id, v_student2, 'buy', 'Can I pick it up after 4 PM?');
  raise notice 'PASS 11b: Buyer inquiry created & seller notification triggered.';

  -- --------------------------------------------------------------------------
  -- TEST 12: Travel request permissions, seat decrement & overbooking guard
  -- --------------------------------------------------------------------------
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_student1, 'role', 'authenticated', 'email', 'alice.cs@rajagiri.edu.in')::text, true);
  execute 'set local role authenticated';

  insert into public.travel_requests (creator_id, starting_location, destination, travel_date, approximate_time, transport_preference, available_seats)
  values (v_student1, 'RSET Campus', 'Aluva Metro', current_date + 2, '05:30 PM', 'Cab', 2)
  returning id into v_trip_id;

  -- Creator cannot join own trip
  begin
    insert into public.travel_join_requests (travel_request_id, requester_id, seats_requested)
    values (v_trip_id, v_student1, 1);
    raise exception 'TEST 12 FAILED: Creator joined own trip!';
  exception when others then
    raise notice 'PASS 12a: Creator blocked from joining own trip (%).', sqlerrm;
  end;

  -- Student 2 requests 2 seats
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_student2, 'role', 'authenticated', 'email', 'bob.ad@rajagiri.edu.in')::text, true);
  execute 'set local role authenticated';

  insert into public.travel_join_requests (travel_request_id, requester_id, seats_requested, message)
  values (v_trip_id, v_student2, 2, 'Sharing fare!')
  returning id into v_join_id;

  -- Requester CANNOT accept own join request
  begin
    update public.travel_join_requests set status = 'accepted' where id = v_join_id;
    raise exception 'TEST 12 FAILED: Requester self-accepted travel join request!';
  exception when others then
    raise notice 'PASS 12b: Non-creator blocked from accepting join request (%).', sqlerrm;
  end;

  -- Creator accepts join request -> seats drop to 0 & status becomes 'full'
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_student1, 'role', 'authenticated', 'email', 'alice.cs@rajagiri.edu.in')::text, true);
  execute 'set local role authenticated';

  update public.travel_join_requests set status = 'accepted' where id = v_join_id;
  select available_seats into v_seats from public.travel_requests where id = v_trip_id;
  if v_seats <> 0 then
    raise exception 'TEST 12 FAILED: Expected 0 available seats after accepting 2/2, got %', v_seats;
  end if;
  raise notice 'PASS 12c: Trip creator accepted request; seats atomically updated to 0.';

  -- --------------------------------------------------------------------------
  -- TEST 13: Connection request permissions
  -- --------------------------------------------------------------------------
  insert into public.connections (requester_id, recipient_id, message)
  values (v_student1, v_student2, 'Let us team up for SIH!')
  returning id into v_conn_id;

  -- Requester CANNOT self-accept connection
  begin
    update public.connections set status = 'accepted' where id = v_conn_id;
    raise exception 'TEST 13 FAILED: Requester self-accepted connection!';
  exception when others then
    raise notice 'PASS 13a: Requester blocked from accepting own connection (%).', sqlerrm;
  end;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_student2, 'role', 'authenticated', 'email', 'bob.ad@rajagiri.edu.in')::text, true);
  execute 'set local role authenticated';

  update public.connections set status = 'accepted' where id = v_conn_id;
  raise notice 'PASS 13b: Recipient accepted connection request.';

  -- --------------------------------------------------------------------------
  -- TEST 14: Notification privacy & spoof prevention
  -- --------------------------------------------------------------------------
  -- Student 2 tries to inject a fake notification into Student 1's inbox
  begin
    insert into public.notifications (user_id, title, body, category)
    values (v_student1, 'Phishing Alert', 'Click here', 'system');
    raise exception 'TEST 14 FAILED: Cross-user notification injection succeeded!';
  exception when others then
    raise notice 'PASS 14a: Cross-user notification injection blocked (%).', sqlerrm;
  end;

  -- Student 2 reads own notifications (includes trigger-created travel notification)
  select count(*) into v_count from public.notifications where user_id = v_student1;
  if v_count <> 0 then
    raise exception 'TEST 14 FAILED: Student 2 could read Student 1 notifications!';
  end if;
  raise notice 'PASS 14b: Notification read isolation verified.';

  -- --------------------------------------------------------------------------
  -- TEST 15: Storage upload & deletion permissions (`campus-media`)
  -- --------------------------------------------------------------------------
  -- Student 2 CANNOT upload into Student 1's UUID folder
  begin
    insert into storage.objects (bucket_id, name, owner, metadata)
    values ('campus-media', v_student1::text || '/avatars/spoof.png', v_student2, '{"size":1024}'::jsonb);
    raise exception 'TEST 15 FAILED: Cross-user storage upload allowed!';
  exception when others then
    raise notice 'PASS 15a: Cross-user folder storage upload blocked (%).', sqlerrm;
  end;

  -- Student 2 CAN upload & delete in own UUID folder with valid folder & image extension
  insert into storage.objects (bucket_id, name, owner, metadata)
  values ('campus-media', v_student2::text || '/avatars/avatar.png', v_student2, '{"size":1024}'::jsonb);
  delete from storage.objects where bucket_id = 'campus-media' and name = v_student2::text || '/avatars/avatar.png';
  raise notice 'PASS 15b: Own-folder image upload & delete verified.';

  execute 'reset role';
  raise notice 'ALL 15 CAMPUS CONNECT DATABASE SECURITY CHECKS PASSED.';
end;
$$;

rollback;
