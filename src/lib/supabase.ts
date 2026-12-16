import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const buildUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const buildPublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export let isSupabaseConfigured: boolean =
  Boolean(buildUrl) &&
  Boolean(buildPublishableKey) &&
  isValidHttpUrl(buildUrl) &&
  !buildUrl.includes('YOUR_SUPABASE') &&
  !buildPublishableKey.includes('YOUR_SUPABASE');

export let supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(buildUrl, buildPublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface PublicSupabaseConfigResponse {
  configured: boolean;
  supabaseUrl: string | null;
  supabasePublishableKey: string | null;
  missingVars: string[];
}

/**
 * Fetches public Supabase configuration from `/api/public-config` so server-side
 * `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` can bootstrap the browser client
 * without ever exposing `SUPABASE_SECRET_KEY`.
 */
export async function initializeSupabaseClient(): Promise<{
  configured: boolean;
  missingVars: string[];
  client: SupabaseClient | null;
}> {
  if (supabase && isSupabaseConfigured) {
    return { configured: true, missingVars: [], client: supabase };
  }

  try {
    const res = await fetch('/api/public-config', { credentials: 'same-origin' });
    if (!res.ok) {
      return {
        configured: false,
        missingVars: ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'],
        client: null,
      };
    }
    const payload = (await res.json()) as PublicSupabaseConfigResponse;
    if (
      payload.configured &&
      payload.supabaseUrl &&
      payload.supabasePublishableKey &&
      isValidHttpUrl(payload.supabaseUrl)
    ) {
      supabase = createClient(payload.supabaseUrl, payload.supabasePublishableKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      });
      isSupabaseConfigured = true;
      return { configured: true, missingVars: [], client: supabase };
    }

    return {
      configured: false,
      missingVars: payload.missingVars ?? ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'],
      client: null,
    };
  } catch {
    return {
      configured: false,
      missingVars: ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'],
      client: null,
    };
  }
}

export interface UploadResult {
  url: string;
  storageMode: 'supabase' | 'demo-local';
  error?: string;
}

/**
 * Uploads an image to Supabase Storage (`campus-media` bucket) when configured.
 * In Demo Mode, safely converts the selected file to a local preview data URL
 * and explicitly reports `storageMode: 'demo-local'`.
 */
export async function uploadCampusImage(
  file: File,
  folder: string,
  userId: string
): Promise<UploadResult> {
  if (!file.type.startsWith('image/')) {
    return {
      url: '',
      storageMode: isSupabaseConfigured ? 'supabase' : 'demo-local',
      error: 'Please select a valid image file.',
    };
  }

  if (file.size > 5 * 1024 * 1024) {
    return {
      url: '',
      storageMode: isSupabaseConfigured ? 'supabase' : 'demo-local',
      error: 'Image must be smaller than 5 MB.',
    };
  }

  if (supabase && isSupabaseConfigured) {
    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const filePath = `${userId}/${folder}/${crypto.randomUUID()}.${safeExt}`;
    const { error } = await supabase.storage.from('campus-media').upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

    if (error) {
      return { url: '', storageMode: 'supabase', error: error.message };
    }

    const { data } = supabase.storage.from('campus-media').getPublicUrl(filePath);
    return { url: data.publicUrl, storageMode: 'supabase' };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file locally.'));
    reader.readAsDataURL(file);
  });

  return { url: dataUrl, storageMode: 'demo-local' };
}
