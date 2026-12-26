// engine.ts — pure, framework-free game state and fixed-timestep update.
// Phase 4: combat — targeting, auto-attack, casting, skills, monster AI,
// damage pipeline, EXP/silver rewards, death/respawn.

import { MAX_DELTA, TICK_RATE } from './config'
import { getMap, isWalkable, type GameMap } from './maps'
import { MONSTER_TYPES, monsterStats, randomZoneSpot, spawnMonstersForMap, bossAnchors, bossMapIds, type Monster } from './monsters'
import { hitMonster, hitPlayer, monsterElement } from './combat'
import { getSkillsFor, elemMult, type Skill, type BuffStat, type Element } from './skills'
import { PETS, type PetInst } from './pets'
import { derived, gainExp, emptyBuffs, respawn, migrateCharacter, newItemInst, type Character, type Buffs } from './character'
import { rollDrops, ITEMS, EQUIPMENT } from './items'
import { STORY } from './quests'

export const PLAYER_SPEED = 6 // tiles per second — scaled for the 3x maps
export const PORTAL_HOLD = 0.4
const MAX_FLOATS = 40

export interface Player {
  x: number
  y: number
  tx: number
  ty: number
  moving: boolean
  facing: 1 | -1 // screen-space facing for sprite mirroring
}

export interface CastState {
  skillId: string
  endAt: number
  dur: number
  targetId: number | null
}

export interface Projectile {
  id: number
  kind: 'arrow' | 'orb'
  color: string
  x: number
  y: number
  sx: number // spawn origin — the visible trail is drawn from here
  sy: number
  targetId: number
  speed: number // tiles per second
  power: number
  element: import('./skills').Element
  magic: boolean
  pierceDef: number
  critBonus: number
  steal: boolean
  dead: boolean
  hostile?: boolean // fired by a monster — impacts damage the HERO
}

export interface Blast {
  id: number
  x: number
  y: number
  r: number
  t0: number
  life: number
  color: number
  style?: 'spark' | 'fire' | 'ice' | 'wind' | 'holy' | 'shadow' | 'heal' | 'buff' | 'cleave' | 'crit'
}

export interface FloatText {
  id: number
  x: number
  y: number
  text: string
  color: string
  t0: number
}

export interface BuffInst {
  stat: BuffStat
  mult: number
  until: number
}

export interface GameState {
  t: number
  tick: number
  mapId: string
  char: Character
  player: Player
  target: { x: number; y: number } | null
  targetMonster: number | null
  attackCd: number
  chaseAt: number
  casting: CastState | null
  autoAttack: boolean // aggression: hero targets the nearest enemy on its own
  autoCast: boolean // spell-slinger: hero casts ready skills on its own
  autoCastTimer: number
  cooldowns: Record<string, number>
  buffs: BuffInst[]
  monsters: Monster[]
  projectiles: Projectile[]
  blasts: Blast[]
  floats: FloatText[]
  nextId: { n: number }
  portalTo: { to: string; spawn: { x: number; y: number } } | null
  portalAt: number
  portalCooldown: number
  kills: number
  toast: { text: string; t0: number } | null
  areaTitle: { text: string; t0: number } | null
  sfx: string[]
  bossFlags: Record<number, { enraged?: boolean; summoned?: boolean }>
  worldBoss: Record<string, { nextAt: number; spawned?: boolean; id?: number }>
  loot: GroundLoot[] // drops lying on the floor, collected by hero or pet
  pet: PetInst | null // companion — follows the hero and fetches loot
  potionCd: number // anti-spam cooldown between auto-potion drinks
  potionThreshold: number // auto-potion trigger fraction (synced from Settings)
  pendingCast: { skillIndex: number; castAt: number } | null // walking into range to unleash this
  // stuck watchers: last position + when it was first seen there; when
  // coordinates stop changing, movement is rerouted through a detour
  heroStuck: { x: number; y: number; since: number; tries: number }
  heroDetour: { x: number; y: number } | null
  petStuck: { x: number; y: number; since: number; tries: number; goalD: number }
  petDetour: { x: number; y: number } | null
  petSkip: { id: number; until: number } | null // loot the pet gave up on (temporarily unreachable)
}

// an item drop lying on the ground; hero walks over it or the pet fetches it
export interface GroundLoot {
  id: number
  itemId: string
  x: number
  y: number
  t0: number // spawn time, for the bob animation
  expireAt: number
}

export function createGame(char: Character): GameState {
  // normalize: heroes from old saves or partial imports get their fields filled
  char = migrateCharacter(char) ?? createCharacterSafe(char)
  const startMap = getMap('meadow')
  const g: GameState = {
    t: 0,
    tick: 0,
    mapId: 'meadow',
    char,
    player: {
      x: startMap.spawn.x,
      y: startMap.spawn.y,
      tx: startMap.spawn.x,
      ty: startMap.spawn.y,
      moving: false,
      facing: 1 as 1 | -1,
    },
    target: null,
    targetMonster: null,
    attackCd: 0,
    chaseAt: 0,
    casting: null,
    autoAttack: true,
    autoCast: false,
    autoCastTimer: 0,
    cooldowns: {},
    buffs: [],
    monsters: [],
    projectiles: [],
    blasts: [],
    floats: [],
    nextId: { n: 1 },
    portalTo: null,
    portalAt: 0,
    portalCooldown: 1,
    kills: 0,
    toast: null,
    areaTitle: { text: startMap.name, t0: 0 },
    sfx: [],
    bossFlags: {},
    worldBoss: {},
    loot: [],
    pet: char.petId ? { id: char.petId, x: startMap.spawn.x + 1, y: startMap.spawn.y + 1, tx: startMap.spawn.x + 1, ty: startMap.spawn.y + 1, facing: 1 as 1 | -1, hop: 0 } : null,
    heroStuck: { x: 0, y: 0, since: 0, tries: 0 },
    heroDetour: null,
    petStuck: { x: 0, y: 0, since: 0, tries: 0, goalD: 0 },
    petDetour: null,
    petSkip: null,
    potionCd: 0,
    potionThreshold: 0.1,
    pendingCast: null,
  }
  // a hero saved while dead comes back to life on load — a frozen corpse
  // save was indistinguishable from a broken game
  if (char.dead) respawn(char)
  g.monsters = spawnMonstersForMap(g.mapId, g.nextId, g.t)
  return g
}

export function currentMap(g: GameState): GameMap {
  return getMap(g.mapId)
}

export function loadMap(g: GameState, id: string, spawn: { x: number; y: number }): void {
  // leaving a map whose world bosses are materialized: forget the
  // instances — they re-materialize on return (alive bosses never respawn)
  for (const anchor of bossAnchors(g.mapId)) {
    const wb = g.worldBoss?.[anchor.kind]
    if (wb?.id != null) wb.id = undefined
  }
  g.mapId = id
  // snap the arrival point to walkable ground — a bad spawn coordinate
  // used to embed the hero in rock with nowhere to go
  const dest = getMap(id)
  let sx = spawn.x
  let sy = spawn.y
  if (!isWalkable(dest, Math.floor(sx), Math.floor(sy))) {
    let found = false
    for (let rr = 1; rr <= 12 && !found; rr++) {
      for (let da = 0; da < 16 && !found; da++) {
        const ang = (da / 16) * Math.PI * 2
        const nx = Math.floor(sx) + Math.round(Math.cos(ang) * rr)
        const ny = Math.floor(sy) + Math.round(Math.sin(ang) * rr)
        if (isWalkable(dest, nx, ny)) {
          sx = nx + 0.5
          sy = ny + 0.5
          found = true
        }
      }
    }
    if (!found) {
      sx = dest.spawn.x
      sy = dest.spawn.y
    }
  }
  g.player.x = sx
  g.areaTitle = { text: getMap(id).name, t0: g.t }
  g.player.y = sy
  g.player.tx = sx
  g.player.ty = sy
  g.player.moving = false
  g.target = null
  g.targetMonster = null
  g.casting = null
  g.portalTo = null
  g.portalCooldown = g.t + 1.2
  g.monsters = spawnMonstersForMap(id, g.nextId, g.t)
  g.bossFlags = {}
  // loot does not travel between maps; the pet stays at the hero's heels
  g.loot = []
  if (g.pet) {
    g.pet.x = sx + 1
    g.pet.y = sy + 1
    g.pet.tx = sx + 1
    g.pet.ty = sy + 1
  }
  g.heroStuck = { x: sx, y: sy, since: g.t, tries: 0 }
  g.heroDetour = null
  g.petStuck = { x: sx, y: sy, since: g.t, tries: 0, goalD: 0 }
  g.petDetour = null
  g.petSkip = null
  for (const m of g.monsters) {
    const e = (g.char.bestiary[m.kind] ??= { seen: 0, kills: 0 })
    e.seen++
  }
}

export function setTarget(g: GameState, wx: number, wy: number): void {
  const map = currentMap(g)
  g.player.tx = Math.max(0.2, Math.min(map.w - 0.2, wx))
  g.player.ty = Math.max(0.2, Math.min(map.h - 0.2, wy))
  g.target = { x: g.player.tx, y: g.player.ty }
  g.player.moving = true
  g.casting = null // movement interrupts casting
  g.pendingCast = null // a manual move order also cancels cast-approach
}

function createCharacterSafe(char: Character): Character {
  return char // last resort: keep the object as-is if migration fails
}

export function addBlast(
  g: GameState,
  fx: { x: number; y: number; r: number; life: number; color: number; style?: Blast['style'] },
): void {
  if (g.blasts.length >= 60) g.blasts.shift()
  g.blasts.push({ ...fx, t0: g.t, id: g.nextId.n++ })
}

function hexToNum(hex: string): number {
  return parseInt(hex.slice(1), 16)
}

export function addFloat(g: GameState, x: number, y: number, text: string, color: string): void {
  if (g.floats.length >= MAX_FLOATS) g.floats.shift()
  g.floats.push({ id: g.nextId.n++, x, y, text, color, t0: g.t })
}

// ---------------------------------------------------------------- buffs

function buffMult(g: GameState, stat: BuffStat): number {
  let mult = 1
  for (const b of g.buffs) {
    if (b.stat === stat && b.until > g.t) mult *= b.mult
  }
  return mult
}

function activeBuffs(g: GameState): Buffs {
  const b = emptyBuffs()
  for (const inst of g.buffs) {
    if (inst.until > g.t) b[inst.stat] *= inst.mult
  }
  return b
}

function attackRange(char: Character): number {
  return char.classId === 'warden' || char.classId === 'seidr' || char.classId === 'volva'
    ? 4.2
    : 1.7
}

function castSpeed(char: Character, cast: number): number {
  return cast * (1 - Math.min(0.5, char.stats.dex * 0.008))
}

// ---------------------------------------------------------------- player actions

export function castSkill(g: GameState, slotIndex: number): string | null {
  const skills = getSkillsFor(g.char)
  const skill: Skill | undefined = skills[slotIndex]
  if (!skill || g.char.dead) return 'You cannot act.'
  if ((g.cooldowns[skill.id] ?? 0) > g.t) return `${skill.name} is on cooldown`
  if (g.casting) return 'Already casting'
  if (g.char.sp < skill.sp) return 'Not enough SP'
  if (skill.silverCost && g.char.silver < skill.silverCost) return 'Not enough silver'

  // self-executed skills (heals/buffs) need no target
  if (skill.kind === 'heal' || skill.kind === 'buff' || skill.kind === 'aoe-heal') {
    payCost(g, skill)
    executeSkill(g, skill, null)
    return null
  }

  g.pendingCast = null // a fresh cast supersedes any pending approach
  const m = g.targetMonster != null ? g.monsters.find((x) => x.id === g.targetMonster) : null
  if (!m || m.dead) return 'No target'
  const dist = Math.hypot(m.x - g.player.x, m.y - g.player.y)
  if (dist > skill.range) {
    // cast-approach: walk toward the target, unleash automatically in range
    g.pendingCast = { skillIndex: slotIndex, castAt: g.t }
    g.player.tx = m.x
    g.player.ty = m.y
    g.player.moving = true
    addFloat(g, g.player.x, g.player.y - 2, 'Moving into range…', '#c9d8f4')
    return null
  }

  g.sfx.push('cast')
  payCost(g, skill)
  const dur = castSpeed(g.char, skill.cast)
  if (dur <= 0.05) {
    executeSkill(g, skill, m)
  } else {
    g.casting = { skillId: skill.id, endAt: g.t + dur, dur, targetId: m.id }
  }
  return null
}

function payCost(g: GameState, skill: Skill): void {
  g.char.sp -= skill.sp
  if (skill.silverCost) g.char.silver -= skill.silverCost
  g.cooldowns[skill.id] = g.t + skill.cd
}

// holy rebound: priestly heals scorch nearby UNDEAD (shadow creatures) —
// in a single-player world, heals pull double duty as anti-undead bombs
function holyRebound(
  g: GameState,
  skill: Skill,
  buffs: Buffs,
): void {
  if (skill.element !== 'holy') return
  const pulseR = (skill.radius ?? 0) + 3.5
  for (const m2 of g.monsters) {
    if (m2.dead) continue
    if (MONSTER_TYPES[m2.kind].element !== 'shadow') continue
    if (Math.hypot(m2.x - g.player.x, m2.y - g.player.y) > pulseR) continue
    const res = hitMonster(g.char, buffs, m2, { power: skill.power * 1.5, element: 'holy', magic: true })
    if (!res.missed) {
      applyDamage(g, m2, res.dmg, res.crit, false)
      addFloat(g, m2.x, m2.y, `${res.dmg}`, '#ffe08a')
      addBlast(g, { x: m2.x, y: m2.y, r: 1.2, life: 0.5, color: 0xffe08a, style: 'spark' as Blast['style'] })
    }
  }
}

function executeSkill(g: GameState, skill: Skill, primary: Monster | null): void {
  const buffs = activeBuffs(g)

  if (skill.kind === 'heal') {
    const d = derived(g.char)
    const amount = Math.round((d.maxHp * skill.power) / 100)
    g.char.hp = Math.min(d.maxHp, g.char.hp + amount)
    addBlast(g, { x: g.player.x, y: g.player.y, r: 1.6, life: 0.7, color: 0x8fdc6a, style: 'heal' })
    addFloat(g, g.player.x, g.player.y, `+${amount}`, '#8fdc6a')
    holyRebound(g, skill, buffs)
    return
  }
  if (skill.kind === 'buff' && skill.buff) {
    // blessing special-case: boosts both ATK and MATK
    const entries: [BuffStat, number][] =
      skill.id === 'blessing'
        ? [['atk', 1.15], ['matk', 1.15]]
        : [[skill.buff.stat, 1 + skill.buff.pct / 100]]
    for (const [stat, mult] of entries) {
      g.buffs.push({ stat, mult, until: g.t + skill.buff.dur })
    }
    g.sfx.push('cast')
    addBlast(g, { x: g.player.x, y: g.player.y, r: 1.4, life: 0.8, color: 0xffe08a, style: 'buff' })
    addFloat(g, g.player.x, g.player.y, skill.name, '#ffe08a')
    return
  }
  if (skill.kind === 'aoe-heal') {
    const d = derived(g.char)
    const amount = Math.round((d.maxHp * skill.power) / 100)
    g.char.hp = Math.min(d.maxHp, g.char.hp + amount)
    g.sfx.push('cast')
    addBlast(g, { x: g.player.x, y: g.player.y, r: 2.2, life: 0.8, color: 0x8fdc6a, style: 'heal' })
    addFloat(g, g.player.x, g.player.y, `+${amount}`, '#8fdc6a')
    holyRebound(g, skill, buffs)
    return
  }

  // attack / aoe
  const magic = g.char.classId === 'seidr' || g.char.classId === 'volva'
  let targets: Monster[] = []
  if (skill.kind === 'aoe') {
    const center = primary ?? { x: g.player.x, y: g.player.y }
    const r = skill.radius ?? 2
    targets = g.monsters.filter(
      (m) => !m.dead && Math.hypot(m.x - center.x, m.y - center.y) <= r,
    )
  } else {
    if (!primary) return
    targets = [primary]
    // chain (e.g. chain lightning): arc to nearest additional monsters
    if (skill.targets && skill.targets > 1) {
      const near = g.monsters
        .filter((m) => !m.dead && m !== primary && Math.hypot(m.x - primary.x, m.y - primary.y) < 2.5)
        .sort((a, b) => Math.hypot(a.x - primary.x, a.y - primary.y) - Math.hypot(b.x - primary.x, b.y - primary.y))
        .slice(0, skill.targets - 1)
      targets = targets.concat(near)
    }
  }

  // arrow-kind skills from ranged classes fly visibly; everything else instant
  const flies = targets.length === 1 && skill.targets !== undefined
    ? true // double-shot, chain-ish single-target
    : attackRange(g.char) > 2

  if (flies && targets.length >= 1) {
    const arrows = skill.id === 'double-shot' ? 2 : 1
    for (const m of targets) {
      for (let k = 0; k < arrows; k++) {
        const pr = spawnProjectile(g, m, {
          power: skill.power,
          element: skill.element,
          magic,
          kind: magic ? 'orb' : 'arrow',
          pierceDef: skill.pierceDef ?? 0,
          critBonus: skill.critBonus ?? 0,
          steal: skill.id === 'steal',
        })
        if (arrows > 1) pr.x += k === 0 ? -0.3 : 0.3
      }
    }
    return
  }

  for (const m of targets) {
    const res = hitMonster(g.char, buffs, m, {
      power: skill.power,
      element: skill.element,
      magic,
      pierceDef: skill.pierceDef ?? 0,
      critBonus: skill.critBonus ?? 0,
    })
    if (res.missed) {
      addFloat(g, m.x, m.y, 'Miss', '#9aa7b8')
      continue
    }
    applyDamage(g, m, res.dmg, res.crit, skill.id === 'steal')
    const style = (skill.element === 'neutral'
      ? skill.id === 'cleave' || skill.id === 'hammer-fall'
        ? 'cleave'
        : 'spark'
      : skill.element) as Blast['style']
    addBlast(g, {
      x: m.x,
      y: m.y,
      r: skill.kind === 'aoe' ? (skill.radius ?? 2) * 0.8 : 1.1,
      life: 0.5,
      color: hexToNum(ELEM_COLORS[skill.element]),
      style,
    })
  }
}

// basic weapon attack (auto-attack): ranged classes loose a visible arrow
function basicAttack(g: GameState, m: Monster): void {
  if (attackRange(g.char) > 2) {
    spawnProjectile(g, m, { power: 100, element: 'neutral', kind: 'arrow', color: '#dfe9ee' })
    return
  }
  const buffs = activeBuffs(g)
  const res = hitMonster(g.char, buffs, m, { power: 100, element: 'neutral' })
  if (res.missed) {
    addFloat(g, m.x, m.y, 'Miss', '#9aa7b8')
    return
  }
  applyDamage(g, m, res.dmg, res.crit, false)
  addBlast(g, {
    x: (g.player.x + m.x) / 2,
    y: (g.player.y + m.y) / 2,
    r: 0.9,
    life: 0.25,
    color: 0xdfe9ee,
    style: 'cleave',
  })
}

const ELEM_COLORS: Record<Element, string> = {
  neutral: '#dfe9ee',
  fire: '#ff8a5c',
  ice: '#9fd8ff',
  wind: '#c9f0d8',
  holy: '#ffe08a',
  shadow: '#b08cff',
}

function spawnProjectile(
  g: GameState,
  m: Monster,
  opts: { power: number; element: Element; kind: 'arrow' | 'orb'; color?: string; pierceDef?: number; critBonus?: number; steal?: boolean; magic?: boolean },
): Projectile {
  if (g.projectiles.length > 60) g.projectiles.shift()
  const pr: Projectile = {
    id: g.nextId.n++,
    kind: opts.kind,
    color: opts.color ?? ELEM_COLORS[opts.element],
    x: g.player.x,
    y: g.player.y,
    sx: g.player.x,
    sy: g.player.y,
    targetId: m.id,
    speed: opts.kind === 'arrow' ? 10 : 9,
    power: opts.power,
    element: opts.element,
    magic: !!opts.magic,
    pierceDef: opts.pierceDef ?? 0,
    critBonus: opts.critBonus ?? 0,
    steal: !!opts.steal,
    dead: false,
  }
  g.projectiles.push(pr)
  return pr
}

function updateProjectiles(g: GameState, dt: number): void {
  for (let i = g.projectiles.length - 1; i >= 0; i--) {
    const p = g.projectiles[i]
    if (p.hostile) {
      // monster shot: homes on the hero's current position
      const dx = g.player.x - p.x
      const dy = g.player.y - p.y
      const dist = Math.hypot(dx, dy)
      const step = p.speed * dt
      if (dist <= step || dist < 0.3) {
        const owner = g.monsters.find((m) => m.id === p.targetId)
        const shooter = owner ?? ({ id: p.targetId, kind: 'mossling', lv: 10, atk: p.power, dex: 10, def: 1, agi: 10, element: p.element } as unknown as Monster)
        const buffs = activeBuffs(g)
        const res = hitPlayer(g.char, shooter as Monster, buffs)
        if (res.missed) addFloat(g, g.player.x, g.player.y, 'Dodge', '#c9d8f4')
        else {
          g.char.hp = Math.max(0, g.char.hp - res.dmg)
          if (res.crit) addFloat(g, g.player.x, g.player.y, 'CRIT!', '#ff7a6b')
          addFloat(g, g.player.x, g.player.y, `-${res.dmg}`, '#ff7a6b')
          g.sfx.push('hurt')
          if (g.char.hp <= 0 && !g.char.dead) {
            g.char.hp = 0
            g.char.dead = true
            g.targetMonster = null
            g.casting = null
            g.sfx.push('death')
          }
        }
        addBlast(g, { x: g.player.x, y: g.player.y, r: 1, life: 0.4, color: hexToNum(ELEM_COLORS[p.element]), style: (p.element === 'neutral' ? 'spark' : p.element) as Blast['style'] })
        g.projectiles.splice(i, 1)
        continue
      }
      p.x += (dx / dist) * step
      p.y += (dy / dist) * step
      continue
    }
    const target = g.monsters.find((m) => m.id === p.targetId && !m.dead)
    if (target) {
      p.x = p.x
      const dx = target.x - p.x
      const dy = target.y - p.y
      const dist = Math.hypot(dx, dy)
      const step = p.speed * dt
      if (dist <= step || dist < 0.3) {
        // impact
        const buffs = activeBuffs(g)
        const res = hitMonster(g.char, buffs, target, {
          power: p.power,
          element: p.element,
          magic: p.magic,
          pierceDef: p.pierceDef,
          critBonus: p.critBonus,
        })
        if (res.missed) addFloat(g, target.x, target.y, 'Miss', '#9aa7b8')
        else {
          applyDamage(g, target, res.dmg, res.crit, p.steal)
          const style = (p.element === 'neutral' ? 'spark' : p.element) as Blast['style']
          addBlast(g, {
            x: target.x,
            y: target.y,
            r: 1.1,
            life: 0.45,
            color: hexToNum(ELEM_COLORS[p.element]),
            style,
          })
        }
        g.projectiles.splice(i, 1)
        continue
      }
      p.x += (dx / dist) * step
      p.y += (dy / dist) * step
    } else {
      g.projectiles.splice(i, 1)
    }
  }
}

function applyDamage(g: GameState, m: Monster, dmg: number, crit: boolean, steal: boolean): void {
  m.hp -= dmg
  m.hitAt = g.t
  m.aggro = true
  if (crit) {
    // golden starburst + shockwave + cry — crits should feel different
    addBlast(g, { x: m.x, y: m.y, r: 2, life: 0.55, color: 0xffd76b, style: 'crit' })
    addFloat(g, m.x, m.y - 0.7, 'CRIT!', '#ffd76b')
    g.sfx.push('crit')
  }
  // assist AI: nearby kin pile on (pack/social species)
  const t = MONSTER_TYPES[m.kind]
  if (t.personality === 'assist') {
    for (const kin of g.monsters) {
      if (kin !== m && !kin.dead && kin.kind === m.kind) {
        if (Math.hypot(kin.x - m.x, kin.y - m.y) < 4) kin.aggro = true
      }
    }
  }
  addFloat(g, m.x, m.y, `${dmg}${crit ? '!' : ''}`, crit ? '#ffd76b' : '#ffffff')
  if (steal) {
    const bonus = Math.round(m.silver * 0.5)
    g.char.silver += bonus
    addFloat(g, m.x, m.y, `+${bonus} 🪙`, '#ffd76b')
  }
  if (m.hp <= 0) killMonster(g, m)
}

export function killMonster(g: GameState, m: Monster): void {
  m.dead = true
  m.aggro = false
  m.respawnAt = g.t + 12
  g.kills++

  // world boss slain: no corpse linger, no normal respawn — a long
  // cooldown (7–12 min) before it can stir again. Announced worldwide.
  if (MONSTER_TYPES[m.kind]?.boss) {
    m.respawnAt = Number.POSITIVE_INFINITY
    const wb = (g.worldBoss[m.kind] ??= { nextAt: g.t })
    wb.spawned = false
    wb.id = undefined
    wb.nextAt = g.t + 420 + Math.random() * 300
    g.sfx.push('roar')
    g.sfx.push('levelup')
    g.toast = { text: `☠ ${g.char.name} has slain ${MONSTER_TYPES[m.kind].name}, WORLD BOSS of ${currentMap(g).name}!`, t0: g.t }
    addFloat(g, m.x, m.y - 0.8, 'WORLD BOSS SLAIN!', '#ffd76b')
  }
  g.sfx.push('kill')
  g.sfx.push('coin')
  const buffs = activeBuffs(g)
  const silver = Math.max(1, Math.round(m.silver * buffs.silver))
  g.char.silver += silver
  const r = gainExp(g.char, m.exp, m.jobExp)
  addFloat(g, m.x, m.y, `+${m.exp} EXP`, '#8fdc6a')
  addFloat(g, m.x, m.y + 0.4, `+${silver} 🪙`, '#ffd76b')

  // quest tracking: active contract + current story chapter
  const q = g.char.quests
  if (q.active && q.active.kind === m.kind && q.active.progress < q.active.count) {
    q.active.progress++
    addFloat(g, m.x, m.y - 0.4, `📜 ${q.active.progress}/${q.active.count}`, '#a8c8ff')
  }
  const chapter = STORY[q.chapter - 1]
  if (chapter && chapter.type !== 'collect' && chapter.kind === m.kind) {
    q.progress[chapter.id] = (q.progress[chapter.id] ?? 0) + 1
  }

  // bestiary kill tracking
  const entry = (g.char.bestiary[m.kind] ??= { seen: 0, kills: 0 })
  entry.kills++

  // drop table rolls
  // drops land on the ground as loot pickups — the hero collects them by
  // walking near, and the pet fetches them automatically
  for (const itemId of rollDrops(m.kind)) {
    const a = Math.random() * Math.PI * 2
    const dist = 0.6 + Math.random() * 1.1
    g.loot.push({
      id: g.nextId.n++,
      itemId,
      x: m.x + Math.cos(a) * dist,
      y: m.y + Math.sin(a) * dist,
      t0: g.t,
      expireAt: g.t + 90,
    })
    addFloat(g, m.x, m.y - 0.4, `${(ITEMS[itemId] ?? EQUIPMENT[itemId])?.icon ?? '?'} ${(ITEMS[itemId] ?? EQUIPMENT[itemId])?.name ?? itemId}`, '#c9d8f4')
  }

  if (r.baseLevels > 0 || r.jobLevels > 0) {
    g.toast = { text: `LEVEL UP! Base Lv ${g.char.baseLv} · Job Lv ${g.char.jobLv}`, t0: g.t }
    g.sfx.push('levelup')
  }
}

// potions are consumed from the belt (potions) first, then the loot bag
function consumePotion(g: GameState): boolean {
  if (g.char.potions > 0) {
    g.char.potions--
    return true
  }
  const inBag = g.char.inventory['potion'] ?? 0
  if (inBag > 0) {
    g.char.inventory['potion'] = inBag - 1
    if (g.char.inventory['potion'] <= 0) delete g.char.inventory['potion']
    return true
  }
  return false
}

// hero or pet reached a loot pickup: into the bag it goes. Equipment
// drops become proper gear instances in the equip bag — they were once
// dumped into the stackable inventory where no UI could see them.
function collectLoot(g: GameState, i: number): void {
  const l = g.loot[i]
  const equip = EQUIPMENT[l.itemId]
  if (equip) {
    const inst = newItemInst(l.itemId, g.char)
    g.char.equipBag.push(inst)
    addFloat(g, l.x, l.y, `${equip.icon} ${equip.name}${inst.plus ? ` +${inst.plus}` : ''}`, '#ffd76b')
  } else {
    const item = ITEMS[l.itemId]
    g.char.inventory[l.itemId] = (g.char.inventory[l.itemId] ?? 0) + 1
    addFloat(g, l.x, l.y, `${item?.icon ?? '?'} ${item?.name ?? l.itemId}`, '#c9d8f4')
  }
  g.sfx.push('coin')
  g.loot.splice(i, 1)
}

export function usePotion(g: GameState): string | null {
  if (g.char.dead) return 'You cannot act.'
  if (!consumePotion(g)) return 'No potions left'
  const d = derived(g.char)
  if (g.char.hp >= d.maxHp) return 'Already at full HP'
  const amount = Math.round(d.maxHp * 0.45)
  g.char.hp = Math.min(d.maxHp, g.char.hp + amount)
  g.sfx.push('potion')
  addFloat(g, g.player.x, g.player.y, `+${amount}`, '#8fdc6a')
  return null
}

export function useSpPotion(g: GameState): string | null {
  if (g.char.dead) return 'You cannot act.'
  const d = derived(g.char)
  if (g.char.sp >= d.maxSp) return 'Already at full SP'
  if (g.char.spPotions > 0) {
    g.char.spPotions--
  } else if ((g.char.inventory['sp-potion'] ?? 0) > 0) {
    g.char.inventory['sp-potion']--
    if (g.char.inventory['sp-potion'] <= 0) delete g.char.inventory['sp-potion']
  } else {
    return 'No SP potions left'
  }
  const amount = Math.round(d.maxSp * 0.5)
  g.char.sp = Math.min(d.maxSp, g.char.sp + amount)
  g.sfx.push('potion')
  addFloat(g, g.player.x, g.player.y, `+${amount} SP`, '#8ab8ff')
  return null
}


// use a Homebound Stone: crumble home to Jarnvik from anywhere
export function useTownPortal(g: GameState): string | null {
  if (g.char.dead) return 'You cannot act.'
  if ((g.char.inventory['town-portal'] ?? 0) < 1) return 'No Homebound Stones left'
  g.char.inventory['town-portal']--
  if (g.char.inventory['town-portal'] <= 0) delete g.char.inventory['town-portal']
  if (g.mapId === 'meadow') {
    g.toast = { text: 'You are already home.', t0: g.t }
    return null
  }
  loadMap(g, 'meadow', getMap('meadow').spawn)
  g.toast = { text: 'The stone crumbles — home again.', t0: g.t }
  return null
}

// death → back to the village fountain with the EXP penalty
export function respawnPlayer(g: GameState): void {
  if (!g.char.dead) return
  respawn(g.char)
  loadMap(g, 'meadow', getMap('meadow').spawn)
  g.toast = { text: 'The fountain restores you.', t0: g.t }
}

// ---------------------------------------------------------------- update

// find a nearby walkable tile to reroute through, preferring offsets
// perpendicular to the blocked travel direction
function detourPoint(
  map: GameMap,
  fx: number,
  fy: number,
  tx: number,
  ty: number,
): { x: number; y: number } | null {
  const baseA = Math.atan2(ty - fy, tx - fx)
  for (const r of [1.5, 2.5, 3.5]) {
    for (const off of [Math.PI / 2, -Math.PI / 2, Math.PI / 3, -Math.PI / 3, Math.PI, 0.2, -0.2]) {
      const a = baseA + off
      const x = Math.floor(fx + Math.cos(a) * r)
      const y = Math.floor(fy + Math.sin(a) * r)
      if (isWalkable(map, x, y)) return { x: x + 0.5, y: y + 0.5 }
    }
  }
  return null
}

export function update(g: GameState, dt: number): void {
  g.t += dt
  g.tick++

  // world boss spawns/leaves before the monster tick touches the list
  updateWorldBoss(g)

  // prune expired buffs/floats/blasts
  g.buffs = g.buffs.filter((b) => b.until > g.t)
  g.floats = g.floats.filter((f) => g.t - f.t0 < 1.1)
  g.blasts = g.blasts.filter((b) => g.t - b.t0 < b.life)
  if (g.toast && g.t - g.toast.t0 > 3) g.toast = null
  if (g.areaTitle && g.t - g.areaTitle.t0 > 4) g.areaTitle = null

  const map = currentMap(g)
  const p = g.player
  const alive = !g.char.dead

  // travel once the portal hold elapsed
  if (g.portalTo && g.t - g.portalAt >= PORTAL_HOLD) {
    loadMap(g, g.portalTo.to, g.portalTo.spawn)
    return
  }

  const d = derived(g.char)

  // keep the map pet in sync with the owned pet — swapping in the Kennel
  // mid-run swaps the companion instantly instead of on next reload
  if (alive) {
    if (g.char.petId && (!g.pet || g.pet.id !== g.char.petId)) {
      g.pet = { id: g.char.petId, x: p.x + 1, y: p.y + 1, tx: p.x + 1, ty: p.y + 1, facing: 1 as 1 | -1, hop: 0 }
    } else if (!g.char.petId && g.pet) {
      g.pet = null
    }
  }

  // ---- natural regen (base vit/int plus gear, e.g. Heart Garnet gems)
  if (alive) {
    if (g.char.hp < d.maxHp) g.char.hp = Math.min(d.maxHp, g.char.hp + d.regenHp * dt)
    if (g.char.sp < d.maxSp) g.char.sp = Math.min(d.maxSp, g.char.sp + d.regenSp * dt)
  }

  // ---- auto-potion: drink from belt-then-bag when HP/SP fall below the
  // trigger set in Settings (default 10%). Only fires with potions in
  // stock and when Auto ON is enabled.
  if (alive && g.autoAttack) {
    g.potionCd -= dt
    if (g.potionCd <= 0) {
      const hpFrac = g.char.hp / d.maxHp
      const spFrac = g.char.sp / d.maxSp
      const AUTO_POT = Math.max(0.02, Math.min(0.5, g.potionThreshold))
      const hasHp = g.char.potions > 0 || (g.char.inventory['potion'] ?? 0) > 0
      const hasSp = g.char.spPotions > 0 || (g.char.inventory['sp-potion'] ?? 0) > 0
      if (hpFrac < AUTO_POT && hasHp) {
        if (!usePotion(g)) g.potionCd = 1
      } else if (spFrac < AUTO_POT && hasSp) {
        if (!useSpPotion(g)) g.potionCd = 1
      }
    }
  }

  // ---- movement
  if (alive && p.moving) {
    // stuck watcher: if coordinates stopped changing, reroute through a
    // detour waypoint; after several failed detours, give up gracefully
    if (Math.hypot(p.x - g.heroStuck.x, p.y - g.heroStuck.y) > 0.15) {
      // destination for detour purposes: the click target, or the monster
      // being chased (chase mode keeps g.target null)
      const chased = g.targetMonster != null ? g.monsters.find((m) => m.id === g.targetMonster) : null
      const dest = g.target ?? (chased ? { x: chased.x, y: chased.y } : null)
      const madeProgress = dest ? Math.hypot(p.x - dest.x, p.y - dest.y) < Math.hypot(g.heroStuck.x - dest.x, g.heroStuck.y - dest.y) - 0.2 : true
      g.heroStuck = { x: p.x, y: p.y, since: g.t, tries: madeProgress ? 0 : g.heroStuck.tries }
    } else if (g.t - g.heroStuck.since > 0.7) {
      if (!g.heroDetour) {
        const chased = g.targetMonster != null ? g.monsters.find((m) => m.id === g.targetMonster) : null
        const dest = g.target ?? (chased ? { x: chased.x, y: chased.y } : null)
        const dp = dest ? detourPoint(map, p.x, p.y, dest.x, dest.y) : null
        if (dp) {
          g.heroDetour = dp
          g.heroStuck.tries++
          p.tx = dp.x
          p.ty = dp.y
          p.moving = true
        } else {
          p.moving = false // truly boxed in — stop grinding the wall
          g.heroStuck.since = g.t
        }
      }
      g.heroStuck.since = g.t
    }
    // detour waypoint reached → back to the original destination
    if (g.heroDetour) {
      if (Math.hypot(p.x - g.heroDetour.x, p.y - g.heroDetour.y) < 0.7) {
        const back = g.target
        g.heroDetour = null
        if (back) {
          p.tx = back.x
          p.ty = back.y
        } else p.moving = false
      } else {
        p.tx = g.heroDetour.x
        p.ty = g.heroDetour.y
      }
    } else if (g.heroStuck.tries >= 5) {
      // several detours got nowhere — this destination is unreachable
      p.moving = false
      g.target = null
      g.heroDetour = null
      g.heroStuck.tries = 0
    }
    const dx = p.tx - p.x
    const dy = p.ty - p.y
    const dist = Math.hypot(dx, dy)
    if (dist < 0.05) {
      p.moving = false
    } else {
      const speed = PLAYER_SPEED * buffMult(g, 'aspd') * 0.85 // tanks move slower, buffs help
      const step = Math.min(dist, speed * dt)
      const stepX = (dx / dist) * step
      const stepY = (dy / dist) * step
      // screen-space facing: iso screen dx = world dx - world dy
      const scrDx = stepX - stepY
      if (Math.abs(scrDx) > 0.005) p.facing = scrDx > 0 ? 1 : -1
      const nx = p.x + stepX
      const ny = p.y + stepY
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

  // ---- casting
  if (alive && g.casting) {
    // movement already cancelled casting
    if (g.t >= g.casting.endAt) {
      const skills = getSkillsFor(g.char)
      const skill = skills.find((s) => s.id === g.casting!.skillId)
      const m = g.casting.targetId != null ? g.monsters.find((x) => x.id === g.casting!.targetId) ?? null : null
      g.casting = null
      if (skill) executeSkill(g, skill, m)
    }
  }

  // ---- pending cast: hero walks into range, then the skill auto-fires
  if (alive && g.pendingCast) {
    const skills = getSkillsFor(g.char)
    const sk = skills[g.pendingCast.skillIndex]
    const m: Monster | undefined = g.targetMonster != null ? g.monsters.find((x) => x.id === g.targetMonster && !x.dead) : undefined
    const target: Monster | null = m ?? null
    if (!target || g.char.dead || target.dead || g.t - g.pendingCast.castAt > 6) {
      g.pendingCast = null // target gone / hero down / timed out
    } else {
      const dist = Math.hypot(target.x - p.x, target.y - p.y)
      const onCd = (g.cooldowns[sk.id] ?? 0) > g.t
      if (dist <= sk.range && !onCd && g.char.sp >= sk.sp) {
        g.pendingCast = null
        payCost(g, sk)
        g.sfx.push('cast')
        const dur = castSpeed(g.char, sk.cast)
        if (dur <= 0.05) executeSkill(g, sk, target)
        else g.casting = { skillId: sk.id, endAt: g.t + dur, dur, targetId: target.id }
      } else {
        p.tx = target.x
        p.ty = target.y
        p.moving = true
      }
    }
  }

  // ---- auto-cast: pick the best ready skill for the situation
  if (alive && g.autoCast && !g.casting) {
    g.autoCastTimer -= dt
    if (g.autoCastTimer <= 0) {
      g.autoCastTimer = 0.5
      const skills = getSkillsFor(g.char)
      const target = g.targetMonster != null ? g.monsters.find((m) => m.id === g.targetMonster && !m.dead) : null
      const targetDist = target ? Math.hypot(target.x - p.x, target.y - p.y) : Infinity

      for (let i = 0; i < skills.length; i++) {
        const sk = skills[i]
        if ((g.cooldowns[sk.id] ?? 0) > g.t) continue
        if (g.char.sp < sk.sp) continue
        if (sk.silverCost && g.char.silver < sk.silverCost) continue

        if (sk.kind === 'heal' || sk.kind === 'aoe-heal') {
          if (g.char.hp < d.maxHp * 0.65) {
            castSkill(g, i)
            break
          }
          continue
        }
        if (sk.kind === 'buff') {
          // refresh only when no matching buff is active
          const active = g.buffs.some((b) => b.until > g.t)
          if (!active || g.buffs.length < 2) {
            castSkill(g, i)
            break
          }
          continue
        }
        // attack skills: cast in range, or approach to unleash
        if (target) {
          if (targetDist <= sk.range) {
            castSkill(g, i)
            break
          }
          if (!g.pendingCast) {
            g.pendingCast = { skillIndex: i, castAt: g.t }
            break
          }
        }
      }
    }
  }

  // ---- auto-attack & chase
  g.attackCd = Math.max(-1, g.attackCd - dt * buffMult(g, 'aspd'))
  // aggression mode: lock onto the nearest enemy within a wide leash
  if (alive && g.autoAttack && g.targetMonster == null && !g.casting) {
    let near: Monster | null = null
    let nearD = 24 // leash: don't drag the hero across the map
    for (const m of g.monsters) {
      if (m.dead) continue
      const dist = Math.hypot(m.x - g.player.x, m.y - g.player.y)
      if (dist < nearD) {
        nearD = dist
        near = m
      }
    }
    if (near) g.targetMonster = near.id
  }
  if (alive && !g.casting && g.targetMonster != null) {
    const m = g.monsters.find((x) => x.id === g.targetMonster)
    if (!m || m.dead) {
      g.targetMonster = null
    } else {
      const dist = Math.hypot(m.x - p.x, m.y - p.y)
      const range = attackRange(g.char)
      if (dist <= range) {
        p.moving = false
        if (g.attackCd <= 0) {
          g.attackCd = 1 / d.aspd
          g.sfx.push('swing')
          basicAttack(g, m)
        }
      } else if (g.t - g.chaseAt > 0.3 && !g.heroDetour) {
        // while a detour waypoint is active, keep following it instead of
        // re-issuing the direct chase target (which would fight the detour)
        g.chaseAt = g.t
        // walk toward the monster, stopping inside attack range
        const stop = range * 0.85
        const f = Math.max(0, (dist - stop) / dist)
        setTarget(g, p.x + (m.x - p.x) * f, p.y + (m.y - p.y) * f)
        g.target = null // chase marker isn't drawn
        p.moving = true
      }
    }
  }

  clampToMap(g)

  // ---- portals
  if (!g.portalTo && g.t > g.portalCooldown) {
    for (const portal of map.portals) {
      if (Math.hypot(portal.x - p.x, portal.y - p.y) < portal.r) {
        g.portalTo = { to: portal.to, spawn: portal.spawn }
        g.portalAt = g.t
        g.sfx.push('portal')
        break
      }
    }
  }

  // ---- ground loot: expiry + hero pickup by proximity
  for (let i = g.loot.length - 1; i >= 0; i--) {
    const l = g.loot[i]
    if (g.t >= l.expireAt) {
      g.loot.splice(i, 1)
      continue
    }
    if (alive && Math.hypot(l.x - p.x, l.y - p.y) <= 1.2) collectLoot(g, i)
  }

  // ---- pet: fetch the nearest loot, otherwise trail the hero
  if (alive && g.pet) {
    const pd = PETS[g.pet.id]
    const map = currentMap(g)
    let fetch: GroundLoot | null = null
    let fetchD = 16
    for (const l of g.loot) {
      // temporarily skipped loot (repeatedly unreachable) is not targeted
      if (g.petSkip && g.petSkip.id === l.id && g.petSkip.until > g.t) continue
      const d = Math.hypot(l.x - g.pet.x, l.y - g.pet.y)
      if (d < fetchD) {
        fetchD = d
        fetch = l
      }
    }
    let gx = g.pet.x
    let gy = g.pet.y
    if (g.petDetour) {
      // rerouting: head for the detour waypoint, clear it on arrival
      gx = g.petDetour.x
      gy = g.petDetour.y
      if (Math.hypot(g.pet.x - gx, g.pet.y - gy) < 0.5) g.petDetour = null
    } else if (fetch) {
      gx = fetch.x
      gy = fetch.y
    } else {
      const hd = Math.hypot(p.x - g.pet.x, p.y - g.pet.y)
      if (hd > 1.8) {
        const f = (hd - 1.4) / hd
        gx = g.pet.x + (p.x - g.pet.x) * f
        gy = g.pet.y + (p.y - g.pet.y) * f
      }
    }
    const dd = Math.hypot(gx - g.pet.x, gy - g.pet.y)
    if (dd > 0.05) {
      const step = Math.min(dd, (pd?.speed ?? 4) * dt)
      const nx = g.pet.x + ((gx - g.pet.x) / dd) * step
      const ny = g.pet.y + ((gy - g.pet.y) / dd) * step
      // walkable check with axis slide so pets don't snag on rocks
      const canX = isWalkable(map, Math.floor(nx), Math.floor(g.pet.y))
      const canY = isWalkable(map, Math.floor(g.pet.x), Math.floor(ny))
      if (canX) g.pet.x = nx
      if (canY) g.pet.y = ny
      const sdx = (gx - g.pet.x) - (gy - g.pet.y) // screen-space facing
      if (Math.abs(sdx) > 0.01) g.pet.facing = sdx > 0 ? 1 : -1
      g.pet.hop = (g.pet.hop + dt * 6) % 1
      // stuck watcher (progress-based): if the distance to the targeted
      // loot hasn't shrunk in 1.5s — even while sliding along a wall —
      // detour once, then skip that loot. Wall-sliding changes position
      // without progress, so position alone can't detect this.
      if (fetch) {
        const goalD = Math.hypot(g.pet.x - fetch.x, g.pet.y - fetch.y)
        if (goalD < g.petStuck.goalD - 0.3) {
          g.petStuck = { x: g.pet.x, y: g.pet.y, since: g.t, tries: 0, goalD }
        } else if (g.t - g.petStuck.since > 1.5) {
          // every no-progress detour attempt counts; after three, this loot
          // is declared unreachable for a while and the pet moves on
          g.petStuck.tries++
          if (g.petStuck.tries >= 3) {
            g.petSkip = { id: fetch.id, until: g.t + 5 }
            g.petDetour = null
          } else {
            const dp = detourPoint(map, g.pet.x, g.pet.y, fetch.x, fetch.y)
            if (dp) g.petDetour = dp
            else g.petSkip = { id: fetch.id, until: g.t + 5 }
          }
          g.petStuck.since = g.t
          g.petStuck.goalD = goalD
        }
      }
    }
    for (let i = g.loot.length - 1; i >= 0; i--) {
      const l = g.loot[i]
      // the pet grabs loot it touches AND loot near the hero — walking is
      // enough, drops vanish into the bag automatically
      const nearPet = Math.hypot(l.x - g.pet.x, l.y - g.pet.y) <= 0.9
      const nearHero = Math.hypot(l.x - p.x, l.y - p.y) <= 3
      if (nearPet || nearHero) collectLoot(g, i)
    }
  }

  // ---- monsters
  updateProjectiles(g, dt)
  updateMonsters(g, dt, alive)

  // slain world bosses vanish immediately (the loot float already played)
  if (g.monsters.some((m) => MONSTER_TYPES[m.kind]?.boss && m.dead)) {
    g.monsters = g.monsters.filter((m) => !(MONSTER_TYPES[m.kind]?.boss && m.dead))
  }
}

// world boss scheduler — runs for ALL maps, not just the one the hero is
// on. Each boss TYPE exists as exactly one instance: it stirs at a random
// moment, materializes when its map is loaded, and then simply roams its
// grounds forever. Only death sends it away, on a long cooldown. Spawns
// and slayings are announced worldwide.
function updateWorldBoss(g: GameState): void {
  for (const mapId of bossMapIds()) {
    for (const anchor of bossAnchors(mapId)) {
      const wb = (g.worldBoss[anchor.kind] ??= { nextAt: g.t + 75 + Math.random() * 135 })

      if (!wb.spawned && g.t >= wb.nextAt) {
        wb.spawned = true
        wb.id = undefined
        g.sfx.push('boss')
        g.toast = {
          text: `☠ A world boss stirs: ${MONSTER_TYPES[anchor.kind].name} — ${getMap(mapId).name}!`,
          t0: g.t,
        }
      }
      if (wb.spawned && mapId === g.mapId && wb.id == null) {
        // the boss's map is loaded and it has not materialized yet — spawn it
        const st = monsterStats(anchor.kind, anchor.lv)
        const spot = randomZoneSpot(mapId, { homeX: anchor.wx, homeY: anchor.wy, zoneR: anchor.wr })
        const m: Monster = {
          id: g.nextId.n++,
          kind: anchor.kind,
          lv: anchor.lv,
          radius: MONSTER_TYPES[anchor.kind].radius,
          speed: MONSTER_TYPES[anchor.kind].speed,
          facing: 1 as 1 | -1,
          hp: st.maxHp,
          maxHp: st.maxHp,
          x: spot.x,
          y: spot.y,
          homeX: spot.x,
          homeY: spot.y,
          tx: spot.x,
          ty: spot.y,
          roamAt: g.t + 2,
          aggro: false,
          atkCd: 0,
          hitAt: -99,
          dead: false,
          respawnAt: 0,
          exp: st.exp,
          jobExp: st.jobExp,
          silver: st.silver,
          agi: st.agi,
          dex: st.dex,
          atk: st.atk,
          def: st.def,
          enraged: false,
          summoned: false,
        }
        g.monsters.push(m)
        wb.id = m.id
        addFloat(g, m.x, m.y, '☠ WORLD BOSS', '#ff7a6b')
      }
    }
  }
}

function clampToMap(g: GameState): void {
  const map = currentMap(g)
  g.player.x = Math.max(0.2, Math.min(map.w - 0.2, g.player.x))
  g.player.y = Math.max(0.2, Math.min(map.h - 0.2, g.player.y))
}

// monsters (world bosses included) never enter NPC safe zones — towns and
// camps stay peaceful, heroes can rest by their smiths unmolested
const SAFE_NPC_R = 9

function npcDist(map: GameMap, x: number, y: number): number {
  let best = Infinity
  for (const n of map.npcs) {
    const d = Math.hypot(n.x - x, n.y - y)
    if (d < best) best = d
  }
  return best
}

function nearNpc(map: GameMap, x: number, y: number): boolean {
  return npcDist(map, x, y) < SAFE_NPC_R
}

function moveEntity(
  map: GameMap,
  e: { x: number; y: number; tx: number; ty: number },
  speed: number,
  dt: number,
): void {
  const dx = e.tx - e.x
  const dy = e.ty - e.y
  const dist = Math.hypot(dx, dy)
  if (dist < 0.05) return
  const step = Math.min(dist, speed * dt)
  const nx = e.x + (dx / dist) * step
  const ny = e.y + (dy / dist) * step
  // monsters respect walls AND NPC safe zones. Inside a zone, moves that
  // INCREASE the distance to the nearest NPC are always allowed (escape is
  // never blocked) — only moves that dig deeper are refused.
  const cd = npcDist(map, e.x, e.y)
  const ok = (px: number, py: number): boolean =>
    isWalkable(map, Math.floor(px), Math.floor(py)) && !nearNpc(map, px, py)
  if (ok(nx, ny)) {
    e.x = nx
    e.y = ny
  } else if (ok(nx, e.y)) {
    e.x = nx
  } else if (ok(e.x, ny)) {
    e.y = ny
  }
}

function updateMonsters(g: GameState, dt: number, playerAlive: boolean): void {
  const map = currentMap(g)
  for (const m of g.monsters) {
    const t = MONSTER_TYPES[m.kind]
    if (m.dead) {
      if (g.t >= m.respawnAt) {
        m.dead = false
        m.hp = m.maxHp
        m.aggro = false
        // reappear anywhere inside the spawn zone, not at the same spot
        const spot = randomZoneSpot(g.mapId, m)
        m.x = spot.x
        m.y = spot.y
        m.tx = spot.x
        m.ty = spot.y
        m.roamAt = g.t + 1
      }
      continue
    }

    const distP = Math.hypot(g.player.x - m.x, g.player.y - m.y)

    // MVP boss phases (Fenrisbreaker): summon adds at 75%, enrage at 50%
    if (t.mvp && !g.bossFlags[m.id]) g.bossFlags[m.id] = {}
    const flags = t.mvp ? g.bossFlags[m.id] : null
    if (flags && m.kind === 'fenrisbreaker') {
      if (!flags.summoned && m.hp < m.maxHp * 0.75) {
        flags.summoned = true
        const st = monsterStats('rimefang', 28)
        for (let i = 0; i < 2; i++) {
          g.monsters.push({
            id: g.nextId.n++,
            kind: 'rimefang',
            lv: 28,
            radius: MONSTER_TYPES.rimefang.radius,
            speed: MONSTER_TYPES.rimefang.speed,
            facing: 1 as 1 | -1,
            hp: st.maxHp,
            maxHp: st.maxHp,
            x: m.x + (i === 0 ? -2 : 2),
            y: m.y + 1,
            homeX: m.homeX,
            homeY: m.homeY,
            tx: m.x,
            ty: m.y,
            roamAt: 0,
            aggro: true,
            atkCd: 1,
            hitAt: -99,
            dead: false,
            respawnAt: 0,
            exp: st.exp,
            jobExp: st.jobExp,
            silver: st.silver,
            agi: st.agi,
            dex: st.dex,
            atk: st.atk,
            def: st.def,
            enraged: false,
            summoned: true,
          })
        }
        g.sfx.push('roar')
        addFloat(g, m.x, m.y, 'The pack answers!', '#c07adf')
      }
      if (!flags.enraged && m.hp < m.maxHp * 0.5) {
        flags.enraged = true
        m.enraged = true
        m.atk = Math.round(m.atk * 1.25)
        m.speed = MONSTER_TYPES[m.kind].speed * 1.4
        g.sfx.push('roar')
        addFloat(g, m.x, m.y, 'FENRISBREAKER ENRAGES!', '#ff7a6b')
      }
    }

    if (!playerAlive) m.aggro = false

    // NPC safe zones: any monster caught inside one drops its chase and is
    // ejected away from the centroid of the nearby NPCs (through gaps in
    // the ring — fleeing toward home alone can approach another NPC)
    if (nearNpc(map, m.x, m.y)) {
      m.aggro = false
      let cx = 0
      let cy = 0
      let n = 0
      for (const npc of map.npcs) {
        if (Math.hypot(npc.x - m.x, npc.y - m.y) < SAFE_NPC_R + 4) {
          cx += npc.x
          cy += npc.y
          n++
        }
      }
      if (n > 0) {
        const ax = m.x - cx / n
        const ay = m.y - cy / n
        const l = Math.hypot(ax, ay) || 1
        const ex = m.x + (ax / l) * m.speed * 1.5 * dt
        const ey = m.y + (ay / l) * m.speed * 1.5 * dt
        if (isWalkable(map, Math.floor(ex), Math.floor(ey))) {
          m.x = ex
          m.y = ey
        }
      }
      // brief truce: no re-aggro right after ejection, or it re-chases and
      // re-enters the zone the very next tick
      m.safeUntil = g.t + 3
      m.tx = m.x
      m.ty = m.y
    }

    // leash: too far from home → give up and heal (scales with zone size)
    if (Math.hypot(m.x - m.homeX, m.y - m.homeY) > Math.max(40, (m.zoneR ?? 12) * 1.3)) {
      m.aggro = false
      m.hp = m.maxHp
    }

    if (m.aggro && playerAlive) {
      const atkRange = t.ranged ?? 1.1
      const agi = m.agi ?? 10
      // AGI shortens the attack cooldown — quick critters strike faster
      const atkSpeed = Math.max(0.8, 1.4 - agi * 0.03)
      if (distP <= 1.1) {
        m.atkCd -= dt
        if (m.atkCd <= 0) {
          m.atkCd = atkSpeed
          const buffs = activeBuffs(g)
          const res = hitPlayer(g.char, m, buffs)
          if (res.missed) {
            addFloat(g, g.player.x, g.player.y, 'Dodge', '#c9d8f4')
          } else {
            g.char.hp -= res.dmg
            g.sfx.push('hurt')
            addFloat(g, g.player.x, g.player.y, `-${res.dmg}`, '#ff7a6b')
            if (g.char.hp <= 0) {
              g.char.hp = 0
              g.char.dead = true
              g.targetMonster = null
              g.casting = null
              g.sfx.push('death')
              for (const other of g.monsters) other.aggro = false
            }
          }
        }
      } else if (t.ranged && distP <= t.ranged) {
        // ranged monsters hold distance and fire hostile projectiles
        m.facing = g.player.x - m.x - (g.player.y - m.y) >= 0 ? 1 : -1
        m.atkCd -= dt
        if (m.atkCd <= 0) {
          m.atkCd = atkSpeed + 0.4 // shots trade speed for range
          g.projectiles.push({
            id: g.nextId.n++, kind: 'orb', color: ELEM_COLORS[t.element],
            x: m.x, y: m.y - 1, sx: m.x, sy: m.y - 1,
            targetId: m.id, speed: 6.5, power: m.atk, element: t.element,
            magic: false, pierceDef: 0, critBonus: 0, steal: false, dead: false,
            hostile: true,
          })
          g.sfx.push('cast')
        }
      } else if (distP < 14 && distP > atkRange * 0.7) {
        // chase, but ranged monsters keep their distance once in range
        m.facing = g.player.x - m.x - (g.player.y - m.y) >= 0 ? 1 : -1
        moveEntity(map, m, m.speed, dt)
        m.tx = g.player.x
        m.ty = g.player.y
      } else if (distP >= 14) {
        m.aggro = false
      }
    } else if (t.aggressive && distP < 9 && playerAlive && !nearNpc(map, m.x, m.y) && !(m.safeUntil && m.safeUntil > g.t)) {
      if (t.mvp && !m.aggro) g.sfx.push('boss')
      m.aggro = true
    } else {
      // roam around home
      if (g.t > m.roamAt) {
        m.roamAt = g.t + 3 + Math.random() * 4
        const spread = (m.zoneR ?? 12) * 2
        m.tx = m.homeX + (Math.random() - 0.5) * spread
        m.ty = m.homeY + (Math.random() - 0.5) * spread
      }
      if (Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.2) {
        m.facing = m.tx - m.x - (m.ty - m.y) >= 0 ? 1 : -1
      }
      moveEntity(map, m, t.speed * 0.75, dt)
    }
  }
  void map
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
