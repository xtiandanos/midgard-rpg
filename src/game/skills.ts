// skills.ts — skill definitions per class. Power is a % of ATK (physical)
// or MATK (magic); buffs are % modifiers with a duration.

export type Element = 'neutral' | 'fire' | 'ice' | 'wind' | 'holy' | 'shadow'

export type BuffStat = 'atk' | 'matk' | 'def' | 'aspd' | 'crit' | 'flee' | 'hit' | 'silver'

export interface Skill {
  id: string
  name: string
  glyph: string
  jobReq: number // job level to unlock
  sp: number
  cast: number // seconds, reduced by DEX
  cd: number // cooldown seconds
  range: number // tiles
  element: Element
  kind: 'attack' | 'aoe' | 'heal' | 'aoe-heal' | 'buff'
  power: number // % of atk/matk (attacks) or maxHp (heals)
  radius?: number // aoe radius, tiles
  targets?: number // chain count
  buff?: { stat: BuffStat; pct: number; dur: number }
  silverCost?: number
  desc: string
}

export const SKILL_TREES: Record<string, Skill[]> = {
  vanguard: [
    { id: 'bash', name: 'Bash', glyph: '💥', jobReq: 1, sp: 8, cast: 0, cd: 4, range: 1.7, element: 'neutral', kind: 'attack', power: 220, desc: 'A crushing blow, 220% ATK' },
    { id: 'cleave', name: 'Cleave', glyph: '🌀', jobReq: 1, sp: 12, cast: 0, cd: 6, range: 1.7, element: 'neutral', kind: 'aoe', power: 160, radius: 1.8, desc: 'Sweep all enemies around you, 160% ATK' },
    { id: 'provoke', name: 'Provoke', glyph: '😤', jobReq: 10, sp: 10, cast: 0, cd: 12, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'atk', pct: 20, dur: 10 }, desc: 'Rage: +20% ATK for 10s' },
    { id: 'guard', name: 'Guard Stance', glyph: '🛡', jobReq: 20, sp: 15, cast: 0, cd: 18, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'def', pct: 50, dur: 12 }, desc: '+50% DEF for 12s' },
  ],
  warden: [
    { id: 'double-shot', name: 'Double Shot', glyph: '➹', jobReq: 1, sp: 9, cast: 0, cd: 3.5, range: 4.5, element: 'neutral', kind: 'attack', power: 130, targets: 1, desc: 'Two rapid arrows, 130% ATK each' },
    { id: 'piercing', name: 'Piercing Arrow', glyph: '🎯', jobReq: 10, sp: 14, cast: 0.4, cd: 7, range: 5, element: 'wind', kind: 'attack', power: 260, desc: '260% ATK, ignores half DEF' },
    { id: 'eagle-eye', name: 'Eagle Eye', glyph: '👁', jobReq: 20, sp: 12, cast: 0, cd: 15, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'crit', pct: 50, dur: 10 }, desc: '+50% CRIT for 10s' },
    { id: 'arrow-rain', name: 'Arrow Rain', glyph: '🌧', jobReq: 20, sp: 20, cast: 0.6, cd: 10, range: 5, element: 'neutral', kind: 'aoe', power: 150, radius: 2, desc: 'Rain arrows on an area, 150% ATK' },
  ],
  seidr: [
    { id: 'firebolt', name: 'Firebolt', glyph: '🔥', jobReq: 1, sp: 10, cast: 0.5, cd: 2.5, range: 4.5, element: 'fire', kind: 'attack', power: 200, desc: 'Hurl fire, 200% MATK' },
    { id: 'frost-nova', name: 'Frost Nova', glyph: '❄', jobReq: 10, sp: 18, cast: 0.5, cd: 8, range: 4, element: 'ice', kind: 'aoe', power: 140, radius: 2, desc: 'Freeze the area, 140% MATK' },
    { id: 'chain-lightning', name: 'Chain Lightning', glyph: '⚡', jobReq: 20, sp: 22, cast: 0.6, cd: 9, range: 4.5, element: 'wind', kind: 'attack', power: 130, targets: 3, desc: 'Arcs to 3 enemies, 130% MATK' },
    { id: 'frost-weapon', name: 'Frost Weapon', glyph: '🧊', jobReq: 20, sp: 15, cast: 0, cd: 20, range: 0, element: 'ice', kind: 'buff', power: 0, buff: { stat: 'matk', pct: 20, dur: 15 }, desc: '+20% MATK for 15s' },
  ],
  volva: [
    { id: 'mend-ward', name: 'Mend Ward', glyph: '💚', jobReq: 1, sp: 12, cast: 0.5, cd: 4, range: 0, element: 'holy', kind: 'heal', power: 25, desc: 'Heal 25% of max HP' },
    { id: 'smite', name: 'Smite', glyph: '🌟', jobReq: 10, sp: 14, cast: 0.5, cd: 5, range: 4.5, element: 'holy', kind: 'attack', power: 180, desc: 'Holy strike, 180% MATK' },
    { id: 'blessing', name: 'Blessing', glyph: '🕊', jobReq: 20, sp: 18, cast: 0, cd: 20, range: 0, element: 'holy', kind: 'buff', power: 0, buff: { stat: 'matk', pct: 15, dur: 20 }, desc: '+15% MATK and +15% ATK for 20s' },
    { id: 'sanctuary', name: 'Sanctuary', glyph: '💠', jobReq: 20, sp: 24, cast: 0.7, cd: 14, range: 0, element: 'holy', kind: 'aoe-heal', power: 15, radius: 2.5, desc: 'Heal 15% max HP — yourself for now' },
  ],
  smith: [
    { id: 'coin-throw', name: 'Coin Throw', glyph: '🪙', jobReq: 1, sp: 6, cast: 0, cd: 3, range: 4, element: 'neutral', kind: 'attack', power: 250, silverCost: 5, desc: 'Throw money. 250% ATK, costs 5 silver' },
    { id: 'hammer-fall', name: 'Hammer Fall', glyph: '🔨', jobReq: 10, sp: 16, cast: 0.5, cd: 8, range: 1.9, element: 'neutral', kind: 'aoe', power: 180, radius: 1.8, desc: 'Ground slam, 180% ATK' },
    { id: 'overcharge', name: 'Overcharge', glyph: '⚙', jobReq: 20, sp: 12, cast: 0, cd: 16, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'aspd', pct: 30, dur: 10 }, desc: '+30% ASPD for 10s' },
    { id: 'trade-eye', name: 'Trade Eye', glyph: '💰', jobReq: 20, sp: 10, cast: 0, cd: 25, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'silver', pct: 30, dur: 30 }, desc: '+30% silver drops for 30s' },
  ],
  shadewalker: [
    { id: 'venom-slash', name: 'Venom Slash', glyph: '🗡', jobReq: 1, sp: 8, cast: 0, cd: 3, range: 1.7, element: 'shadow', kind: 'attack', power: 160, desc: 'Shadowed cut, 160% ATK' },
    { id: 'backstab', name: 'Backstab', glyph: '🔻', jobReq: 10, sp: 12, cast: 0, cd: 6, range: 1.7, element: 'shadow', kind: 'attack', power: 300, desc: '300% ATK with doubled crit chance' },
    { id: 'steal', name: 'Steal', glyph: '🤲', jobReq: 20, sp: 8, cast: 0, cd: 8, range: 1.7, element: 'neutral', kind: 'attack', power: 100, desc: '100% ATK + bonus silver on hit' },
    { id: 'flee-stance', name: 'Flee Stance', glyph: '💨', jobReq: 20, sp: 12, cast: 0, cd: 18, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'flee', pct: 50, dur: 12 }, desc: '+50% FLEE for 12s' },
  ],
}

export function getSkills(classId: string, jobLv: number): Skill[] {
  return (SKILL_TREES[classId] ?? []).filter((s) => s.jobReq <= jobLv)
}

// element multiplier (attacker element vs defender element)
const COUNTER: Record<Element, Element> = {
  fire: 'ice',
  ice: 'wind',
  wind: 'fire',
  holy: 'shadow',
  shadow: 'holy',
  neutral: 'neutral',
}

export function elemMult(att: Element, def: Element): number {
  if (att === def) return 0.6
  if (COUNTER[att] === def) return 1.5
  return 1
}
