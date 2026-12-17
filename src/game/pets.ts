// pets.ts — companion pets. A pet follows the hero around the map and
// fetches ground loot (drops from slain monsters land on the floor; the
// pet scurries to them and brings them in). One pet at a time — buying
// another swaps it. Purely loyal: pets do not fight.

export interface PetDef {
  id: string
  name: string
  icon: string
  color: string
  speed: number // tiles/second — pets are quicker than heroes
  value: number
  desc: string
}

export const PETS: Record<string, PetDef> = {
  'raven-munin': {
    id: 'raven-munin', name: 'Munin the Raven', icon: '🐦‍⬛', color: '#2c3444',
    speed: 4.2, value: 600,
    desc: "Huginn's brother flies laps around you and never forgets a drop.",
  },
  'pup-fenrir': {
    id: 'pup-fenrir', name: 'Fenrir Pup', icon: '🐶', color: '#8a94b8',
    speed: 3.6, value: 900,
    desc: 'Will grow into the wolf that hunts giants. For now it fetches.',
  },
  'wisp-lantern': {
    id: 'wisp-lantern', name: 'Lantern Wisp', icon: '✨', color: '#ffe08a',
    speed: 4.6, value: 1200,
    desc: 'A stray piece of dawnlight. Glows over every shiny thing.',
  },
  'drake-hatchling': {
    id: 'drake-hatchling', name: 'Drake Hatchling', icon: '🐲', color: '#c07adf',
    speed: 3.9, value: 2400,
    desc: 'Cracked out of a Níðhöggr egg. Hoards your loot instead of gold.',
  },
}

// runtime pet entity on the map — position lives in GameState, ownership
// (petId) lives on the saved character
export interface PetInst {
  id: string // PETS id
  x: number
  y: number
  tx: number
  ty: number
  facing: 1 | -1
  hop: number // 0..1 hop-cycle phase for the bob animation
}

export function petDef(inst: { id: string } | null | undefined): PetDef | null {
  return inst ? PETS[inst.id] ?? null : null
}
