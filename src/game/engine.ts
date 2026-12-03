// engine.ts — pure, framework-free game state and fixed-timestep update.
// Phase 2: isometric world — walkability, camera follow, map portals.

import { MAX_DELTA, TICK_RATE } from './config'
import { getMap, isWalkable, type GameMap } from './maps'

export const PLAYER_SPEED = 3.6 // tiles per second
export const PORTAL_HOLD = 0.4 // seconds standing in a portal before travel

export interface Player {
  x: number
  y: number
  tx: number
  ty: number
  moving: boolean
}

export interface GameState {
  t: number
  tick: number
  mapId: string
  player: Player
  target: { x: number; y: number } | null
  portalTo: { to: string; spawn: { x: number; y: number } } | null
  portalAt: number // g.t when the portal was touched
  portalCooldown: number // ignore portals until g.t
}

export function createGame(): GameState {
  const g: GameState = {
    t: 0,
    tick: 0,
    mapId: 'meadow',
    player: { x: 20.5, y: 34, tx: 20.5, ty: 34, moving: false },
    target: null,
    portalTo: null,
    portalAt: 0,
    portalCooldown: 1,
  }
  clampToMap(g)
  return g
}

export function currentMap(g: GameState): GameMap {
  return getMap(g.mapId)
}

// Travel: switch map, drop the player at the arrival point, brief immunity
// to portals so you don't instantly bounce back.
export function loadMap(g: GameState, id: string, spawn: { x: number; y: number }): void {
  g.mapId = id
  g.player.x = spawn.x
  g.player.y = spawn.y
  g.player.tx = spawn.x
  g.player.ty = spawn.y
  g.player.moving = false
  g.target = null
  g.portalTo = null
  g.portalCooldown = g.t + 1.2
}

export function setTarget(g: GameState, wx: number, wy: number): void {
  const map = currentMap(g)
  g.player.tx = Math.max(0.2, Math.min(map.w - 0.2, wx))
  g.player.ty = Math.max(0.2, Math.min(map.h - 0.2, wy))
  g.target = { x: g.player.tx, y: g.player.ty }
  g.player.moving = true
}

function clampToMap(g: GameState): void {
  const map = currentMap(g)
  g.player.x = Math.max(0.2, Math.min(map.w - 0.2, g.player.x))
  g.player.y = Math.max(0.2, Math.min(map.h - 0.2, g.player.y))
}

export function update(g: GameState, dt: number): void {
  g.t += dt
  g.tick++

  const p = g.player
  const map = currentMap(g)

  // travel once the portal hold elapsed
  if (g.portalTo && g.t - g.portalAt >= PORTAL_HOLD) {
    loadMap(g, g.portalTo.to, g.portalTo.spawn)
    return
  }

  if (p.moving) {
    const dx = p.tx - p.x
    const dy = p.ty - p.y
    const dist = Math.hypot(dx, dy)
    if (dist < 0.05) {
      p.moving = false
    } else {
      const step = Math.min(dist, PLAYER_SPEED * dt)
      const nx = p.x + (dx / dist) * step
      const ny = p.y + (dy / dist) * step
      // walk with slide: try full, then axis-only, then stop
      if (isWalkable(map, Math.floor(nx), Math.floor(ny))) {
        p.x = nx
        p.y = ny
      } else if (isWalkable(map, Math.floor(nx), Math.floor(p.y))) {
        p.x = nx
      } else if (isWalkable(map, Math.floor(p.x), Math.floor(ny))) {
        p.y = ny
      } else {
        p.moving = false
      }
    }
  }
  clampToMap(g)

  // portal detection
  if (!g.portalTo && g.t > g.portalCooldown) {
    for (const portal of map.portals) {
      if (Math.hypot(portal.x - p.x, portal.y - p.y) < portal.r) {
        g.portalTo = { to: portal.to, spawn: portal.spawn }
        g.portalAt = g.t
        break
      }
    }
  }
}

// Fixed-timestep accumulator: engine ticks at TICK_RATE regardless of
// display refresh rate; call each animation frame with the raw delta.
export function advance(g: GameState, rawDelta: number): void {
  const FIXED = 1 / TICK_RATE
  let remaining = Math.min(rawDelta, MAX_DELTA)
  while (remaining >= FIXED) {
    update(g, FIXED)
    remaining -= FIXED
  }
}
