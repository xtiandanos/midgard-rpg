// monsters.ts — monster species, stats-by-level, spawn zones per map,
// and the spawn/respawn logic. AI behavior runs in engine.update.

import type { Element } from './skills'

export type MonsterShape = 'slug' | 'wolf' | 'orb' | 'wraith' | 'troll' | 'giant'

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
  personality: Personality // assist = pack AI: kin aggro when one is hit
  mvp?: boolean // mini-boss: 5x HP, 2x rewards, crown render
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
    id: 'ravenscar', name: 'Ravenscar', element: 'wind', shape: 'orb', color: '#4a3a6e',
    hpBase: 30, dmgBase: 4, speed: 2.4, aggressive: true, radius: 0.45,
    personality: 'aggressive', desc: 'A crow-flock compressed into one angry sphere.',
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
}

export interface SpawnZone {
  kind: string
  lv: number
  count: number
  cx: number
  cy: number
  r: number
}

export const ZONES: Record<string, SpawnZone[]> = {
  meadow: [
    // safe starter zone RIGHT next to the village — visible from the plaza
    { kind: 'mossling', lv: 2, count: 6, cx: 20, cy: 27, r: 3 },
    { kind: 'mossling', lv: 2, count: 6, cx: 12, cy: 20, r: 4 },
    { kind: 'mossling', lv: 3, count: 6, cx: 28, cy: 26, r: 5 },
    { kind: 'gloomcap', lv: 4, count: 6, cx: 8, cy: 26, r: 4 },
    { kind: 'glimmermoth', lv: 6, count: 6, cx: 14, cy: 10, r: 5 },
    // aggressive packs now far from the village and off the main paths
    { kind: 'ravenscar', lv: 5, count: 5, cx: 34, cy: 6, r: 4 },
    { kind: 'fenrir', lv: 7, count: 5, cx: 35, cy: 22, r: 4 },
    { kind: 'fenrir-elder', lv: 12, count: 1, cx: 36, cy: 35, r: 2 },
  ],
  grove: [
    { kind: 'icewisp', lv: 14, count: 8, cx: 8, cy: 8, r: 6 },
    { kind: 'gravebloom', lv: 15, count: 6, cx: 24, cy: 7, r: 5 },
    { kind: 'draugr', lv: 16, count: 8, cx: 22, cy: 20, r: 6 },
    { kind: 'rimefang', lv: 17, count: 5, cx: 6, cy: 20, r: 5 },
    { kind: 'acolyte', lv: 19, count: 4, cx: 25, cy: 25, r: 4 },
    { kind: 'bogtroll', lv: 18, count: 3, cx: 14, cy: 6, r: 4 },
    { kind: 'mossheart', lv: 22, count: 1, cx: 26, cy: 12, r: 2 },
  ],
  catacombs: [
    { kind: 'draugr', lv: 22, count: 10, cx: 17, cy: 17, r: 8 },
    { kind: 'acolyte', lv: 24, count: 8, cx: 6, cy: 28, r: 5 },
    { kind: 'gravebloom', lv: 23, count: 6, cx: 28, cy: 6, r: 5 },
    { kind: 'hauntking', lv: 26, count: 1, cx: 28, cy: 28, r: 2 },
  ],
  jotunhold: [
    { kind: 'rimefang', lv: 28, count: 10, cx: 12, cy: 12, r: 8 },
    { kind: 'jotun', lv: 30, count: 4, cx: 30, cy: 26, r: 6 },
    { kind: 'bogtroll', lv: 28, count: 4, cx: 6, cy: 28, r: 4 },
    { kind: 'fenrisbreaker', lv: 35, count: 1, cx: 20, cy: 6, r: 2 },
  ],
}

export function monsterStats(kind: string, lv: number) {
  const t = MONSTER_TYPES[kind]
  const mvp = t.mvp ? 5 : 1
  return {
    maxHp: Math.round(t.hpBase * Math.pow(lv, 1.3) * mvp),
    atk: Math.round((t.dmgBase + lv * 1.4) * (t.mvp ? 1.3 : 1)),
    def: Math.round(lv * 0.7),
    exp: Math.round(7 * Math.pow(lv, 1.15) * (t.mvp ? 2 : 1)),
    jobExp: Math.round(4 * Math.pow(lv, 1.15) * (t.mvp ? 2 : 1)),
    silver: Math.round((2 + lv * 2) * (t.mvp ? 2 : 1)),
  }
}

function rnd(i: number): number {
  const x = Math.sin(i * 91.7 + 47.3) * 43758.5453
  return x - Math.floor(x)
}

export function spawnMonstersForMap(mapId: string, nextId: { n: number }, now: number): Monster[] {
  const out: Monster[] = []
  for (const zone of ZONES[mapId] ?? []) {
    for (let i = 0; i < zone.count; i++) {
      const st = monsterStats(zone.kind, zone.lv)
      const a = rnd(i * 3 + zone.cx) * Math.PI * 2
      const dist = rnd(i * 7 + zone.cy) * zone.r
      const x = zone.cx + Math.cos(a) * dist
      const y = zone.cy + Math.sin(a) * dist
      out.push({
        id: nextId.n++,
        kind: zone.kind,
        lv: zone.lv,
        radius: MONSTER_TYPES[zone.kind].radius,
        speed: MONSTER_TYPES[zone.kind].speed,
        facing: 1 as 1 | -1,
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
