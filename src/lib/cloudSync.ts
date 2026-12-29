// cloudSync.ts — Phase S3: cloud save push/pull. Offline-first: the game
// reads localStorage and never blocks on the network; cloud operations are
// fire-and-forget with silent failures. Graceful no-op until BOTH the
// Supabase client exists and the user has run supabase/schema.sql.
import type { Character } from '../game/character'
import { loadHero } from '../game/character'
import { supabase } from './supabase'

const BACKUP_KEY = 'midgard-hero-backup'

export function cloudSyncEnabled(): boolean {
  return !!supabase
}

// the signed-in account's profile (RLS allows reading own row only)
export async function fetchMyProfile(): Promise<{ isDev: boolean; displayName: string } | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user?.id
  if (!uid) return null
  const { data: row, error } = await supabase
    .from('profiles')
    .select('is_dev, display_name')
    .eq('id', uid)
    .maybeSingle()
  if (error || !row) return { isDev: false, displayName: '' }
  return { isDev: !!row.is_dev, displayName: row.display_name ?? '' }
}

// safety net: stash the current local save before cloud overwrites it
export function backupLocalHero(): void {
  try {
    const raw = localStorage.getItem('midgard-hero')
    if (raw) localStorage.setItem(BACKUP_KEY, raw)
  } catch {
    // ignore
  }
}

// the cloud save for slot 1 of the signed-in account; null = none stored
export async function pullCloudHero(): Promise<{ hero: Character; updatedAt: string } | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user?.id
  if (!uid) return null
  const { data: rows, error } = await supabase
    .from('heroes')
    .select('data, updated_at')
    .eq('user_id', uid)
    .eq('slot', 1)
    .maybeSingle()
  if (error || !rows) return null
  return { hero: rows.data as Character, updatedAt: rows.updated_at as string }
}

// upsert the hero into slot 1 (server stamps updated_at; last write wins)
export async function pushCloudHero(c: Character): Promise<void> {
  if (!supabase) return
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user?.id
  if (!uid) return
  await supabase.from('heroes').upsert(
    {
      user_id: uid,
      slot: 1,
      name: c.name,
      class_id: c.classId,
      base_lv: c.baseLv,
      job_lv: c.jobLv,
      job_id: c.jobId,
      data: c,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,slot' },
  )
}

// called on login/session-restore: cloud wins, local is preserved as backup;
// a fresh account with a local save gets it migrated up automatically.
// Returns the adopted cloud hero (if any) so the caller can swap the UI.
export async function syncOnLogin(): Promise<Character | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user?.id
  if (!uid) return null
  const { data: rows, error } = await supabase
    .from('heroes')
    .select('data, updated_at')
    .eq('user_id', uid)
    .eq('slot', 1)
    .maybeSingle()
  if (error) return null
  const local = loadHero()
  if (rows?.data) {
    const cloud = rows.data as Character
    backupLocalHero()
    return cloud
  }
  if (local) {
    // fresh account + a local save: migrate it up
    await pushCloudHero(local)
  }
  return null
}

// ---- debounced push wiring: App calls scheduleCloudPush() after every save

let pushTimer: ReturnType<typeof setTimeout> | null = null
let lastPushed = 0
let pushGetHero: () => Character | null = () => null

export function scheduleCloudPush(getHero: () => Character | null): void {
  pushGetHero = getHero
  if (!supabase) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(() => {
    pushTimer = null
    const c = pushGetHero()
    if (!c) return
    const now = Date.now()
    if (now - lastPushed < 5000) {
      scheduleCloudPush(pushGetHero) // still throttled — try again shortly
      return
    }
    lastPushed = now
    void pushCloudHero(c).catch(() => {})
  }, 3000)
}
