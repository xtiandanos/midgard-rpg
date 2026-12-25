// jobs.ts — the job tree: 6 starter classes → 12 Tier-1 jobs → 12 Tier-2
// specs. Each job grants stat bonuses, damage multipliers, a signature
// skill (see JOB_SKILLS in skills.ts) and requires a trial of hunts.

export interface JobDef {
  id: string
  name: string
  desc: string
  tier: 1 | 2 | 3
  from: string // starter class (tier 1) or Tier-2 job (tiers 2-3)
  atkPct?: number
  matkPct?: number
  hpPct?: number
  defPct?: number
  statBonus: Partial<Record<'str' | 'agi' | 'vit' | 'int' | 'dex' | 'luk', number>>
  trial: { kind: string; count: number }
}

export const JOBS: Record<string, JobDef> = {
  // --- Tier 1 (from starters)
  berserker: {
    id: 'berserker', name: 'Berserker', desc: 'Offense IS defense. Swing harder.',
    tier: 1, from: 'vanguard', atkPct: 0.25, hpPct: 0.1,
    statBonus: { str: 5, agi: 2 }, trial: { kind: 'fenrir', count: 10 },
  },
  shieldwall: {
    id: 'shieldwall', name: 'Shieldwall', desc: 'An unbreaking line of one.',
    tier: 1, from: 'vanguard', defPct: 0.35, hpPct: 0.25,
    statBonus: { vit: 6 }, trial: { kind: 'ravenscar', count: 10 },
  },
  ranger: {
    id: 'ranger', name: 'Ranger', desc: 'Many arrows, many targets.',
    tier: 1, from: 'warden', atkPct: 0.2,
    statBonus: { dex: 4, agi: 3 }, trial: { kind: 'gloomcap', count: 12 },
  },
  hawkeye: {
    id: 'hawkeye', name: 'Hawkeye', desc: 'One arrow, one ending.',
    tier: 1, from: 'warden', atkPct: 0.3,
    statBonus: { dex: 6, luk: 2 }, trial: { kind: 'glimmermoth', count: 12 },
  },
  pyromancer: {
    id: 'pyromancer', name: 'Pyromancer', desc: 'Everything is kindling.',
    tier: 1, from: 'seidr', matkPct: 0.3,
    statBonus: { int: 6 }, trial: { kind: 'mossling', count: 15 },
  },
  stormcaller: {
    id: 'stormcaller', name: 'Stormcaller', desc: 'The sky answers quickly.',
    tier: 1, from: 'seidr', matkPct: 0.25,
    statBonus: { int: 4, dex: 3 }, trial: { kind: 'ravenscar', count: 12 },
  },
  lightweaver: {
    id: 'lightweaver', name: 'Lightweaver', desc: 'Dawn made flesh.',
    tier: 1, from: 'volva', matkPct: 0.2, hpPct: 0.15,
    statBonus: { int: 4, vit: 3 }, trial: { kind: 'glimmermoth', count: 12 },
  },
  spiritweaver: {
    id: 'spiritweaver', name: 'Spiritweaver', desc: 'Bargains with the gray world.',
    tier: 1, from: 'volva', matkPct: 0.3,
    statBonus: { int: 5, luk: 2 }, trial: { kind: 'gloomcap', count: 12 },
  },
  warpriest: {
    id: 'warpriest', name: 'Battle Priest', desc: 'The word of the gods, delivered by fist.',
    tier: 1, from: 'volva', matkPct: 0.18, atkPct: 0.1, hpPct: 0.15,
    statBonus: { int: 3, str: 2, vit: 2 }, trial: { kind: 'draugr', count: 10 },
  },
  forgemaster: {
    id: 'forgemaster', name: 'Forgemaster', desc: 'Weapons that remember their maker.',
    tier: 1, from: 'smith', atkPct: 0.22, defPct: 0.15,
    statBonus: { str: 4, vit: 2 }, trial: { kind: 'fenrir', count: 10 },
  },
  coinlord: {
    id: 'coinlord', name: 'Coinlord', desc: 'Wealth, weaponized.',
    tier: 1, from: 'smith', atkPct: 0.18,
    statBonus: { luk: 5, str: 2 }, trial: { kind: 'ravenscar', count: 10 },
  },
  nightblade: {
    id: 'nightblade', name: 'Nightblade', desc: 'The last thing the dark sees.',
    tier: 1, from: 'shadewalker', atkPct: 0.3,
    statBonus: { agi: 4, luk: 3 }, trial: { kind: 'fenrir', count: 10 },
  },
  shadowdancer: {
    id: 'shadowdancer', name: 'Shadowdancer', desc: 'Untouchable choreography.',
    tier: 1, from: 'shadewalker', defPct: 0.2,
    statBonus: { agi: 6 }, trial: { kind: 'gloomcap', count: 12 },
  },

  // --- Tier 2 (from Tier 1)
  jarl: {
    id: 'jarl', name: 'Jarl', desc: 'Lead the charge. Be the charge.',
    tier: 2, from: 'berserker', atkPct: 0.35, hpPct: 0.2,
    statBonus: { str: 8 }, trial: { kind: 'rimefang', count: 10 },
  },
  bulwark: {
    id: 'bulwark', name: 'Bulwark', desc: 'Sieges end. You do not.',
    tier: 2, from: 'shieldwall', defPct: 0.5, hpPct: 0.4,
    statBonus: { vit: 9 }, trial: { kind: 'draugr', count: 10 },
  },
  pathstrider: {
    id: 'pathstrider', name: 'Pathstrider', desc: 'Five arrows before they blink.',
    tier: 2, from: 'ranger', atkPct: 0.32,
    statBonus: { dex: 7, agi: 4 }, trial: { kind: 'icewisp', count: 12 },
  },
  skypiercer: {
    id: 'skypiercer', name: 'SkyPiercer', desc: 'Horizon-to-target delivery.',
    tier: 2, from: 'hawkeye', atkPct: 0.45,
    statBonus: { dex: 9, luk: 4 }, trial: { kind: 'draugr', count: 10 },
  },
  inferno: {
    id: 'inferno', name: 'Inferno', desc: 'A wildfire with a name.',
    tier: 2, from: 'pyromancer', matkPct: 0.4,
    statBonus: { int: 9 }, trial: { kind: 'rimefang', count: 10 },
  },
  thunderhand: {
    id: 'thunderhand', name: 'Thunderhand', desc: 'The storm chose a hand.',
    tier: 2, from: 'stormcaller', matkPct: 0.38,
    statBonus: { int: 7, dex: 5 }, trial: { kind: 'acolyte', count: 8 },
  },
  dawnbringer: {
    id: 'dawnbringer', name: 'Dawnbringer', desc: 'No wound outlasts the morning.',
    tier: 2, from: 'lightweaver', matkPct: 0.3, hpPct: 0.3,
    statBonus: { int: 6, vit: 5 }, trial: { kind: 'bogtroll', count: 5 },
  },
  grayseer: {
    id: 'grayseer', name: 'Gray Seer', desc: 'Speaks with what waits between worlds.',
    tier: 2, from: 'spiritweaver', matkPct: 0.42,
    statBonus: { int: 8, luk: 3 }, trial: { kind: 'acolyte', count: 8 },
  },
  runesmith: {
    id: 'runesmith', name: 'Runesmith', desc: 'Steel etched with intent.',
    tier: 2, from: 'forgemaster', atkPct: 0.34, defPct: 0.25,
    statBonus: { str: 6, vit: 4 }, trial: { kind: 'rimefang', count: 10 },
  },
  'gilded-baron': {
    id: 'gilded-baron', name: 'Gilded Baron', desc: 'Everything has a price. Everything.',
    tier: 2, from: 'coinlord', atkPct: 0.3,
    statBonus: { luk: 8, str: 4 }, trial: { kind: 'icewisp', count: 12 },
  },
  reaper: {
    id: 'reaper', name: 'Reaper', desc: 'The quota is always met.',
    tier: 2, from: 'nightblade', atkPct: 0.45,
    statBonus: { agi: 6, luk: 6 }, trial: { kind: 'draugr', count: 10 },
  },
  voiddancer: {
    id: 'voiddancer', name: 'Voiddancer', desc: 'Gone before the blade lands.',
    tier: 2, from: 'shadowdancer', defPct: 0.35,
    statBonus: { agi: 10 }, trial: { kind: 'bogtroll', count: 5 },
  },

  // --- second Tier-2 spec per path (24 Tier-2 jobs total)
  bloodsworn: {
    id: 'bloodsworn', name: 'Bloodsworn', desc: 'Every swing costs blood — theirs.',
    tier: 2, from: 'berserker', atkPct: 0.4, hpPct: 0.15,
    statBonus: { str: 9, vit: 3 }, trial: { kind: 'bogtroll', count: 6 },
  },
  'aegis-knight': {
    id: 'aegis-knight', name: 'Aegis Knight', desc: 'The wall that outlives the siege.',
    tier: 2, from: 'shieldwall', defPct: 0.6, hpPct: 0.5,
    statBonus: { vit: 10 }, trial: { kind: 'acolyte', count: 10 },
  },
  wildwarden: {
    id: 'wildwarden', name: 'Wildwarden', desc: 'The forest fights beside you.',
    tier: 2, from: 'ranger', atkPct: 0.28,
    statBonus: { dex: 6, agi: 5 }, trial: { kind: 'icewisp', count: 12 },
  },
  'gale-hunter': {
    id: 'gale-hunter', name: 'Gale Hunter', desc: 'Wind-carried death at range.',
    tier: 2, from: 'hawkeye', atkPct: 0.42,
    statBonus: { dex: 8, luk: 4 }, trial: { kind: 'rimefang', count: 10 },
  },
  'cinder-tyrant': {
    id: 'cinder-tyrant', name: 'Cinder Tyrant', desc: 'Rule over ashes.',
    tier: 2, from: 'pyromancer', matkPct: 0.42,
    statBonus: { int: 9, luk: 2 }, trial: { kind: 'draugr', count: 12 },
  },
  skystrike: {
    id: 'skystrike', name: 'Skystrike', desc: 'Three bolts. Three corpses.',
    tier: 2, from: 'stormcaller', matkPct: 0.36,
    statBonus: { int: 7, dex: 5 }, trial: { kind: 'ravenscar', count: 20 },
  },
  'radiant-warden': {
    id: 'radiant-warden', name: 'Radiant Warden', desc: 'A sanctuary that walks.',
    tier: 2, from: 'lightweaver', matkPct: 0.26, hpPct: 0.4,
    statBonus: { vit: 6, int: 5 }, trial: { kind: 'gloomcap', count: 20 },
  },
  'grave-seidr': {
    id: 'grave-seidr', name: 'Grave Seiðr', desc: 'Whispers to what should be asleep.',
    tier: 2, from: 'spiritweaver', matkPct: 0.38,
    statBonus: { int: 8, luk: 3 }, trial: { kind: 'gravebloom', count: 12 },
  },
  monk: {
    id: 'monk', name: 'Battle Monk', desc: 'Prayers are said with knuckles. Fast ones.',
    tier: 2, from: 'warpriest', matkPct: 0.28, atkPct: 0.12, hpPct: 0.2,
    statBonus: { str: 4, agi: 4 }, trial: { kind: 'mossheart', count: 2 },
  },
  'anvilborn': {
    id: 'anvilborn', name: 'Anvilborn', desc: 'Born in fire, tempered twice.',
    tier: 2, from: 'forgemaster', atkPct: 0.3, defPct: 0.3,
    statBonus: { str: 6, vit: 5 }, trial: { kind: 'fenrir', count: 15 },
  },
  'gilded-strike': {
    id: 'gilded-strike', name: 'Gilded Strike', desc: 'The rich get richer. Sharper.',
    tier: 2, from: 'coinlord', atkPct: 0.34,
    statBonus: { luk: 9, str: 4 }, trial: { kind: 'mossling', count: 30 },
  },
  'crimson-dance': {
    id: 'crimson-dance', name: 'Crimson Dance', desc: 'Three steps. Three kills.',
    tier: 2, from: 'nightblade', atkPct: 0.36,
    statBonus: { agi: 7, luk: 6 }, trial: { kind: 'fenrir-elder', count: 1 },
  },
  'umbral-weave': {
    id: 'umbral-weave', name: 'Umbral Weaver', desc: 'The dark woven into skin.',
    tier: 2, from: 'shadowdancer', defPct: 0.4,
    statBonus: { agi: 11 }, trial: { kind: 'gravebloom', count: 12 },
  },

  // --- Tier 3: apex transcendent forms (one per Tier-2 spec, base Lv 75)
  worldbreaker: {
    id: 'worldbreaker', name: 'Worldbreaker', desc: 'Saga-ending strength.',
    tier: 3, from: 'bloodsworn', atkPct: 0.5, hpPct: 0.2,
    statBonus: { str: 12, luk: 4 }, trial: { kind: 'fenrisbreaker', count: 1 },
  },
  adamant: {
    id: 'adamant', name: 'The Adamant', desc: 'Mountains envy your stillness.',
    tier: 3, from: 'bulwark', defPct: 0.8, hpPct: 0.6,
    statBonus: { vit: 12 }, trial: { kind: 'jotun', count: 5 },
  },
  farstrider: {
    id: 'farstrider', name: 'Farstrider', desc: 'Six cuts before the blink.',
    tier: 3, from: 'pathstrider', atkPct: 0.38,
    statBonus: { dex: 10, agi: 6 }, trial: { kind: 'bogtroll', count: 10 },
  },
  skyrender: {
    id: 'skyrender', name: 'Skyrender', desc: 'The horizon is your quiver.',
    tier: 3, from: 'skypiercer', atkPct: 0.5,
    statBonus: { dex: 10, luk: 5 }, trial: { kind: 'hauntking', count: 2 },
  },
  phoenixheart: {
    id: 'phoenixheart', name: 'Phoenixheart', desc: 'Burn. Return. Burn again.',
    tier: 3, from: 'inferno', matkPct: 0.5,
    statBonus: { int: 10 }, trial: { kind: 'mossheart', count: 2 },
  },
  maelstrom: {
    id: 'maelstrom', name: 'Maelstrom', desc: 'All storms answer here.',
    tier: 3, from: 'thunderhand', matkPct: 0.45,
    statBonus: { int: 8, dex: 5 }, trial: { kind: 'jotun', count: 5 },
  },
  dawnfather: {
    id: 'dawnfather', name: 'Dawnfather', desc: 'The sun rises at your word.',
    tier: 3, from: 'dawnbringer', matkPct: 0.35, hpPct: 0.5,
    statBonus: { int: 8, vit: 6 }, trial: { kind: 'acolyte', count: 15 },
  },
  'void-oracle': {
    id: 'void-oracle', name: 'Void Oracle', desc: 'Prophecy, weaponized.',
    tier: 3, from: 'grayseer', matkPct: 0.5,
    statBonus: { int: 9, luk: 5 }, trial: { kind: 'hauntking', count: 2 },
  },
  grandabbot: {
    id: 'grandabbot', name: 'Grand Abbot', desc: 'The sky itself takes an oath.',
    tier: 3, from: 'monk', matkPct: 0.4, hpPct: 0.3,
    statBonus: { int: 8, vit: 5 }, trial: { kind: 'jotun-king', count: 1 },
  },
  runekeeper: {
    id: 'runekeeper', name: 'Runekeeper', desc: 'The old script obeys.',
    tier: 3, from: 'runesmith', atkPct: 0.4, defPct: 0.45,
    statBonus: { str: 7, vit: 7 }, trial: { kind: 'fenrir-elder', count: 2 },
  },
  'midas-sovereign': {
    id: 'midas-sovereign', name: 'Midas Sovereign', desc: 'Kingdoms priced per swing.',
    tier: 3, from: 'gilded-baron', atkPct: 0.42,
    statBonus: { luk: 12 }, trial: { kind: 'mossheart', count: 2 },
  },
  deathwalker: {
    id: 'deathwalker', name: 'Deathwalker', desc: 'The quota is always met.',
    tier: 3, from: 'reaper', atkPct: 0.55,
    statBonus: { agi: 8, luk: 8 }, trial: { kind: 'jotun', count: 5 },
  },
  'umbral-ascendant': {
    id: 'umbral-ascendant', name: 'Umbral Ascendant', desc: 'The dark, perfected.',
    tier: 3, from: 'voiddancer', defPct: 0.5,
    statBonus: { agi: 14 }, trial: { kind: 'rimefang', count: 15 },
  },
}

export function tier1Options(starterId: string): JobDef[] {
  return Object.values(JOBS).filter((j) => j.tier === 1 && j.from === starterId)
}

export function tier2Options(jobId: string): JobDef[] {
  return Object.values(JOBS).filter((j) => j.tier === 2 && j.from === jobId)
}

export function tier3Options(jobId: string): JobDef[] {
  return Object.values(JOBS).filter((j) => j.tier === 3 && j.from === jobId)
}

export function jobName(jobId: string): string {
  return JOBS[jobId]?.name ?? jobId
}
