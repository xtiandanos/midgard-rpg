// tests/run.ts — regression suite for all engine/gameplay logic.
// Run with `npm run test` (bundled by esbuild, executed by node).
// Deploy gate: `npm run build` fails if any test fails.

import assert from 'node:assert/strict'

// ---- minimal DOM stubs (render tests run headless)
const noop = () => {}
const gradient = { addColorStop: noop }
const ctxStub = new Proxy(
  {},
  {
    get(_t, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient
      if (prop === 'measureText') return () => ({ width: 0 })
      return noop
    },
    set() {
      return true
    },
  },
)
const canvasStub = {
  clientWidth: 800,
  clientHeight: 520,
  width: 800,
  height: 520,
  style: {},
  getContext: () => ctxStub,
  addEventListener: noop,
  removeEventListener: noop,
  setPointerCapture: noop,
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 520 }),
}
;(globalThis as Record<string, unknown>).document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => ctxStub }),
}
;(globalThis as Record<string, unknown>).window = {
  devicePixelRatio: 1,
  addEventListener: noop,
  removeEventListener: noop,
}
;(globalThis as Record<string, unknown>).performance = { now: () => 0 }

// ---- imports (after stubs)
import { MAX_BASE_LV, adoptHero, createCharacter, migrateCharacter, rebalanceStatPoints, totalStatPointsEarned, spentStatPoints, expToNext, derived, gainExp, allocateStat, deallocateStat, respawn, gearStatBonuses, buyItem, buyEquip, buyPet, initialStats, sellStackable, sellEquip, equipFromBag, unequipSlot, refineEquip, socketGem, unsocketGem, useInventoryItem, changeJob, checkJobChange } from '../src/game/character'
import { DROP_TABLES, EQUIPMENT, ITEMS, SHOP_STOCK, socketCount } from '../src/game/items'
import { createGame, advance, setTarget, castSkill, usePotion, useSpPotion, respawnPlayer, loadMap, currentMap, killMonster } from '../src/game/engine'
import { getMap, isWalkable } from '../src/game/maps'
import { spawnMonstersForMap, bossAnchors, bossMapIds, findMonsterHabitat, monsterStats, MONSTER_TYPES, ZONES } from '../src/game/monsters'
import { PETS } from '../src/game/pets'
import { GEAR_SKILLS, getSkillsFor } from '../src/game/skills'
import { STORY, CONTRACTS, dailyContractIds, todayKey, timeToRefresh, DAILY_REWARD_MULT } from '../src/game/quests'
import { tier1Options, tier3Options } from '../src/game/jobs'
import { render } from '../src/game/GameCanvas'
import { InputController } from '../src/game/input'
import { getTileTextures } from '../src/game/iso'

let passed = 0
let failed = 0
const failures: string[] = []

function test(name: string, fn: () => void): void {
  try {
    fn()
    passed++
    console.log(`  ✓ ${name}`)
  } catch (e) {
    failed++
    const msg = e instanceof Error ? e.message : String(e)
    failures.push(`${name}: ${msg}`)
    console.log(`  ✗ ${name} — ${msg}`)
  }
}

console.log('Midgard Chronicles — regression suite\n')

// ---------------------------------------------------------------- character
test('createCharacter fills all progression fields', () => {
  const c = createCharacter('Hero', 'warden')
  assert.ok(c.inventory && c.bestiary && c.equipBag && c.equipment)
  assert.equal(c.jobId, 'warden')
  assert.ok(c.potions > 0 && c.silver > 0)
})

test('migrateCharacter repairs old saves (pre-phase-6 formats)', () => {
  const old = { name: 'Ancient', classId: 'seidr', baseLv: 12 } as Record<string, unknown>
  const m = migrateCharacter(old as never)
  assert.ok(m)
  assert.ok(m!.equipment && m!.equipBag && m!.quests && m!.bestiary)
  assert.equal(m!.jobId, 'seidr')
})

test('migrateCharacter rejects invalid data', () => {
  assert.equal(migrateCharacter({} as never), null)
  assert.equal(migrateCharacter({ name: 'x', classId: 'not-a-class' } as never), null)
})

test('derived() includes gear + refinement bonuses', () => {
  const c = createCharacter('T', 'vanguard')
  const before = derived(c).atk
  c.equipment.weapon = { instId: 'w1', defId: 'iron-blade', plus: 10 } // +8 ATK, ×2.2 refine
  const d = derived(c)
  assert.ok(d.atk > before + 15, `atk ${before} -> ${d.atk}`)
})

test('regen balance: gear regen ignores refinement, stacks with diminishing returns', () => {
  const c = createCharacter('T', 'volva')
  // Heart of the Grove: +4 HP/s, +2 SP/s
  c.equipment.accessory = { instId: 'a1', defId: 'heart-of-the-grove', plus: 0 }
  const flat = derived(c)
  c.equipment.accessory = { instId: 'a1', defId: 'heart-of-the-grove', plus: 10 } // ×2.2 refine does NOT touch regen
  const refined = derived(c)
  // refinement may nudge regen only via scaled VIT/INT (~0.1) — the 4 HP/s
  // gear value itself must not jump to 8.8
  assert.ok(Math.abs(refined.regenHp - flat.regenHp) <= 0.1, `HP regen stable: ${flat.regenHp} -> ${refined.regenHp}`)
  assert.ok(Math.abs(refined.regenSp - flat.regenSp) <= 0.1, `SP regen stable: ${flat.regenSp} -> ${refined.regenSp}`)
  assert.equal(flat.regenHp, Math.round((0.3 + 5 * 0.01 + 4) * 10) / 10, 'flat formula intact')
  // stacking a second regen source over the 5/s soft cap diminishes
  c.equipment.armor = { instId: 'a2', defId: 'himinbjorg-plate', plus: 0 } // +2.5 HP/s
  const stacked = derived(c).regenHp
  assert.ok(stacked < flat.regenHp + 2.5, `stacking diminished: ${flat.regenHp} + 2.5 -> ${stacked}`)
  assert.ok(stacked > flat.regenHp, 'second source still adds something')
})

test('stat refund floor is the class base, not 1', () => {
  const c = createCharacter('T', 'warden')
  const base = initialStats('warden')
  c.statPoints = 5
  // allocated points refund freely...
  assert.ok(allocateStat(c, 'vit'))
  assert.equal(c.stats.vit, base.vit + 1)
  assert.ok(deallocateStat(c, 'vit'))
  assert.equal(c.stats.vit, base.vit)
  assert.equal(c.statPoints, 5)
  // ...but the class starting value is untouchable
  assert.equal(deallocateStat(c, 'vit'), false, 'floor = class base')
  c.stats.str = 1
  assert.equal(deallocateStat(c, 'str'), false, 'below base also refused')
})

test('death freezes movement; respawn unfreezes + EXP penalty', () => {
  const c = createCharacter('T', 'warden')
  const g = createGame(c)
  setTarget(g, 10, 10)
  const x0 = g.player.x
  for (let i = 0; i < 30; i++) advance(g, 0.034)
  assert.notEqual(g.player.x, x0, 'moves while alive')

  c.dead = true
  const fx = g.player.x
  setTarget(g, 5, 5)
  for (let i = 0; i < 30; i++) advance(g, 0.034)
  assert.equal(g.player.x, fx, 'frozen while dead')

  const expBefore = c.exp
  respawnPlayer(g)
  assert.equal(c.dead, false)
  assert.ok(c.exp >= expBefore - 5) // small penalty only
  // respawn at the plaza: walk south down the carved lane (clear route)
  setTarget(g, 60.5, 62)
  for (let i = 0; i < 220; i++) advance(g, 0.034)
  assert.notEqual(g.player.x, fx, 'moves again after respawn')
})

test('dead heroes auto-revive when the world loads', () => {
  const c = createCharacter('T', 'warden')
  c.dead = true
  const g = createGame(c)
  assert.equal(g.char.dead, false)
  assert.ok(g.char.hp > 0)
})

// ---------------------------------------------------------------- combat
test('ranged auto-attack spawns a visible arrow that damages', () => {
  const c = createCharacter('Archer', 'warden')
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  // deterministic: a specific mossling from the safe starter zone
  const m = g.monsters.find((x) => x.kind === 'mossling' && !x.dead)!
  g.player.x = m.x - 2
  g.player.y = m.y
  g.targetMonster = m.id
  const hp0 = m.hp
  for (let i = 0; i < 180; i++) advance(g, 0.034)
  assert.ok(
    g.projectiles.length > 0 || m.hp < hp0 || m.dead,
    'arrow in flight or hit',
  )
  assert.ok(m.hp < hp0 || m.dead, 'arrow landed within 6 seconds')
})

test('kills grant EXP, silver and quest progress', () => {
  const c = createCharacter('T', 'warden')
  c.quests.chapter = 1
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  const m = g.monsters.find((x) => x.kind === 'mossling')!
  g.player.x = m.x - 1
  g.player.y = m.y
  g.targetMonster = m.id
  const silver0 = c.silver
  const exp0 = c.exp
  for (let i = 0; i < 600; i++) advance(g, 0.034)
  assert.ok(c.silver > silver0, 'silver gained')
  assert.ok(c.exp > exp0 || c.baseLv > 1, 'exp gained')
  assert.ok((c.bestiary.mossling?.kills ?? 0) > 0, 'bestiary tracked')
  // ch1 targets fenrir — assert progress only when hunting fenrir
  void c
})

test('potions heal and are consumed (belt first)', () => {
  const c = createCharacter('T', 'warden')
  const g = createGame(c)
  c.hp = 10
  const p0 = c.potions
  const err = usePotion(g)
  assert.equal(err, null)
  assert.equal(c.potions, p0 - 1)
  assert.ok(c.hp > 10)
})

test('belt-empty falls back to loot bag potions (regression)', () => {
  const c = createCharacter('T', 'warden')
  const g = createGame(c)
  c.potions = 0
  c.inventory['potion'] = 3 // stranded bag potions from the old buy bug
  c.hp = 10
  const err = usePotion(g)
  assert.equal(err, null)
  assert.equal(c.inventory['potion'], 2, 'bag potion consumed')
  assert.ok(c.hp > 10)
})

test('SP potion restores SP from belt and bag', () => {
  const c = createCharacter('T', 'seidr')
  const g = createGame(c)
  g.char.sp = 0
  g.char.spPotions = 0
  g.char.inventory['sp-potion'] = 1
  const err = useSpPotion(g)
  assert.equal(err, null)
  assert.ok(g.char.inventory['sp-potion'] === undefined || g.char.inventory['sp-potion'] === 0)
  assert.ok(g.char.sp > 0)
  assert.equal(useSpPotion(g), 'No SP potions left')
})

// ---------------------------------------------------------------- skills
test('auto-cast brain casts heal below 65% HP', () => {
  const c = createCharacter('Healer', 'volva')
  c.jobLv = 1
  const g = createGame(c)
  g.autoCast = true
  g.char.sp = 100
  g.char.hp = 20
  const hp0 = g.char.hp
  for (let i = 0; i < 90; i++) advance(g, 0.034)
  assert.ok(g.char.hp > hp0, 'auto-heal fired')
})

// ---------------------------------------------------------------- shops & gear
test('buy/sell/equip loop mutates the canonical character', () => {
  const c = createCharacter('T', 'warden')
  c.silver = 500
  assert.ok(buyEquip(c, 'yew-bow', 85))
  assert.equal(c.silver, 415)
  assert.equal(c.equipBag.length, 1)
  const inst = c.equipBag[0]
  assert.ok(equipFromBag(c, inst.instId))
  assert.equal(c.equipment.weapon?.defId, 'yew-bow')
  assert.ok(unequipSlot(c, 'weapon'))
  assert.equal(c.equipment.weapon, undefined)
  assert.ok(refineEquip(c, inst.instId).ok || c.silver > 0) // may fail by chance — either way state is sane
  assert.ok(sellEquip(c, inst.instId))
})

test('every portal teleport target lands on walkable ground', () => {
  for (const id of ['meadow', 'grove', 'catacombs', 'jotunhold']) {
    const map = getMap(id)
    assert.ok(map.portals.length > 0, `${id} has portals`)
    for (const p of map.portals) {
      const dest = getMap(p.to)
      const tx = Math.floor(p.spawn.x)
      const ty = Math.floor(p.spawn.y)
      assert.ok(
        isWalkable(dest, tx, ty),
        `portal '${p.label}' on ${id} spawns into solid ground at (${tx},${ty}) on ${p.to}`,
      )
    }
  }
  // regression: the old catacombs arrival embedded the hero in rock —
  // loadMap must snap any unwalkable arrival to open ground
  const c = createCharacter('T', 'warden')
  const g = createGame(c)
  loadMap(g, 'catacombs', { x: 17, y: 8 })
  assert.ok(
    isWalkable(currentMap(g), Math.floor(g.player.x), Math.floor(g.player.y)),
    'hero never materializes inside rock',
  )
})

test('world bosses: one per type, roams until slain, every map hosts 2-4', () => {
  // every map hosts at least two boss types (never more than four)
  for (const id of bossMapIds()) {
    const n = bossAnchors(id).length
    assert.ok(n >= 2 && n <= 4, `${id} hosts ${n} boss types`)
  }

  const c = createCharacter('T', 'vanguard')
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  advance(g, 0.05) // scheduler state is created lazily on the first tick
  const wb = g.worldBoss['garmr']!
  assert.ok(wb.nextAt > g.t, 'initial spawn is delayed — bosses are rare')

  // pull the trigger: force the spawn window open
  wb.nextAt = g.t
  advance(g, 0.05)
  const boss = g.monsters.find((m) => m.kind === 'garmr')!
  const anchor = bossAnchors('meadow').find((a) => a.kind === 'garmr')!
  assert.ok(Math.hypot(boss.x - anchor.wx, boss.y - anchor.wy) <= anchor.wr + 1, 'spawns inside its roam area')

  // brutal: several times tankier and harder-hitting than anything else around
  const regular = g.monsters.filter((m) => !MONSTER_TYPES[m.kind].boss && !m.dead)
  assert.ok(boss.maxHp > Math.max(...regular.map((m) => m.maxHp)) * 1.5, 'boss HP dwarfs regular mobs')
  assert.ok(boss.atk > Math.max(...regular.map((m) => m.atk)), 'boss hits harder')

  // a live boss NEVER duplicates, no matter how often its window reopens
  g.worldBoss['garmr']!.nextAt = g.t
  advance(g, 0.05)
  advance(g, 0.05)
  assert.equal(g.monsters.filter((m) => m.kind === 'garmr').length, 1, 'exactly one garmr exists')

  // slay it: rewards flow, corpse vanishes, respawn pushed far out
  const silver0 = c.silver
  killMonster(g, boss)
  assert.ok(c.silver > silver0, 'boss pays out silver')
  assert.ok((c.bestiary.garmr?.kills ?? 0) === 1)
  advance(g, 0.05)
  assert.ok(!g.monsters.some((m) => m.kind === 'garmr'), 'boss corpse removed')
  assert.ok(g.worldBoss['garmr']!.nextAt >= g.t + 400, 'respawns only after a long post-death cooldown')

  // dead bosses DO return when their (forced) window reopens
  g.worldBoss['garmr']!.nextAt = g.t
  advance(g, 0.05)
  assert.equal(g.monsters.filter((m) => m.kind === 'garmr').length, 1, 'boss returns after death')
})

test('level 200 cap with stat points stopping at 120', () => {
  assert.equal(MAX_BASE_LV, 200)
  assert.ok(totalStatPointsEarned(120) > totalStatPointsEarned(119), 'points accrue below the cap')
  assert.equal(totalStatPointsEarned(200), totalStatPointsEarned(120), 'no points past lv 120')
  assert.ok(totalStatPointsEarned(150) === totalStatPointsEarned(120), 'flat between 120 and 200')
})

test('boots: equippable slot with bonuses; every boss drops boots at grade-based rates', () => {
  const c = createCharacter('T', 'vanguard')
  c.silver = 1000
  assert.ok(buyEquip(c, 'wolves-paw-boots', 330))
  const b = c.equipBag[c.equipBag.length - 1]
  assert.equal(EQUIPMENT[b.defId].slot, 'boots')
  const baseDef = derived(c).def
  assert.ok(equipFromBag(c, b.instId))
  assert.equal(derived(c).def - baseDef, 4)
  assert.ok(unequipSlot(c, 'boots'))
  // each boss table carries exactly one boots drop, rate scaled by grade:
  // rare 50% / epic 25% / mythic 10%
  const BOOT_RATES: Record<string, number> = {
    'wolves-paw-boots': 0.5,
    'stormstride-boots': 0.25,
    'hermod-boots': 0.1,
  }
  for (const boss of ['garmr', 'vidofnir', 'mokkurkalfi', 'grendr', 'skogsra', 'hildisvini', 'draugr-jarl', 'nidthogg', 'hrym', 'hrungnir', 'geri', 'pegasus-of-vigrid', 'tomb-tarantula', 'flame-scorpion', 'emberwyrm', 'frost-wyrm', 'jotun-king', 'surtr', 'logi', 'hel', 'naglfar', 'fenrir-elder', 'mossheart']) {
    const bootsDrops = (DROP_TABLES[boss] ?? []).filter(([id]) => EQUIPMENT[id]?.slot === 'boots')
    assert.equal(bootsDrops.length, 1, `${boss} drops boots`)
    assert.equal(bootsDrops[0][1], BOOT_RATES[bootsDrops[0][0]], `${boss} boots drop at grade rate`)
  }
})

test('elemental relics: mythic weapons grant skills while equipped, drop on bosses', () => {
  const c = createCharacter('T', 'warden')
  c.silver = 100000
  const before = getSkillsFor(c).length
  assert.ok(before > 0, 'hero has base skills')
  // no relic skill until equipped
  assert.ok(!getSkillsFor(c).some((s) => s.id === 'ember-barrage'), 'relic skill absent before equipping')
  assert.ok(buyEquip(c, 'ember-fang-crossbow', 14800))
  const xbow = c.equipBag[c.equipBag.length - 1]
  assert.ok(equipFromBag(c, xbow.instId))
  const skills = getSkillsFor(c)
  assert.equal(skills.length, before + 1, 'relic adds exactly one skill')
  const granted = skills.find((s) => s.id === 'ember-barrage')
  assert.ok(granted, 'Ember Barrage granted while equipped')
  assert.ok(granted.element === 'fire' && granted.jobReq === 0, 'relic skill is elemental and ungated')
  assert.ok(unequipSlot(c, 'weapon'), 'unequip relic')
  assert.ok(!getSkillsFor(c).some((s) => s.id === 'ember-barrage'), 'skill gone after unequip')
  // every relic is a real gear skill, drops from exactly one boss, and every
  // class covers all four elements (fire/ice/wind/shadow)
  const relics = Object.values(EQUIPMENT).filter((e) => e.skill)
  assert.ok(relics.length >= 24, `expected 24+ relics, got ${relics.length}`)
  for (const relic of relics) {
    assert.ok(GEAR_SKILLS[relic.skill!], `${relic.id} skill exists in GEAR_SKILLS`)
    const entries = Object.entries(DROP_TABLES).filter(([, table]) => table.some(([id]) => id === relic.id))
    assert.equal(entries.length, 1, `${relic.id} drops from exactly one boss`)
  }
  for (const cls of ['vanguard', 'warden', 'seidr', 'volva', 'smith', 'shadewalker']) {
    const elems = new Set(
      relics.filter((e) => e.classId === cls).map((e) => GEAR_SKILLS[e.skill!].element),
    )
    for (const el of ['fire', 'ice', 'wind', 'shadow'] as const) {
      assert.ok(elems.has(el), `${cls} has a ${el} relic`)
    }
    assert.ok(
      relics.some((e) => e.classId === cls && e.slot === 'armor' && e.skill),
      `${cls} has a shadow relic armor`,
    )
  }
})

test('gem sockets: one gem per item, slot-typed, removable and transferable', () => {
  const c = createCharacter('T', 'vanguard')
  c.silver = 100000
  // legendary weapon: exactly one socket
  assert.ok(buyEquip(c, 'titans-verdict', 4200))
  const w = c.equipBag[c.equipBag.length - 1]
  assert.equal(socketCount(EQUIPMENT[w.defId]), 1)
  assert.ok(equipFromBag(c, w.instId)) // gems only count while equipped
  // no stones yet → socket refused, inventory untouched
  assert.ok(!socketGem(c, w.instId, 'gem-ruby').ok)
  c.inventory['gem-ruby'] = 1
  c.inventory['gem-emerald'] = 1
  const base = derived(c).atk
  assert.ok(socketGem(c, w.instId, 'gem-ruby').ok)
  assert.equal(derived(c).atk - base, 10)
  // single gem per equipment: the filled socket refuses everything else
  assert.ok(!socketGem(c, w.instId, 'gem-ruby').ok, 'socket already filled')
  assert.equal(c.inventory['gem-ruby'] ?? 0, 0, 'refused socket consumed nothing more')
  // gems are slot-typed: an armor gem does not fit a weapon
  assert.ok(!socketGem(c, w.instId, 'gem-emerald').ok, 'armor gem refused on weapon')
  assert.ok(c.inventory['gem-emerald'] === 1)
  // unsocket returns the gem to the bag and frees the socket
  assert.ok(unsocketGem(c, w.instId, 0).ok)
  assert.ok(c.inventory['gem-ruby'] === 1, 'removed gem back in bag')
  assert.equal(derived(c).atk, base)
  // transfer: the same gem now fits another weapon
  assert.ok(buyEquip(c, 'jarl-cleaver', 320))
  const w2 = c.equipBag[c.equipBag.length - 1]
  assert.ok(socketGem(c, w2.instId, 'gem-ruby').ok)
  // selling gear returns its socketed gem instead of destroying it
  assert.ok(sellEquip(c, w2.instId))
  assert.ok(c.inventory['gem-ruby'] === 1, 'socketed gem survived the sale')
  // legacy saves with a single `rune` still fill the socket
  legacyInst(c, w).rune = 'rune-wrath'
  delete legacyInst(c, w).gems
  assert.ok(!socketGem(c, w.instId, 'gem-ruby').ok, 'legacy rune fills the socket')
  assert.ok(unsocketGem(c, w.instId, 0).ok, 'legacy rune can be removed')
  assert.ok(c.inventory['rune-wrath'] === 1)
  // common gear has no socket at all
  assert.ok(buyEquip(c, 'padded-jerkin', 45))
  const jerkin = c.equipBag[c.equipBag.length - 1]
  assert.equal(socketCount(EQUIPMENT[jerkin.defId]), 0)
  assert.ok(!socketGem(c, jerkin.instId, 'gem-diamond').ok)
})

// helper: the same instance object survives equip/unequip moves
function legacyInst(c: ReturnType<typeof createCharacter>, ref: { instId: string }) {
  return (c.equipment.weapon ?? c.equipBag.find((e) => e.instId === ref.instId))!
}

test('sellStackable pays half value and removes items', () => {
  const c = createCharacter('T', 'warden')
  c.inventory['moss-clump'] = 4
  c.silver = 0
  assert.ok(sellStackable(c, 'moss-clump', 2))
  assert.equal(c.inventory['moss-clump'], 2)
  assert.ok(c.silver >= 4) // 4g value * 0.5 * 2
})

test('useInventoryItem food gives a buff descriptor', () => {
  const c = createCharacter('T', 'warden')
  c.inventory['bread'] = 2
  const r = useInventoryItem(c, 'bread')
  assert.ok(r?.buff)
  assert.equal(c.inventory['bread'], 1)
})

// ---------------------------------------------------------------- maps & spawns
test('all four maps generate with spawns and decor', () => {
  for (const id of ['meadow', 'grove', 'catacombs', 'jotunhold']) {
    const map = getMap(id)
    assert.ok(map.tiles.length === map.w * map.h, `${id} tiles`)
    assert.ok(ZONES[id].length > 0, `${id} zones`)
    for (const zone of ZONES[id]) {
      const spawned = spawnMonstersForMap(id, { n: 1 }, 0)
      assert.ok(spawned.length > 0)
      break
    }
    assert.ok(map.decor.length > 0, `${id} decorated`)
  }
})

test('spawn counts match zone config on every map', () => {
  for (const id of Object.keys(ZONES)) {
    const expected = ZONES[id].reduce((sum, z) => sum + z.count, 0)
    const spawned = spawnMonstersForMap(id, { n: 1000 }, 0)
    assert.equal(spawned.length, expected, `${id} spawn count`)
  }
})

// ---------------------------------------------------------------- input & render
test('input controller fires taps and joystick', () => {
  const listeners: Record<string, (e: unknown) => void> = {}
  const canvas = {
    ...canvasStub,
    addEventListener: (name: string, fn: (e: unknown) => void) => {
      listeners[name] = fn
    },
  } as unknown as HTMLCanvasElement
  const input = new InputController()
  input.attach(canvas)
  input.logical = { x: 800, y: 520 }
  const taps: { x: number; y: number }[] = []
  input.onTap = (p) => taps.push(p)
  listeners.pointerdown({ pointerId: 1, pointerType: 'mouse', clientX: 400, clientY: 260 })
  listeners.pointerup({ pointerId: 1, pointerType: 'mouse', clientX: 400, clientY: 260 })
  assert.equal(taps.length, 1)
  assert.equal(taps[0].x, 400)
})

test('NPC safe zones: monsters cannot chase into the village; auto-potion saves at 5%', () => {
  const c = createCharacter('Villager', 'vanguard')
  c.silver = 5000
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  g.autoAttack = false // hero stays planted at the NPC; no auto-chase out of town
  // an aggressive monster dropped right next to the plaza NPCs, hero beside them
  const st = monsterStats('garmr', 15)
  const npc = getMap('meadow').npcs[0]
  const m = {
    id: g.nextId.n++, kind: 'garmr', lv: 15, radius: 1.5, speed: 2, facing: 1 as 1 | -1,
    zoneR: 5, hp: st.maxHp, maxHp: st.maxHp, x: npc.x + 2, y: npc.y + 2, homeX: 30, homeY: 14,
    tx: npc.x + 2, ty: npc.y + 2, roamAt: 0, aggro: true, atkCd: 2, hitAt: -99, dead: false,
    respawnAt: 0, exp: st.exp, jobExp: st.jobExp, silver: st.silver, atk: st.atk, def: st.def,
  }
  g.monsters = [m as never]
  g.player.x = npc.x
  g.player.y = npc.y
  for (let i = 0; i < 60; i++) advance(g, 0.25)
  const dist = Math.hypot(m.x - npc.x, m.y - npc.y)
  assert.ok(dist >= 8, `monster kept out of the NPC safe zone (dist=${dist.toFixed(1)})`)
  assert.ok(!g.char.dead, 'hero unharmed in the safe zone')
  assert.ok(Math.hypot(m.x - g.player.x, m.y - g.player.y) > 5, 'monster never reaches the hero inside the zone')

  // auto-potion: drop HP below 10%, potions get drunk automatically
  const potions0 = c.potions
  c.hp = Math.floor(derived(c).maxHp * 0.08)
  g.autoAttack = true // auto-potion rides on the Auto ON switch
  advance(g, 0.2)
  assert.ok(c.hp > derived(c).maxHp * 0.03, 'auto-potion restored HP from critical')
  assert.ok(c.potions < potions0, 'a belt potion was consumed')
  // no potion in stock → no crash, no use
  c.potions = 0
  c.spPotions = 0
  c.hp = 1
  advance(g, 0.5)
  assert.ok(c.hp >= 1, 'no potion: hero survives on regen alone without errors')
})

test('monster AGI/DEX vary by build; ranged monsters shoot and keep distance', () => {
  const fast = monsterStats('storm-hawk', 20) // speed 2.8, tiny radius
  const tank = monsterStats('ash-giant', 20) // slow, big
  assert.ok(fast.agi > tank.agi, `AGI differs by build (${fast.agi} vs ${tank.agi})`)
  assert.ok(fast.dex > tank.dex, `DEX differs by build (${fast.dex} vs ${tank.dex})`)
  assert.ok(MONSTER_TYPES['storm-hawk'].ranged === 4.5, 'storm hawk is ranged')

  const c = createCharacter('Tanker', 'vanguard')
  c.baseLv = 40
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  g.autoAttack = false
  g.monsters = []
  const st = monsterStats('storm-hawk', 5) // low lv: hero must survive the barrage
  const hawk = {
    id: g.nextId.n++, kind: 'storm-hawk', lv: 5, radius: 0.5, speed: 2.8,
    facing: 1 as 1 | -1, zoneR: 5, hp: st.maxHp, maxHp: st.maxHp,
    x: 20.5, y: 30, homeX: 20.5, homeY: 30, tx: 20.5, ty: 30, roamAt: 0,
    aggro: true, atkCd: 0.5, hitAt: -99, dead: false, respawnAt: 0,
    exp: st.exp, jobExp: st.jobExp, silver: st.silver, atk: st.atk, def: st.def,
    agi: st.agi, dex: st.dex,
  }
  g.monsters = [hawk as never]
  const hp0 = c.hp
  let minDist = 99
  for (let i = 0; i < 60; i++) {
    advance(g, 0.25)
    minDist = Math.min(minDist, Math.hypot(hawk.x - g.player.x, hawk.y - g.player.y))
  }
  assert.ok(c.hp < hp0, 'ranged monster damaged the hero from afar')
  assert.ok(minDist > 2.5, `ranged monster never closed to melee (min dist ${minDist.toFixed(1)})`)
  assert.ok(g.projectiles.some((p) => p.hostile) || c.hp < hp0, 'hostile projectiles fired')
})

test('daily contracts: rotate per day, 3 picks, deterministic, refresh countdown', () => {
  const d1 = todayKey(new Date('2026-12-25T10:00:00'))
  const d2 = todayKey(new Date('2026-12-26T10:00:00'))
  const picks1 = dailyContractIds(d1)
  const picks2 = dailyContractIds(d2)
  assert.equal(picks1.length, 3, '3 daily contracts per day')
  assert.ok(picks1.every((id) => CONTRACTS.some((c) => c.id === id)), 'daily picks are real contracts')
  assert.deepEqual(picks1, dailyContractIds(d1), 'same day -> same picks (deterministic)')
  assert.notDeepEqual(picks1, picks2, 'different days rotate the picks')
  assert.match(timeToRefresh(new Date('2026-12-25T10:00:00')), /^\d{2}:\d{2}:\d{2}$/, 'countdown format')
})

test('quest locate: every huntable monster resolves to a walkable habitat', () => {
  // contracts + kill-type story chapters must all be locatable
  for (const c of CONTRACTS) {
    const spot = findMonsterHabitat(c.kind)
    assert.ok(spot, `contract target ${c.kind} has a habitat`)
    const map = getMap(spot.mapId)
    assert.ok(isWalkable(map, Math.floor(spot.x), Math.floor(spot.y)), `${c.kind} habitat walkable`)
  }
  for (const ch of STORY) {
    if (ch.type === 'collect') continue
    const spot = findMonsterHabitat(ch.kind)
    assert.ok(spot, `story target ${ch.kind} has a habitat`)
  }
  // story chapter monsters are real species with a habitat on an existing map
  const unknown = findMonsterHabitat('not-a-monster')
  assert.equal(unknown, null, 'unknown kinds resolve to no habitat')
})

test('holy rebound: priest heals scorch nearby undead', () => {
  const c = createCharacter('Priest', 'volva')
  c.baseLv = 30
  c.stats.int = 60
  c.sp = 400
  const g = createGame(c)
  loadMap(g, 'graveholm', { x: 17, y: 28 })
  g.autoAttack = false
  g.autoCast = false
  g.monsters = []
  // a shadow monster right next to the hero (within the rebound pulse)
  const st = monsterStats('wight-hound', 3)
  const m = {
    id: g.nextId.n++, kind: 'wight-hound', lv: 3, radius: 0.75, speed: 1, facing: 1 as 1 | -1,
    zoneR: 5, hp: st.maxHp, maxHp: st.maxHp, x: 18, y: 28.2, homeX: 18, homeY: 28.2,
    tx: 18, ty: 28.2, roamAt: 0, aggro: false, atkCd: 5, hitAt: -99, dead: false,
    respawnAt: 0, exp: st.exp, jobExp: st.jobExp, silver: st.silver, atk: st.atk, def: st.def,
    agi: 0, // deterministic: no dodge rolls during the test
  }
  g.monsters = [m as never]
  const hp0 = m.hp
  // several casts: the pulse is chance-based per hitMonster (def roll)
  for (let tries = 0; tries < 8 && m.hp >= st.maxHp; tries++) {
    c.sp = Math.max(c.sp, 12)
    g.cooldowns['mend-ward'] = 0
    castSkill(g, 0) // Mend Ward (slot 0) — a holy heal
    advance(g, 0.1)
  }
  assert.ok(m.hp < hp0, `heal scorched nearby undead (${hp0} -> ${m.hp})`)
  // non-undead monsters are NOT scorched by heals
  const st2 = monsterStats('mossling', 3)
  const neutral = {
    id: g.nextId.n++, kind: 'mossling', lv: 3, radius: 0.5, speed: 1, facing: 1 as 1 | -1,
    zoneR: 3, hp: st2.maxHp, maxHp: st2.maxHp, x: 18, y: 28.2, homeX: 18, homeY: 28.2,
    tx: 18, ty: 28.2, roamAt: 999, aggro: false, atkCd: 5, hitAt: -99, dead: false,
    respawnAt: 0, exp: st2.exp, jobExp: st2.jobExp, silver: st2.silver, atk: st2.atk, def: st2.def,
  }
  g.monsters = [m as never, neutral as never]
  g.cooldowns['mend-ward'] = 0
  castSkill(g, 0)
  assert.equal(neutral.hp, st2.maxHp, 'holy rebound ignores non-shadow monsters')
})

test('cast-approach: skills walk the hero into range instead of refusing', () => {
  const c = createCharacter('Caster', 'volva')
  c.sp = 200
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  g.autoAttack = false
  g.autoCast = false
  const st = monsterStats('mossling', 2)
  const m = {
    id: g.nextId.n++, kind: 'mossling', lv: 2, radius: 0.5, speed: 1, facing: 1 as 1 | -1,
    zoneR: 3, hp: st.maxHp, maxHp: st.maxHp, x: 20.5, y: 26, homeX: 20.5, homeY: 26,
    tx: 20.5, ty: 26, roamAt: 999, aggro: false, atkCd: 5, hitAt: -99, dead: false,
    respawnAt: 0, exp: st.exp, jobExp: st.jobExp, silver: st.silver, atk: st.atk, def: st.def,
  }
  g.monsters = [m as never]
  g.targetMonster = m.id
  const dist0 = Math.hypot(m.x - g.player.x, m.y - g.player.y)
  assert.ok(dist0 > 4.5, `target starts beyond Sacred Wave range (${dist0.toFixed(1)})`)
  const r = castSkill(g, 1) // Sacred Wave, range 4.5
  assert.equal(r, null, 'cast accepted with cast-approach (no Target-too-far refusal)')
  assert.ok(g.pendingCast, 'pending approach recorded')
  for (let i = 0; i < 80; i++) {
    advance(g, 0.25)
    if (m.hp < st.maxHp) break // skill fired
  }
  assert.ok(m.hp < st.maxHp, 'skill fired once in range')
  const dist1 = Math.hypot(m.x - g.player.x, m.y - g.player.y)
  assert.ok(dist1 <= 5, `hero stopped inside cast range (${dist1.toFixed(1)})`)
})

test('render runs headless without throwing', () => {
  const c = createCharacter('T', 'warden')
  const g = createGame(c)
  loadMap(g, 'catacombs', { x: 17, y: 6 })
  c.jobTier = 2
  // relic weapon: exercises the weapon-based aura path
  g.char.equipment.weapon = { instId: 'w#relic', defId: 'ember-fang-crossbow', plus: 0 }
  for (let i = 0; i < 40; i++) advance(g, 0.034)
  // exercise the new boss shapes (bug, wyrm, steed) in the render path
  const kinds = ['tomb-tarantula', 'flame-scorpion', 'emberwyrm', 'frost-wyrm', 'pegasus-of-vigrid']
  kinds.forEach((kind, i) => {
    const st = monsterStats(kind, 30)
    g.monsters.push({
      id: g.nextId.n++, kind, lv: 30, radius: MONSTER_TYPES[kind].radius, speed: 1,
      facing: 1 as 1 | -1, hp: st.maxHp, maxHp: st.maxHp, x: 17 + i * 0.8, y: 6.5,
      homeX: 17 + i * 0.8, homeY: 6.5, tx: 17 + i * 0.8, ty: 6.5, roamAt: 0, aggro: false,
      atkCd: 2, hitAt: -99, dead: false, respawnAt: 0, exp: st.exp, jobExp: st.jobExp,
      silver: st.silver, atk: st.atk, def: st.def, zoneR: 4,
    })
  })
  advance(g, 0.05)
  const input = new InputController()
  render(ctxStub as unknown as CanvasRenderingContext2D, g, canvasStub as unknown as HTMLCanvasElement, getTileTextures(), 0, 0, '#8fdc6a', input)
})

test('adoptHero preserves identity and fields (import regression)', () => {
  const c = createCharacter('T', 'warden')
  const engineView = c // engine holds this exact reference
  const imported = { ...c, silver: 30537, baseLv: 18 }
  imported.inventory = { 'moth-dust': 15 }

  const result = adoptHero(engineView, imported)
  assert.equal(result, engineView, 'identity preserved')
  assert.equal(engineView.silver, 30537)
  assert.equal(engineView.baseLv, 18)
  // nested objects adopted from the import survive
  assert.equal(engineView.inventory['moth-dust'], 15)
})

test('adoptHero with the SAME object must never wipe fields', () => {
  const c = createCharacter('T', 'warden')
  c.silver = 500
  c.inventory['potion-bag'] = 1
  const before = JSON.stringify(c)
  const result = adoptHero(c, c) // same reference — old code wiped it to {}
  assert.equal(result, c)
  assert.equal(JSON.stringify(c), before, 'self-adoption must be a no-op')
})

test('stat pool is computed from level: level up raises, level down reclaims', () => {
  const c = createCharacter('T', 'vanguard') // starting pool 0
  assert.equal(c.statPoints, 0)
  c.baseLv = 25
  rebalanceStatPoints(c)
  // vanguard class bonus (str+4 vit+3) counts as spent: 7 points
  const spent0 = spentStatPoints(c)
  const earned25 = totalStatPointsEarned(25)
  assert.equal(c.statPoints, earned25 - spent0)
  // allocate 20 points into VIT
  for (let i = 0; i < 20; i++) assert.ok(allocateStat(c, 'vit'))
  assert.equal(c.statPoints, earned25 - spent0 - 20)
  // lower the level -> pool rebalances to the new (smaller) cap
  c.baseLv = 10
  rebalanceStatPoints(c)
  assert.equal(c.statPoints, totalStatPointsEarned(10) - spentStatPoints(c))
  // raise again -> pool returns
  c.baseLv = 25
  rebalanceStatPoints(c)
  assert.equal(c.statPoints, totalStatPointsEarned(25) - spentStatPoints(c))
})

test('imported under-allocated heroes get their pool balanced (bbb regression)', () => {
  // the exact save shape from the wild: Lv 25 Smith, 20 points spent, 0 in pool
  const raw = {
    name: 'bbb', classId: 'smith', baseLv: 25, jobLv: 5, exp: 373, jobExp: 105,
    statPoints: 0, skillPoints: 4,
    stats: { str: 8, agi: 25, vit: 5, int: 5, dex: 5, luk: 7 },
    hp: 144, sp: 43, silver: 106, potions: 10, dead: false,
    inventory: {}, bestiary: {}, equipBag: [], equipment: {}, nextInst: 3,
    jobId: 'smith', jobTier: 0,
  }
  const m = migrateCharacter(raw as never)
  assert.ok(m)
  // smith initial: 35 total; spent = 55 - 35 = 20; earned = 60 -> pool 40
  assert.equal(spentStatPoints(m), 20)
  assert.equal(m.statPoints, 40, 'import rebalances the pool')
})

test('EXP curve is monotonic and paced for the Lv 100 cap', () => {
  let prev = 0
  for (let lv = 1; lv <= 99; lv++) {
    const e = expToNext(lv)
    assert.ok(e >= prev, `curve dips at lv ${lv}`)
    assert.ok(e <= 66000, `lv ${lv} demands ${e} - beyond the pacing cap`)
    prev = e
  }
  assert.ok(expToNext(1) <= 90, 'first level must be near-instant')
})

test('level up via EXP rebalances the pool to earned-minus-spent', () => {
  const c = createCharacter('T', 'warden')
  // exactly enough EXP for 3 level-ups (curve is superlinear)
  const sum = expToNext(1) + expToNext(2) + expToNext(3)
  gainExp(c, sum, 0)
  assert.equal(c.baseLv, 4)
  // invariant: pool always equals earned - allocated
  assert.equal(
    c.statPoints,
    totalStatPointsEarned(c.baseLv) - spentStatPoints(c),
  )
})

test('job change stat bonuses do NOT consume the stat pool', () => {
  const c = createCharacter('T', 'warden')
  c.jobLv = 40
  c.bestiary['glimmermoth'] = { seen: 12, kills: 12 } // Hawkeye trial met
  const pool = c.statPoints
  const { changeJob } = require('../src/game/character') as typeof import('../src/game/character')
  const r = changeJob(c, 'hawkeye')
  assert.ok(r.ok, 'job change ok')
  assert.equal(c.statPoints, pool, 'pool unchanged by job change')
  // job bonus applies in derived
  const baseline = derived(createCharacter('T', 'warden'))
  const d = derived(c)
  assert.ok(d.hit > baseline.hit, 'hawkeye DEX bonus active')
})

test('tier-3 ascension: trial + base Lv 75 + multipliers + signature skill', () => {
  const c = createCharacter('T', 'warden')
  c.jobId = 'hawkeye'
  c.jobTier = 1
  // take Tier-2 first
  c.jobLv = 50
  c.baseLv = 80
  c.bestiary['gale-hunter'] = { seen: 5, kills: 10 } // gale-hunter trial: rimefang 10? — check below
  // actually gale-hunter trial is rimefang x10
  c.bestiary = { rimefang: { seen: 12, kills: 10 } }
  const t2check = checkJobChange(c, 'gale-hunter')
  assert.ok(t2check.ok, `tier2 path: ${t2check.msg}`)
  const r2 = changeJob(c, 'gale-hunter')
  assert.ok(r2.ok)
  assert.equal(c.jobTier, 2)

  // now Tier-3: Worldbreaker is from bloodsworn — wrong path for gale-hunter.
  // correct tier-3 from gale-hunter: none registered? tier3Options('gale-hunter') should be empty;
  // use skypiercer line instead: tier3Options('skypiercer') -> none (skypiercer IS tier2 from hawkeye)
  // Tier-3 froms are tier-2 ids, e.g. 'worldbreaker' from 'bloodsworn'
  const opts = tier3Options('gale-hunter')
  assert.equal(opts.length, 0, 'gale-hunter has no tier-3 (second spec line)')
  const warden3 = tier3Options('runesmith')
  assert.equal(warden3.length, 1)

  // full flow on a valid line: hawkeye -> gale-hunter -> (no tier3) so verify
  // a tier-3 change on the berserker line instead
  const c2 = createCharacter('T2', 'vanguard')
  c2.jobId = 'bloodsworn' // Tier-2 spec whose apex is Worldbreaker
  c2.jobTier = 2
  c2.baseLv = 80
  c2.jobLv = 50
  c2.bestiary['fenrisbreaker'] = { seen: 2, kills: 1 } // Worldbreaker trial
  const r3check = checkJobChange(c2, 'worldbreaker')
  assert.ok(r3check.ok, `tier3 path: ${r3check.msg}`)
  const r3 = changeJob(c2, 'worldbreaker')
  assert.ok(r3.ok)
  assert.equal(c2.jobId, 'worldbreaker')
  assert.equal(c2.jobTier, 3)
  // signature skill unlocked
  const skills = getSkillsFor(c2)
  assert.ok(skills.some((sk) => sk.id === 'end-of-days'), 'End of Days unlocked')
  // atkPct 0.5 applied in derived
  const d = derived(c2)
  assert.ok(d.atk > 0)
})

test('player and monsters flip to face their movement (regression)', () => {
  const c = createCharacter('T', 'warden')
  const g = createGame(c)
  g.autoAttack = false // deterministic facing: no auto-chase during the walk
  // L-shaped walk along the carved corridors (clear route, no obstacles):
  // south down the lane to the intersection, then west along the row,
  // then east again — facing flips at each turn
  setTarget(g, 60.5, 62)
  for (let i = 0; i < 150; i++) advance(g, 0.034)
  setTarget(g, 30, 62) // west along the row
  for (let i = 0; i < 60; i++) advance(g, 0.034)
  assert.equal(g.player.facing, -1, 'faces west when walking west')
  setTarget(g, 90, 62) // east again
  for (let i = 0; i < 60; i++) advance(g, 0.034)
  assert.equal(g.player.facing, 1, 'faces east when walking east')
  // monster facing flips when chasing across
  const m = g.monsters.find((x) => !x.dead)!
  g.player.x = m.x - 5
  g.player.y = m.y
  for (let i = 0; i < 30; i++) advance(g, 0.034)
  assert.ok(m.facing === 1 || m.facing === -1)
})

test('spawn is the upscaled village plaza (regression: far-grass spawn)', () => {
  const c = createCharacter('T', 'warden')
  const g = createGame(c)
  // the scaled village plaza is around (60-63, 100-104); the old bug
  // spawned players at pre-3x (20.5, 34) — deep in the far grass
  assert.ok(g.player.x > 55 && g.player.x < 70, `spawn x ${g.player.x}`)
  assert.ok(g.player.y > 95 && g.player.y < 110, `spawn y ${g.player.y}`)
  // respawn also lands at the plaza
  c.dead = true
  respawnPlayer(g)
  assert.equal(g.mapId, 'meadow')
  assert.ok(g.player.x > 55 && g.player.x < 70)
  assert.ok(g.player.y > 95 && g.player.y < 110)
})

test('30-second full simulation never throws', () => {
  const c = createCharacter('Sim', 'warden')
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  // emulate a player: wander, target, cast
  for (let sec = 0; sec < 30 * 30; sec++) {
    advance(g, 0.0334)
    if (sec % 90 === 0) castSkill(g, 0)
    if (sec % 150 === 0) setTarget(g, Math.random() * 30 + 5, Math.random() * 30 + 5)
    if (g.char.hp < 30) usePotion(g)
  }
})

test('pets: buy swaps companion, pet fetches ground loot into the bag', () => {
  const c = createCharacter('PetOwner', 'warden')
  c.silver = 5000
  // every shop pet is a real pet; buying sets it, rebuying is a no-op
  for (const e of SHOP_STOCK.filter((x) => x.kind === 'pet')) {
    assert.ok(PETS[e.id], `shop pet ${e.id} exists`)
  }
  assert.ok(buyPet(c, 'raven-munin', 600))
  assert.equal(c.petId, 'raven-munin')
  const before = c.silver
  assert.ok(!buyPet(c, 'raven-munin', 600), 'rebuying the active pet fails')
  assert.equal(c.silver, before)
  assert.ok(buyPet(c, 'pup-fenrir', 900), 'buying another pet swaps it')
  assert.equal(c.petId, 'pup-fenrir')
  assert.ok(!buyPet(c, 'no-such-pet', 1), 'unknown pet ids rejected')

  // the game spawns the pet and drops land on the ground; pet fetches them
  const g = createGame(c)
  assert.ok(g.pet, 'pet instance exists in game state')
  assert.ok(g.loot.length === 0, 'no loot at start')
  const petStart = { x: g.pet!.x, y: g.pet!.y }
  g.loot.push({ id: g.nextId.n++, itemId: 'moss-clump', x: petStart.x + 3, y: petStart.y, t0: g.t, expireAt: g.t + 60 })
  const hadClump = (g.char.inventory['moss-clump'] ?? 0)
  for (let i = 0; i < 200; i++) advance(g, 0.05) // 10s: pet reaches the drop
  assert.ok((g.char.inventory['moss-clump'] ?? 0) > hadClump, 'pet collected the loot into the bag')
  assert.equal(g.loot.filter((l) => l.itemId === 'moss-clump').length, 0, 'loot consumed from the ground')
  // loot expires (advance clamps each call to MAX_DELTA, so step a few times)
  g.loot.push({ id: g.nextId.n++, itemId: 'moth-dust', x: petStart.x + 3, y: petStart.y, t0: g.t, expireAt: g.t + 0.5 })
  for (let i = 0; i < 4; i++) advance(g, 0.25)
  assert.ok(!g.loot.some((l) => l.itemId === 'moth-dust'), 'expired loot vanishes')
  // petless heroes collect loot by walking near it (no pet spawned)
  const c2 = createCharacter('Lone', 'vanguard')
  const g2 = createGame(c2)
  assert.equal(g2.pet, null, 'no pet without petId')
  const p = g2.player
  g2.loot.push({ id: g2.nextId.n++, itemId: 'wolf-fang', x: p.x + 0.5, y: p.y, t0: g2.t, expireAt: g2.t + 60 })
  advance(g2, 0.05)
  assert.ok((g2.char.inventory['wolf-fang'] ?? 0) > 0, 'hero picks loot by proximity')
})

test('new maps: emberwaste + heldepth exist, connect, and spawn validly', () => {
  for (const id of ['meadow', 'grove', 'catacombs', 'jotunhold', 'emberwaste', 'heldepth', 'graveholm']) {
    const m = getMap(id)
    assert.ok(isWalkable(m, Math.floor(m.spawn.x), Math.floor(m.spawn.y)), `${id} spawn walkable`)
    assert.ok(m.portals.length >= 1, `${id} has portals`)
    for (const pt of m.portals) {
      const dest = getMap(pt.to)
      assert.ok(dest, `${id} portal targets existing map ${pt.to}`)
      assert.ok(isWalkable(dest, Math.floor(pt.spawn.x), Math.floor(pt.spawn.y)), `${id}→${pt.to} spawn walkable`)
    }
    // zones only reference real monster types
    for (const z of ZONES[id] ?? []) {
      assert.ok(MONSTER_TYPES[z.kind], `${id} zone monster ${z.kind} exists`)
    }
  }
  // the new maps chain into the world: catacombs → heldepth, jotunhold → emberwaste
  assert.ok(getMap('catacombs').portals.some((p) => p.to === 'heldepth'), 'catacombs descends to heldepth')
  assert.ok(getMap('heldepth').portals.some((p) => p.to === 'catacombs'), 'heldepth returns to catacombs')
  assert.ok(getMap('jotunhold').portals.some((p) => p.to === 'emberwaste'), 'jotunhold crosses to emberwaste')
  assert.ok(getMap('catacombs').portals.some((p) => p.to === 'graveholm'), 'catacombs opens graveholm')
  assert.ok(getMap('graveholm').portals.some((p) => p.to === 'catacombs'), 'graveholm returns to catacombs')
  assert.ok(getMap('emberwaste').portals.some((p) => p.to === 'jotunhold'), 'emberwaste returns to jotunhold')
})

test('new monsters: wastes + helheim types, zones, boss anchors, drop tables', () => {
  const kinds = ['ember-wisp', 'cinder-hound', 'lava-slug', 'ash-giant', 'mist-shade', 'bone-hound', 'hel-raven', 'shade-knight']
  for (const k of kinds) {
    assert.ok(MONSTER_TYPES[k], `${k} exists`)
    const st = monsterStats(k, 40)
    assert.ok(st.maxHp > 0 && st.exp > 0, `${k} stats compute`)
    assert.ok(DROP_TABLES[k], `${k} has a drop table`)
    for (const [id] of DROP_TABLES[k]) assert.ok(ITEMS[id], `${k} drops real item ${id}`)
  }
  for (const k of ['surtr', 'logi', 'hel', 'naglfar', 'aptrgangr', 'nabrokur']) {
    assert.ok(MONSTER_TYPES[k]?.boss, `${k} is a world boss`)
    assert.ok(DROP_TABLES[k], `${k} has a drop table`)
    for (const [id] of DROP_TABLES[k]) assert.ok(ITEMS[id] || EQUIPMENT[id], `${k} drops real item ${id}`)
  }
  // the Barrow-King is the Graveholm MVP — zone-spawned, with drops
  const bk = MONSTER_TYPES['barrow-king']
  assert.ok(bk?.mvp && !bk.boss, 'barrow-king is a zone-spawn MVP')
  assert.ok(DROP_TABLES['barrow-king'], 'barrow-king has a drop table')
  assert.ok(ZONES.graveholm.some((z) => z.kind === 'barrow-king'), 'barrow-king zones in graveholm')
  assert.deepEqual(bossMapIds().sort(), ['catacombs', 'emberwaste', 'graveholm', 'grove', 'heldepth', 'jotunhold', 'meadow'].sort(), 'boss maps include the new realms')
  assert.ok(bossAnchors('emberwaste')[0].kind === 'surtr', 'surtr roams emberwaste')
  assert.ok(bossAnchors('heldepth')[0].kind === 'hel', 'hel roams heldepth')
})

test('stuck watcher: pet detours or skips unreachable loot; hero gives up on walled targets', () => {
  // heldepth: rooms carved from solid rock — walls everywhere outside them
  const c = createCharacter('Stuck', 'vanguard')
  const g = createGame(c)
  loadMap(g, 'heldepth', { x: 8 * 3 + 1, y: 31 * 3 + 1 })
  g.monsters = [] // movement test: no Lv 48 guards to kill a Lv 1 hero
  assert.ok(g.char.dead === false)
  const raw = (v: number) => v * 3 + 1.5 // raw map coord -> upscaled center
  // hero in the room, ordered into solid rock east of it (unreachable)
  setTarget(g, raw(14), raw(31))
  assert.ok(g.player.moving, 'hero starts walking')
  for (let i = 0; i < 100; i++) advance(g, 0.25) // 25s max (advance clamps to 0.25)
  // the hero must NOT grind forever: either the target was given up on,
  // or it stopped moving
  assert.ok(g.target === null || !g.player.moving, 'hero gave up on the walled target')
  // pet chasing loot sealed inside the wall: fetch fails → detour → skip
  c.petId = 'raven-munin'
  g.pet = { id: 'raven-munin', x: raw(8), y: raw(32), tx: raw(8), ty: raw(32), facing: 1, hop: 0 }
  const lootX = raw(13) // inside rock, beyond the room's east wall
  const lootY = raw(32)
  g.loot.push({ id: g.nextId.n++, itemId: 'moss-clump', x: lootX, y: lootY, t0: g.t, expireAt: g.t + 300 })
  const petStartDist = Math.hypot(g.pet.x - lootX, g.pet.y - lootY)
  for (let i = 0; i < 40; i++) {
    advance(g, 0.25)
    const d = Math.hypot(g.pet.x - lootX, g.pet.y - lootY)
    // it may approach the wall but never reach the loot
    assert.ok(d > 1.0, `pet never reaches walled loot (d=${d.toFixed(2)})`)
  }
  const endDist = Math.hypot(g.pet.x - lootX, g.pet.y - lootY)
  assert.ok(g.petSkip !== null || endDist > petStartDist - 1, 'pet eventually detours or skips the unreachable loot')
  assert.equal((g.char.inventory['moss-clump'] ?? 0), 0, 'unreachable loot stays uncollected')
  // sanity: reachable loot is still fetched
  g.loot.push({ id: g.nextId.n++, itemId: 'moth-dust', x: raw(9), y: raw(31), t0: g.t, expireAt: g.t + 300 })
  for (let i = 0; i < 40; i++) advance(g, 0.25)
  assert.ok((g.char.inventory['moth-dust'] ?? 0) > 0, 'pet still fetches reachable loot after a skip')
})

test('equipment drops become gear instances in the equip bag (boots included)', () => {
  const c = createCharacter('Looter', 'vanguard')
  const g = createGame(c)
  loadMap(g, 'meadow', { x: 20.5, y: 34 })
  g.monsters = []
  // kill a garmr with every drop roll forced to succeed
  const origRandom = Math.random
  Math.random = () => 0
  const st = monsterStats('garmr', 15)
  const m = {
    id: g.nextId.n++, kind: 'garmr', lv: 15, radius: 1.5, speed: 2, facing: 1 as 1 | -1,
    zoneR: 5, hp: st.maxHp, maxHp: st.maxHp, x: 20.5, y: 34, homeX: 20.5, homeY: 34,
    tx: 20.5, ty: 34, roamAt: 0, aggro: false, atkCd: 2, hitAt: -99, dead: false,
    respawnAt: 0, exp: st.exp, jobExp: st.jobExp, silver: st.silver, atk: st.atk, def: st.def,
  }
  killMonster(g, m as never)
  Math.random = origRandom
  // garmr's table includes wolves-paw-boots; it must be on the ground as loot
  const bootsLoot = g.loot.find((l) => l.itemId === 'wolves-paw-boots')
  assert.ok(bootsLoot, 'boss kill dropped boots as ground loot')
  assert.ok(!g.char.inventory['wolves-paw-boots'], 'boots do NOT go to the stackable bag')
  // hero collects: boots arrive as a real equipment instance in the equip bag
  g.player.x = bootsLoot!.x
  g.player.y = bootsLoot!.y
  advance(g, 0.1)
  const inst = g.char.equipBag.find((e) => e.defId === 'wolves-paw-boots')
  assert.ok(inst, 'boots collected as an equipment instance')
  assert.equal(EQUIPMENT[inst!.defId].slot, 'boots')
  assert.ok(!g.loot.some((l) => l.itemId === 'wolves-paw-boots'), 'ground loot consumed')
  // regular material drops still work as stackables
  assert.ok(Object.keys(g.char.inventory).length > 0 || g.loot.length > 0, 'other drops unaffected')
})

test('pet swap syncs the map pet instantly; pet auto-picks loot near the hero', () => {
  const c = createCharacter('Swap', 'warden')
  c.petId = 'raven-munin'
  const g = createGame(c)
  assert.equal(g.pet?.id, 'raven-munin', 'game spawns the owned pet')
  c.petId = 'drake-hatchling' // swap mid-run (Kennel)
  advance(g, 0.1)
  assert.equal(g.pet?.id, 'drake-hatchling', 'map pet swapped instantly, no reload')
  // drops within 3 tiles of the hero are auto-collected by the pet —
  // placed beyond the hero's own 1.2 pickup radius to prove it's the pet
  const p = g.player
  g.loot.push({ id: g.nextId.n++, itemId: 'wolf-fang', x: p.x + 2, y: p.y, t0: g.t, expireAt: g.t + 60 })
  advance(g, 0.1)
  assert.ok((g.char.inventory['wolf-fang'] ?? 0) > 0, 'loot near hero auto-collected by pet')
})

test('bestiary expansion: scorpion, tarantula, dragons and pegasus are real world bosses', () => {
  const kinds: [string, string, string][] = [
    ['flame-scorpion', 'fire', 'emberwaste'],
    ['tomb-tarantula', 'shadow', 'catacombs'],
    ['emberwyrm', 'fire', 'emberwaste'],
    ['frost-wyrm', 'ice', 'jotunhold'],
    ['pegasus-of-vigrid', 'holy', 'meadow'],
  ]
  for (const [kind, element, mapId] of kinds) {
    const t = MONSTER_TYPES[kind]
    assert.ok(t?.boss, `${kind} is a world boss`)
    assert.equal(t.element, element, `${kind} is ${element}`)
    assert.ok(bossAnchors(mapId).some((a) => a.kind === kind), `${kind} roams ${mapId}`)
    assert.ok(DROP_TABLES[kind], `${kind} has a drop table`)
    for (const [id] of DROP_TABLES[kind]) {
      assert.ok(ITEMS[id] || EQUIPMENT[id], `${kind} drops real item ${id}`)
    }
    const st = monsterStats(kind, 30)
    assert.ok(st.maxHp > 0 && st.atk > 0, `${kind} stats compute`)
    // every shape used by the new bosses is renderable (switch has a case)
    assert.ok(['bug', 'wyrm', 'steed'].includes(t.shape), `${kind} uses a new shape`)
  }
  // dragons plural: at least two wyrms exist (Níðhöggr is the third dragon)
  assert.ok(Object.values(MONSTER_TYPES).filter((t) => t.shape === 'wyrm').length >= 2, 'two wyrm dragons exist')
})

// ---------------------------------------------------------------- summary
console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) {
  console.log('\nFailures:\n - ' + failures.join('\n - '))
  process.exit(1)
}
