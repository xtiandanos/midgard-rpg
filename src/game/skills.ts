// skills.ts — skill definitions per class. Power is a % of ATK (physical)
// or MATK (magic); buffs are % modifiers with a duration.

import { EQUIPMENT } from './items'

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
  pierceDef?: number // fraction of DEF ignored
  critBonus?: number // extra crit chance, 0..1
  buff?: { stat: BuffStat; pct: number; dur: number }
  silverCost?: number
  desc: string
}

export const SKILL_TREES: Record<string, Skill[]> = {
  vanguard: [
    { id: 'bash', name: 'Bash', glyph: '💥', jobReq: 1, sp: 8, cast: 0, cd: 4, range: 1.7, element: 'neutral', kind: 'attack', power: 220, desc: 'A crushing blow, 220% ATK' },
    { id: 'cleave', name: 'Cleave', glyph: '🌀', jobReq: 1, sp: 12, cast: 0, cd: 6, range: 1.7, element: 'neutral', kind: 'aoe', power: 160, radius: 1.8, desc: 'Sweep all enemies around you, 160% ATK' },
    { id: 'skewer', name: 'Skewer', glyph: '🗡', jobReq: 12, sp: 15, cast: 0.2, cd: 7, range: 2.2, element: 'neutral', kind: 'attack', power: 240, pierceDef: 0.35, desc: 'Impale through armor, 240% ATK, ignores 35% DEF' },
    { id: 'provoke', name: 'Provoke', glyph: '😤', jobReq: 10, sp: 10, cast: 0, cd: 12, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'atk', pct: 20, dur: 10 }, desc: 'Rage: +20% ATK for 10s' },
    { id: 'guard', name: 'Guard Stance', glyph: '🛡', jobReq: 20, sp: 15, cast: 0, cd: 18, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'def', pct: 50, dur: 12 }, desc: '+50% DEF for 12s' },
  ],
  warden: [
    { id: 'double-shot', name: 'Double Shot', glyph: '➹', jobReq: 1, sp: 9, cast: 0, cd: 3.5, range: 4.5, element: 'neutral', kind: 'attack', power: 130, targets: 1, desc: 'Two rapid arrows, 130% ATK each' },
    { id: 'piercing-volley', name: 'Piercing Volley', glyph: '🏹', jobReq: 12, sp: 16, cast: 0.3, cd: 8, range: 4.5, element: 'neutral', kind: 'attack', power: 150, targets: 3, pierceDef: 0.3, desc: '150% ATK to 3 enemies, ignores 30% DEF' },
    { id: 'scatter-shot', name: 'Scatter Shot', glyph: '🎯', jobReq: 1, sp: 11, cast: 0, cd: 5, range: 4.5, element: 'neutral', kind: 'aoe', power: 130, radius: 1.6, desc: 'A fan of arrows, 130% ATK to all in the area' },
    { id: 'piercing', name: 'Piercing Arrow', glyph: '🎯', jobReq: 10, sp: 14, cast: 0.4, cd: 7, range: 5, element: 'wind', kind: 'attack', power: 260, desc: '260% ATK, ignores half DEF' },
    { id: 'eagle-eye', name: 'Eagle Eye', glyph: '👁', jobReq: 20, sp: 12, cast: 0, cd: 15, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'crit', pct: 50, dur: 10 }, desc: '+50% CRIT for 10s' },
    { id: 'arrow-rain', name: 'Arrow Rain', glyph: '🌧', jobReq: 20, sp: 20, cast: 0.6, cd: 10, range: 5, element: 'neutral', kind: 'aoe', power: 150, radius: 2, desc: 'Rain arrows on an area, 150% ATK' },
  ],
  seidr: [
    { id: 'firebolt', name: 'Firebolt', glyph: '🔥', jobReq: 1, sp: 10, cast: 0.5, cd: 2.5, range: 4.5, element: 'fire', kind: 'attack', power: 200, desc: 'Hurl fire, 200% MATK' },
    { id: 'frost-nova', name: 'Frost Nova', glyph: '❄', jobReq: 10, sp: 18, cast: 0.5, cd: 8, range: 4, element: 'ice', kind: 'aoe', power: 140, radius: 2, desc: 'Freeze the area, 140% MATK' },
    { id: 'arcane-bolt', name: 'Arcane Bolt', glyph: '🔮', jobReq: 12, sp: 17, cast: 0.4, cd: 6, range: 4.5, element: 'neutral', kind: 'attack', power: 240, desc: 'Pure arcane force, 240% MATK' },
    { id: 'chain-lightning', name: 'Chain Lightning', glyph: '⚡', jobReq: 20, sp: 22, cast: 0.6, cd: 9, range: 4.5, element: 'wind', kind: 'attack', power: 130, targets: 3, desc: 'Arcs to 3 enemies, 130% MATK' },
    { id: 'frost-weapon', name: 'Frost Weapon', glyph: '🧊', jobReq: 20, sp: 15, cast: 0, cd: 20, range: 0, element: 'ice', kind: 'buff', power: 0, buff: { stat: 'matk', pct: 20, dur: 15 }, desc: '+20% MATK for 15s' },
  ],
  volva: [
    { id: 'mend-ward', name: 'Mend Ward', glyph: '💚', jobReq: 1, sp: 12, cast: 0.5, cd: 4, range: 0, element: 'holy', kind: 'heal', power: 25, desc: 'Heal 25% of max HP' },
    { id: 'holy-lance', name: 'Holy Lance', glyph: '⛪', jobReq: 12, sp: 15, cast: 0.4, cd: 7, range: 4.5, element: 'holy', kind: 'attack', power: 230, desc: 'A lance of light, 230% MATK' },
    { id: 'holy-wave', name: 'Sacred Wave', glyph: '💫', jobReq: 1, sp: 12, cast: 0.4, cd: 7, range: 4.5, element: 'holy', kind: 'aoe', power: 140, radius: 2, desc: 'A holy ripple, 140% MATK to all nearby' },
    { id: 'smite', name: 'Smite', glyph: '🌟', jobReq: 10, sp: 14, cast: 0.5, cd: 5, range: 4.5, element: 'holy', kind: 'attack', power: 180, desc: 'Holy strike, 180% MATK' },
    { id: 'blessing', name: 'Blessing', glyph: '🕊', jobReq: 20, sp: 18, cast: 0, cd: 20, range: 0, element: 'holy', kind: 'buff', power: 0, buff: { stat: 'matk', pct: 15, dur: 20 }, desc: '+15% MATK and +15% ATK for 20s' },
    { id: 'sanctuary', name: 'Sanctuary', glyph: '💠', jobReq: 20, sp: 24, cast: 0.7, cd: 14, range: 0, element: 'holy', kind: 'aoe-heal', power: 15, radius: 2.5, desc: 'Heal 15% max HP — yourself for now' },
  ],
  smith: [
    { id: 'coin-throw', name: 'Coin Throw', glyph: '🪙', jobReq: 1, sp: 6, cast: 0, cd: 3, range: 4, element: 'neutral', kind: 'attack', power: 250, silverCost: 5, desc: 'Throw money. 250% ATK, costs 5 silver' },
    { id: 'molten-swing', name: 'Molten Swing', glyph: '🌋', jobReq: 12, sp: 17, cast: 0.3, cd: 8, range: 1.9, element: 'fire', kind: 'aoe', power: 210, radius: 1.8, desc: 'A slag-heavy swing, 210% ATK to all nearby' },
    { id: 'hammer-fall', name: 'Hammer Fall', glyph: '🔨', jobReq: 10, sp: 16, cast: 0.5, cd: 8, range: 1.9, element: 'neutral', kind: 'aoe', power: 180, radius: 1.8, desc: 'Ground slam, 180% ATK' },
    { id: 'overcharge', name: 'Overcharge', glyph: '⚙', jobReq: 20, sp: 12, cast: 0, cd: 16, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'aspd', pct: 30, dur: 10 }, desc: '+30% ASPD for 10s' },
    { id: 'trade-eye', name: 'Trade Eye', glyph: '💰', jobReq: 20, sp: 10, cast: 0, cd: 25, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'silver', pct: 30, dur: 30 }, desc: '+30% silver drops for 30s' },
  ],
  shadewalker: [
    { id: 'venom-slash', name: 'Venom Slash', glyph: '🗡', jobReq: 1, sp: 8, cast: 0, cd: 3, range: 1.7, element: 'shadow', kind: 'attack', power: 160, desc: 'Shadowed cut, 160% ATK' },
    { id: 'cutthroat', name: 'Cutthroat', glyph: '🩸', jobReq: 12, sp: 14, cast: 0, cd: 7, range: 1.7, element: 'shadow', kind: 'attack', power: 280, critBonus: 0.25, desc: '280% ATK, +25% crit chance' },
    { id: 'fan-of-knives', name: 'Fan of Knives', glyph: '🔪', jobReq: 1, sp: 10, cast: 0, cd: 6, range: 1.8, element: 'shadow', kind: 'aoe', power: 150, radius: 1.8, desc: 'Blades fly in a fan, 150% ATK to all nearby' },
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

// ---------------------------------------------------------------- job skills
// Unlocked on job change (jobReq 0); these stack on top of the starter tree.

export const JOB_SKILLS: Record<string, Skill[]> = {
  berserker: [
    { id: 'berserkers-rage', name: "Berserker's Rage", glyph: '🔥', jobReq: 0, sp: 20, cast: 0, cd: 25, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'atk', pct: 40, dur: 12 }, desc: '+40% ATK for 12s' },
  ],
  shieldwall: [
    { id: 'bulwark-aegis', name: 'Bulwark Aegis', glyph: '⛨', jobReq: 0, sp: 22, cast: 0, cd: 30, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'def', pct: 80, dur: 15 }, desc: '+80% DEF for 15s' },
  ],
  ranger: [
    { id: 'split-volley', name: 'Split Volley', glyph: '🎯', jobReq: 0, sp: 18, cast: 0.3, cd: 8, range: 4.5, element: 'neutral', kind: 'attack', power: 180, targets: 3, desc: '180% ATK to 3 enemies' },
  ],
  hawkeye: [
    { id: 'deadeye', name: 'Deadeye', glyph: '👁‍🗨', jobReq: 0, sp: 24, cast: 0.5, cd: 12, range: 5.5, element: 'neutral', kind: 'attack', power: 400, desc: '400% ATK, +35% crit chance' },
  ],
  pyromancer: [
    { id: 'meteor', name: 'Meteor', glyph: '☄️', jobReq: 0, sp: 30, cast: 0.9, cd: 12, range: 4.5, element: 'fire', kind: 'aoe', power: 260, radius: 2.2, desc: 'Call a meteor, 260% MATK' },
  ],
  stormcaller: [
    { id: 'thunderstorm', name: 'Thunderstorm', glyph: '🌩', jobReq: 0, sp: 28, cast: 0.8, cd: 11, range: 4.5, element: 'wind', kind: 'aoe', power: 220, radius: 2.5, desc: 'Storm over an area, 220% MATK' },
  ],
  lightweaver: [
    { id: 'dawns-mercy', name: "Dawn's Mercy", glyph: '🌅', jobReq: 0, sp: 26, cast: 0.7, cd: 8, range: 0, element: 'holy', kind: 'heal', power: 45, desc: 'Heal 45% of max HP' },
  ],
  spiritweaver: [
    { id: 'gray-pact', name: 'Gray Pact', glyph: '🕸', jobReq: 0, sp: 20, cast: 0, cd: 24, range: 0, element: 'shadow', kind: 'buff', power: 0, buff: { stat: 'matk', pct: 35, dur: 15 }, desc: '+35% MATK for 15s' },
  ],
  forgemaster: [
    { id: 'molten-strike', name: 'Molten Strike', glyph: '🌋', jobReq: 0, sp: 18, cast: 0.2, cd: 7, range: 1.8, element: 'fire', kind: 'attack', power: 280, desc: '280% ATK, ignores 30% DEF' },
  ],
  'gilded-baron': [
    { id: 'golden-judgment', name: 'Golden Judgment', glyph: '👑', jobReq: 0, sp: 25, cast: 0.4, cd: 12, range: 4, element: 'holy', kind: 'attack', power: 350, silverCost: 20, desc: '350% ATK, costs 20 silver' },
  ],
  nightblade: [
    { id: 'death-mark', name: 'Death Mark', glyph: '💀', jobReq: 0, sp: 20, cast: 0, cd: 9, range: 1.7, element: 'shadow', kind: 'attack', power: 380, desc: '380% ATK, +30% crit chance' },
  ],
  shadowdancer: [
    { id: 'shadow-flourish', name: 'Shadow Flourish', glyph: '🎬', jobReq: 0, sp: 18, cast: 0, cd: 8, range: 1.8, element: 'shadow', kind: 'attack', power: 250, targets: 2, desc: '250% ATK to 2 enemies' },
  ],
  jarl: [
    { id: 'jarls-warcry', name: "Jarl's Warcry", glyph: '📣', jobReq: 0, sp: 30, cast: 0, cd: 35, range: 0, element: 'neutral', kind: 'buff', power: 0, buff: { stat: 'atk', pct: 60, dur: 15 }, desc: '+60% ATK for 15s' },
  ],
  bulwark: [
    { id: 'impenetrable', name: 'Impenetrable', glyph: '🧱', jobReq: 0, sp: 28, cast: 0.3, cd: 12, range: 1.8, element: 'neutral', kind: 'attack', power: 300, desc: 'Counter-slam, 300% ATK' },
  ],
  pathstrider: [
    { id: 'hunters-barrage', name: "Hunter's Barrage", glyph: '🏹', jobReq: 0, sp: 26, cast: 0.4, cd: 10, range: 5, element: 'neutral', kind: 'attack', power: 160, targets: 5, desc: '160% ATK to 5 enemies' },
  ],
  skypiercer: [
    { id: 'sky-pierce', name: 'Sky Pierce', glyph: '☄', jobReq: 0, sp: 30, cast: 0.7, cd: 14, range: 6, element: 'wind', kind: 'attack', power: 550, desc: '550% ATK, ignores 60% DEF' },
  ],
  inferno: [
    { id: 'inferno-ring', name: 'Inferno Ring', glyph: '🔥', jobReq: 0, sp: 34, cast: 1, cd: 14, range: 4.5, element: 'fire', kind: 'aoe', power: 320, radius: 2.6, desc: '320% MATK in a huge ring' },
  ],
  thunderhand: [
    { id: 'storm-crown', name: 'Storm Crown', glyph: '⚡', jobReq: 0, sp: 32, cast: 0.9, cd: 13, range: 4.5, element: 'wind', kind: 'aoe', power: 300, radius: 2.5, desc: '300% MATK storm' },
  ],
  dawnbringer: [
    { id: 'sunlight-surge', name: 'Sunlight Surge', glyph: '☀️', jobReq: 0, sp: 30, cast: 0.8, cd: 10, range: 0, element: 'holy', kind: 'heal', power: 70, desc: 'Heal 70% of max HP' },
  ],
  grayseer: [
    { id: 'seidr-mastery', name: 'Seiðr Mastery', glyph: '🔮', jobReq: 0, sp: 26, cast: 0, cd: 30, range: 0, element: 'shadow', kind: 'buff', power: 0, buff: { stat: 'matk', pct: 50, dur: 20 }, desc: '+50% MATK for 20s' },
  ],
  dawnfather: [
    { id: 'judgment-of-valhalla', name: 'Judgment of Valhalla', glyph: '⚔️', jobReq: 0, sp: 42, cast: 1.1, cd: 16, range: 4.5, element: 'holy', kind: 'aoe', power: 380, radius: 3, desc: 'The Einherjar descend — 380% MATK in a vast holy ring' },
  ],
  'void-oracle': [
    { id: 'the-unmaking', name: 'The Unmaking', glyph: '🕳️', jobReq: 0, sp: 44, cast: 1.1, cd: 16, range: 4.5, element: 'shadow', kind: 'aoe', power: 420, radius: 3.2, desc: 'Unwrite everything in the area — 420% MATK annihilation' },
  ],
    runesmith: [
    { id: 'rune-blow', name: 'Rune Blow', glyph: 'ᚱ', jobReq: 0, sp: 24, cast: 0.3, cd: 9, range: 1.8, element: 'neutral', kind: 'attack', power: 380, desc: '380% ATK, ignores 50% DEF' },
  ],
  reaper: [
    { id: 'reapers-curve', name: "Reaper's Curve", glyph: '⚰️', jobReq: 0, sp: 30, cast: 0, cd: 11, range: 1.8, element: 'shadow', kind: 'attack', power: 500, desc: '500% ATK, +40% crit chance' },
  ],
  voiddancer: [
    { id: 'void-flourish', name: 'Void Flourish', glyph: '🌌', jobReq: 0, sp: 26, cast: 0, cd: 9, range: 1.9, element: 'shadow', kind: 'attack', power: 320, targets: 3, desc: '320% ATK to 3 enemies' },
  ],
  warpriest: [
    { id: 'crusader-strike', name: 'Crusader Strike', glyph: '✝️', jobReq: 0, sp: 16, cast: 0, cd: 6, range: 1.9, element: 'holy', kind: 'aoe', power: 200, radius: 1.8, desc: 'Holy blow, 200% MATK to all nearby' },
  ],
  monk: [
    { id: 'palm-thunder', name: 'Palm Thunder', glyph: '👊', jobReq: 0, sp: 24, cast: 0.1, cd: 9, range: 2.2, element: 'holy', kind: 'attack', power: 220, targets: 3, desc: '220% MATK to 3 enemies' },
  ],
  grandabbot: [
    { id: 'heaven-palm', name: 'Heaven Palm', glyph: '🙏', jobReq: 0, sp: 40, cast: 0.5, cd: 15, range: 2.2, element: 'holy', kind: 'aoe', power: 380, radius: 2.4, desc: 'A palm strike from the sky, 380% MATK to all nearby' },
  ],
}

// second-spec tier-2 signatures
JOB_SKILLS.bloodsworn = [
  { id: 'blood-ritual', name: 'Blood Ritual', glyph: '🩸', jobReq: 0, sp: 30, cast: 0, cd: 16, range: 1.8, element: 'shadow', kind: 'attack', power: 420, desc: '420% ATK paid in blood' },
]
JOB_SKILLS['aegis-knight'] = [
  { id: 'aegis-ascendant', name: 'Aegis Ascendant', glyph: '⛨', jobReq: 0, sp: 32, cast: 0, cd: 30, range: 0, element: 'holy', kind: 'buff', power: 0, buff: { stat: 'def', pct: 120, dur: 20 }, desc: '+120% DEF for 20s' },
]
JOB_SKILLS.wildwarden = [
  { id: 'thorn-burst', name: 'Thorn Burst', glyph: '🌿', jobReq: 0, sp: 26, cast: 0.3, cd: 10, range: 4.5, element: 'wind', kind: 'aoe', power: 190, radius: 2.4, desc: 'Brambles erupt, 190% ATK' },
]
JOB_SKILLS['gale-hunter'] = [
  { id: 'gale-shot', name: 'Gale Shot', glyph: '🌪', jobReq: 0, sp: 28, cast: 0.2, cd: 11, range: 6, element: 'wind', kind: 'attack', power: 460, pierceDef: 0.5, desc: '460% ATK, ignores half DEF' },
]
JOB_SKILLS['cinder-tyrant'] = [
  { id: 'cinder-tyranny', name: 'Cinder Tyranny', glyph: '🔥', jobReq: 0, sp: 38, cast: 1, cd: 14, range: 4.5, element: 'fire', kind: 'aoe', power: 340, radius: 3, desc: 'A ring of ruin, 340% MATK' },
]
JOB_SKILLS.skystrike = [
  { id: 'triple-skyfall', name: 'Triple Skyfall', glyph: '⚡', jobReq: 0, sp: 30, cast: 0.6, cd: 12, range: 4.5, element: 'wind', kind: 'attack', power: 400, targets: 3, desc: '400% MATK to 3 enemies' },
]
JOB_SKILLS['radiant-warden'] = [
  { id: 'radiant-surge', name: 'Radiant Surge', glyph: '💠', jobReq: 0, sp: 34, cast: 0.9, cd: 12, range: 0, element: 'holy', kind: 'aoe-heal', power: 40, radius: 3, desc: 'Heal 40% of max HP' },
]
JOB_SKILLS['grave-seidr'] = [
  { id: 'grave-whisper', name: 'Grave Whisper', glyph: '⚰', jobReq: 0, sp: 30, cast: 0.5, cd: 9, range: 4.5, element: 'shadow', kind: 'attack', power: 360, desc: '360% MATK of pure dread' },
]
JOB_SKILLS.anvilborn = [
  { id: 'anvil-crash', name: 'Anvil Crash', glyph: '⚒', jobReq: 0, sp: 28, cast: 0.2, cd: 8, range: 1.9, element: 'fire', kind: 'attack', power: 360, pierceDef: 0.4, desc: '360% ATK, ignores 40% DEF' },
]
JOB_SKILLS['gilded-strike'] = [
  { id: 'gilded-execution', name: 'Gilded Execution', glyph: '🪙', jobReq: 0, sp: 30, cast: 0, cd: 14, range: 4, element: 'holy', kind: 'attack', power: 480, silverCost: 50, desc: '480% ATK, costs 50 silver' },
]
JOB_SKILLS['crimson-dance'] = [
  { id: 'crimson-flourish', name: 'Crimson Flourish', glyph: '💃', jobReq: 0, sp: 28, cast: 0, cd: 10, range: 1.9, element: 'shadow', kind: 'attack', power: 300, targets: 3, critBonus: 0.15, desc: '300% ATK to 3 enemies, +crit' },
]
JOB_SKILLS['umbral-weave'] = [
  { id: 'umbral-mantle', name: 'Umbral Mantle', glyph: '🌑', jobReq: 0, sp: 26, cast: 0, cd: 22, range: 0, element: 'shadow', kind: 'buff', power: 0, buff: { stat: 'flee', pct: 80, dur: 15 }, desc: '+80% FLEE for 15s' },
]

// --- Tier-3 apex signatures
JOB_SKILLS.worldbreaker = [
  { id: 'end-of-days', name: 'End of Days', glyph: '☄', jobReq: 0, sp: 40, cast: 0, cd: 20, range: 1.9, element: 'neutral', kind: 'attack', power: 650, critBonus: 0.25, desc: '650% ATK, +25% crit chance' },
]
JOB_SKILLS.adamant = [
  { id: 'adamant-decree', name: 'Adamant Decree', glyph: '🧱', jobReq: 0, sp: 36, cast: 0, cd: 32, range: 0, element: 'holy', kind: 'buff', power: 0, buff: { stat: 'def', pct: 200, dur: 25 }, desc: '+200% DEF for 25s' },
]
JOB_SKILLS.farstrider = [
  { id: 'thousand-cuts', name: 'Thousand Cuts', glyph: '🗡', jobReq: 0, sp: 34, cast: 0.3, cd: 11, range: 5, element: 'neutral', kind: 'attack', power: 160, targets: 6, desc: '160% ATK to 6 enemies' },
]
JOB_SKILLS.skyrender = [
  { id: 'falling-sky', name: 'Falling Sky', glyph: '☄', jobReq: 0, sp: 36, cast: 0.8, cd: 15, range: 6, element: 'wind', kind: 'attack', power: 700, pierceDef: 0.8, desc: '700% ATK, ignores 80% DEF' },
]
JOB_SKILLS.phoenixheart = [
  { id: 'phoenix-wrath', name: 'Phoenix Wrath', glyph: '🔥', jobReq: 0, sp: 40, cast: 1, cd: 15, range: 4.5, element: 'fire', kind: 'aoe', power: 420, radius: 3.2, desc: '420% MATK in a vast ring' },
]
JOB_SKILLS.maelstrom = [
  { id: 'perfect-storm', name: 'Perfect Storm', glyph: '🌀', jobReq: 0, sp: 38, cast: 0.9, cd: 14, range: 4.5, element: 'wind', kind: 'aoe', power: 380, radius: 3, desc: '380% MATK maelstrom' },
]
JOB_SKILLS.dawnfather = [
  { id: 'eternal-dawn', name: 'Eternal Dawn', glyph: '🌅', jobReq: 0, sp: 40, cast: 0.9, cd: 14, range: 0, element: 'holy', kind: 'heal', power: 100, desc: 'Full heal' },
]
JOB_SKILLS['void-oracle'] = [
  { id: 'void-collapse', name: 'Void Collapse', glyph: '🕳', jobReq: 0, sp: 36, cast: 0.7, cd: 12, range: 4.5, element: 'shadow', kind: 'attack', power: 520, desc: '520% MATK of annihilation' },
]
JOB_SKILLS.runekeeper = [
  { id: 'runeforge-strike', name: 'Runeforge Strike', glyph: 'ᚱ', jobReq: 0, sp: 32, cast: 0.3, cd: 9, range: 1.9, element: 'neutral', kind: 'attack', power: 460, pierceDef: 0.6, desc: '460% ATK, ignores 60% DEF' },
]
JOB_SKILLS['midas-sovereign'] = [
  { id: 'golden-armageddon', name: 'Golden Armageddon', glyph: '💰', jobReq: 0, sp: 40, cast: 0, cd: 16, range: 4, element: 'holy', kind: 'attack', power: 600, silverCost: 100, desc: '600% ATK, costs 100 silver' },
]
JOB_SKILLS.deathwalker = [
  { id: 'final-harvest', name: 'Final Harvest', glyph: '⚰', jobReq: 0, sp: 36, cast: 0, cd: 12, range: 1.9, element: 'shadow', kind: 'attack', power: 650, critBonus: 0.5, desc: '650% ATK, +50% crit chance' },
]
JOB_SKILLS['umbral-ascendant'] = [
  { id: 'eclipse-step', name: 'Eclipse Step', glyph: '🌑', jobReq: 0, sp: 32, cast: 0, cd: 24, range: 0, element: 'shadow', kind: 'buff', power: 0, buff: { stat: 'flee', pct: 150, dur: 20 }, desc: '+150% FLEE for 20s' },
]

// ---------------------------------------------------------------- gear skills
// Mythic relic weapons each grant one signature elemental skill while
// equipped — usable by any job level, listed last on the skill bar.
export const GEAR_SKILLS: Record<string, Skill> = {
  // Emberfang Crossbow (warden) — fire
  'ember-barrage': { id: 'ember-barrage', name: 'Ember Barrage', glyph: '🔥', jobReq: 0, sp: 26, cast: 0.3, cd: 9, range: 4.5, element: 'fire', kind: 'attack', power: 260, targets: 2, desc: 'Two flaming bolts, 260% ATK each' },
  // Rimelock Crossbow (warden) — ice
  'glacier-bolt': { id: 'glacier-bolt', name: 'Glacier Bolt', glyph: '❄', jobReq: 0, sp: 30, cast: 0.5, cd: 10, range: 4.5, element: 'ice', kind: 'aoe', power: 380, radius: 2, desc: 'A frozen bolt shatters: 380% ATK around the target' },
  // Stormfang Blade (vanguard) — lightning
  'thunderbrand': { id: 'thunderbrand', name: 'Thunderbrand', glyph: '⚡', jobReq: 0, sp: 28, cast: 0, cd: 9, range: 1.9, element: 'wind', kind: 'attack', power: 520, critBonus: 0.35, desc: 'Lightning-charged slash, 520% ATK, +35% crit chance' },
  // Galeweaver Blade (vanguard) — wind
  'cyclone-edge': { id: 'cyclone-edge', name: 'Cyclone Edge', glyph: '🌪', jobReq: 0, sp: 32, cast: 0, cd: 11, range: 1.9, element: 'wind', kind: 'aoe', power: 360, radius: 2, desc: 'A whirling blade-storm: 360% ATK to all nearby enemies' },
  // Nightpiercer Scepter (seidr) — shadow
  'void-lance': { id: 'void-lance', name: 'Void Lance', glyph: '🌑', jobReq: 0, sp: 28, cast: 0.4, cd: 9, range: 4.5, element: 'shadow', kind: 'attack', power: 480, pierceDef: 0.5, desc: 'A lance of unlight, 480% MATK, ignores half DEF' },
  // Dawnbrand Staff (volva) — holy
  'radiant-judgment': { id: 'radiant-judgment', name: 'Radiant Judgment', glyph: '🌟', jobReq: 0, sp: 30, cast: 0.6, cd: 12, range: 4.5, element: 'holy', kind: 'aoe', power: 340, radius: 2.2, desc: 'Holy light sears all enemies in the area, 340% MATK' },
  // Emberheart Maul (smith) — fire
  'meteor-hammer': { id: 'meteor-hammer', name: 'Meteor Hammer', glyph: '☄', jobReq: 0, sp: 32, cast: 0.5, cd: 12, range: 1.9, element: 'fire', kind: 'aoe', power: 420, radius: 2, desc: 'A burning overhead slam, 420% ATK to all nearby' },
  // Hoarfrost Fang (shadewalker) — ice
  'frost-harvest': { id: 'frost-harvest', name: 'Frost Harvest', glyph: '❄', jobReq: 0, sp: 26, cast: 0, cd: 8, range: 1.9, element: 'ice', kind: 'attack', power: 450, critBonus: 0.4, desc: 'A flurry of icy cuts, 450% ATK, +40% crit chance' },
  // Muspell Edge (vanguard) — fire
  'muspel-slash': { id: 'muspel-slash', name: 'Muspell Slash', glyph: '🔥', jobReq: 0, sp: 30, cast: 0, cd: 11, range: 1.9, element: 'fire', kind: 'aoe', power: 420, radius: 2, desc: 'A burning crescent, 420% ATK to all nearby' },
  // Hrimthorn Blade (vanguard) — ice
  'rime-cleave': { id: 'rime-cleave', name: 'Rime Cleave', glyph: '❄', jobReq: 0, sp: 26, cast: 0, cd: 8, range: 1.9, element: 'ice', kind: 'attack', power: 460, critBonus: 0.3, desc: 'A freezing chop, 460% ATK, +30% crit chance' },
  // Myrkr Edge (vanguard) — shadow
  'shadow-sunder': { id: 'shadow-sunder', name: 'Shadow Sunder', glyph: '🌑', jobReq: 0, sp: 28, cast: 0, cd: 9, range: 1.9, element: 'shadow', kind: 'attack', power: 520, pierceDef: 0.5, desc: 'A dark cleave, 520% ATK, ignores half DEF' },
  // Njord Galebow (warden) — wind
  'gale-volley': { id: 'gale-volley', name: 'Gale Volley', glyph: '🌪', jobReq: 0, sp: 28, cast: 0.2, cd: 9, range: 4.5, element: 'wind', kind: 'attack', power: 230, targets: 3, desc: 'Three wind-carried arrows, 230% ATK each' },
  // Helshade Crossbow (warden) — shadow
  'dusk-volley': { id: 'dusk-volley', name: 'Dusk Volley', glyph: '🌑', jobReq: 0, sp: 26, cast: 0.3, cd: 9, range: 4.5, element: 'shadow', kind: 'attack', power: 500, pierceDef: 0.4, desc: 'A bolt of gathered dark, 500% ATK, ignores 40% DEF' },
  // Surtr Scepter (seidr) — fire
  'surtr-wrath': { id: 'surtr-wrath', name: 'Surtr Wrath', glyph: '🌋', jobReq: 0, sp: 30, cast: 0.5, cd: 11, range: 4.5, element: 'fire', kind: 'aoe', power: 380, radius: 2.2, desc: 'The fire giant fury, 380% MATK over the area' },
  // Nifl Scepter (seidr) — ice
  'nifl-burst': { id: 'nifl-burst', name: 'Nifl Burst', glyph: '❄', jobReq: 0, sp: 28, cast: 0.4, cd: 9, range: 4.5, element: 'ice', kind: 'attack', power: 460, critBonus: 0.25, desc: 'A burst of rime-magic, 460% MATK, +25% crit chance' },
  // Tempest-Word Scepter (seidr) — wind
  'tempest-word': { id: 'tempest-word', name: 'Tempest Word', glyph: '⚡', jobReq: 0, sp: 30, cast: 0.4, cd: 10, range: 4.5, element: 'wind', kind: 'attack', power: 250, targets: 3, desc: 'A spoken storm arcs to 3 enemies, 250% MATK each' },
  // Eldhrimnir Staff (volva) — fire
  'sacrificial-flame': { id: 'sacrificial-flame', name: 'Sacrificial Flame', glyph: '🔥', jobReq: 0, sp: 30, cast: 0.5, cd: 12, range: 4.5, element: 'fire', kind: 'aoe', power: 360, radius: 2.2, desc: 'Ritual fire consumes the area, 360% MATK' },
  // Skadi Staff (volva) — ice
  'winter-verdict': { id: 'winter-verdict', name: 'Winter Verdict', glyph: '❄', jobReq: 0, sp: 28, cast: 0.4, cd: 9, range: 4.5, element: 'ice', kind: 'attack', power: 440, pierceDef: 0.4, desc: 'The snow goddess sentence, 440% MATK, ignores 40% DEF' },
  // Storm-Hymn Staff (volva) — wind
  'storm-hymn': { id: 'storm-hymn', name: 'Storm Hymn', glyph: '🌩', jobReq: 0, sp: 30, cast: 0.6, cd: 12, range: 4.5, element: 'wind', kind: 'aoe', power: 330, radius: 2.2, desc: 'A sung gale scours the area, 330% MATK' },
  // Grave-Whisper Staff (volva) — shadow
  'grave-whisper': { id: 'grave-whisper', name: 'Grave Whisper', glyph: '🌑', jobReq: 0, sp: 26, cast: 0.4, cd: 9, range: 4.5, element: 'shadow', kind: 'attack', power: 470, critBonus: 0.3, desc: 'A word the dead obey, 470% MATK, +30% crit chance' },
  // Hrim Anvil (smith) — ice
  'frost-forge': { id: 'frost-forge', name: 'Frost Forge', glyph: '❄', jobReq: 0, sp: 32, cast: 0.5, cd: 12, range: 1.9, element: 'ice', kind: 'aoe', power: 400, radius: 2, desc: 'Quench-hammer in winter steel, 400% ATK to all nearby' },
  // Gale-Bellow Maul (smith) — wind
  'cyclone-slam': { id: 'cyclone-slam', name: 'Cyclone Slam', glyph: '🌪', jobReq: 0, sp: 32, cast: 0, cd: 11, range: 1.9, element: 'wind', kind: 'aoe', power: 380, radius: 2, desc: 'The blow the storm fears, 380% ATK to all nearby' },
  // Dusk Anvil (smith) — shadow
  'dusk-strike': { id: 'dusk-strike', name: 'Dusk Strike', glyph: '🌑', jobReq: 0, sp: 28, cast: 0, cd: 9, range: 1.9, element: 'shadow', kind: 'attack', power: 500, critBonus: 0.35, desc: 'Hammerfall at twilight, 500% ATK, +35% crit chance' },
  // Emberflurry Fang (shadewalker) — fire
  'ember-flurry': { id: 'ember-flurry', name: 'Ember Flurry', glyph: '🔥', jobReq: 0, sp: 26, cast: 0, cd: 8, range: 1.9, element: 'fire', kind: 'attack', power: 430, critBonus: 0.35, desc: 'Sparks fly with the blades, 430% ATK, +35% crit chance' },
  // Tempest-Strike Fang (shadewalker) — wind
  'tempest-strike': { id: 'tempest-strike', name: 'Tempest Strike', glyph: '🌪', jobReq: 0, sp: 30, cast: 0, cd: 10, range: 1.9, element: 'wind', kind: 'aoe', power: 360, radius: 2, desc: 'A gale of edges, 360% ATK to all nearby' },
  // Myrkr Fang (shadewalker) — shadow
  'umbral-execute': { id: 'umbral-execute', name: 'Umbral Execute', glyph: '🌑', jobReq: 0, sp: 28, cast: 0, cd: 10, range: 1.9, element: 'shadow', kind: 'attack', power: 520, pierceDef: 0.5, desc: 'The cut from no light at all, 520% ATK, ignores half DEF' },
  // Nótt Plate (vanguard armor) — shadow
  'night-bulwark': { id: 'night-bulwark', name: 'Night Bulwark', glyph: '🛡', jobReq: 0, sp: 20, cast: 0, cd: 22, range: 0, element: 'shadow', kind: 'buff', power: 0, buff: { stat: 'def', pct: 60, dur: 10 }, desc: 'The night itself shields you: +60% DEF for 10s' },
  // Umbral Quilt (warden armor) — shadow
  'shadow-cloak': { id: 'shadow-cloak', name: 'Shadow Cloak', glyph: '💨', jobReq: 0, sp: 18, cast: 0, cd: 20, range: 0, element: 'shadow', kind: 'buff', power: 0, buff: { stat: 'flee', pct: 100, dur: 10 }, desc: 'Wrap yourself in dusk: +100% FLEE for 10s' },
  // Umbra-Weave Robe (seidr armor) — shadow
  'umbra-nova': { id: 'umbra-nova', name: 'Umbra Nova', glyph: '🌑', jobReq: 0, sp: 30, cast: 0.5, cd: 11, range: 4, element: 'shadow', kind: 'aoe', power: 320, radius: 2.2, desc: 'Darkness erupts from the weave, 320% MATK over the area' },
  // Graveweb Vestment (volva armor) — shadow
  'grave-litany': { id: 'grave-litany', name: 'Grave Litany', glyph: '💚', jobReq: 0, sp: 22, cast: 0.3, cd: 12, range: 0, element: 'shadow', kind: 'heal', power: 35, desc: 'A prayer the dead honor: heal 35% of max HP' },
  // Nightforge Mail (smith armor) — shadow
  'forge-dusk': { id: 'forge-dusk', name: 'Forge Dusk', glyph: '⚒', jobReq: 0, sp: 30, cast: 0.4, cd: 12, range: 1.9, element: 'shadow', kind: 'aoe', power: 340, radius: 2, desc: 'Slag of shadow sprays from the mail, 340% ATK to all nearby' },
  // Eclipse Weave (shadewalker armor) — shadow
  'eclipse-dance': { id: 'eclipse-dance', name: 'Eclipse Dance', glyph: '⚡', jobReq: 0, sp: 20, cast: 0, cd: 20, range: 0, element: 'shadow', kind: 'buff', power: 0, buff: { stat: 'aspd', pct: 50, dur: 10 }, desc: 'Strike between the sunbeams: +50% ASPD for 10s' },
}

// Unified skill list: starter tree + current job's signature skills,
// plus any skill granted by equipped gear (elemental relics).
export function getSkillsFor(char: {
  classId: string
  jobId: string
  jobLv: number
  equipment?: unknown
}): Skill[] {
  const base = SKILL_TREES[char.classId] ?? []
  const job = JOB_SKILLS[char.jobId] ?? []
  const out = [...base, ...job].filter((s) => s.jobReq <= char.jobLv)
  // relic weapons grant their skill while equipped (job level does not gate it)
  const eq = char.equipment as Record<string, { defId?: string } | undefined> | undefined
  if (eq) {
    const seen = new Set<string>()
    for (const inst of Object.values(eq)) {
      const defId = inst?.defId
      const skillId = defId && EQUIPMENT[defId]?.skill
      if (skillId && !seen.has(skillId) && GEAR_SKILLS[skillId]) {
        seen.add(skillId)
        out.push(GEAR_SKILLS[skillId])
      }
    }
  }
  return out
}
