// supabase.ts — shared Supabase client (Phase S0). Safe singleton: null
// until both env vars exist, so the game boots and tests run fine without
// any Supabase configuration. Security comes from RLS, not key secrecy —
// the anon/publishable key is designed to be public.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

let client: SupabaseClient | null = null
try {
  if (url && key) client = createClient(url, key)
} catch {
  client = null
}

export const supabase: SupabaseClient | null = client
export const supabaseEnabled = !!client
