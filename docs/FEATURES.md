# Midgard Chronicles — Features

An original Norse-inspired isometric RPG with the beloved genre features:
classes, job tiers, stats, skills, grinding spots, loot, bosses — playable in
the browser and installable on phones.

All names below are **original** — the world, monsters, items and gods are our
own, themed on Norse mythology.

---

## 1. Character system

### Classes (starter, chosen at creation)
| Class | Role | Signature |
|---|---|---|
| **Vanguard** (swordsman) | Melee tank/DPS | Cleave, Provoke, Bash |
| **Warden** (archer) | Ranged DPS | Double Shot, Trap, Eagle Eye |
| **Seidr** (mage) | Magic AoE | Firebolt, Frost Nova, Chain Lightning |
| **Völva** (healer/support) | Heal/buff | Mend Ward, Blessing, Smite |
| **Smith** (merchant) | Economy/combat | Discount, Mammonite-style coin throw, Repair |
| **Shadewalker** (thief) | Crit/evade | Steal, Backstab, Flee |

### Job progression (genre-defining feature)
- **Novice** → pick a class at Lv10 (class quest)
- **Tier 1** class at Job Lv 40 (e.g. Vanguard → **Berserker** or **Shieldwall**)
- **Tier 2** at Job Lv 50 (e.g. Berserker → **Jarl**; Shieldwall → **Bulwark**)
- Each tier: new skill tree branch + stat bonus + outfit change

### Stats (6 attributes, points on level-up)
STR (melee dmg) · AGI (attack speed/dodge) · VIT (hp/defense) · INT (magic
dmg/sp) · DEX (hit/ranged/cast speed) · LUK (crit/drops)

### Leveling
- **Base EXP** → base level (stat points)
- **Job EXP** → job level (skill points) — earned from the same kills, dual track
- Death penalty: small EXP loss (softcore), respawn in town

## 2. Combat

- **Real-time tap/click combat**: tap a monster to target, auto-attack with
  ASPD from AGI; cast skills with SP cost + cast time (reduced by DEX) +
  cooldowns
- Skills per class (8–12 each): single-target, AoE, buffs, debuffs, heals
- Damage formula using stats (STR/INT scaling, DEF/VIT mitigation, LUK crits,
  element multipliers: fire/ice/wind/holy/shadow vs monster elements)
- **Combo/chase**: move-attack continues on hold; auto-attack toggle for mobile
- Potions/hotbar: 4-slot consumable hotbar usable mid-fight

## 3. Monsters & world

- **Monster bestiary** (~40 originals): passive/aggressive/assist AI
  personalities; e.g. Mossling, Fenrir Pup, Draugr, Ice Wisp, Bog Troll,
  Ravenscar (crow flock), Jotun Sentinels
- Spawns: per-map zones with respawn timers; map level ranges (grinding spots)
- **Elements & sizes** matter (bring the right skill to the right dungeon)
- Drops: gold ("silver"), items, crafting mats, rare enchant runes
- **MVP bosses**: 8 world bosses (e.g. **Fenrisbreaker**, **Hrimthurs
  Frostfather**, **Nidhogg Warden**) — big HP bars, unique mechanics, rare
  loot tables, respawn timers, server-style announcements

### Maps
- **Town hub — Jarnvik**: NPCs (class trainers, blacksmith, healer, quest
  board, storage), shops, fountain save point
- **3 field maps**: Meadows of Vigrid (Lv 1–15), Ashen Pines (15–30),
  Frozen Reaches (30–45)
- **2 dungeons**: Draugr Catacombs (mini-MVP), Jotunhold (endgame MVP)
- Isometric tile rendering, portals between maps, map-minimap

## 4. Items & equipment

- **Slots**: weapon, off-hand, armor, garment, shoes, accessory ×2, headgear
  (visible on character — cosmetic pride)
- **Rarity**: Common → Fine → Rare → Epic → Legendary
- **Refinement** (+1..+10 at the blacksmith, silver cost + failure risk)
- **Enchant runes**: slot-in cards granting stat/skill bonuses (drop from MVPs)
- Consumables: potions (HP/SP), food buffs, scrolls (teleport, identify)
- **Inventory + town storage**, item weights (strength-gated carry)
- Shop economy: buy/sell with silver; Smith class gets discounts/fees

## 5. Quests & progression content

- Story chapters (Norse-themed original plot: the unraveling of the World Tree)
- Quest types: kill, gather, fetch, escort, class-change trials
- Daily-style repeatable hunting contracts (quest board)
- Class-change trials as mini-dungeons with a trainer NPC

## 6. Social (later phase, needs backend)

- Accounts + cloud save sync (Supabase)
- Party (shared EXP, loot split), chat, friends
- Trade/market board
- Optional PvP arena / guild wars — stretch

## 7. Mobile & web experience

- **PWA**: installable, offline-capable (local saves), auto-updates
- **Touch controls**: tap-to-move default, optional virtual joystick; skill
  buttons + hotbar sized for thumbs; drag-to-target
- **Mouse/keyboard**: click-to-move, hotkeys (1–0 skills, Q/W/E potions), hover
  tooltips
- **Responsive layout**: portrait (compact HUD) and landscape (full HUD);
  safe-area insets
- **Performance**: sprite pooling, capped particles, 60fps target on mid phones
- Saves: local-first (IndexedDB), manual export/import, later cloud sync
- Procedural Web Audio music/SFX (no big downloads)

## 8. Out of scope (v1)

- Real-time multiplayer combat (single-player v1; social layer later)
- User-generated content / modding
- Native app store builds (PWA covers mobile)
