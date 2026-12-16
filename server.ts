import 'dotenv/config';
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
      const { count, error } = await client
        .from('events')
        .select('id', { count: 'exact', head: true });

      if (error) {
        res.status(502).json({
          ok: false,
          connected: false,
          message: `Supabase query failed: ${error.message}`,
        });
        return;
      }

      res.json({
        ok: true,
        connected: true,
        publishedEventsAccessible: count ?? 0,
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
