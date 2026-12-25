// character.ts — pure character progression: stats, dual EXP tracks,
// derived combat stats, death/respawn, local save/load. No React.

import { CLASSES } from './classes'
import { EQUIPMENT, ITEMS, statKeyOf, gemFits, socketCount, socketedItems, type EquipInst, type EquipSlot, type EquipBonus } from './items'
import type { BuffStat } from './skills'
import { JOBS, type JobDef } from './jobs'
import { emptyQuests } from './quests'
import { PETS } from './pets'

export interface Stats {
  str: number
  agi: number
  vit: number
  int: number
  dex: number
  luk: number
}

export type StatKey = keyof Stats

export interface Character {
  name: string
  classId: string
  baseLv: number
  jobLv: number
  exp: number
  jobExp: number
  statPoints: number
  skillPoints: number
  stats: Stats
  hp: number
  sp: number
  silver: number
  potions: number
  spPotions: number
  dead: boolean
  inventory: Record<string, number>
  bestiary: Record<string, { seen: number; kills: number }>
  equipBag: EquipInst[]
  equipment: Partial<Record<EquipSlot, EquipInst>>
  nextInst: number
  jobId: string
  jobTier: 0 | 1 | 2 | 3
  quests: ReturnType<typeof emptyQuests>
  petId?: string // PETS id — companion that follows the hero and fetches loot
}

export const MAX_BASE_LV = 200
// stat points stop accruing past this level — 120+ is pure bragging rights
export const STAT_POINT_CAP_LV = 120
export const MAX_JOB_LV = 50
export const MAX_STAT = 99
const SAVE_KEY = 'midgard-hero'

const BASE_STATS: Stats = { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }

// a hero earns ~2.5 stat points per base level (alternating 2/3 via the
// computed pool), but only up to the stat-point cap level — careful
// budgeting, you can never max every stat
export function totalStatPointsEarned(baseLv: number): number {
  return Math.max(0, Math.round(2.5 * (Math.min(baseLv, STAT_POINT_CAP_LV) - 1)))
}

export function initialStats(classId: string): Stats {
  const stats: Stats = { ...BASE_STATS }
  const bonus = CLASS_BONUS[classId] ?? {}
  for (const k of Object.keys(bonus) as StatKey[]) stats[k] += bonus[k] ?? 0
  return stats
}

// points already assigned into stats (above the free class starting stats)
export function spentStatPoints(c: Character): number {
  const init = initialStats(c.classId)
  return (Object.keys(init) as StatKey[]).reduce(
    (sum, k) => sum + (c.stats[k] - init[k]),
    0,
  )
}

// THE BALANCE: unspent pool = earned - allocated. Recomputed on level-up,
// on load and on import — so changing the level always rebalances.
export function rebalanceStatPoints(c: Character): void {
  c.statPoints = Math.max(0, totalStatPointsEarned(c.baseLv) - spentStatPoints(c))
}

// class fantasy: where each class starts stronger
const CLASS_BONUS: Record<string, Partial<Stats>> = {
  vanguard: { str: 4, vit: 3 },
  warden: { dex: 4, agi: 2 },
  seidr: { int: 5 },
  volva: { int: 3, vit: 2 },
  smith: { str: 3, luk: 2 },
  shadewalker: { agi: 4, luk: 2 },
}

export function createCharacter(name: string, classId: string): Character {
  const stats = initialStats(classId)
  const c: Character = {
    name,
    classId,
    baseLv: 1,
    jobLv: 1,
    exp: 0,
    jobExp: 0,
    statPoints: 0,
    skillPoints: 0,
    stats,
    hp: 0,
    sp: 0,
    silver: 100,
    potions: 10,
    spPotions: 5,
    dead: false,
    inventory: {},
    bestiary: {},
    equipBag: [],
    equipment: {},
    nextInst: 1,
    jobId: classId,
    jobTier: 0,
    quests: emptyQuests(),
  }
  const d = derived(c)
  c.hp = d.maxHp
  c.sp = d.maxSp
  return c
}

// curves tuned for the Lv 200 cap at 3x grind depth: early levels still
// quick, the road to 200 is a long climb (approx 170k for the final level)
export function expToNext(baseLv: number): number {
  return Math.max(60, Math.round(60 * Math.pow(baseLv, 1.5)))
}

export function jobExpToNext(jobLv: number): number {
  return Math.round(25 * Math.pow(jobLv, 1.5))
}

// active buff multipliers (1 = no change; crit is a % multiplier)
export interface Buffs {
  atk: number
  matk: number
  def: number
  aspd: number
  crit: number
  flee: number
  hit: number
  silver: number
}

export function emptyBuffs(): Buffs {
  return { atk: 1, matk: 1, def: 1, aspd: 1, crit: 1, flee: 1, hit: 1, silver: 1 }
}

export interface Derived {
  maxHp: number
  maxSp: number
  atk: number
  matk: number
  def: number
  aspd: number // attacks per second
  crit: number // percent
  flee: number
  hit: number
  regenHp: number // HP per second (natural + gear)
  regenSp: number // SP per second
}

// per-stat bonuses from equipped gear: refinement-scaled item bonuses plus
// socketed runes — displayed separately from base stats on the sheet
export function gearStatBonuses(c: Character): Stats {
  const gear: Stats = { str: 0, agi: 0, vit: 0, int: 0, dex: 0, luk: 0 }
  if (!c || !c.equipment) return gear
  const slots = (c.equipment ?? {}) as Record<string, { defId: string; plus: number; gems?: string[]; rune?: string }>
  for (const inst of Object.values(slots)) {
    if (!inst) continue
    const def = EQUIPMENT[inst.defId]
    if (!def) continue
    const mult = 1 + inst.plus * 0.12
    const add = (b: EquipBonus) => {
      for (const [k, v] of Object.entries(b)) {
        if (v == null) continue
        const sk = statKeyOf(k)
        if (sk) gear[sk] += Math.round(v * mult)
      }
    }
    add(def.bonus)
    for (const id of socketedItems(inst)) {
      const gem = ITEMS[id]
      if (gem?.bonus) add(gem.bonus)
    }
  }
  return gear
}

export function derived(c: Character): Derived {
  if (!c || !c.stats) {
    return {
      maxHp: 95, maxSp: 40, atk: 10, matk: 10, def: 4, aspd: 0.6,
      crit: 1, flee: 8, hit: 8, regenHp: 0.5, regenSp: 0.3,
    }
  }
  // base stats + permanent job bonuses (never touch the point pool)
  const eff: Stats = { ...c.stats }
  const jobDef = JOBS[c.jobId]
  if (jobDef) {
    for (const [k, v] of Object.entries(jobDef.statBonus)) {
      const sk = statKeyOf(k)
      if (sk) eff[sk] += v ?? 0
    }
  }
  const slots = (c.equipment ?? {}) as Record<string, { defId: string; plus: number; rune?: string }>

  let gearAtk = 0
  let gearMatk = 0
  let gearDef = 0
  let gearHp = 0
  let gearSp = 0
  let gearAspd = 1
  let gearRegenHp = 0
  let gearRegenSp = 0
  for (const inst of Object.values(c.equipment)) {
    if (!inst) continue
    const def = EQUIPMENT[inst.defId]
    if (!def) continue
    const mult = 1 + inst.plus * 0.12
    const addBonus = (b: EquipBonus) => {
      for (const [k, v] of Object.entries(b)) {
        if (v == null) continue
        const sk = statKeyOf(k)
        if (sk) eff[sk] += Math.round(v * mult)
        else if (k === 'atk') gearAtk += v * mult
        else if (k === 'matk') gearMatk += v * mult
        else if (k === 'def') gearDef += v * mult
        else if (k === 'hp') gearHp += v * mult
        else if (k === 'sp') gearSp += v * mult
        // regen is per-second: refinement does NOT scale it (a +10 mythic
        // set would otherwise regenerate a full HP bar in seconds)
        else if (k === 'regenHp') gearRegenHp += v
        else if (k === 'regenSp') gearRegenSp += v
        else if (k === 'aspdPct') gearAspd += v / 100 * mult
      }
    }
    addBonus(def.bonus)
    for (const id of socketedItems(inst)) {
      const gem = ITEMS[id]
      if (gem?.bonus) addBonus(gem.bonus)
    }
  }
  const tank = c.classId === 'vanguard' ? 1.15 : 1
  const job = JOBS[c.jobId]
  // regen soft cap: the first 5/s from gear counts fully, extra stacks at
  // half value — stacking every mythic slot can't reach immortality
  const dimRegen = (v: number) => (v > 5 ? 5 + (v - 5) * 0.5 : v)
  return {
    maxHp: Math.round((60 + (c.baseLv - 1) * 14 + eff.vit * 7 + gearHp) * tank * (1 + (job?.hpPct ?? 0))),
    maxSp: 20 + (c.baseLv - 1) * 5 + eff.int * 3 + gearSp,
    atk: Math.round((6 + eff.str * 2 + c.baseLv + gearAtk) * (1 + (job?.atkPct ?? 0))),
    matk: Math.round((6 + eff.int * 2.2 + c.baseLv + gearMatk) * (1 + (job?.matkPct ?? 0))),
    def: Math.round((eff.vit * 0.8 + gearDef) * (1 + (job?.defPct ?? 0))),
    aspd: Math.min(2.4, (0.55 + eff.agi * 0.022) * gearAspd),
    crit: Math.round((1 + eff.luk * 0.3) * 10) / 10,
    flee: Math.round(5 + eff.agi * 0.6),
    hit: Math.round(5 + eff.dex * 0.6),
    regenHp: Math.round((0.3 + eff.vit * 0.01 + dimRegen(gearRegenHp)) * 10) / 10,
    regenSp: Math.round((0.15 + eff.int * 0.008 + dimRegen(gearRegenSp)) * 10) / 10,
  }
}

export interface GainResult {
  baseLevels: number
  jobLevels: number
}

// Feed EXP from kills; handles both tracks and level-up bonuses.
// Level-ups restore HP/SP fully (genre tradition) and grant points.
export function gainExp(c: Character, base: number, job: number): GainResult {
  const r: GainResult = { baseLevels: 0, jobLevels: 0 }
  c.exp += base
  c.jobExp += job
  while (c.baseLv < MAX_BASE_LV && c.exp >= expToNext(c.baseLv)) {
    c.exp -= expToNext(c.baseLv)
    c.baseLv++
    r.baseLevels++
  }
  if (r.baseLevels > 0) rebalanceStatPoints(c)
  while (c.jobLv < MAX_JOB_LV && c.jobExp >= jobExpToNext(c.jobLv)) {
    c.jobExp -= jobExpToNext(c.jobLv)
    c.jobLv++
    c.skillPoints += 1
    r.jobLevels++
  }
  if (r.baseLevels > 0) {
    const d = derived(c)
    c.hp = d.maxHp
    c.sp = d.maxSp
    c.dead = false
  }
  return r
}

export function allocateStat(c: Character, stat: StatKey): boolean {
  if (c.statPoints <= 0 || c.stats[stat] >= MAX_STAT) return false
  c.statPoints--
  c.stats[stat]++
  return true
}

// decrease a stat and refund the point (min value 1) — free respec
export function deallocateStat(c: Character, stat: StatKey): boolean {
  // never strip a stat below the class's starting value — that base is
  // part of the class identity, refundable points only go down to it
  if (c.stats[stat] <= initialStats(c.classId)[stat]) return false
  c.stats[stat]--
  c.statPoints++
  return true
}

export const STAT_LABELS: Record<StatKey, { label: string; effect: string }> = {
  str: { label: 'STR', effect: 'melee damage' },
  agi: { label: 'AGI', effect: 'attack speed · dodge' },
  vit: { label: 'VIT', effect: 'max HP · defense' },
  int: { label: 'INT', effect: 'magic damage · max SP' },
  dex: { label: 'DEX', effect: 'hit · ranged · cast speed' },
  luk: { label: 'LUK', effect: 'critical · drops' },
}

// Death: soft EXP penalty, revive at the town fountain.
export function respawn(c: Character): void {
  const d = derived(c)
  const penalty = Math.round(expToNext(c.baseLv) * 0.01)
  c.exp = Math.max(0, c.exp - penalty)
  c.hp = d.maxHp
  c.sp = d.maxSp
  c.dead = false
}

// ---------------------------------------------------------------- saves

export function saveHero(c: Character): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(c))
  } catch {
    // storage unavailable — session-only play
  }
}

// Adopt fields from `c` into `target` while PRESERVING target's object
// identity (the engine holds this exact reference). Guarded: adopting an
// object into itself must never wipe its fields.
export function adoptHero(target: Character, c: Character): Character {
  if (c === target) return target
  for (const k of Object.keys(target) as (keyof Character)[]) {
    delete (target as unknown as Record<string, unknown>)[k]
  }
  Object.assign(target, c)
  migrateCharacter(target)
  return target
}

// fills in defaults for saves created by older versions of the game
export function migrateCharacter(c: Partial<Character>): Character | null {
  if (!c.name || !c.classId || !CLASSES.some((x) => x.id === c.classId)) return null
  const m = c as Character
  if (!m.inventory) m.inventory = {}
  if (!m.bestiary) m.bestiary = {}
  if (typeof m.potions !== 'number') m.potions = 10
  if (typeof m.spPotions !== 'number') m.spPotions = 0
  if (!m.equipBag) m.equipBag = []
  if (!m.equipment) m.equipment = {}
  if (typeof m.nextInst !== 'number') m.nextInst = 1
  // rescue equipment that old drop code dumped into the stackable bag —
  // gear ids in `inventory` were invisible to every UI
  for (const id of Object.keys(m.inventory ?? {})) {
    if (EQUIPMENT[id]) {
      const n = m.inventory[id]
      delete m.inventory[id]
      for (let i = 0; i < n; i++) m.equipBag.push(newItemInst(id, m))
    }
  }
  if (!m.jobId) m.jobId = m.classId
  if (m.jobTier == null) m.jobTier = 0
  if (!m.quests || typeof m.quests.chapter !== 'number') m.quests = emptyQuests()
  if (!m.quests.daily) m.quests.daily = { day: '', done: [] }
  if (typeof m.silver !== 'number') m.silver = 100
  if (!m.stats) m.stats = initialStats(m.classId)
  // THE BALANCE: level defines earned points; leftovers become the pool
  rebalanceStatPoints(m)
  if (typeof m.baseLv !== 'number') m.baseLv = 1
  if (typeof m.jobLv !== 'number') m.jobLv = 1
  if (typeof m.hp !== 'number' || typeof m.sp !== 'number') {
    const d = derived(m)
    m.hp = d.maxHp
    m.sp = d.maxSp
  }
  if (!m.stats) {
    const base = createCharacter(m.name, m.classId)
    m.stats = base.stats
  }
  return m
}

export function loadHero(): Character | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    return migrateCharacter(JSON.parse(raw) as Partial<Character>)
  } catch {
    return null
  }
}

export function clearHero(): void {
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------- equipment mgmt

export function newItemInst(defId: string, hero: Character): EquipInst {
  return { instId: `${defId}#${hero.nextInst++}`, defId, plus: 0 }
}

export function equipFromBag(hero: Character, instId: string): boolean {
  const i = hero.equipBag.findIndex((e) => e.instId === instId)
  if (i < 0) return false
  const inst = hero.equipBag[i]
  const def = EQUIPMENT[inst.defId]
  if (!def) return false
  if (def.classId && def.classId !== hero.classId) return false
  hero.equipBag.splice(i, 1)
  const cur = hero.equipment[def.slot]
  if (cur) hero.equipBag.push(cur)
  hero.equipment[def.slot] = inst
  return true
}

export function unequipSlot(hero: Character, slot: EquipSlot): boolean {
  const inst = hero.equipment[slot]
  if (!inst) return false
  delete hero.equipment[slot]
  hero.equipBag.push(inst)
  return true
}

export function refineCost(inst: EquipInst): number {
  const def = EQUIPMENT[inst.defId]
  return Math.round((def?.value ?? 50) * 0.6 * (inst.plus + 1))
}

export function refineChance(inst: EquipInst): number {
  return Math.max(0.3, 1 - inst.plus * 0.07)
}

// returns the new plus on success, the reduced plus on fail, null if not possible
export function refineEquip(hero: Character, instId: string): { ok: boolean; plus: number; msg: string } {
  const inst =
    hero.equipBag.find((e) => e.instId === instId) ??
    Object.values(hero.equipment).find((e) => e?.instId === instId)
  if (!inst) return { ok: false, plus: 0, msg: 'Not found' }
  if (inst.plus >= 10) return { ok: false, plus: inst.plus, msg: 'Already +10' }
  const cost = refineCost(inst)
  if (hero.silver < cost) return { ok: false, plus: inst.plus, msg: `Needs ${cost} silver` }
  hero.silver -= cost
  const success = Math.random() < refineChance(inst)
  if (success) {
    inst.plus++
    return { ok: true, plus: inst.plus, msg: `Success! +${inst.plus}` }
  }
  inst.plus = Math.max(0, inst.plus - 1)
  return { ok: false, plus: inst.plus, msg: `Failed — dropped to +${inst.plus}` }
}

// socket a rune or gem into an equipment instance (equipped or in the bag).
// One gem per equipment; gems are slot-typed and can be removed again at
// the forge (unsocketGem) to be transferred elsewhere.
export function socketGem(hero: Character, instId: string, gemItemId: string): { ok: boolean; msg: string } {
  const inst =
    hero.equipBag.find((e) => e.instId === instId) ??
    Object.values(hero.equipment).find((e) => e?.instId === instId)
  if (!inst) return { ok: false, msg: 'Not found' }
  const def = EQUIPMENT[inst.defId]
  if (!def) return { ok: false, msg: 'Not found' }
  if (socketedItems(inst).length >= socketCount(def)) return { ok: false, msg: 'Socket already filled' }
  const gem = ITEMS[gemItemId]
  if (!gem?.bonus) return { ok: false, msg: 'Not a socketable stone' }
  if (!gemFits(gem, def.slot)) return { ok: false, msg: `${gem.name} does not fit ${def.slot} — it fits ${gem.fits?.join('/')}` }
  if ((hero.inventory[gemItemId] ?? 0) < 1) return { ok: false, msg: 'You do not have that stone' }
  hero.inventory[gemItemId]--
  if (hero.inventory[gemItemId] <= 0) delete hero.inventory[gemItemId]
  // migrate the legacy single-rune field into gems as we go
  if (!inst.gems) {
    inst.gems = inst.rune ? [inst.rune] : []
    delete inst.rune
  }
  inst.gems.push(gemItemId)
  return { ok: true, msg: `${gem.name} socketed` }
}

// remove a socketed gem/rune from an instance — it goes back to the bag,
// free to be socketed into other equipment
export function unsocketGem(hero: Character, instId: string, gemIndex = 0): { ok: boolean; msg: string } {
  const inst =
    hero.equipBag.find((e) => e.instId === instId) ??
    Object.values(hero.equipment).find((e) => e?.instId === instId)
  if (!inst) return { ok: false, msg: 'Not found' }
  // migrate the legacy single-rune field into gems as we go
  if (!inst.gems) {
    inst.gems = inst.rune ? [inst.rune] : []
    delete inst.rune
  }
  if (gemIndex < 0 || gemIndex >= inst.gems.length) return { ok: false, msg: 'Empty socket' }
  const [gemId] = inst.gems.splice(gemIndex, 1)
  if (inst.gems.length === 0) delete inst.gems
  const gem = ITEMS[gemId]
  hero.inventory[gemId] = (hero.inventory[gemId] ?? 0) + 1
  return { ok: true, msg: `${gem?.name ?? gemId} removed — back in your bag` }
}

// adopt a pet companion — swaps out any current pet. One pet at a time.
export function buyPet(hero: Character, petId: string, price: number): boolean {
  if (!PETS[petId]) return false
  const owned = hero.petId === petId
  if (owned) return false // already following you
  if (hero.silver < price) return false
  hero.silver -= price
  hero.petId = petId
  return true
}

export function buyItem(hero: Character, itemId: string, price: number, count = 1): boolean {
  if (hero.silver < price * count) return false
  hero.silver -= price * count
  // potion-type consumables live in their dedicated hotbar counters,
  // not the loot bag — otherwise bought potions are unusable
  if (itemId === 'potion') {
    hero.potions += count
    return true
  }
  if (itemId === 'sp-potion') {
    hero.spPotions += count
    return true
  }
  hero.inventory[itemId] = (hero.inventory[itemId] ?? 0) + count
  return true
}

export function buyEquip(hero: Character, defId: string, price: number): boolean {
  if (hero.silver < price) return false
  hero.silver -= price
  hero.equipBag.push(newItemInst(defId, hero))
  return true
}

export function sellStackable(hero: Character, itemId: string, count = 1): boolean {
  const have = hero.inventory[itemId] ?? 0
  if (have < count) return false
  const item = ITEMS[itemId]
  hero.inventory[itemId] = have - count
  if (hero.inventory[itemId] <= 0) delete hero.inventory[itemId]
  hero.silver += Math.max(1, Math.round((item?.value ?? 1) * 0.5)) * count
  return true
}

export function sellEquip(hero: Character, instId: string): boolean {
  const i = hero.equipBag.findIndex((e) => e.instId === instId)
  if (i < 0) return false
  const inst = hero.equipBag[i]
  const def = EQUIPMENT[inst.defId]
  // socketed gems go back to the bag instead of vanishing with the item
  for (const gemId of socketedItems(inst)) {
    hero.inventory[gemId] = (hero.inventory[gemId] ?? 0) + 1
  }
  hero.equipBag.splice(i, 1)
  hero.silver += Math.round((def?.value ?? 20) * 0.5 * (1 + inst.plus * 0.25))
  return true
}

// consume a food/potion item from the inventory; returns its buff for the
// engine (WorldScreen pushes it into g.buffs) — null = nothing happened
export function useInventoryItem(
  hero: Character,
  itemId: string,
): { buff?: { stat: BuffStat; pct: number; dur: number }; heal?: number; healSp?: number } | null {
  const item = ITEMS[itemId]
  if (!item || (hero.inventory[itemId] ?? 0) < 1) return null
  const d = derived(hero)
  if (item.heal) {
    if (hero.hp >= d.maxHp) return null
    hero.inventory[itemId]--
    if (hero.inventory[itemId] <= 0) delete hero.inventory[itemId]
    hero.hp = Math.min(d.maxHp, hero.hp + Math.round(d.maxHp * item.heal))
    return { heal: item.heal }
  }
  if (item.healSp) {
    if (hero.sp >= d.maxSp) return null
    hero.inventory[itemId]--
    if (hero.inventory[itemId] <= 0) delete hero.inventory[itemId]
    hero.sp = Math.min(d.maxSp, hero.sp + Math.round(d.maxSp * item.healSp))
    return { healSp: item.healSp }
  }
  if (item.buff) {
    hero.inventory[itemId]--
    if (hero.inventory[itemId] <= 0) delete hero.inventory[itemId]
    return { buff: item.buff }
  }
  return null
}

// ---------------------------------------------------------------- job changes

export const TIER1_JOB_LV = 40
export const TIER2_JOB_LV = 50
export const TIER3_BASE_LV = 75

export interface JobChangeCheck {
  ok: boolean
  msg: string
  trialKills: number
  trialCount: number
  jobLvReq: number
}

export function checkJobChange(c: Character, jobId: string): JobChangeCheck {
  const job: JobDef | undefined = JOBS[jobId]
  if (!job) return { ok: false, msg: 'Unknown job', trialKills: 0, trialCount: 0, jobLvReq: 0 }
  if (c.jobTier === 0 && job.tier !== 1) {
    return { ok: false, msg: 'Take a Tier-1 job first', trialKills: 0, trialCount: 0, jobLvReq: 0 }
  }
  if (c.jobTier === 1 && job.tier !== 2) {
    return { ok: false, msg: 'Already a Tier-1 job', trialKills: 0, trialCount: 0, jobLvReq: 0 }
  }
  if (c.jobTier === 2 && job.tier !== 3) {
    return { ok: false, msg: 'Take a Tier-2 job first', trialKills: 0, trialCount: 0, jobLvReq: 0 }
  }
  if (c.jobTier >= 3) {
    return { ok: false, msg: 'You have reached your final form', trialKills: 0, trialCount: 0, jobLvReq: 0 }
  }
  if (job.from !== (job.tier === 1 ? c.classId : c.jobId)) {
    return { ok: false, msg: 'Wrong path for your class', trialKills: 0, trialCount: 0, jobLvReq: 0 }
  }
  const lvReq = job.tier === 1 ? TIER1_JOB_LV : TIER2_JOB_LV
  if (job.tier === 3 && c.baseLv < TIER3_BASE_LV) {
    return {
      ok: false,
      msg: `Requires Base Lv ${TIER3_BASE_LV}`,
      trialKills: c.bestiary[job.trial.kind]?.kills ?? 0,
      trialCount: job.trial.count,
      jobLvReq: lvReq,
    }
  }
  const trialKills = c.bestiary[job.trial.kind]?.kills ?? 0
  if (c.jobLv < lvReq) {
    return {
      ok: false,
      msg: `Requires Job Lv ${lvReq}`,
      trialKills,
      trialCount: job.trial.count,
      jobLvReq: lvReq,
    }
  }
  if (trialKills < job.trial.count) {
    const target = job.trial.kind
    return {
      ok: false,
      msg: `Trial: hunt ${job.trial.count} of them`,
      trialKills,
      trialCount: job.trial.count,
      jobLvReq: lvReq,
    }
  }
  return { ok: true, msg: 'The runes approve.', trialKills, trialCount: job.trial.count, jobLvReq: lvReq }
}

// Change into the new job: stat bonuses are permanent, job skills unlock.
export function changeJob(c: Character, jobId: string): JobChangeCheck {
  const check = checkJobChange(c, jobId)
  if (!check.ok) return check
  const job = JOBS[jobId]!
  void job
  c.jobId = jobId
  c.jobTier = job.tier
  const d = derived(c)
  c.hp = d.maxHp
  c.sp = d.maxSp
  return { ...check, msg: `You are now ${job.name}!` }
}
