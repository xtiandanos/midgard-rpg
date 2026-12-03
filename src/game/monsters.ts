// monsters.ts — monster species, stats-by-level, spawn zones per map,
// and the spawn/respawn logic. AI behavior runs in engine.update.

import type { Element } from './skills'

export type MonsterShape = 'slug' | 'wolf' | 'orb' | 'wraith' | 'troll'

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
}

export const MONSTER_TYPES: Record<string, MonsterType> = {
  mossling: {
    id: 'mossling', name: 'Mossling', element: 'neutral', shape: 'slug', color: '#7fb069',
    hpBase: 26, dmgBase: 3, speed: 1.1, aggressive: false, radius: 0.5,
  },
  ravenscar: {
    id: 'ravenscar', name: 'Ravenscar', element: 'wind', shape: 'orb', color: '#4a3a6e',
    hpBase: 30, dmgBase: 4, speed: 2.4, aggressive: true, radius: 0.45,
  },
  fenrir: {
    id: 'fenrir', name: 'Fenrir Pup', element: 'neutral', shape: 'wolf', color: '#5a6e88',
    hpBase: 34, dmgBase: 4, speed: 2.1, aggressive: true, radius: 0.55,
  },
  icewisp: {
    id: 'icewisp', name: 'Ice Wisp', element: 'ice', shape: 'orb', color: '#a8dcf0',
    hpBase: 30, dmgBase: 5, speed: 1.4, aggressive: false, radius: 0.45,
  },
  draugr: {
    id: 'draugr', name: 'Draugr', element: 'shadow', shape: 'wraith', color: '#3a4a5c',
    hpBase: 40, dmgBase: 6, speed: 1.6, aggressive: true, radius: 0.55,
  },
  bogtroll: {
    id: 'bogtroll', name: 'Bog Troll', element: 'neutral', shape: 'troll', color: '#5c6e42',
    hpBase: 60, dmgBase: 8, speed: 1.2, aggressive: true, radius: 0.8,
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
    { kind: 'mossling', lv: 2, count: 8, cx: 12, cy: 14, r: 5 },
    { kind: 'mossling', lv: 3, count: 6, cx: 28, cy: 26, r: 5 },
    { kind: 'ravenscar', lv: 5, count: 5, cx: 30, cy: 10, r: 5 },
    { kind: 'fenrir', lv: 7, count: 5, cx: 30, cy: 31, r: 5 },
  ],
  grove: [
    { kind: 'icewisp', lv: 14, count: 8, cx: 8, cy: 8, r: 6 },
    { kind: 'draugr', lv: 16, count: 8, cx: 22, cy: 20, r: 6 },
    { kind: 'bogtroll', lv: 18, count: 3, cx: 8, cy: 22, r: 4 },
  ],
}

export function monsterStats(kind: string, lv: number) {
  const t = MONSTER_TYPES[kind]
  return {
    maxHp: Math.round(t.hpBase * Math.pow(lv, 1.3)),
    atk: Math.round(t.dmgBase + lv * 1.4),
    def: Math.round(lv * 0.7),
    exp: Math.round(7 * Math.pow(lv, 1.15)),
    jobExp: Math.round(4 * Math.pow(lv, 1.15)),
    silver: 2 + lv * 2,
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
      })
    }
  }
  return out
}
