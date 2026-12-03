// engine.ts — pure, framework-free game state and fixed-timestep update.
// Phase 0 placeholder: a heartbeat loop proving the architecture.
// The isometric world, entities and combat arrive in Phases 2–4.

import { MAX_DELTA, TICK_RATE } from './config'

export interface GameState {
  t: number // total engine time, seconds
  tick: number
}

export function createGame(): GameState {
  return { t: 0, tick: 0 }
}

export function update(g: GameState, dt: number): void {
  g.t += dt
  g.tick++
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
