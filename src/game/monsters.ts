// monsters.ts — monster species, stats-by-level, spawn zones per map,
// and the spawn/respawn logic. AI behavior runs in engine.update.

import type { Element } from './skills'
import { getMap, isWalkable } from './maps'

export type MonsterShape = 'slug' | 'wolf' | 'orb' | 'wraith' | 'troll' | 'giant' | 'bug' | 'wyrm' | 'steed'

export type Personality = 'passive' | 'aggressive' | 'assist'

export interface MonsterType {
  id: string
  name: string
  element: Element
  shape: MonsterShape
  color: string
  hpBase: number
  dmgBase: number
  speed: number
  aggressive: boolean
  radius: number
  ranged?: number // ranged attack range in tiles — fires projectiles instead of melee
  personality: Personality // assist = pack AI: kin aggro when one is hit
  mvp?: boolean // mini-boss: 5x HP, 2x rewards, crown render
  boss?: boolean // world boss: random spawn windows, brutal stats, huge rewards
  desc: string
}

export const MONSTER_TYPES: Record<string, MonsterType> = {
  mossling: {
    id: 'mossling', name: 'Mossling', element: 'neutral', shape: 'slug', color: '#7fb069',
    hpBase: 26, dmgBase: 3, speed: 1.1, aggressive: false, radius: 0.5,
    personality: 'passive', desc: 'A waddling clump of moss. Harmless unless you are a flower.',
  },
  gloomcap: {
    id: 'gloomcap', name: 'Gloomcap', element: 'shadow', shape: 'slug', color: '#7a6a9c',
    hpBase: 30, dmgBase: 4, speed: 1.0, aggressive: false, radius: 0.5,
    personality: 'passive', desc: 'A mushroom that drinks moonlight and grudges.',
  },
  glimmermoth: {
    id: 'glimmermoth', name: 'Glimmermoth', element: 'holy', shape: 'orb', color: '#ffe8a8',
    hpBase: 28, dmgBase: 4, speed: 2.2, aggressive: false, radius: 0.45,
    personality: 'passive', desc: 'Its dust heals small wounds — and stains your sleeves.',
  },
  ravenscar: {
    id: 'ravenscar', name: 'Ravenscar', element: 'wind', shape: 'orb', color: '#3a4050',
    hpBase: 30, dmgBase: 4, speed: 2.4, aggressive: true, radius: 0.45,
    personality: 'aggressive', desc: "One of Odin's ravens, gone feral — it remembers too much.",
  },
  fenrir: {
    id: 'fenrir', name: 'Fenrir Pup', element: 'neutral', shape: 'wolf', color: '#5a6e88',
    hpBase: 34, dmgBase: 4, speed: 2.1, aggressive: true, radius: 0.55,
    personality: 'assist', desc: 'Attack one and the pack remembers.',
  },
  icewisp: {
    id: 'icewisp', name: 'Ice Wisp', element: 'ice', shape: 'orb', color: '#a8dcf0',
    hpBase: 30, dmgBase: 5, speed: 1.4, aggressive: false, radius: 0.45,
    personality: 'passive', desc: 'A snowflake with opinions about warmth.',
  },
  gravebloom: {
    id: 'gravebloom', name: 'Gravebloom', element: 'shadow', shape: 'slug', color: '#6a4a7c',
    hpBase: 36, dmgBase: 6, speed: 1.0, aggressive: false, radius: 0.55,
    personality: 'assist', desc: 'Blooms where heroes fell. Defends its patch — together.',
  },
  draugr: {
    id: 'draugr', name: 'Draugr', element: 'shadow', shape: 'wraith', color: '#3a4a5c',
    hpBase: 40, dmgBase: 6, speed: 1.6, aggressive: true, radius: 0.55,
    personality: 'aggressive', desc: 'A dead warrior who missed the feast of Valhalla.',
  },
  rimefang: {
    id: 'rimefang', name: 'Rimefang', element: 'ice', shape: 'wolf', color: '#8ac4e0',
    hpBase: 42, dmgBase: 7, speed: 2.3, aggressive: true, radius: 0.6,
    personality: 'assist', desc: 'Winter gave these wolves teeth of frost.',
  },
  acolyte: {
    id: 'acolyte', name: 'Draugr Acolyte', element: 'shadow', shape: 'wraith', color: '#54385c',
    hpBase: 44, dmgBase: 8, speed: 1.7, aggressive: true, radius: 0.55,
    personality: 'aggressive', desc: 'It preaches to the dead. They listen.',
  },
  bogtroll: {
    id: 'bogtroll', name: 'Bog Troll', element: 'neutral', shape: 'troll', color: '#5c6e42',
    hpBase: 60, dmgBase: 8, speed: 1.2, aggressive: true, radius: 0.8,
    personality: 'aggressive', desc: 'Big, damp, and holding a grudge and a tree limb.',
  },
  hauntking: {
    id: 'hauntking', name: 'The Hauntking', element: 'shadow', shape: 'wraith', color: '#2a3a5c',
    hpBase: 120, dmgBase: 10, speed: 1.8, aggressive: true, radius: 0.95,
    personality: 'aggressive', mvp: true,
    desc: 'MINI-BOSS: king of the Catacombs. His court is endless.',
  },
  'barrow-king': {
    id: 'barrow-king', name: 'The Barrow-King', element: 'shadow', shape: 'wraith', color: '#5c665a',
    hpBase: 190, dmgBase: 17, speed: 1.3, aggressive: true, radius: 1.15,
    personality: 'aggressive', mvp: true,
    desc: 'MINI-BOSS: every barrow has a king. This one still collects taxes.',
  },
  'grave-shambler': {
    id: 'grave-shambler', name: 'Grave Shambler', element: 'shadow', shape: 'slug', color: '#4e5a48',
    hpBase: 90, dmgBase: 14, speed: 0.9, aggressive: true, radius: 0.8,
    personality: 'aggressive', desc: 'Half-buried and in no hurry. The barrow dirt holds it together.',
  },
  'bone-archer': {
    id: 'bone-archer', name: 'Bone Archer', element: 'shadow', shape: 'wraith', color: '#d9d2c2',
    hpBase: 55, dmgBase: 15, speed: 1.7, aggressive: true, radius: 0.6, ranged: 4.5,
    personality: 'aggressive', desc: 'A skeleton that never misses payment on its old debts.',
  },
  'wight-hound': {
    id: 'wight-hound', name: 'Wight Hound', element: 'shadow', shape: 'wolf', color: '#5a6e5a',
    hpBase: 70, dmgBase: 14, speed: 2.6, aggressive: true, radius: 0.75,
    personality: 'assist', desc: 'Barrow dogs dig themselves out whenever a stranger walks by.',
  },
  'crypt-wisp': {
    id: 'crypt-wisp', name: 'Crypt Wisp', element: 'shadow', shape: 'orb', color: '#887ab0',
    hpBase: 48, dmgBase: 13, speed: 2.2, aggressive: true, radius: 0.5, ranged: 4,
    personality: 'aggressive', desc: 'Grave-mist with a grudge. It drifts, it lingers, it stings.',
  },
  jotun: {
    id: 'jotun', name: 'Jotun Sentinel', element: 'ice', shape: 'giant', color: '#7ea8c8',
    hpBase: 90, dmgBase: 12, speed: 1.0, aggressive: true, radius: 1.0,
    personality: 'aggressive', desc: 'A frost giant carved from the mountain itself.',
  },
  fenrisbreaker: {
    id: 'fenrisbreaker', name: 'Fenrisbreaker', element: 'ice', shape: 'wolf', color: '#2c4a66',
    hpBase: 60, dmgBase: 14, speed: 2.2, aggressive: true, radius: 1.4,
    personality: 'aggressive', mvp: true,
    desc: 'MVP: the wolf that hunts giants. Enrages below half health.',
  },
  'storm-hawk': {
    id: 'storm-hawk', name: 'Storm Hawk', element: 'wind', shape: 'orb', color: '#8a94b8',
    hpBase: 32, dmgBase: 5, speed: 2.8, aggressive: true, radius: 0.5, ranged: 4.5,
    personality: 'aggressive', desc: 'Rides the gale, hurling wind lances from above.',
  },
  venomthorn: {
    id: 'venomthorn', name: 'Venomthorn', element: 'shadow', shape: 'slug', color: '#5c7a3c',
    hpBase: 40, dmgBase: 7, speed: 1.2, aggressive: true, radius: 0.6,
    personality: 'aggressive', desc: 'The moss grew thorns and an attitude.',
  },
  'barrow-wight': {
    id: 'barrow-wight', name: 'Barrow Wight', element: 'shadow', shape: 'wraith', color: '#4a4258',
    hpBase: 44, dmgBase: 8, speed: 1.5, aggressive: false, radius: 0.6,
    personality: 'assist', desc: 'Guards a barrow that nobody remembers digging.',
  },
  chorister: {
    id: 'chorister', name: 'Catacomb Chorister', element: 'shadow', shape: 'wraith', color: '#5a3a4e',
    hpBase: 48, dmgBase: 9, speed: 1.6, aggressive: false, radius: 0.55,
    personality: 'assist', desc: 'Sings the dirge of the deep. Do not learn the words.',
  },
  'catacomb-guardian': {
    id: 'catacomb-guardian', name: 'Catacomb Guardian', element: 'shadow', shape: 'troll', color: '#565a68',
    hpBase: 70, dmgBase: 10, speed: 1.1, aggressive: true, radius: 0.85,
    personality: 'aggressive', desc: 'Half troll, half gravestone, entirely unhappy.',
  },
  'frost-revenant': {
    id: 'frost-revenant', name: 'Frost Revenant', element: 'ice', shape: 'wraith', color: '#3e6a8c',
    hpBase: 60, dmgBase: 12, speed: 1.8, aggressive: true, radius: 0.6, ranged: 4.5,
    personality: 'aggressive', desc: 'Lances of black frost from beyond the veil.',
  },
  'rime-jarl': {
    id: 'rime-jarl', name: 'Rime-Jarl', element: 'ice', shape: 'giant', color: '#6a92b4',
    hpBase: 110, dmgBase: 15, speed: 1.0, aggressive: false, radius: 1.05,
    personality: 'assist', desc: 'A frost noble. Its court follows when it is struck.',
  },
  'jotun-king': {
    id: 'jotun-king', name: 'Thrym, Jotun King', element: 'ice', shape: 'giant', color: '#4e7aa4',
    hpBase: 160, dmgBase: 18, speed: 1.0, aggressive: true, radius: 1.2,
    personality: 'aggressive', mvp: true,
    desc: 'MVP: king of Jötunhold. His crown shards buy kingdoms.',
  },
  garmr: {
    id: 'garmr', name: 'Garmr, Hound of Hel', element: 'shadow', shape: 'wolf', color: '#4a2c3e',
    hpBase: 130, dmgBase: 14, speed: 2.4, aggressive: true, radius: 1.5,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the blood-stained hound that breaks chains at Ragnarök.',
  },
  vidofnir: {
    id: 'vidofnir', name: 'Víðofnir, Tree-Topped', element: 'wind', shape: 'orb', color: '#d9b86a',
    hpBase: 110, dmgBase: 12, speed: 2.6, aggressive: true, radius: 1.4,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the golden eagle coiled around the top of the World Tree.',
  },
  mokkurkalfi: {
    id: 'mokkurkalfi', name: 'Mökkurkálfi the Clay', element: 'neutral', shape: 'troll', color: '#7a6a58',
    hpBase: 140, dmgBase: 15, speed: 1.1, aggressive: true, radius: 1.6,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: a giant baked from clay to frighten Thor. It is frightened itself.',
  },
  grendr: {
    id: 'grendr', name: 'Grendr of the Mire', element: 'shadow', shape: 'troll', color: '#3e4a3a',
    hpBase: 160, dmgBase: 16, speed: 1.4, aggressive: true, radius: 1.6,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the mire itself, risen and hungry.',
  },
  skogsra: {
    id: 'skogsra', name: 'Skogsrå of the Pines', element: 'neutral', shape: 'wraith', color: '#3e5e3e',
    hpBase: 120, dmgBase: 15, speed: 1.6, aggressive: false, radius: 1.3,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the forest herself, wearing a hood. Hunters pay her toll.',
  },
  hildisvini: {
    id: 'hildisvini', name: 'Hildisvíni Run-Wild', element: 'neutral', shape: 'wolf', color: '#6e4a3c',
    hpBase: 130, dmgBase: 16, speed: 2.2, aggressive: true, radius: 1.4,
    personality: 'aggressive', boss: true,
    desc: "WORLD BOSS: Freyja's battle-boar, loose from the saddle and furious about it.",
  },
  'draugr-jarl': {
    id: 'draugr-jarl', name: 'Draugr-Jarl of Helheim', element: 'shadow', shape: 'wraith', color: '#2c3648',
    hpBase: 150, dmgBase: 18, speed: 1.9, aggressive: true, radius: 1.3,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the first dead king. His court never ended.',
  },
  nidthogg: {
    id: 'nidthogg', name: 'Níðhöggr the Corpse-Sower', element: 'shadow', shape: 'slug', color: '#4a5e3c',
    hpBase: 170, dmgBase: 20, speed: 1.2, aggressive: true, radius: 1.7,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the serpent that gnaws the roots of the world, and everything else.',
  },
  hrym: {
    id: 'hrym', name: 'Hrym, Frost-Thane', element: 'ice', shape: 'giant', color: '#3e5e80',
    hpBase: 210, dmgBase: 22, speed: 1.2, aggressive: true, radius: 1.6,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the jotun who will steer the ship of nails at Ragnarök.',
  },
  hrungnir: {
    id: 'hrungnir', name: 'Hrungnir Stone-Heart', element: 'ice', shape: 'troll', color: '#5e6a78',
    hpBase: 190, dmgBase: 24, speed: 1.1, aggressive: true, radius: 1.7,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: a grindstone for a heart, and no mercy in the rest of him.',
  },
  geri: {
    id: 'geri', name: 'Geri the Starved', element: 'ice', shape: 'wolf', color: '#4e5e7e',
    hpBase: 150, dmgBase: 20, speed: 2.5, aggressive: true, radius: 1.5,
    personality: 'aggressive', boss: true,
    desc: "WORLD BOSS: one of Odin's wolves, starved into something past hunger.",
  },
  'fenrir-elder': {
    id: 'fenrir-elder', name: 'Fenrir Elder', element: 'neutral', shape: 'wolf', color: '#3c4c66',
    hpBase: 150, dmgBase: 9, speed: 2.0, aggressive: true, radius: 0.95,
    personality: 'assist', mvp: true,
    desc: 'MINI-BOSS: the pack father. He remembers every stolen fang.',
  },
  mossheart: {
    id: 'mossheart', name: 'Mossheart', element: 'neutral', shape: 'troll', color: '#4e8f3e',
    hpBase: 200, dmgBase: 11, speed: 1.2, aggressive: false, radius: 1.15,
    personality: 'assist', mvp: true,
    desc: 'MINI-BOSS: the grove given a heartbeat. Wake it at your peril.',
  },
  // ---- Muspelheim Wastes (fire)
  'ember-wisp': {
    id: 'ember-wisp', name: 'Ember Wisp', element: 'fire', shape: 'orb', color: '#d97a3c',
    hpBase: 55, dmgBase: 13, speed: 2.6, aggressive: true, radius: 0.5, ranged: 4.5,
    personality: 'aggressive', desc: 'Spits cinders from a distance, then watches you burn.',
  },
  'cinder-hound': {
    id: 'cinder-hound', name: 'Cinder Hound', element: 'fire', shape: 'wolf', color: '#a84a2c',
    hpBase: 70, dmgBase: 15, speed: 2.3, aggressive: true, radius: 0.9,
    personality: 'assist', desc: 'Its pawprints smolder. It hunts in packs of embers.',
  },
  'lava-slug': {
    id: 'lava-slug', name: 'Magma Slug', element: 'fire', shape: 'slug', color: '#c45a2c',
    hpBase: 95, dmgBase: 14, speed: 1.1, aggressive: true, radius: 0.7,
    personality: 'aggressive', desc: 'Slow, patient, and hotter than your regrets.',
  },
  'ash-giant': {
    id: 'ash-giant', name: 'Ash Giant', element: 'fire', shape: 'giant', color: '#8c5a3c',
    hpBase: 130, dmgBase: 17, speed: 1.0, aggressive: false, radius: 1.1,
    personality: 'assist', desc: 'What is left when a fire giant burns down to the frame.',
  },
  surtr: {
    id: 'surtr', name: 'Surtr, Flame of Ragnarök', element: 'fire', shape: 'giant', color: '#e8642c',
    hpBase: 220, dmgBase: 22, speed: 1.4, aggressive: true, radius: 1.6,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the fire giant whose sword ends the world. It ends yours first.',
  },
  logi: {
    id: 'logi', name: 'Logi, Wildfire Incarnate', element: 'fire', shape: 'troll', color: '#d95a1c',
    hpBase: 180, dmgBase: 20, speed: 1.6, aggressive: true, radius: 1.3,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: ate the competition at a devouring contest. Literally.',
  },
  // ---- Helheim Depths (shadow)
  'mist-shade': {
    id: 'mist-shade', name: 'Mist Shade', element: 'shadow', shape: 'wraith', color: '#5a5a78',
    hpBase: 80, dmgBase: 16, speed: 2.0, aggressive: true, radius: 0.6,
    personality: 'aggressive', desc: 'The fog remembers everyone who died here. It wants company.',
  },
  'bone-hound': {
    id: 'bone-hound', name: 'Bone Hound', element: 'shadow', shape: 'wolf', color: '#9aa0aa',
    hpBase: 85, dmgBase: 17, speed: 2.5, aggressive: true, radius: 0.9,
    personality: 'assist', desc: 'All that is left of Garmr’s pack. Still obedient. Still hungry.',
  },
  'hel-raven': {
    id: 'hel-raven', name: 'Hel-Raven', element: 'shadow', shape: 'orb', color: '#3c3c5a',
    hpBase: 65, dmgBase: 18, speed: 2.8, aggressive: true, radius: 0.55, ranged: 5,
    personality: 'aggressive', desc: 'Throws whispers that wound. Do not listen.',
  },
  'shade-knight': {
    id: 'shade-knight', name: 'Shade Knight', element: 'shadow', shape: 'wraith', color: '#46466a',
    hpBase: 140, dmgBase: 19, speed: 1.7, aggressive: true, radius: 0.85,
    personality: 'assist', desc: 'A champion who would not stop fighting, even for the grave.',
  },
  hel: {
    id: 'hel', name: 'Hel, Queen of the Dead', element: 'shadow', shape: 'wraith', color: '#7a3c5a',
    hpBase: 260, dmgBase: 24, speed: 1.8, aggressive: true, radius: 1.5,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: half of her is grave-cold, the other half is worse.',
  },
  naglfar: {
    id: 'naglfar', name: 'Naglfar, Ship of Dead Nails', element: 'shadow', shape: 'giant', color: '#3c3444',
    hpBase: 230, dmgBase: 23, speed: 1.2, aggressive: true, radius: 1.7,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: a ship that sails on land, built from the nails of the dead.',
  },
  aptrgangr: {
    id: 'aptrgangr', name: 'Aptrgangr, the Restless', element: 'shadow', shape: 'giant', color: '#6a7a6a',
    hpBase: 200, dmgBase: 20, speed: 1.3, aggressive: true, radius: 1.6,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the dead walker of Graveholm. Burial was only a suggestion.',
  },
  nabrokur: {
    id: 'nabrokur', name: 'Nábrókur, the Corpse-Treader', element: 'shadow', shape: 'wraith', color: '#443c50',
    hpBase: 180, dmgBase: 19, speed: 2.0, aggressive: true, radius: 1.1,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: it wears a corpse like a coat and never takes it off.',
  },
  'pegasus-of-vigrid': {
    id: 'pegasus-of-vigrid', name: 'Pegasus of Vígríd', element: 'holy', shape: 'steed', color: '#e8eef8',
    hpBase: 110, dmgBase: 12, speed: 3.0, aggressive: false, radius: 1.2,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: the wild winged stallion of the plains. Good luck catching it.',
  },
  'tomb-tarantula': {
    id: 'tomb-tarantula', name: 'Tomb Tarantula', element: 'shadow', shape: 'bug', color: '#4c3a56',
    hpBase: 150, dmgBase: 16, speed: 1.6, aggressive: true, radius: 1.3,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: she wrapped the catacombs in silk. You are the wrapping.',
  },
  'flame-scorpion': {
    id: 'flame-scorpion', name: 'Flame Scorpion', element: 'fire', shape: 'bug', color: '#c4552c',
    hpBase: 210, dmgBase: 22, speed: 1.5, aggressive: true, radius: 1.4,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: its sting burns for a thousand years. Mostly the first ten seconds.',
  },
  emberwyrm: {
    id: 'emberwyrm', name: 'Emberwyrm', element: 'fire', shape: 'wyrm', color: '#d95a1c',
    hpBase: 240, dmgBase: 23, speed: 1.8, aggressive: true, radius: 1.5,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: a dragon grown from the Wastes themselves. It IS the volcano.',
  },
  'frost-wyrm': {
    id: 'frost-wyrm', name: 'Frost Wyrm', element: 'ice', shape: 'wyrm', color: '#7aa8cc',
    hpBase: 210, dmgBase: 20, speed: 1.7, aggressive: true, radius: 1.5,
    personality: 'aggressive', boss: true,
    desc: 'WORLD BOSS: Jötunhold breathes winter. Sometimes the winter breathes back.',
  },
}

export interface Monster {
  id: number
  kind: string
  lv: number
  hp: number
  maxHp: number
  x: number
  y: number
  homeX: number
  homeY: number
  tx: number
  ty: number
  roamAt: number
  aggro: boolean
  atkCd: number
  hitAt: number // last time it was hit (flash)
  dead: boolean
  respawnAt: number
  safeUntil?: number // ejected from an NPC safe zone — no re-aggro until this time
  agi?: number // attack speed + dodge (defaults 10 when absent)
  dex?: number // accuracy + crit chance (defaults 10 when absent)
  exp: number
  jobExp: number
  silver: number
  atk: number
  def: number
  radius: number
  speed: number
  facing: 1 | -1 // screen-space facing for sprite mirroring
  enraged?: boolean
  summoned?: boolean
  zoneR?: number // spawn-zone radius — respawns happen anywhere inside it
}

export interface SpawnZone {
  kind: string
  lv: number
  count: number
  cx: number
  cy: number
  r: number
}

// zones scale with the 3x maps; monster density doubled twice per request
const SCALE = 3
function zone(kind: string, lv: number, count: number, cx: number, cy: number, r: number): SpawnZone {
  return {
    kind,
    lv,
    count: Math.round(count * 4),
    cx: cx * SCALE + 1,
    cy: cy* SCALE + 1,
    r: r * SCALE * 2.2,
  }
}

export const ZONES: Record<string, SpawnZone[]> = {
  meadow: [
    // safe starter zone RIGHT next to the village — visible from the plaza
    zone('mossling', 2, 4, 20, 27, 3),
    zone('mossling', 2, 4, 12, 20, 4),
    zone('mossling', 3, 4, 28, 26, 5),
    zone('gloomcap', 4, 4, 8, 26, 4),
    zone('glimmermoth', 6, 4, 14, 10, 5),
    // aggressive packs far from the village and off the main paths
    zone('ravenscar', 5, 3, 34, 6, 4),
    zone('fenrir', 7, 3, 35, 22, 4),
    zone('storm-hawk', 9, 3, 30, 30, 4),
    zone('fenrir-elder', 12, 1, 36, 35, 2),
  ],
  grove: [
    zone('icewisp', 14, 5, 8, 8, 6),
    zone('gravebloom', 15, 4, 24, 7, 5),
    zone('draugr', 16, 5, 22, 20, 6),
    zone('rimefang', 17, 3, 6, 20, 5),
    zone('venomthorn', 18, 4, 12, 26, 5),
    zone('acolyte', 19, 3, 25, 25, 4),
    zone('barrow-wight', 21, 3, 30, 8, 4),
    zone('bogtroll', 18, 2, 14, 6, 4),
    zone('mossheart', 22, 1, 26, 12, 2),
  ],
  catacombs: [
    zone('draugr', 22, 6, 17, 17, 8),
    zone('acolyte', 24, 5, 6, 28, 5),
    zone('gravebloom', 23, 4, 28, 6, 5),
    zone('chorister', 25, 3, 8, 8, 4),
    zone('catacomb-guardian', 27, 2, 22, 28, 4),
    zone('hauntking', 26, 1, 28, 28, 2),
  ],
  jotunhold: [
    zone('rimefang', 28, 6, 12, 12, 8),
    zone('jotun', 30, 3, 30, 26, 6),
    zone('bogtroll', 28, 3, 6, 28, 4),
    zone('frost-revenant', 31, 4, 8, 20, 5),
    zone('rime-jarl', 33, 2, 24, 10, 4),
    zone('fenrisbreaker', 35, 1, 20, 6, 2),
    zone('jotun-king', 38, 1, 32, 32, 2),
  ],
  graveholm: [
    zone('grave-shambler', 30, 10, 10, 10, 7),
    zone('bone-archer', 34, 6, 24, 10, 6),
    zone('wight-hound', 33, 8, 8, 24, 6),
    zone('crypt-wisp', 31, 8, 8, 8, 5),
    zone('barrow-wight', 32, 4, 24, 24, 5),
    zone('draugr', 30, 6, 16, 16, 5),
    zone('chorister', 35, 4, 24, 24, 4),
    zone('catacomb-guardian', 36, 3, 16, 16, 4),
    zone('barrow-king', 42, 2, 28, 28, 3),
  ],
  emberwaste: [
    zone('ember-wisp', 35, 5, 10, 10, 6),
    zone('cinder-hound', 37, 5, 26, 12, 7),
    zone('lava-slug', 39, 4, 10, 26, 6),
    zone('ash-giant', 42, 3, 26, 27, 5),
    zone('ember-wisp', 36, 4, 18, 18, 6),
  ],
  heldepth: [
    zone('mist-shade', 45, 5, 19, 19, 7),
    zone('bone-hound', 47, 4, 30, 8, 5),
    zone('hel-raven', 46, 4, 8, 8, 5),
    zone('shade-knight', 50, 3, 30, 19, 5),
    zone('shade-knight', 52, 2, 19, 30, 4),
    zone('mist-shade', 48, 4, 8, 30, 5),
  ],
}

export function monsterStats(kind: string, lv: number) {
  const t = MONSTER_TYPES[kind]
  const mvp = t.mvp ? 5 : 1
  const boss = t.boss ? 8 : 1 // world bosses: brutal HP, hurt hard
  const reward = t.boss ? 10 : t.mvp ? 2 : 1 // ...and pay like it
  // AGI/DEX: derived from the creature's build — speed becomes attack
  // speed + dodge (AGI), small frame becomes accuracy + crit (DEX). Fast
  // little critters fight very differently from big slow tanks.
  const elite = t.boss ? 1.3 : t.mvp ? 1.15 : 1
  const agi = Math.round((4 + t.speed * 6) * elite)
  const dex = Math.round((16 / Math.max(0.4, t.radius)) * elite)
  return {
    maxHp: Math.round(t.hpBase * Math.pow(lv, 1.3) * mvp * boss),
    atk: Math.round((t.dmgBase + lv * 1.4) * (t.mvp ? 1.3 : 1) * (t.boss ? 1.5 : 1)),
    def: Math.round(lv * 0.7 * (t.boss ? 1.5 : 1)),
    agi,
    dex,
    exp: Math.round(7 * Math.pow(lv, 1.15) * reward),
    jobExp: Math.round(4 * Math.pow(lv, 1.15) * reward),
    silver: Math.round((2 + lv * 2) * reward),
  }
}

// ---------------------------------------------------------------- world bosses

// every map hosts 2-3 world boss types. Each type exists as exactly ONE
// instance: it appears at a random moment inside its roam area, then just
// wanders its grounds forever — only being slain sends it away, on a long
// respawn cooldown.
export interface BossRoam {
  kind: string
  lv: number
  cx: number
  cy: number
  r: number
}

const BOSS_ROAMS_RAW: Record<string, BossRoam[]> = {
  meadow: [
    { kind: 'garmr', lv: 15, cx: 30, cy: 14, r: 5 },
    { kind: 'vidofnir', lv: 13, cx: 10, cy: 8, r: 5 },
    { kind: 'mokkurkalfi', lv: 14, cx: 28, cy: 26, r: 4 },
    { kind: 'pegasus-of-vigrid', lv: 18, cx: 14, cy: 28, r: 5 },
  ],
  grove: [
    { kind: 'grendr', lv: 26, cx: 15, cy: 15, r: 5 },
    { kind: 'skogsra', lv: 24, cx: 6, cy: 6, r: 4 },
    { kind: 'hildisvini', lv: 25, cx: 24, cy: 24, r: 4 },
  ],
  catacombs: [
    { kind: 'draugr-jarl', lv: 32, cx: 18, cy: 18, r: 5 },
    { kind: 'nidthogg', lv: 33, cx: 6, cy: 17, r: 4 },
    { kind: 'tomb-tarantula', lv: 36, cx: 6, cy: 28, r: 4 },
  ],
  jotunhold: [
    { kind: 'hrym', lv: 42, cx: 20, cy: 22, r: 5 },
    { kind: 'hrungnir', lv: 40, cx: 30, cy: 26, r: 4 },
    { kind: 'geri', lv: 38, cx: 10, cy: 10, r: 4 },
    { kind: 'frost-wyrm', lv: 47, cx: 30, cy: 8, r: 4 },
  ],
  emberwaste: [
    { kind: 'surtr', lv: 55, cx: 18, cy: 14, r: 5 },
    { kind: 'logi', lv: 52, cx: 10, cy: 26, r: 4 },
    { kind: 'flame-scorpion', lv: 54, cx: 28, cy: 28, r: 4 },
    { kind: 'emberwyrm', lv: 57, cx: 10, cy: 18, r: 4 },
  ],
  heldepth: [
    { kind: 'hel', lv: 60, cx: 19, cy: 19, r: 5 },
    { kind: 'naglfar', lv: 58, cx: 30, cy: 30, r: 4 },
  ],
  graveholm: [
    { kind: 'aptrgangr', lv: 46, cx: 8, cy: 8, r: 4 },
    { kind: 'nabrokur', lv: 48, cx: 24, cy: 24, r: 4 },
  ],
}

export interface Habitat {
  mapId: string
  x: number
  y: number
}

// locate where a species lives: its first spawn zone or boss roam area,
// in upscaled world coordinates — used by the Quest Board's Locate button
export function findMonsterHabitat(kind: string): Habitat | null {
  // ZONES store upscaled coordinates already (zone() applies SCALE);
  // boss roams store raw coords. Either way, snap to a walkable tile —
  // zone centers can land on trees in forested maps.
  for (const [mapId, zones] of Object.entries(ZONES)) {
    for (const z of zones) {
      if (z.kind !== kind) continue
      const spot = clampToWalkable(mapId, z.cx + 1, z.cy + 1, z.cx, z.cy)
      if (isWalkable(getMap(mapId), Math.floor(spot.x), Math.floor(spot.y))) {
        return { mapId, x: spot.x, y: spot.y }
      }
    }
  }
  for (const [mapId, roams] of Object.entries(BOSS_ROAMS_RAW)) {
    for (const b of roams) {
      if (b.kind !== kind) continue
      const spot = clampToWalkable(mapId, b.cx * SCALE + 1, b.cy * SCALE + 1, b.cx, b.cy)
      if (isWalkable(getMap(mapId), Math.floor(spot.x), Math.floor(spot.y))) {
        return { mapId, x: spot.x, y: spot.y }
      }
    }
  }
  return null
}

// world coordinates (same 3x scaling as spawn zones)
export function bossAnchors(
  mapId: string,
): (BossRoam & { wx: number; wy: number; wr: number })[] {
  return (BOSS_ROAMS_RAW[mapId] ?? []).map((b) => ({
    ...b,
    wx: b.cx * SCALE + 1,
    wy: b.cy * SCALE + 1,
    wr: b.r * SCALE * 2.2,
  }))
}

// every map that hosts a world boss
export function bossMapIds(): string[] {
  return Object.keys(BOSS_ROAMS_RAW)
}

function rnd(i: number): number {
  const x = Math.sin(i * 91.7 + 47.3) * 43758.5453
  return x - Math.floor(x)
}

// clamp a spread position to a walkable tile: spots can land in walls/void
function clampToWalkable(
  mapId: string,
  x: number,
  y: number,
  cx: number,
  cy: number,
): { x: number; y: number } {
  const map = getMap(mapId)
  if (!isWalkable(map, Math.floor(x), Math.floor(y))) {
    for (let rr = 1; rr <= 6; rr++) {
      for (let da = 0; da < 8; da++) {
        const ang = (da / 8) * Math.PI * 2
        const cx2 = Math.floor(x) + Math.round(Math.cos(ang) * rr)
        const cy2 = Math.floor(y) + Math.round(Math.sin(ang) * rr)
        if (isWalkable(map, cx2, cy2)) return { x: cx2 + 0.5, y: cy2 + 0.5 }
      }
    }
    return { x: cx, y: cy }
  }
  return { x, y }
}

// a random walkable spot anywhere inside a monster's spawn zone — used on
// respawn so camping one corner of a zone can't farm the whole spawn
export function randomZoneSpot(
  mapId: string,
  m: { homeX: number; homeY: number; zoneR?: number },
): { x: number; y: number } {
  const r = m.zoneR ?? 2
  const a = Math.random() * Math.PI * 2
  const dist = Math.sqrt(Math.random()) * r // uniform over the disc
  const spot = { x: m.homeX + Math.cos(a) * dist, y: m.homeY + Math.sin(a) * dist }
  return clampToWalkable(mapId, spot.x, spot.y, m.homeX, m.homeY)
}

export function spawnMonstersForMap(mapId: string, nextId: { n: number }, now: number): Monster[] {
  const out: Monster[] = []
  for (const zone of ZONES[mapId] ?? []) {
    for (let i = 0; i < zone.count; i++) {
      const st = monsterStats(zone.kind, zone.lv)
      const a = rnd(i * 3 + zone.cx) * Math.PI * 2
      const dist = rnd(i * 7 + zone.cy) * zone.r
      const { x, y } = clampToWalkable(mapId, zone.cx + Math.cos(a) * dist, zone.cy + Math.sin(a) * dist, zone.cx, zone.cy)
      out.push({
        id: nextId.n++,
        kind: zone.kind,
        lv: zone.lv,
        radius: MONSTER_TYPES[zone.kind].radius,
        speed: MONSTER_TYPES[zone.kind].speed,
        facing: 1 as 1 | -1,
        zoneR: zone.r,
        hp: st.maxHp,
        maxHp: st.maxHp,
        x,
        y,
        homeX: zone.cx,
        homeY: zone.cy,
        tx: x,
        ty: y,
        roamAt: now + rnd(i) * 3,
        aggro: false,
        atkCd: 0,
        hitAt: -99,
        dead: false,
        respawnAt: 0,
        exp: st.exp,
        jobExp: st.jobExp,
        silver: st.silver,
        atk: st.atk,
        def: st.def,
        enraged: false,
        summoned: false,
      })
    }
  }
  return out
}
