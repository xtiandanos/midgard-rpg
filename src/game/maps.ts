// maps.ts — map definitions + procedural generation. Tiles are a flat
// row-major Uint8Array; decorations render on top of their tile.

export const T_GRASS = 0
export const T_PATH = 1
export const T_WATER = 2
export const T_STONE = 3
export const T_TREE = 4 // grass base + tree sprite, unwalkable
export const T_ROCK = 5 // grass base + rock sprite, unwalkable
export const T_ICE = 6 // pale ice floor (Jotunhold)
export const T_WALL = 7 // dungeon wall, unwalkable
export const T_ASH = 8 // dark cinder floor (Muspelheim Wastes)

const WALKABLE = new Set([T_GRASS, T_PATH, T_STONE, T_ICE, T_ASH])

export interface Decor {
  x: number
  y: number
  kind: 'tree' | 'rock' | 'bones' | 'brazier' | 'crystal' | 'rubble'
  seed: number
}

export interface Portal {
  x: number
  y: number
  r: number
  label: string
  to: string
  spawn: { x: number; y: number }
}

export interface Npc {
  x: number
  y: number
  name: string
  kind: 'shop' | 'smith' | 'healer' | 'trainer' | 'board'
  color: string
}

export interface GameMap {
  id: string
  name: string
  w: number
  h: number
  tiles: Uint8Array
  decor: Decor[]
  portals: Portal[]
  spawn: { x: number; y: number }
  npcs: Npc[]
  kindOfTile: (t: number) => string // texture key for rendering
}

export function isWalkable(map: GameMap, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return false
  return WALKABLE.has(map.tiles[ty * map.w + tx])
}

// deterministic pseudo-random
function rnd(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

interface Builder {
  map: GameMap
  set(x: number, y: number, t: number): void
}

function makeBuilder(id: string, name: string, w: number, h: number): Builder {
  const map: GameMap = {
    id,
    name,
    w,
    h,
    tiles: new Uint8Array(w * h),
    decor: [],
    portals: [],
    spawn: { x: w / 2, y: h / 2 },
    npcs: [],
    kindOfTile: (t: number) => {
      if (t === T_PATH) return 'path'
      if (t === T_WATER) return 'water'
      if (t === T_STONE) return 'stone'
      if (t === T_ICE) return 'ice'
      if (t === T_WALL) return 'wall'
      if (t === T_ASH) return 'ash'
      return 'grass'
    },
  }
  return {
    map,
    set(x, y, t) {
      if (x >= 0 && y >= 0 && x < w && y < h) map.tiles[y * w + x] = t
    },
  }
}

function path(b: Builder, x0: number, y0: number, x1: number, y1: number, width = 2): void {
  const dx = Math.sign(x1 - x0)
  const dy = Math.sign(y1 - y0)
  let x = x0
  let y = y0
  while (x !== x1 || y !== y1) {
    for (let ox = -Math.floor(width / 2); ox <= Math.floor(width / 2); ox++) {
      for (let oy = -Math.floor(width / 2); oy <= Math.floor(width / 2); oy++) {
        b.set(x + ox, y + oy, T_PATH)
      }
    }
    if (x !== x1) x += dx
    else if (y !== y1) y += dy
  }
}

function scatterTrees(b: Builder, count: number, seed: number, awayFrom: { x: number; y: number }[]): void {
  const { map } = b
  let placed = 0
  let i = 0
  while (placed < count && i < count * 20) {
    i++
    const x = Math.floor(rnd(i + seed) * map.w)
    const y = Math.floor(rnd(i + seed + 50) * map.h)
    const t = map.tiles[y * map.w + x]
    if (t !== T_GRASS) continue
    if (awayFrom.some((s) => Math.hypot(s.x - x, s.y - y) < 4)) continue
    b.set(x, y, T_TREE)
    map.decor.push({ x, y, kind: 'tree', seed: i + seed })
    placed++
  }
}

function scatterRocks(b: Builder, count: number, seed: number): void {
  const { map } = b
  let placed = 0
  let i = 0
  while (placed < count && i < count * 20) {
    i++
    const x = Math.floor(rnd(i + seed) * map.w)
    const y = Math.floor(rnd(i + seed + 77) * map.h)
    if (map.tiles[y * map.w + x] !== T_GRASS) continue
    b.set(x, y, T_ROCK)
    map.decor.push({ x, y, kind: 'rock', seed: i + seed })
    placed++
  }
}

// generic decor scatter for dungeon floors (stone/ice)
function scatterDecor(
  b: Builder,
  count: number,
  seed: number,
  kinds: Decor['kind'][],
  allowed: number[],
  awayFrom: { x: number; y: number }[] = [],
): void {
  const { map } = b
  let placed = 0
  let i = 0
  while (placed < count && i < count * 30) {
    i++
    const x = Math.floor(rnd(i + seed) * map.w)
    const y = Math.floor(rnd(i + seed + 77) * map.h)
    if (!allowed.includes(map.tiles[y * map.w + x])) continue
    if (awayFrom.some((s) => Math.hypot(s.x - x, s.y - y) < 3)) continue
    const kind = kinds[Math.floor(rnd(i * 3 + seed) * kinds.length)]
    map.decor.push({ x, y, kind, seed: i + seed })
    placed++
  }
}

// --- Meadows of Vigrid: starter field (Lv 1–15), lvl-1 village-adjacent
function genMeadow(): GameMap {
  const b = makeBuilder('meadow', 'Meadows of Vigrid', 40, 40)
  const { map } = b

  // pond in the northeast
  const px = 32
  const py = 7
  for (let x = 0; x < map.w; x++) {
    for (let y = 0; y < map.h; y++) {
      if (Math.hypot(x - px, y - py) < 4.2 + rnd(x * 31 + y) * 1.2) b.set(x, y, T_WATER)
    }
  }

  // paths: village crossroads
  path(b, 6, 20, 33, 20)
  path(b, 20, 6, 20, 33)
  path(b, 8, 8, 20, 20)

  // village plaza (stone) at south spawn
  for (let x = 16; x <= 24; x++) {
    for (let y = 32; y <= 36; y++) b.set(x, y, T_STONE)
  }

  map.spawn = { x: 20.5, y: 34 }

  // Jarnvik town square: NPCs
  map.npcs = [
    { x: 18.5, y: 33.5, name: 'Sigrid the Merchant', kind: 'shop', color: '#c9a86a' },
    { x: 22.5, y: 33.5, name: 'Brom the Blacksmith', kind: 'smith', color: '#8a6d5c' },
    { x: 20.5, y: 31.5, name: 'Elder Sigrun', kind: 'healer', color: '#ffe08a' },
    { x: 24.5, y: 31.5, name: 'Runeseer Odinbrand', kind: 'trainer', color: '#a8c8ff' },
    { x: 17.5, y: 35, name: 'Quest Board', kind: 'board', color: '#8a6d3c' },
  ]

  scatterTrees(b, 45, 100, [{ x: 20, y: 34 }, { x: 20, y: 20 }, { x: 32, y: 7 }])
  scatterRocks(b, 16, 300)

  // portal north to the grove
  map.portals.push({ x: 20, y: 4, r: 1.6, label: 'To Ashen Pines', to: 'grove', spawn: { x: 15, y: 26 } })

  return map
}

// --- Ashen Pines: second field (Lv 15–30), denser forest
function genGrove(): GameMap {
  const b = makeBuilder('grove', 'Ashen Pines', 30, 30)
  const { map } = b

  path(b, 15, 2, 15, 27)
  path(b, 4, 14, 26, 14)

  map.spawn = { x: 15, y: 26 }

  scatterTrees(b, 110, 500, [{ x: 15, y: 26 }, { x: 15, y: 14 }])
  scatterRocks(b, 18, 800)

  // portals: south back to the meadow; east down into the catacombs
  map.portals.push({ x: 15, y: 28, r: 1.6, label: 'To Meadows of Vigrid', to: 'meadow', spawn: { x: 20.5, y: 5 } })
  map.portals.push({ x: 28, y: 14, r: 1.6, label: 'Enter the Catacombs', to: 'catacombs', spawn: { x: 17, y: 8 } })

  return map
}

// --- Draugr Catacombs: dungeon (Lv 22–26), stone rooms carved from rock
function genCatacombs(): GameMap {
  const b = makeBuilder('catacombs', 'Draugr Catacombs', 36, 36)
  const { map } = b

  // solid rock, carve rooms + corridors
  for (let i = 0; i < map.w * map.h; i++) map.tiles[i] = T_WALL
  const rooms: [number, number][] = [
    [6, 6],
    [17, 6],
    [28, 6],
    [6, 17],
    [17, 17],
    [28, 17],
    [6, 28],
    [17, 28],
    [28, 28],
  ]
  for (const [cx, cy] of rooms) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      for (let y = cy - 3; y <= cy + 3; y++) b.set(x, y, T_STONE)
    }
  }
  for (let i = 0; i < rooms.length - 1; i++) {
    const [ax, ay] = rooms[i]
    const [bx, by] = rooms[i + 1]
    path(b, ax, ay, bx, by, 1)
  }
  path(b, 17, 6, 17, 28, 1)
  path(b, 6, 17, 28, 17, 1)

  map.spawn = { x: 17, y: 6 }
  map.portals.push({ x: 17, y: 3, r: 1.5, label: 'To Ashen Pines', to: 'grove', spawn: { x: 26, y: 14 } })
  map.portals.push({ x: 28, y: 29, r: 1.5, label: 'Deeper: Jotunhold', to: 'jotunhold', spawn: { x: 20, y: 34 } })
  // heldepth's return portal drops the hero south of the room — clear of
  // the north portal's (upscaled) radius so arrivals don't bounce back out
  map.portals.push({ x: 6, y: 6, r: 1.5, label: 'Descend: Helheim Depths', to: 'heldepth', spawn: { x: 18, y: 9 } })
  map.portals.push({ x: 28, y: 6, r: 1.5, label: 'Enter Graveholm Barrows', to: 'graveholm', spawn: { x: 17, y: 28 } })

  // dungeon dressing: bone piles, rubble, and lit braziers in room centers
  scatterDecor(b, 14, 900, ['bones', 'rubble'], [T_STONE])
  for (const [cx, cy] of [[17, 6], [6, 6], [28, 6], [6, 17], [6, 28], [17, 28]]) {
    map.decor.push({ x: cx, y: cy - 2, kind: 'brazier', seed: cx + cy })
  }
  return map
}

// --- Jotunhold: endgame ice hall (Lv 28–35), home of Fenrisbreaker
function genJotunhold(): GameMap {
  const b = makeBuilder('jotunhold', 'Jotunhold', 40, 40)
  const { map } = b

  for (let x = 0; x < map.w; x++) {
    for (let y = 0; y < map.h; y++) {
      const edge = x < 2 || y < 2 || x > map.w - 3 || y > map.h - 3
      b.set(x, y, edge ? T_WALL : rnd(x * 13 + y * 7) > 0.75 ? T_STONE : T_ICE)
    }
  }

  path(b, 20, 4, 20, 34, 3)
  path(b, 6, 20, 34, 20, 3)
  map.spawn = { x: 20, y: 34 }
  // way back out — without this the deeps are a one-way trap
  map.portals.push({ x: 20, y: 32, r: 1.5, label: 'Back to the Catacombs', to: 'catacombs', spawn: { x: 28, y: 27 } })
  // east end of the great hall: the fire realms beyond
  map.portals.push({ x: 34, y: 20, r: 1.5, label: 'Cross: Muspelheim Wastes', to: 'emberwaste', spawn: { x: 18, y: 30 } })

  // frozen dressing: glowing ice crystals, snow mounds, frozen bones
  scatterDecor(b, 16, 1200, ['crystal', 'rubble', 'bones'], [T_ICE, T_STONE], [{ x: 20, y: 34 }])
  return map
}

// --- Muspelheim Wastes: endgame fire field (Lv 36–46), home of Surtr
function genEmberwaste(): GameMap {
  const b = makeBuilder('emberwaste', 'Muspelheim Wastes', 36, 36)
  const { map } = b

  // ash floor with scorched stone ridges and fire-glow boulders
  for (let x = 0; x < map.w; x++) {
    for (let y = 0; y < map.h; y++) {
      const edge = x < 2 || y < 2 || x > map.w - 3 || y > map.h - 3
      b.set(x, y, edge ? T_WALL : rnd(x * 11 + y * 17) > 0.85 ? T_STONE : T_ASH)
    }
  }

  path(b, 18, 4, 18, 30, 3)
  path(b, 6, 18, 30, 18, 3)
  map.spawn = { x: 18, y: 33 }

  // back to Jotunhold — without this the wastes are a one-way inferno
  map.portals.push({ x: 18, y: 28, r: 1.5, label: 'Back to Jotunhold', to: 'jotunhold', spawn: { x: 20, y: 36 } })

  // scorched dressing: braziers and rubble amid the cinders
  scatterDecor(b, 18, 1500, ['brazier', 'rubble', 'rock'], [T_ASH, T_STONE], [{ x: 18, y: 30 }])
  return map
}

// --- Helheim Depths: endgame shadow dungeon (Lv 46–58), Hel's own hall
function genHeldepth(): GameMap {
  const b = makeBuilder('heldepth', 'Helheim Depths', 38, 38)
  const { map } = b

  // solid rock, carve the hel-hall: a big cross of chambers
  for (let i = 0; i < map.w * map.h; i++) map.tiles[i] = T_WALL
  const rooms: [number, number][] = [
    [8, 8], [19, 8], [30, 8],
    [8, 19], [19, 19], [30, 19],
    [8, 30], [19, 30], [30, 30],
  ]
  for (const [cx, cy] of rooms) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      for (let y = cy - 3; y <= cy + 3; y++) b.set(x, y, T_STONE)
    }
  }
  for (let i = 0; i < rooms.length - 1; i++) {
    const [ax, ay] = rooms[i]
    const [bx, by] = rooms[i + 1]
    path(b, ax, ay, bx, by, 1)
  }
  path(b, 19, 8, 19, 30, 1)
  path(b, 8, 19, 30, 19, 1)

  map.spawn = { x: 8, y: 32 }
  map.portals.push({ x: 8, y: 27, r: 1.5, label: 'Back to the Catacombs', to: 'catacombs', spawn: { x: 18, y: 9 } })

  scatterDecor(b, 16, 1700, ['bones', 'rubble'], [T_STONE])
  for (const [cx, cy] of [[19, 8], [8, 8], [30, 8], [8, 19], [30, 19], [19, 30]]) {
    map.decor.push({ x: cx, y: cy - 2, kind: 'brazier', seed: cx + cy })
  }
  return map
}

// --- Graveholm Barrows: undead burial fields (Lv 30–40), holy ground
function genGraveholm(): GameMap {
  const b = makeBuilder('graveholm', 'Graveholm Barrows', 34, 34)
  const { map } = b

  // barren stone plain ringed by earth walls, dotted with burial mounds
  for (let x = 0; x < map.w; x++) {
    for (let y = 0; y < map.h; y++) {
      const edge = x < 2 || y < 2 || x > map.w - 3 || y > map.h - 3
      b.set(x, y, edge ? T_WALL : rnd(x * 9 + y * 15) > 0.88 ? T_ROCK : T_STONE)
    }
  }

  path(b, 17, 4, 17, 28, 3)
  path(b, 5, 17, 29, 17, 3)
  map.spawn = { x: 17, y: 28 }

  // back to the catacombs
  map.portals.push({ x: 17, y: 26, r: 1.5, label: 'Back to the Catacombs', to: 'catacombs', spawn: { x: 22, y: 6 } })

  // grave dressing: bone piles and lit braziers over the barrows
  scatterDecor(b, 20, 1900, ['bones', 'rubble', 'brazier'], [T_STONE], [{ x: 17, y: 28 }])
  return map
}

// 3x world scale: monsters get real territory, rooms become halls.
// Upsamples the tile grid (each tile -> 3x3 block) and scales every
// world coordinate (decor, portals, spawn, NPCs) to match.
function upscale(map: GameMap, factor: number): GameMap {
  const w = map.w * factor
  const h = map.h * factor
  const tiles = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      tiles[y * w + x] = map.tiles[Math.floor(y / factor) * map.w + Math.floor(x / factor)]
    }
  }
  const s = (v: number) => v * factor + (factor - 1) / 2
  return {
    ...map,
    w,
    h,
    tiles,
    decor: map.decor.map((d) => ({ ...d, x: s(d.x), y: s(d.y) })),
    portals: map.portals.map((pt) => ({
      ...pt,
      x: s(pt.x),
      y: s(pt.y),
      r: pt.r * factor,
      // the teleport target must scale too — otherwise arrivals land in
      // raw tile coords of the big map, which is often solid rock
      spawn: { x: s(pt.spawn.x), y: s(pt.spawn.y) },
    })),
    spawn: { x: s(map.spawn.x), y: s(map.spawn.y) },
    npcs: map.npcs.map((n) => ({ ...n, x: s(n.x), y: s(n.y) })),
  }
}

const cache = new Map<string, GameMap>()

export function getMap(id: string): GameMap {
  let m = cache.get(id)
  if (!m) {
    m = upscale(
      id === 'grove'
        ? genGrove()
        : id === 'catacombs'
          ? genCatacombs()
          : id === 'jotunhold'
            ? genJotunhold()
            : id === 'emberwaste'
              ? genEmberwaste()
              : id === 'heldepth'
                ? genHeldepth()
                : id === 'graveholm'
                  ? genGraveholm()
                  : genMeadow(),
      3,
    )
    cache.set(id, m)
  }
  return m
}
