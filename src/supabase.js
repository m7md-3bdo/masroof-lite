import { createClient } from '@supabase/supabase-js';
import { isPublicConfig } from './auth-config.js';

const url = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

// Never accept a secret/service-role key in the browser.
export const supabase = isPublicConfig(url, key) ? createClient(url, key, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'masroof-v5-auth-session',
  },
}) : null;
