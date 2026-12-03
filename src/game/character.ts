// character.ts — pure character progression: stats, dual EXP tracks,
// derived combat stats, death/respawn, local save/load. No React.

import { CLASSES } from './classes'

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
  dead: boolean
  inventory: Record<string, number>
  bestiary: Record<string, { seen: number; kills: number }>
}

export const MAX_BASE_LV = 50
export const MAX_JOB_LV = 50
export const MAX_STAT = 99
const SAVE_KEY = 'midgard-hero'

const BASE_STATS: Stats = { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }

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
  const bonus = CLASS_BONUS[classId] ?? {}
  const stats: Stats = { ...BASE_STATS }
  for (const k of Object.keys(bonus) as StatKey[]) stats[k] += bonus[k] ?? 0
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
    dead: false,
    inventory: {},
    bestiary: {},
  }
  const d = derived(c)
  c.hp = d.maxHp
  c.sp = d.maxSp
  return c
}

// curves: gentle early, demanding later
export function expToNext(baseLv: number): number {
  return Math.round(30 * Math.pow(baseLv, 1.6))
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
}

export function derived(c: Character): Derived {
  const tank = c.classId === 'vanguard' ? 1.15 : 1
  return {
    maxHp: Math.round((60 + (c.baseLv - 1) * 14 + c.stats.vit * 7) * tank),
    maxSp: 20 + (c.baseLv - 1) * 5 + c.stats.int * 3,
    atk: 6 + c.stats.str * 2 + c.baseLv,
    matk: 6 + c.stats.int * 2.2 + c.baseLv,
    def: Math.round(c.stats.vit * 0.8),
    aspd: Math.min(2.2, 0.55 + c.stats.agi * 0.022),
    crit: Math.round((1 + c.stats.luk * 0.3) * 10) / 10,
    flee: Math.round(5 + c.stats.agi * 0.6),
    hit: Math.round(5 + c.stats.dex * 0.6),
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
    c.statPoints += 5
    r.baseLevels++
  }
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

export function loadHero(): Character | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const c = JSON.parse(raw) as Character
    if (!c.name || !CLASSES.some((x) => x.id === c.classId)) return null
    // migrations for saves from earlier phases
    if (!c.inventory) c.inventory = {}
    if (!c.bestiary) c.bestiary = {}
    if (typeof c.potions !== 'number') c.potions = 10
    return c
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
