// engine.ts — pure, framework-free game state and fixed-timestep update.
// Phase 1: player with tap/joystick movement on the placeholder board.
// The isometric world, entities and combat arrive in Phases 2–4.

import { MAX_DELTA, TICK_RATE } from './config'

export const BOARD = { w: 800, h: 520 }
export const PLAYER_SPEED = 140 // logical px per second

export interface Player {
  x: number
  y: number
  tx: number // move target
  ty: number
  moving: boolean
}

export interface GameState {
  t: number
  tick: number
  player: Player
  target: { x: number; y: number } | null // drawn marker
}

export function createGame(): GameState {
  return {
    t: 0,
    tick: 0,
    player: { x: BOARD.w / 2, y: BOARD.h / 2, tx: BOARD.w / 2, ty: BOARD.h / 2, moving: false },
    target: null,
  }
}

export function setTarget(g: GameState, x: number, y: number): void {
  g.player.tx = Math.max(20, Math.min(BOARD.w - 20, x))
  g.player.ty = Math.max(20, Math.min(BOARD.h - 20, y))
  g.target = { x: g.player.tx, y: g.player.ty }
  g.player.moving = true
}

export function update(g: GameState, dt: number): void {
  g.t += dt
  g.tick++

  const p = g.player
  const dx = p.tx - p.x
  const dy = p.ty - p.y
  const dist = Math.hypot(dx, dy)
  if (p.moving && dist > 3) {
    const step = Math.min(dist, PLAYER_SPEED * dt)
    p.x += (dx / dist) * step
    p.y += (dy / dist) * step
  } else {
    p.moving = false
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
