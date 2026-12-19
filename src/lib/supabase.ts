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

const ALLOWED_SUPABASE_MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

function readFileAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file locally.'));
    reader.readAsDataURL(blob);
  });
}

async function normalizeImageBlob(
  file: File,
  options: { maxDimension: number; quality: number; preferPng?: boolean }
): Promise<{ blob: Blob; contentType: string; ext: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });

    const srcWidth = img.naturalWidth || img.width || 1;
    const srcHeight = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, options.maxDimension / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to initialize image processor.');
    }

    const usePng = Boolean(options.preferPng);
    const targetMime = usePng ? 'image/png' : 'image/jpeg';
    if (!usePng) {
      // Fill white background for transparent PNG/WebP sources converted to JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, usePng ? undefined : options.quality)
    );
    if (!blob) {
      throw new Error('Failed to encode image.');
    }

    return {
      blob,
      contentType: targetMime,
      ext: usePng ? 'png' : 'jpg',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function getFileExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  if (idx === -1) return '';
  return name
    .slice(idx + 1)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Uploads an image to Supabase Storage (`campus-media` bucket) when configured.
 * Normalizes/compresses raster images so they satisfy Storage MIME & size limits,
 * and avoids localStorage quota errors when running in Demo Mode.
 */
export async function uploadCampusImage(
  file: File,
  folder: string,
  userId: string
): Promise<UploadResult> {
  const storageMode: 'supabase' | 'demo-local' =
    supabase && isSupabaseConfigured ? 'supabase' : 'demo-local';

  const rawExt = getFileExtension(file.name);
  const rawType = (file.type || '').toLowerCase();

  if (rawType === 'image/svg+xml' || rawExt === 'svg') {
    return {
      url: '',
      storageMode,
      error: 'SVG files are not permitted. Please upload a JPG, PNG, WebP, or GIF image.',
    };
  }

  if (
    rawType &&
    !rawType.startsWith('image/') &&
    !ALLOWED_EXTENSIONS.has(rawExt)
  ) {
    return {
      url: '',
      storageMode,
      error: 'Please select a valid image file (JPG, PNG, WebP, or GIF).',
    };
  }

  if (file.size > 15 * 1024 * 1024) {
    return {
      url: '',
      storageMode,
      error: 'Image file is too large (max 15 MB before optimization).',
    };
  }

  if (supabase && isSupabaseConfigured) {
    const { data: authData } = await supabase.auth.getUser();
    const activeUid = authData?.user?.id || userId;
    if (!activeUid) {
      return {
        url: '',
        storageMode: 'supabase',
        error: 'Please sign in with your Rajagiri account before uploading images.',
      };
    }

    let uploadBody: Blob = file;
    let contentType = ALLOWED_SUPABASE_MIME_TO_EXT[rawType] ? rawType : '';
    let ext = contentType ? ALLOWED_SUPABASE_MIME_TO_EXT[contentType] : '';

    // Normalize extension/type mismatches or oversized files (> 5 MB)
    const needsNormalization =
      !contentType ||
      !ext ||
      !ALLOWED_EXTENSIONS.has(rawExt) ||
      file.size > 5 * 1024 * 1024;

    if (needsNormalization) {
      if (rawType === 'image/gif' && file.size <= 5 * 1024 * 1024) {
        contentType = 'image/gif';
        ext = 'gif';
      } else {
        try {
          const normalized = await normalizeImageBlob(file, {
            maxDimension: 1600,
            quality: 0.88,
            preferPng: rawType === 'image/png' && file.size <= 2 * 1024 * 1024,
          });
          uploadBody = normalized.blob;
          contentType = normalized.contentType;
          ext = normalized.ext;
        } catch (err) {
          return {
            url: '',
            storageMode: 'supabase',
            error:
              err instanceof Error
                ? err.message
                : 'Unsupported image format. Please use JPG, PNG, or WebP.',
          };
        }
      }
    } else if (rawExt === 'jpeg') {
      ext = 'jpeg';
    }

    if (uploadBody.size > 5 * 1024 * 1024) {
      return {
        url: '',
        storageMode: 'supabase',
        error: 'Image must be smaller than 5 MB after optimization.',
      };
    }

    const filePath = `${activeUid}/${folder}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from('campus-media').upload(filePath, uploadBody, {
      cacheControl: '3600',
      upsert: false,
      contentType,
    });

    if (error) {
      const msg = error.message || 'Upload failed.';
      const isBucketOrPolicyIssue = /bucket|not found|row-level security|policy|unauthorized/i.test(msg);

      if (isBucketOrPolicyIssue) {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData.session?.access_token;

        if (accessToken) {
          // 1. Ensure the `campus-media` bucket exists, then retry direct RLS upload
          const ensureRes = await fetch('/api/storage/ensure-bucket', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            credentials: 'same-origin',
          }).catch(() => null);

          if (ensureRes?.ok) {
            const retry = await supabase.storage.from('campus-media').upload(filePath, uploadBody, {
              cacheControl: '3600',
              upsert: false,
              contentType,
            });
            if (!retry.error) {
              const { data } = supabase.storage.from('campus-media').getPublicUrl(filePath);
              return { url: data.publicUrl, storageMode: 'supabase' };
            }
          }

          // 2. If SQL storage.objects policies aren't installed yet, use verified user-scoped server upload
          const dataUrl = await readFileAsDataUrl(uploadBody);
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          if (base64) {
            const fallbackRes = await fetch('/api/storage/upload', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              credentials: 'same-origin',
              body: JSON.stringify({
                folder,
                ext,
                contentType,
                base64,
              }),
            }).catch(() => null);

            if (fallbackRes?.ok) {
              const payload = (await fallbackRes.json()) as { ok?: boolean; publicUrl?: string };
              if (payload.ok && payload.publicUrl) {
                return { url: payload.publicUrl, storageMode: 'supabase' };
              }
            }
          }
        }
      }

      if (/bucket/i.test(msg)) {
        return {
          url: '',
          storageMode: 'supabase',
          error:
            'Supabase Storage bucket "campus-media" does not exist yet. Run supabase/campus_connect_complete_migration.sql in your Supabase SQL Editor.',
        };
      }
      if (/row-level security|policy|unauthorized/i.test(msg)) {
        return {
          url: '',
          storageMode: 'supabase',
          error:
            'Storage upload blocked by RLS policy. Run supabase/campus_connect_complete_migration.sql in your Supabase SQL Editor.',
        };
      }
      return { url: '', storageMode: 'supabase', error: msg };
    }

    const { data } = supabase.storage.from('campus-media').getPublicUrl(filePath);
    return { url: data.publicUrl, storageMode: 'supabase' };
  }

  // Demo Mode: compress raster images cleanly so localStorage stays well under quota
  try {
    if (rawType === 'image/gif' && file.size <= 450 * 1024) {
      const gifUrl = await readFileAsDataUrl(file);
      return { url: gifUrl, storageMode: 'demo-local' };
    }

    const normalized = await normalizeImageBlob(file, {
      maxDimension: 1200,
      quality: 0.82,
      preferPng: false,
    });
    const dataUrl = await readFileAsDataUrl(normalized.blob);
    return { url: dataUrl, storageMode: 'demo-local' };
  } catch {
    if (file.size <= 1.5 * 1024 * 1024) {
      const fallbackUrl = await readFileAsDataUrl(file);
      return { url: fallbackUrl, storageMode: 'demo-local' };
    }
    return {
      url: '',
      storageMode: 'demo-local',
      error: 'Could not process the selected image. Please try a JPG or PNG under 5 MB.',
    };
  }
}
