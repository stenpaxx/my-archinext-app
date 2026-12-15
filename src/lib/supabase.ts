import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const FALLBACK_URL = 'https://iwranbmtvvvugnbkyage.supabase.co';
const FALLBACK_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml3cmFuYm10dnZ2dWduYmt5YWdlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0NjYwMzAsImV4cCI6MjExMTA0MjAzMH0.03nd78iRGQBfWL31uZQ2NPJ9iK55vGzAgTNQ6z_h6bE';

const rawUrl = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim();
const rawKey = (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

const SUPABASE_URL = rawUrl && rawUrl.startsWith('http') ? rawUrl : FALLBACK_URL;
const SUPABASE_ANON_KEY = rawKey && rawKey.length > 20 ? rawKey : FALLBACK_ANON_KEY;

export function isSupabaseNetworkError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('cors') ||
    lower.includes('err_failed') ||
    lower.includes('load failed')
  );
}

const safeFetch: typeof fetch = async (input, init) => {
  try {
    return await fetch(input, init);
  } catch (err) {
    throw new Error(
      isSupabaseNetworkError(err)
        ? 'Connessione a Supabase non disponibile in questo ambiente (CORS/rete). Puoi continuare in locale.'
        : err instanceof Error
          ? err.message
          : 'Errore di rete verso Supabase'
    );
  }
};

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (client) return client;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;

  try {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: {
        fetch: safeFetch,
      },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
    return client;
  } catch {
    return null;
  }
}

export const supabase: SupabaseClient =
  getSupabase() ??
  createClient(FALLBACK_URL, FALLBACK_ANON_KEY, {
    global: { fetch: safeFetch },
  });

export const supabaseClient = supabase;
export default supabase;