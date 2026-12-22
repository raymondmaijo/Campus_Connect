# Campus Connect

**One Campus. Everything Connected.**

Centralized campus networking, smart event discovery, verified official notices, lost & found matching, student marketplace, and travel buddy coordination built with React, TypeScript, Tailwind CSS, Express, and Supabase.

**Website Link: https://campus-connect-3404.ai.studio/ **

## Features Implemented

- **Authentication & Role-Based Access:** College email signup/verification, login/logout, student onboarding, and role-gated Organizer Console (`student` vs approved `organizer`/`admin`).
- **Personalized Dashboard & Smart Event Matching:** Prioritizes events by technical domains, interests, department, and semester eligibility with explicit explanation tags.
- **Events & Official Notices:** Search, multi-criteria filtering, bookmarking, registration & attendance tracking, banner uploads, and verified official vs club notice distinction.
- **Lost & Found:** Lost/Found reporting with automated potential match detection and protected in-app relay messaging.
- **Student Marketplace:** Sell, Exchange, and Free listings with multi-image uploads, sorting, category filters, and event ticket transfer rule compliance.
- **Travel Buddy:** Student trip coordination keeping personal contact details masked until companion requests are accepted.
- **Student Community:** Peer search by skills/domains, connection requests, project showcases, and interest-based communities.
- **Explicit Demo Mode Fallback:** When Supabase environment variables are absent, Campus Connect operates in an explicitly labeled local Demo Mode backed by browser `localStorage`.

## Supabase Setup

1. Create a Supabase project and open the **SQL Editor**.
2. Execute `supabase/migrations/001_campus_connect_schema.sql` to provision all tables (`profiles`, `events`, `event_domains`, `event_registrations`, `event_bookmarks`, `notices`, `lost_found_reports`, `lost_found_messages`, `marketplace_listings`, `marketplace_inquiries`, `travel_requests`, `travel_join_requests`, `connections`, `communities`, `community_members`, `notifications`), indexes, RLS policies, realtime publications, and the `campus-media` storage bucket.
3. Configure environment variables in `.env` or AI Studio Secrets:
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (optional, server-side only for `/api/admin/organizer-approval`)

## Local Development & Deployment

```bash
npm install
npm run lint
npm run dev
```

Production build and start:

```bash
npm run build
NODE_ENV=production npm start
```
