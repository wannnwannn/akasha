export const TMDB_API_KEY = String(import.meta.env.VITE_TMDB_API_KEY || '').trim();
export const SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
export const VAPID_PUBLIC_KEY = String(import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();
export const HCAPTCHA_SITE_KEY = String(import.meta.env.VITE_HCAPTCHA_SITE_KEY || '').trim();
export const YOUTUBE_API_KEY = String(import.meta.env.VITE_YOUTUBE_API_KEY || '').trim();

export const APP_URL =
  String(import.meta.env.VITE_APP_URL || '').trim() ||
  (typeof window !== 'undefined' ? window.location.origin : 'https://getakasha.vercel.app');

export const isSupabaseConfigured =
  Boolean(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  SUPABASE_URL !== 'VOTRE_VRAIE_URL_SUPABASE';

if (!isSupabaseConfigured && typeof window !== 'undefined') {
  console.error("ARRÊT CRITIQUE : Clés Supabase manquantes ou invalides dans .env.");
}