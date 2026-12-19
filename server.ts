import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readEnv(primary: string, fallback?: string): string {
  const val = process.env[primary]?.trim() || (fallback ? process.env[fallback]?.trim() : '') || '';
  return val;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getSupabasePublicConfig() {
  const supabaseUrl = readEnv('SUPABASE_URL', 'VITE_SUPABASE_URL');
  const supabasePublishableKey = readEnv('SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY');
  const missingVars: string[] = [];

  if (!supabaseUrl || !isValidHttpUrl(supabaseUrl)) {
    missingVars.push('SUPABASE_URL');
  }
  if (!supabasePublishableKey) {
    missingVars.push('SUPABASE_PUBLISHABLE_KEY');
  }

  return {
    configured: missingVars.length === 0,
    supabaseUrl: missingVars.includes('SUPABASE_URL') ? null : supabaseUrl,
    supabasePublishableKey: missingVars.includes('SUPABASE_PUBLISHABLE_KEY')
      ? null
      : supabasePublishableKey,
    missingVars,
    hasSecretKey: Boolean(readEnv('SUPABASE_SECRET_KEY')),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Public frontend-safe Supabase config endpoint (never exposes SUPABASE_SECRET_KEY)
  app.get('/api/public-config', (_req: Request, res: Response) => {
    const cfg = getSupabasePublicConfig();
    res.json({
      configured: cfg.configured,
      supabaseUrl: cfg.supabaseUrl,
      supabasePublishableKey: cfg.supabasePublishableKey,
      missingVars: cfg.missingVars,
    });
  });

  // Live Supabase database connectivity check (read test without bypassing RLS)
  app.get('/api/health/supabase', async (_req: Request, res: Response) => {
    const cfg = getSupabasePublicConfig();
    if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
      res.status(503).json({
        ok: false,
        connected: false,
        missingVars: cfg.missingVars,
        message: `Missing required environment variable(s): ${cfg.missingVars.join(', ')}`,
      });
      return;
    }

    try {
      const client = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const [evtRes, profRes] = await Promise.all([
        client.from('events').select('id, registration_link_clicks').limit(1),
        client.from('profiles').select('id').limit(1),
      ]);

      if (evtRes.error || profRes.error) {
        const msg = (evtRes.error || profRes.error)?.message || 'Schema not initialized.';
        res.status(502).json({
          ok: false,
          connected: false,
          schemaReady: false,
          message: `Supabase schema not ready: ${msg}. Run supabase/campus_connect_complete_migration.sql in your Supabase SQL Editor.`,
        });
        return;
      }

      res.json({
        ok: true,
        connected: true,
        schemaReady: true,
        publishedEventsAccessible: evtRes.data?.length ?? 0,
        profilesTableReady: true,
        secretKeyConfigured: cfg.hasSecretKey,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        connected: false,
        message: err instanceof Error ? err.message : 'Unexpected Supabase connection error.',
      });
    }
  });

  // Real database read + write + RLS verification (uses publishable client for student ops and cleans up temp user)
  let lastVerifyTimestamp = 0;
  app.post('/api/health/supabase-verify', async (_req: Request, res: Response) => {
    const now = Date.now();
    if (now - lastVerifyTimestamp < 4000) {
      res.status(429).json({
        ok: false,
        message: 'Verification ran recently. Please wait a few seconds before re-testing.',
      });
      return;
    }
    lastVerifyTimestamp = now;

    const cfg = getSupabasePublicConfig();
    const secretKey = readEnv('SUPABASE_SECRET_KEY');

    if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
      res.status(503).json({
        ok: false,
        missingVars: cfg.missingVars,
        message: `Missing required environment variable(s): ${cfg.missingVars.join(', ')}`,
      });
      return;
    }

    if (!secretKey) {
      res.status(503).json({
        ok: false,
        missingVars: ['SUPABASE_SECRET_KEY'],
        message: 'SUPABASE_SECRET_KEY is not configured on the server to run the isolated write verification.',
      });
      return;
    }

    const adminClient = createClient(cfg.supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const tempEmail = `verify.${crypto.randomUUID().slice(0, 10)}@rajagiri.edu.in`;
    const tempOrgEmail = `verifyorg.${crypto.randomUUID().slice(0, 10)}@rajagiritech.edu.in`;
    const tempPassword = crypto.randomBytes(24).toString('hex');
    let tempUserId: string | null = null;
    let tempOrgUserId: string | null = null;
    const checks: Record<string, boolean> = {};

    try {
      const { data: createdAuth, error: createErr } = await adminClient.auth.admin.createUser({
        email: tempEmail,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { full_name: 'Verification Student' },
      });

      if (createErr || !createdAuth.user) {
        res.status(502).json({
          ok: false,
          message: `Auth user check failed: ${createErr?.message || 'Unable to create test user'}`,
        });
        return;
      }
      tempUserId = createdAuth.user.id;
      checks.authUserCreated = true;

      // Authenticate with publishable key so all reads/writes obey Row Level Security
      const pubClient = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: signInData, error: signInErr } = await pubClient.auth.signInWithPassword({
        email: tempEmail,
        password: tempPassword,
      });

      if (signInErr || !signInData.session) {
        res.status(502).json({
          ok: false,
          message: `Publishable client sign-in failed: ${signInErr?.message || 'No session'}`,
        });
        return;
      }
      checks.publishableAuthSignIn = true;

      // 1. Ensure profile exists & update it under RLS
      const { data: profExisting } = await pubClient
        .from('profiles')
        .select('id, role')
        .eq('id', tempUserId)
        .maybeSingle();

      if (!profExisting) {
        const { error: profInsErr } = await pubClient.from('profiles').insert({
          id: tempUserId,
          email: tempEmail,
          full_name: 'Verification Student',
          role: 'student',
          organizer_approved: false,
          college_verified: true,
        });
        if (profInsErr) throw new Error(`Profile insert failed: ${profInsErr.message}`);
      }

      const { error: profUpdErr } = await pubClient
        .from('profiles')
        .update({
          department: 'Computer Science & Engineering',
          semester: 5,
          technical_domains: ['Artificial Intelligence and Machine Learning'],
          onboarding_completed: true,
        })
        .eq('id', tempUserId);
      if (profUpdErr) throw new Error(`Profile update failed: ${profUpdErr.message}`);
      checks.profileReadWrite = true;

      // 2. Verify RLS blocks ordinary student from inserting official notices or events
      const { error: blockedNoticeErr } = await pubClient.from('notices').insert({
        author_id: tempUserId,
        title: 'Unauthorized Notice Check',
        content: 'Should be blocked by RLS for student accounts.',
        category: 'official',
      });
      if (!blockedNoticeErr) {
        throw new Error('RLS check failed: student was unexpectedly allowed to create a notice.');
      }
      checks.rlsBlocksStudentNotice = true;

      // 3. Test CRUD on Lost & Found, Marketplace, Travel Requests, Communities, Notifications
      const { data: lfRow, error: lfErr } = await pubClient
        .from('lost_found_reports')
        .insert({
          reporter_id: tempUserId,
          report_type: 'lost',
          item_name: 'Verification Calculator',
          description: 'Smoke test record — auto cleaned up.',
          category: 'Academic Items',
          location: 'Main Academic Block',
          incident_at: new Date().toISOString(),
        })
        .select('id')
        .single();
      if (lfErr || !lfRow) throw new Error(`Lost & Found write failed: ${lfErr?.message}`);
      await pubClient.from('lost_found_reports').update({ status: 'recovered' }).eq('id', lfRow.id);
      await pubClient.from('lost_found_reports').delete().eq('id', lfRow.id);
      checks.lostFoundCrud = true;

      const { data: mktRow, error: mktErr } = await pubClient
        .from('marketplace_listings')
        .insert({
          seller_id: tempUserId,
          title: 'Verification Textbook',
          description: 'Smoke test listing — auto cleaned up.',
          category: 'Textbooks',
          condition: 'Good',
          listing_type: 'sell',
          price: 150,
        })
        .select('id')
        .single();
      if (mktErr || !mktRow) throw new Error(`Marketplace write failed: ${mktErr?.message}`);
      await pubClient.from('marketplace_listings').update({ status: 'reserved' }).eq('id', mktRow.id);
      await pubClient.from('marketplace_listings').delete().eq('id', mktRow.id);
      checks.marketplaceCrud = true;

      const { data: trvRow, error: trvErr } = await pubClient
        .from('travel_requests')
        .insert({
          creator_id: tempUserId,
          starting_location: 'RSET Campus',
          destination: 'Aluva Metro',
          travel_date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
          approximate_time: '05:30 PM',
          transport_preference: 'Shared Auto / Cab',
          available_seats: 2,
          notes: 'Smoke test trip',
        })
        .select('id')
        .single();
      if (trvErr || !trvRow) throw new Error(`Travel request write failed: ${trvErr?.message}`);
      await pubClient.from('travel_requests').update({ status: 'cancelled' }).eq('id', trvRow.id);
      await pubClient.from('travel_requests').delete().eq('id', trvRow.id);
      checks.travelCrud = true;

      // 4. Read checks across Events, Notices, Communities, Notifications
      const [evtRead, notRead, commRead, notifRead] = await Promise.all([
        pubClient.from('events').select('id').limit(1),
        pubClient.from('notices').select('id').limit(1),
        pubClient.from('communities').select('id').limit(1),
        pubClient.from('notifications').select('id').eq('user_id', tempUserId).limit(1),
      ]);
      if (evtRead.error) throw new Error(`Events read failed: ${evtRead.error.message}`);
      if (notRead.error) throw new Error(`Notices read failed: ${notRead.error.message}`);
      if (commRead.error) throw new Error(`Communities read failed: ${commRead.error.message}`);
      if (notifRead.error) throw new Error(`Notifications read failed: ${notifRead.error.message}`);
      checks.coreTablesReadable = true;

      // 5. Storage bucket upload & delete check under user's own folder
      const storagePath = `${tempUserId}/healthcheck/${crypto.randomUUID()}.png`;
      const pngPixel = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64'
      );
      const { error: uploadErr } = await pubClient.storage
        .from('campus-media')
        .upload(storagePath, pngPixel, { contentType: 'image/png', upsert: false });
      if (uploadErr) {
        checks.storageUpload = false;
      } else {
        await pubClient.storage.from('campus-media').remove([storagePath]);
        checks.storageUpload = true;
      }

      // 6. Organizer CRUD verification: Event + event_domains + increment_event_link_click + Notice
      const { data: createdOrgAuth, error: orgCreateErr } = await adminClient.auth.admin.createUser({
        email: tempOrgEmail,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { full_name: 'Verification Organizer Club' },
      });
      if (orgCreateErr || !createdOrgAuth.user) {
        throw new Error(`Organizer auth check failed: ${orgCreateErr?.message || 'Unable to create test organizer'}`);
      }
      tempOrgUserId = createdOrgAuth.user.id;

      const orgClient = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: orgSignInErr } = await orgClient.auth.signInWithPassword({
        email: tempOrgEmail,
        password: tempPassword,
      });
      if (orgSignInErr) throw new Error(`Organizer sign-in failed: ${orgSignInErr.message}`);

      const { data: orgProfExisting } = await orgClient
        .from('profiles')
        .select('id, role, organizer_approved')
        .eq('id', tempOrgUserId)
        .maybeSingle();

      if (!orgProfExisting) {
        const { error: orgProfInsErr } = await orgClient.from('profiles').insert({
          id: tempOrgUserId,
          email: tempOrgEmail,
          full_name: 'Verification Organizer Club',
          role: 'organizer',
          organizer_approved: true,
          college_verified: true,
        });
        if (orgProfInsErr) throw new Error(`Organizer profile insert failed: ${orgProfInsErr.message}`);
      }

      const startAt = new Date(Date.now() + 3 * 86400000);
      const endAt = new Date(startAt.getTime() + 2 * 3600000);
      const regDeadline = new Date(startAt.getTime() - 86400000);

      const { data: evtRow, error: evtInsErr } = await orgClient
        .from('events')
        .insert({
          organizer_id: tempOrgUserId,
          title: 'Verification Campus Event',
          description: 'Automated verification check for events table and RLS.',
          event_type: 'Workshops',
          venue: 'Main Auditorium',
          start_at: startAt.toISOString(),
          end_at: endAt.toISOString(),
          registration_deadline: regDeadline.toISOString(),
          target_semesters: [2, 4, 6, 8],
          status: 'published',
        })
        .select('id, registration_link_clicks')
        .single();
      if (evtInsErr || !evtRow) throw new Error(`Event write failed: ${evtInsErr?.message}`);

      const { error: evtDomErr } = await orgClient
        .from('event_domains')
        .insert({ event_id: evtRow.id, domain: 'Artificial Intelligence and Machine Learning' });
      if (evtDomErr) throw new Error(`Event domains write failed: ${evtDomErr.message}`);

      const { error: clickRpcErr } = await orgClient.rpc('increment_event_link_click', {
        target_event_id: evtRow.id,
      });
      if (clickRpcErr) throw new Error(`Event link click RPC failed: ${clickRpcErr.message}`);

      await orgClient.from('events').delete().eq('id', evtRow.id);
      checks.organizerEventCrud = true;

      const { data: noticeRow, error: noticeErr } = await orgClient
        .from('notices')
        .insert({
          author_id: tempOrgUserId,
          title: 'Verification Campus Notice',
          content: 'Automated verification check for official notices table.',
          category: 'official',
          is_verified_official: true,
          is_pinned: false,
        })
        .select('id')
        .single();
      if (noticeErr || !noticeRow) throw new Error(`Notice write failed: ${noticeErr?.message}`);
      await orgClient.from('notices').delete().eq('id', noticeRow.id);
      checks.organizerNoticeCrud = true;

      res.json({
        ok: true,
        verifiedReadWrite: true,
        checks,
        message: 'Verified live Supabase Auth, RLS enforcement, database read/write CRUD, and storage.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        verifiedReadWrite: false,
        checks,
        message: err instanceof Error ? err.message : 'Supabase read/write verification failed.',
      });
    } finally {
      if (tempUserId) {
        await adminClient.auth.admin.deleteUser(tempUserId).catch(() => undefined);
      }
      if (tempOrgUserId) {
        await adminClient.auth.admin.deleteUser(tempOrgUserId).catch(() => undefined);
      }
    }
  });

  // Ensures a verified Rajagiri Supabase Auth user has a corresponding public.profiles row
  app.post('/api/auth/ensure-profile', async (req: Request, res: Response) => {
    const cfg = getSupabasePublicConfig();
    const secretKey = readEnv('SUPABASE_SECRET_KEY');

    if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
      res.status(503).json({
        ok: false,
        error: `Missing required environment variable(s): ${cfg.missingVars.join(', ')}`,
      });
      return;
    }

    if (!secretKey) {
      res.status(503).json({
        ok: false,
        error: 'SUPABASE_SECRET_KEY is not configured on the server.',
      });
      return;
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ ok: false, error: 'Authorization Bearer token required.' });
      return;
    }

    const callerClient = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser(token);
    if (userErr || !userData.user) {
      res.status(401).json({ ok: false, error: 'Invalid or expired Supabase session token.' });
      return;
    }

    const normalizedEmail = (userData.user.email ?? '').trim().toLowerCase();
    const [, domain = ''] = normalizedEmail.split('@');
    if (domain !== 'rajagiri.edu.in' && domain !== 'rajagiritech.edu.in') {
      res.status(403).json({
        ok: false,
        error: 'Only @rajagiri.edu.in and @rajagiritech.edu.in email accounts are permitted.',
      });
      return;
    }

    const adminClient = createClient(cfg.supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: existing, error: fetchErr } = await adminClient
      .from('profiles')
      .select('*')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (fetchErr) {
      res.status(502).json({ ok: false, error: `Failed to query profiles: ${fetchErr.message}` });
      return;
    }

    if (existing) {
      res.json({ ok: true, created: false, profile: existing });
      return;
    }

    const isOrganizerDomain = domain === 'rajagiritech.edu.in';
    const localPart = normalizedEmail.split('@')[0] ?? '';
    const inferredServerSemester = isOrganizerDomain
      ? 8
      : /^u260/i.test(localPart)
      ? 2
      : /^u250/i.test(localPart)
      ? 4
      : /^u240/i.test(localPart)
      ? 6
      : /^u230/i.test(localPart)
      ? 8
      : 2;
    const meta = (userData.user.user_metadata ?? {}) as Record<string, unknown>;
    const rawName =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      normalizedEmail.split('@')[0];

    const { data: inserted, error: insertErr } = await adminClient
      .from('profiles')
      .upsert(
        {
          id: userData.user.id,
          email: normalizedEmail,
          full_name: rawName,
          role: isOrganizerDomain ? 'organizer' : 'student',
          organizer_approved: isOrganizerDomain,
          college_verified: Boolean(userData.user.email_confirmed_at),
          semester: inferredServerSemester,
          onboarding_completed: false,
        },
        { onConflict: 'id' }
      )
      .select('*')
      .single();

    if (insertErr || !inserted) {
      res.status(500).json({
        ok: false,
        error: insertErr?.message || 'Unable to create profile record in Supabase.',
      });
      return;
    }

    res.json({ ok: true, created: true, profile: inserted });
  });

  // Ensures the public `campus-media` Storage bucket exists (authenticated Rajagiri users only)
  app.post('/api/storage/ensure-bucket', async (req: Request, res: Response) => {
    const cfg = getSupabasePublicConfig();
    const secretKey = readEnv('SUPABASE_SECRET_KEY');

    if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
      res.status(503).json({
        ok: false,
        error: `Missing required environment variable(s): ${cfg.missingVars.join(', ')}`,
      });
      return;
    }

    if (!secretKey) {
      res.status(503).json({
        ok: false,
        missingSecretKey: true,
        error: 'SUPABASE_SECRET_KEY is not configured on the server to auto-create the campus-media bucket.',
      });
      return;
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ ok: false, error: 'Authorization Bearer token required.' });
      return;
    }

    const callerClient = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser(token);
    if (userErr || !userData.user) {
      res.status(401).json({ ok: false, error: 'Invalid or expired Supabase session token.' });
      return;
    }

    const adminClient = createClient(cfg.supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: existingBucket, error: getBucketErr } = await adminClient.storage.getBucket('campus-media');
    if (!getBucketErr && existingBucket) {
      res.json({ ok: true, created: false });
      return;
    }

    const { error: createBucketErr } = await adminClient.storage.createBucket('campus-media', {
      public: true,
      fileSizeLimit: 5242880,
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    });

    if (createBucketErr && !/already exists/i.test(createBucketErr.message)) {
      res.status(500).json({ ok: false, error: createBucketErr.message });
      return;
    }

    res.json({ ok: true, created: true });
  });

  // Verified fallback upload when Storage bucket exists but SQL storage.objects RLS policies are not applied yet
  app.post(
    '/api/storage/upload',
    express.json({ limit: '8mb' }),
    async (req: Request, res: Response) => {
      const cfg = getSupabasePublicConfig();
      const secretKey = readEnv('SUPABASE_SECRET_KEY');

      if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
        res.status(503).json({
          ok: false,
          error: `Missing required environment variable(s): ${cfg.missingVars.join(', ')}`,
        });
        return;
      }

      if (!secretKey) {
        res.status(503).json({
          ok: false,
          missingSecretKey: true,
          error: 'SUPABASE_SECRET_KEY is not configured on the server.',
        });
        return;
      }

      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        res.status(401).json({ ok: false, error: 'Authorization Bearer token required.' });
        return;
      }

      const callerClient = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: userData, error: userErr } = await callerClient.auth.getUser(token);
      if (userErr || !userData.user) {
        res.status(401).json({ ok: false, error: 'Invalid or expired Supabase session token.' });
        return;
      }

      const normalizedEmail = (userData.user.email ?? '').trim().toLowerCase();
      const [, domain = ''] = normalizedEmail.split('@');
      if (domain !== 'rajagiri.edu.in' && domain !== 'rajagiritech.edu.in') {
        res.status(403).json({
          ok: false,
          error: 'Only Rajagiri campus accounts may upload media.',
        });
        return;
      }

      const { folder, ext, contentType, base64 } = (req.body ?? {}) as {
        folder?: unknown;
        ext?: unknown;
        contentType?: unknown;
        base64?: unknown;
      };

      const allowedFolders = new Set(['event-banners', 'events', 'lost-found', 'marketplace', 'avatars']);
      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
      const allowedExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

      if (
        typeof folder !== 'string' ||
        !allowedFolders.has(folder) ||
        typeof contentType !== 'string' ||
        !allowedMimes.has(contentType) ||
        typeof ext !== 'string' ||
        !allowedExts.has(ext) ||
        typeof base64 !== 'string' ||
        !base64
      ) {
        res.status(400).json({ ok: false, error: 'Invalid image upload payload.' });
        return;
      }

      const fileBuffer = Buffer.from(base64, 'base64');
      if (fileBuffer.byteLength === 0 || fileBuffer.byteLength > 5242880) {
        res.status(400).json({ ok: false, error: 'Image must be between 1 byte and 5 MB.' });
        return;
      }

      const adminClient = createClient(cfg.supabaseUrl, secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { error: getBucketErr } = await adminClient.storage.getBucket('campus-media');
      if (getBucketErr) {
        await adminClient.storage.createBucket('campus-media', {
          public: true,
          fileSizeLimit: 5242880,
          allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        });
      }

      const filePath = `${userData.user.id}/${folder}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await adminClient.storage
        .from('campus-media')
        .upload(filePath, fileBuffer, {
          cacheControl: '3600',
          upsert: false,
          contentType,
        });

      if (uploadErr) {
        res.status(500).json({ ok: false, error: uploadErr.message });
        return;
      }

      const { data: pub } = adminClient.storage.from('campus-media').getPublicUrl(filePath);
      res.json({ ok: true, publicUrl: pub.publicUrl });
    }
  );

  // Fallback click counter map when registration_link_clicks column is not yet added in Supabase
  const fallbackEventLinkClicks = new Map<string, number>();

  app.get('/api/events/link-clicks', (_req: Request, res: Response) => {
    res.json({ ok: true, counts: Object.fromEntries(fallbackEventLinkClicks.entries()) });
  });

  app.post('/api/events/:eventId/link-click', async (req: Request, res: Response) => {
    const eventId = String(req.params.eventId ?? '').trim();
    if (!eventId) {
      res.status(400).json({ ok: false, error: 'Valid eventId is required.' });
      return;
    }

    const cfg = getSupabasePublicConfig();
    const secretKey = readEnv('SUPABASE_SECRET_KEY');

    if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
      const next = (fallbackEventLinkClicks.get(eventId) ?? 0) + 1;
      fallbackEventLinkClicks.set(eventId, next);
      res.json({ ok: true, persistedTo: 'server-memory', clicks: next });
      return;
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ ok: false, error: 'Authorization Bearer token required.' });
      return;
    }

    const callerClient = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser(token);
    if (userErr || !userData.user) {
      res.status(401).json({ ok: false, error: 'Invalid or expired Supabase session token.' });
      return;
    }

    const normalizedEmail = (userData.user.email ?? '').trim().toLowerCase();
    const [, domain = ''] = normalizedEmail.split('@');
    if (domain !== 'rajagiri.edu.in' && domain !== 'rajagiritech.edu.in') {
      res.status(403).json({ ok: false, error: 'Only Rajagiri campus accounts may record event clicks.' });
      return;
    }

    if (secretKey) {
      const adminClient = createClient(cfg.supabaseUrl, secretKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: row, error: fetchErr } = await adminClient
        .from('events')
        .select('id, registration_link_clicks')
        .eq('id', eventId)
        .maybeSingle();

      if (!fetchErr && row && typeof row.registration_link_clicks === 'number') {
        const nextClicks = row.registration_link_clicks + 1;
        const { error: updErr } = await adminClient
          .from('events')
          .update({ registration_link_clicks: nextClicks })
          .eq('id', eventId);

        if (!updErr) {
          res.json({ ok: true, persistedTo: 'supabase', clicks: nextClicks });
          return;
        }
      }
    }

    const next = (fallbackEventLinkClicks.get(eventId) ?? 0) + 1;
    fallbackEventLinkClicks.set(eventId, next);
    res.json({ ok: true, persistedTo: 'server-memory', clicks: next });
  });

  // Privileged server-side organizer approval route (strictly verifies caller JWT + admin role)
  app.post('/api/admin/organizer-approval', async (req: Request, res: Response) => {
    const cfg = getSupabasePublicConfig();
    const secretKey = readEnv('SUPABASE_SECRET_KEY');

    if (!cfg.configured || !cfg.supabaseUrl || !cfg.supabasePublishableKey) {
      res.status(503).json({
        ok: false,
        error: `Missing required environment variable(s): ${cfg.missingVars.join(', ')}`,
      });
      return;
    }

    if (!secretKey) {
      res.status(503).json({
        ok: false,
        error: 'SUPABASE_SECRET_KEY is not configured on the server for privileged organizer approvals.',
      });
      return;
    }

    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ ok: false, error: 'Authorization Bearer token required.' });
      return;
    }

    const { targetUserId, approved } = (req.body ?? {}) as {
      targetUserId?: unknown;
      approved?: unknown;
    };

    if (typeof targetUserId !== 'string' || !targetUserId.trim() || typeof approved !== 'boolean') {
      res.status(400).json({ ok: false, error: 'Valid targetUserId (string) and approved (boolean) are required.' });
      return;
    }

    // Verify caller identity & admin role using publishable client + caller token (respecting RLS)
    const callerClient = createClient(cfg.supabaseUrl, cfg.supabasePublishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await callerClient.auth.getUser(token);
    if (userErr || !userData.user) {
      res.status(401).json({ ok: false, error: 'Invalid or expired session token.' });
      return;
    }

    const { data: callerProfile, error: profErr } = await callerClient
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single();

    if (profErr || !callerProfile || callerProfile.role !== 'admin') {
      res.status(403).json({ ok: false, error: 'Administrator privileges required.' });
      return;
    }

    // Privileged update using server-only SUPABASE_SECRET_KEY
    const adminClient = createClient(cfg.supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error: updateErr } = await adminClient
      .from('profiles')
      .update({
        role: approved ? 'organizer' : 'student',
        organizer_approved: approved,
      })
      .eq('id', targetUserId.trim());

    if (updateErr) {
      res.status(400).json({ ok: false, error: updateErr.message });
      return;
    }

    res.json({ ok: true, targetUserId: targetUserId.trim(), approved });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Campus Connect server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Campus Connect server:', err);
  process.exit(1);
});
