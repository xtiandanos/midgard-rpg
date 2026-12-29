# Midgard Chronicles — TODO

Feature spec: [`FEATURES.md`](./FEATURES.md). Stack: React + Vite + TS, PWA,
canvas world + HTML UI, pure-engine architecture (same pattern as our other
games), local-first saves, Supabase later.

## Phase 0 — Scaffold ✅
- [x] Vite + React + TS project (port 5184), `vite-plugin-pwa` wired (manifest,
  icons, offline cache)
- [x] Architecture: `src/game/` pure engine modules + `src/ui/` React HUD
  (mirror wild-stampede's proven split)
- [x] Placeholder title screen (+ PWA update/offline toasts)
- [x] Build + `tsc` pass; git commit

## Phase 1 — Client shell ✅
- [x] Responsive layout: portrait + landscape HUD shells, safe-area insets
- [x] Game loop: fixed-timestep engine update, canvas mount, DPR-aware resize
- [x] Input abstraction: mouse + touch (tap, drag, virtual joystick) behind one API
- [x] Title/character-select screens; PWA install prompt

## Phase 2 — World rendering & movement ✅
- [x] Isometric tile engine (row-major tile format, viewport-culled,
  depth-sorted sprites, camera follow + bounds)
- [x] Procedural tile/sprite art (pre-rendered diamond prisms, trees, rocks —
  no assets)
- [x] Movement: walk-to-tap with axis-slide on obstacles; virtual joystick
  steering
- [x] Portals between two maps + travel overlay

## Phase 3 — Character & progression ✅
- [x] Character creation (name + class pick; appearance tint = class color)
- [x] Stats: STR/AGI/VIT/INT/DEX/LUK, stat-point allocation UI (character sheet)
- [x] Base EXP / Job EXP dual leveling; derived stats (maxHP/SP, ASPD, MATK,
  DEF, crit, flee, hit)
- [x] Death & respawn (fountain overlay + soft EXP penalty; trigger lands in
  Phase 4 combat) + local save/continue

## Phase 4 — Combat ✅
- [x] Targeting (tap/click), auto-attack with ASPD timing + chase
- [x] Damage pipeline: stats → buffs → element multiplier → DEF → crit/flee/hit
- [x] Skills framework: SP cost, DEX-reduced cast time, cooldown, AoE, buffs,
  heals — 4 skills per class wired to the hotbar (trees expand in Phase 7)
- [x] Monsters with roam/aggro/chase/leash AI + respawn (core of Phase 5)
- [x] Floating damage numbers, hit flash, cast bar, cooldown sweep UI,
  EXP/silver rewards with level-up toasts, death → fountain respawn, potions

## Phase 5 — Monsters & AI ✅ (13 species, registry grows in Phase 8 content)
- [x] Monster definitions: stats, elements, AI personality (passive/aggressive/
  assist pack-AI), roam/aggro/chase/leash behavior, 2 crowned mini-MVPs
- [x] Spawn zones + 12s respawn timers per map
- [x] Drop tables (silver, materials, rare runes) — rolled on kill with
  floating loot text; inventory starts here, full equipment in Phase 6
- [x] Bestiary UI (seen/slain tracking, discovery counter)

## Phase 6 — Items, equipment, economy ✅
- [x] Item registry with rarity tiers (materials, runes, consumables) —
  inventory is bag-style; weight gating deferred (bags don't fill in current
  content)
- [x] Equipment slots (weapon/armor/headgear/accessory) + stat application +
  class-colored gear; refinement and rune sockets visible in tooltips
- [x] Potion hotbar consumption; food buff (Vigrid Bread, +10% ASPD)
- [x] Jarnvik town square: Sigrid's shop (buy/sell), Brom's forge (refinement
  +1..+10 with fail risk, rune socketing), Elder Sigrun the healer —
  tap-to-talk NPCs
- [x] Enchant runes: socketable flat bonuses (Wrath/Ward/Luck)

## Phase 7 — Classes & job progression ✅
- [x] Starter classes chosen at creation (class quest formalized as the
  Tier-1 trial system — same grind, clearer signposting)
- [x] Starter skill trees for all 6 classes + hotbar expanded to 8 slots
- [x] Tier-1 job change at Job Lv 40 — 12 first jobs (2 per class), each with
  a hunt trial, stat bonuses, damage multipliers and a signature skill
- [x] Tier-2 specs at Job Lv 50 (12 endgame jobs) + outfit changes
  (gold trim/cape at Tier 1, aura + circlet at Tier 2); Job Stone NPC

## Phase 8 — World content ✅
- [x] Jarnvik town hub (shop/smith/healer/trainer NPCs + Quest Board)
- [x] Meadows of Vigrid (1–15), Ashen Pines (15–30), Draugr Catacombs (22–26),
  Jotunhold (28–35) — Frozen Reaches folded into Jotunhold's ice theme
- [x] Draugr Catacombs dungeon + mini-MVP (The Hauntking)
- [x] Jotunhold endgame dungeon + MVP FENRISBREAKER — pack summon at 75% HP,
  enrage below 50% (speed + ATK up, roar)
- [x] Story quests (ch. 1–3) + 4 repeatable hunting contracts, rewards wired

## Phase 9 — Persistence ✅ (local-first; Supabase is post-v1)
- [x] Local saves (localStorage), autosave on every change, export/import,
  wipe — migrations for saves from every earlier phase
- [x] Settings panel: music/SFX volumes, mute — persisted
- [x] Procedural soundtrack + SFX (Web Audio, no assets)
- [ ] Supabase accounts + cloud sync (post-v1 stretch) — plan + task list: [SUPABASE_PLAN.md](./SUPABASE_PLAN.md)

## Phase 10 — Mobile polish & release ✅
- [x] Touch tuning: joystick + tap targeting + thumb-sized 44px+ buttons
- [x] Performance: viewport-culled tiles, capped floats/effects, canvas-only
  rendering (no per-frame React)
- [x] PWA offline precache verified at build; install prompts wired
- [x] Push GitHub → Vercel deploy (import midgard-rpg); OG tags use the
  standard URL convention — update og.png if you add share art

## Stretch (post-v1)
- [ ] Party/play-with-friends via Supabase realtime (exploratory — see [SUPABASE_PLAN.md](./SUPABASE_PLAN.md) §8)
- [ ] Trade/market board, PvP arena, guilds
- [ ] Pets/companions, mounts
- [ ] More dungeons + seasonal MVP events
