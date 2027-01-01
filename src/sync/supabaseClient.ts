import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawPublishableKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured: boolean =
  Boolean(rawUrl) &&
  Boolean(rawPublishableKey) &&
  !rawUrl.includes('YOUR_PROJECT_REF') &&
  !rawPublishableKey.includes('YOUR_SUPABASE_PUBLISHABLE') &&
  isValidHttpUrl(rawUrl);

export const supabaseUrl = rawUrl;

export const MEDIA_BUCKET = 'lifeos-media';

let client: SupabaseClient | null = null;

if (isSupabaseConfigured) {
  client = createClient(rawUrl, rawPublishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'lifeos-supabase-auth',
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
}

export const supabase: SupabaseClient | null = client;
