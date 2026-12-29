/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

// typed env vars (Phase S0 — Supabase)
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}
