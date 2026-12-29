# Midgard Chronicles — Supabase Backend & Multiplayer Plan

Companion to [TODO.md](./TODO.md) and [FEATURES.md](./FEATURES.md). This is the
design + task list for adding **Supabase accounts, cloud save sync, and an async
shared world** to the game. Code exists nowhere yet — every section below is a
task list to execute against the current codebase.

**Decisions locked in:** async shared world first (no real-time co-op yet) ·
auth via **email + password** with confirmation email · offline-first gameplay
is preserved (the game never requires a connection to play).

---

## 1. Current state (what we're building on)

- Single hero save: `localStorage['midgard-hero']`, whole `Character` JSON blob
  (`src/game/character.ts` — `saveHero` / `loadHero` / `migrateCharacter`).
  No save-version field; hero has no id (name is the only identity); one slot.
- Autosave: `WorldScreen` HUD poll (~7×/s snapshot-diff) → `App.updateHero` →
  `saveHero`. Plus Settings export/import (plaintext JSON — cheat-friendly).
- Engine: 30 Hz fixed-timestep, fully client-authoritative, unseeded
  `Math.random()`. No networking anywhere. Static Vercel hosting, no
  serverless functions, no env-var infrastructure yet.
- Leaderboard-adjacent data already in the save: bestiary seen/kills, baseLv,
  jobLv, silver, quest chapter, MVP kills.

## 2. Architecture

The game stays exactly as it is: client-authoritative, offline-capable.
Supabase adds three things around it — identity, cloud storage, shared
features — none of which block play:

```
┌───────────────────────────┐         ┌─────────────────────────────┐
│  Game client (unchanged)  │         │        Supabase             │
│  30Hz engine, localStorage│ ──────► │  Auth (email/password)      │
│  offline cache = truth    │  sync   │  Postgres + RLS             │
│  for solo play            │ ◄────── │  Realtime (presence, later) │
└───────────────────────────┘         │  Edge Functions (later)     │
                                      └─────────────────────────────┘
```

Supabase pieces used, in order of adoption:
1. **Auth** — email/password registration + login, session persistence.
2. **Postgres + RLS** — cloud save slot per account, leaderboards.
3. **Realtime** — town presence (who's online, which map), later phases.
4. **Edge Functions** — later, server-side validation for leaderboards.

## 3. Phase S0 — Supabase project & client setup

- [ ] Create the Supabase project (region Singapore), save the DB password
- [ ] Copy Project URL + anon/public key from Settings → API
- [ ] `.env.local`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (gitignored ✓)
- [ ] Type them in `src/vite-env.d.ts` via `ImportMetaEnv` interface
- [ ] `npm i @supabase/supabase-js`
- [ ] `src/lib/supabase.ts`: client singleton
      (`createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)`)
- Note: the anon key is public-by-design — **RLS is the actual security**.
  Never ship the `service_role` key to the client.

## 4. Phase S1 — Auth & registration

- [ ] Enable Email provider (Authentication → Providers); set Site URL to
      `https://midgard-rpg.vercel.app` for confirmation-email redirects
- [ ] Auth UI: new `AuthPanel` window — register (email + password +
      display name), login, logout; entry points on the title screen and
      in ⚙️ Settings
- [ ] Session persistence: `supabase.auth.getSession()` on boot;
      `onAuthStateChange` to swap UI between guest/logged-in
- [ ] **Guest mode preserved**: playing offline with no account works
      exactly as today
- [ ] **Link local hero**: on first login, if `midgard-hero` exists and the
      account has no cloud hero, offer one-click migration of the local
      save into the account's slot
- [ ] Show account email/display name in ⚙️ Settings; sign-out button

## 5. Phase S2 — Database schema & RLS (SQL to paste into Supabase)

```sql
-- profile row created on registration (trigger on auth.users insert)
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  created_at timestamptz default now()
);

-- one cloud save slot per row; `data` holds the whole Character blob
create table heroes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  slot int not null default 1,
  name text not null,
  class_id text not null,
  base_lv int not null,
  job_lv int not null,
  job_id text not null,
  data jsonb not null,          -- full Character save
  updated_at timestamptz not null default now(),
  unique (user_id, slot)
);
create index heroes_user_idx on heroes (user_id);

-- leaderboards: read-only public views over hero rows (built later, Phase S4)

-- RLS: an account can only touch its own rows
alter table profiles enable row level security;
alter table heroes enable row level security;
create policy "own profile" on profiles for all using (auth.uid() = id);
create policy "own heroes" on heroes for all using (auth.uid() = user_id);
```

- [ ] Run schema + RLS in Supabase SQL Editor
- [ ] Registration trigger: auto-insert `profiles` row on sign-up

## 6. Phase S3 — Cloud save sync engine

- [ ] Push: debounced upsert — 3–5 s after the last change (the current
      autosave fires up to 7×/s; do NOT mirror that rate), sets `updated_at`
- [ ] Pull: on login and via a "Download from cloud" button in Settings
- [ ] Conflict rule: **last-write-wins on `updated_at`**; when both sides
      diverged since last sync, show a compare screen (local vs cloud,
      player picks)
- [ ] localStorage stays the offline cache — the game loop reads local and
      never blocks on the network; sync failures are silent + a status icon
- [ ] Save-version field: add `saveV` to the blob so future migrations can
      distinguish cloud vs local shapes

## 7. Phase S4 — Async shared world

- [ ] Leaderboards: SQL views over `heroes` (top baseLv, total boss kills,
      bestiary %) + a Leaderboard tab on the Quest Board or its own window
- [ ] Town presence: Supabase Realtime channel — online players, name +
      current map; displayed as a roster in town (no gameplay impact)
- [ ] Stretch: in-game mail, trading/market, guilds (needs new tables +
      RLS; design when reached)

## 8. Future phase — real-time co-op (exploratory, NOT planned)

True same-instance co-op needs server authority or deterministic lockstep.
Current blockers: unseeded RNG everywhere, client-trusted combat/drops,
monsters owned by the client. Supabase Realtime channels could carry
positions for small parties, but monsters/loot/aggro logic must move
server-side first. Revisit only after S0–S4 are stable.

## 9. Security & anti-cheat notes

- Saves are client-authoritative plaintext JSON — cloud sync is **trust-based**
  until server validation exists. Fine for friends/family play.
- Leaderboard validation path: Edge Function that recomputes or sanity-checks
  submitted stats (level vs kills ratios, impossible values) before insert.
- RLS gates everything; the anon key is safe to expose; the service_role key
  never leaves Supabase.

## 10. Master checklist (execution order)

- [x] S0: project created, keys in `.env.local`, typed, client module
- [x] S1: register/login/logout working end-to-end, guest mode intact
- [x] S1: local hero migration offered on first login (auto-syncs once S2 schema is run)
- [x] S2: schema + RLS live, registration trigger creates profiles — applied 2026-12-26 via Management API (verified: login → upsert → read-back OK, anon blocked)
- [x] S3: cloud save upsert/pull engine implemented AND verified live end-to-end (login pull with backup, debounced 3s push, silent offline no-op)
- [ ] S3 polish: conflict compare screen
- [x] S4: leaderboards visible (Levels / Boss Hunts / Bestiary views); town presence roster live
- [x] S4: new Graveholm contracts added to the daily rotation pool (Arrows of the Fallen, Put the Hounds Down, Restless Dirt, Mist Removal)
- [ ] Deploy: `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` also set in
      Vercel project env vars (Production), then redeploy

## 11. Verification checklist (manual)

- [ ] Register with a fresh email → confirmation email arrives → login works
- [ ] Local hero offered for migration → accepted → appears in cloud `heroes`
- [ ] Kill monsters offline (airplane mode) → come back online → sync pushes
      progress → second device/browser sees updated stats on the leaderboard
- [ ] Supabase dashboard: RLS blocks another account from reading your hero
      row; profiles auto-created on registration
