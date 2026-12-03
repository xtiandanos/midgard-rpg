// combat.ts — the damage pipeline: stats → buffs → element → def →
// crit/flee/hit rolls. Pure functions; engine applies results.

import { derived, type Character, type Buffs } from './character'
import { elemMult, type Element } from './skills'
import { MONSTER_TYPES, type Monster } from './monsters'

export interface DamageResult {
  dmg: number
  crit: boolean
  missed: boolean
}

function rnd(): number {
  return Math.random()
}

// physical hit: attacker ATK (with buff) vs defender DEF/FLEE
export function hitMonster(
  char: Character,
  buffs: Buffs,
  m: Monster,
  opts: { power: number; element: Element; magic?: boolean; pierceDef?: number; critBonus?: number },
): DamageResult {
  const d = derived(char)
  const base = opts.magic ? d.matk : d.atk
  const atkBuff = opts.magic ? buffs.matk : buffs.atk
  const power = base * (opts.power / 100) * atkBuff
  const def = m.def * (1 - (opts.pierceDef ?? 0))

  // hit roll vs monster evasion (monsters dodge rarely; keep it snappy)
  if (rnd() < 0.04) return { dmg: 0, crit: false, missed: true }

  const critChance = (d.crit * buffs.crit) / 100 + (opts.critBonus ?? 0)
  const crit = rnd() < critChance
  const elem = elemMult(opts.element, monsterElement(m))
  let dmg = power * (0.9 + rnd() * 0.2) * elem - def * 0.5
  if (crit) dmg *= 1.6
  return { dmg: Math.max(1, Math.round(dmg)), crit, missed: false }
}

// monster hits the player: monster ATK vs player DEF/FLEE
export function hitPlayer(
  char: Character,
  m: Monster,
  buffs: Buffs,
): DamageResult {
  const d = derived(char)
  // flee roll: dodge entirely
  const dodgeChance = Math.max(0.05, Math.min(0.5, (d.flee - m.lv) * 0.01))
  if (rnd() < dodgeChance) return { dmg: 0, crit: false, missed: true }

  const def = d.def * buffs.def
  let dmg = m.atk * (0.9 + rnd() * 0.2) - def * 0.5
  dmg = Math.max(1, Math.round(dmg))
  return { dmg, crit: false, missed: false }
}

export function monsterElement(m: Monster): Element {
  return MONSTER_TYPES[m.kind].element
}
