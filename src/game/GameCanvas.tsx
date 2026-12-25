import { useEffect, useRef } from 'react'
import { advance, castSkill, createGame, currentMap, respawnPlayer, setTarget, addFloat, type GameState } from './engine'
import { InputController } from './input'
import { getSkillsFor, GEAR_SKILLS } from './skills'

const ELEM_COLORS_LOCAL: Record<string, string> = {
  neutral: '#dfe9ee',
  fire: '#ff8a5c',
  ice: '#9fd8ff',
  wind: '#c9f0d8',
  holy: '#ffe08a',
  shadow: '#b08cff',
}

function rnd(seed: number): number {
  const x = Math.sin(seed * 91.7 + 47.3) * 43758.5453
  return x - Math.floor(x)
}
import { audio } from './audio'
import { getMap, T_TREE, T_ROCK, T_WALL, type GameMap } from './maps'
import { EQUIPMENT, ITEMS, RARITY_COLORS } from './items'
import { MONSTER_TYPES } from './monsters'
import { PETS } from './pets'
import { getTileTextures, TILE_W, TILE_H, worldToScreen, screenToWorld } from './iso'

// GameCanvas — mounts the board canvas, runs the fixed-timestep engine on
// rAF, and renders the isometric world: depth-sorted tiles, decorations,
// portals, monsters, the player, combat floats and the cast bar.
// older browsers (Safari <= 15) lack roundRect — polyfill it
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number | DOMPointInit | (number | DOMPointInit)[] = 4,
  ) {
    const rr = typeof r === 'number' ? r : 4
    this.moveTo(x + rr, y)
    this.arcTo(x + w, y, x + w, y + h, rr)
    this.arcTo(x + w, y + h, x, y + h, rr)
    this.arcTo(x, y + h, x, y, rr)
    this.arcTo(x, y, x + w, y, rr)
    this.closePath()
  }
}

export interface PetSpriteOpts {
  color: string
  fly: boolean
  walkT: number // leg-cycle phase (radians)
  time: number // seconds — tail wag / wing flap / hover bob
  facing: 1 | -1
}

// draw an actual little creature: quadruped body, legs with a walk cycle,
// wagging tail, ears and eyes — flyers get flapping wings and hover with
// their shadow far below. Used by the world render and the Kennel stage.
export function drawPetCreature(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  o: PetSpriteOpts,
): void {
  const dark = shadeHex(o.color, -0.45)
  const mid = shadeHex(o.color, -0.2)
  const light = shadeHex(o.color, 0.35)
  const face = o.facing >= 0 ? 1 : -1
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(face, 1)

  if (o.fly) {
    // --- flyer: hovers, wings flap, ground shadow far below
    const bob = Math.sin(o.time * 3.2) * 4
    const flap = Math.sin(o.time * 13)
    const hy = -30 + bob
    ctx.save()
    ctx.scale(face, 1) // undo mirror for the flat shadow
    ctx.globalAlpha = 0.2
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.ellipse(0, -4, 10, 3.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.restore()
    // wings behind the body (far side)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(-side * 3, hy - 6)
      ctx.rotate(flap * 0.7 * side)
      ctx.fillStyle = side < 0 ? mid : dark
      ctx.beginPath()
      ctx.ellipse(-side * 2, -10, 4.5, 13, side * 0.25, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    // body + tail feathers
    ctx.fillStyle = o.color
    ctx.beginPath()
    ctx.ellipse(0, hy, 11, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = mid
    ctx.beginPath()
    ctx.moveTo(-9, hy - 2)
    ctx.lineTo(-18, hy - 5 + flap * 2)
    ctx.lineTo(-17, hy + 2 + flap * 2)
    ctx.closePath()
    ctx.fill()
    // head + beak + eye
    ctx.fillStyle = light
    ctx.beginPath()
    ctx.arc(8, hy - 5, 5.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8a83c'
    ctx.beginPath()
    ctx.moveTo(13, hy - 5)
    ctx.lineTo(18, hy - 3.5)
    ctx.lineTo(13, hy - 2)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#1a1a24'
    ctx.beginPath()
    ctx.arc(9.5, hy - 6, 1.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    return
  }

  // --- quadruped: shadow, legs with walk cycle, body, tail, head
  ctx.globalAlpha = 0.25
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.ellipse(0, -4, 13, 4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
  const bob = Math.abs(Math.sin(o.walkT)) * 1.6
  // four little legs, alternating swing
  ctx.fillStyle = dark
  for (const [lx, phase] of [[-7, 0], [-3, Math.PI], [4, Math.PI], [8, 0]] as const) {
    ctx.save()
    ctx.translate(lx, -12)
    ctx.rotate(Math.sin(o.walkT + phase) * 0.45)
    ctx.beginPath()
    ctx.roundRect(-1.8, 0, 3.6, 11, 1.8)
    ctx.fill()
    ctx.restore()
  }
  // wagging tail
  ctx.strokeStyle = mid
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  const wag = Math.sin(o.time * 5) * 5
  ctx.moveTo(-11, -18 - bob)
  ctx.quadraticCurveTo(-18, -22 - bob, -19 + wag * 0.4, -27 - bob + wag * 0.6)
  ctx.stroke()
  // body with lighter chest
  ctx.fillStyle = o.color
  ctx.beginPath()
  ctx.ellipse(0, -16 - bob, 13.5, 8.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.ellipse(5, -13 - bob, 6.5, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
  // head with ears, muzzle, eye
  ctx.fillStyle = o.color
  ctx.beginPath()
  ctx.arc(11, -22 - bob, 6.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = dark
  for (const ex of [8, 13]) {
    ctx.beginPath()
    ctx.moveTo(ex - 2, -27 - bob)
    ctx.lineTo(ex, -33 - bob)
    ctx.lineTo(ex + 2.5, -27 - bob)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.ellipse(16, -20 - bob, 3.4, 2.6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1a1a24'
  ctx.beginPath()
  ctx.arc(12.5, -23.5 - bob, 1.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export default function GameCanvas({
  gameRef,
  classColor,
  char,
  onTravel,
  onTravelDone,
  onNpc,
}: {
  gameRef: React.MutableRefObject<GameState | null>
  classColor: string
  char: import('./character').Character
  onTravel: (mapName: string) => void
  onTravelDone: () => void
  onNpc: (kind: 'shop' | 'smith' | 'healer' | 'trainer' | 'board') => void
}) {
  const mountRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const mount = mountRef.current!
    const ctx = canvas.getContext('2d')!
    const g = createGame(char)
    gameRef.current = g
    const textures = getTileTextures()

    const input = new InputController()
    const disposeInput = input.attach(canvas)

    // keyboard movement — WASD / arrow keys, held to walk
    const keys = new Set<string>()
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'r' && gameRef.current?.char.dead) {
        respawnPlayer(gameRef.current)
        return
      }
      if (k === 'g') DEBUG_SPRITES = !DEBUG_SPRITES
      const num = parseInt(k, 10)
      if (num >= 1 && num <= 8) {
        const g = gameRef.current
        if (g) {
          const err = castSkill(g, num - 1)
          if (err) addFloat(g, g.player.x, g.player.y, err, '#ff7a6b')
        }
        return
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keys.add(k)
        e.preventDefault()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
    const onBlur = () => keys.clear()
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)

    const resize = () => {
      const w = mount.clientWidth
      const h = Math.round((w * 9) / 14)
      const dpr = window.devicePixelRatio || 1
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.height = `${h}px`
      input.logical = { x: w, y: h }
    }
    resize()
    window.addEventListener('resize', resize)

    // failsafe: if the browser stops firing rAF (throttling, hidden
    // preview panes, timer quirks), this interval keeps the engine alive
    const failsafe = setInterval(() => {
      const gg = gameRef.current
      if (!gg) return
      if (gg.tick === lastTickSeen) {
        advance(gg, 0.12)
        if (gg.sfx.length) {
          for (const name of gg.sfx) audio.play(name)
          gg.sfx.length = 0
        }
        render(ctx, gg, canvas, textures, camX, camY, classColor, input)
      }
      lastTickSeen = gg.tick
    }, 120)

    let camX = 0
    let camY = 0
    let announcedPortal = false


    // tap: NPC -> open panel; monster -> target; else walk
    const handlePoint = (p: { x: number; y: number }) => {
      for (const npc of currentMap(g).npcs) {
        const s = worldToScreen(npc.x, npc.y)
        if (Math.hypot(p.x - (s.x - camX), p.y - (s.y - camY - 14)) < 26) {
          onNpc(npc.kind)
          return
        }
      }
      let hit: number | null = null
      for (const m of g.monsters) {
        if (m.dead) continue
        const s = worldToScreen(m.x + 0.5, m.y + 0.5)
        const sx = s.x - camX
        const sy = s.y - camY - 10
        if (Math.hypot(p.x - sx, p.y - sy) < 30) {
          hit = m.id
          break
        }
      }
      if (hit != null) {
        g.targetMonster = hit
        g.target = null
        g.player.moving = false
      } else {
        g.targetMonster = null
        const world = screenToWorld(p.x + camX, p.y + camY)
        setTarget(g, world.x + 0.5, world.y + 0.5)
      }
    }
    input.onTap = handlePoint
    input.onDrag = handlePoint

    let raf: number
    let last = performance.now()
    let lastTickSeen = 0

    let loopError: string | null = null

    const frame = (now: number) => {
      try {
        tick(now)
      } catch (e) {
        // never let one bad frame kill the loop — show the error instead
        loopError = e instanceof Error ? `${e.message}` : String(e)
        console.error('[Midgard frame error]', e)
        const dpr = window.devicePixelRatio || 1
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.fillStyle = '#1a0808'
        ctx.fillRect(0, 0, canvas.clientWidth, 60)
        ctx.fillStyle = '#ff7a6b'
        ctx.font = 'bold 13px monospace'
        ctx.textAlign = 'left'
        ctx.fillText('⚠ frame error: ' + loopError, 12, 24)
        ctx.fillText('(screenshot this and report it)', 12, 44)
      }
      raf = requestAnimationFrame(frame)
    }

    const tick = (now: number) => {
      const raw = (now - last) / 1000
      last = now

      // joystick steers continuously in screen space → world space
      let steerX = 0
      let steerY = 0
      if (input.joystick.active && (input.joystick.dx !== 0 || input.joystick.dy !== 0)) {
        steerX = input.joystick.dx
        steerY = input.joystick.dy
        g.targetMonster = null
      }
      // keyboard steering (WASD / arrows → screen space)
      let kx = 0
      let ky = 0
      if (keys.has('w') || keys.has('arrowup')) ky -= 1
      if (keys.has('s') || keys.has('arrowdown')) ky += 1
      if (keys.has('a') || keys.has('arrowleft')) kx -= 1
      if (keys.has('d') || keys.has('arrowright')) kx += 1
      if (kx !== 0 || ky !== 0) {
        steerX = kx
        steerY = ky
        g.targetMonster = null
      }
      if (steerX !== 0 || steerY !== 0) {
        const wx = steerX / TILE_W + steerY / TILE_H
        const wy = steerY / TILE_H - steerX / TILE_W
        const len = Math.hypot(wx, wy) || 1
        setTarget(g, g.player.x + (wx / len) * 1.8, g.player.y + (wy / len) * 1.8)
      }

      advance(g, raw)
      if (g.sfx.length) {
        for (const name of g.sfx) audio.play(name)
        g.sfx.length = 0
      }

      // portal lifecycle → travel overlay in React
      if (g.portalTo && !announcedPortal) {
        announcedPortal = true
        onTravel(getMap(g.portalTo.to).name)
      } else if (!g.portalTo && announcedPortal) {
        announcedPortal = false
        onTravelDone()
      }

      // camera: centered on the player (no clamp — clamping pushed
      // corner spawns like the village plaza off-screen in iso space)
      const map = currentMap(g)
      const viewW = canvas.clientWidth
      const viewH = canvas.clientHeight
      const pScreen = worldToScreen(g.player.x, g.player.y)
      // round the CAMERA once: per-tile rounding makes adjacent tiles
      // jitter against each other while walking (seams/flicker)
      camX = Math.round(pScreen.x - viewW / 2)
      camY = Math.round(pScreen.y - viewH / 2)

      render(ctx, g, canvas, textures, camX, camY, classColor, input)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      clearInterval(failsafe)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      disposeInput()
      gameRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={mountRef} className="mc-canvas">
      <canvas ref={canvasRef} style={{ width: '100%', display: 'block', touchAction: 'none' }} />
    </div>
  )
}

let DEBUG_SPRITES = false // toggled with G - solid debug boxes instead of sprites

// ---------------------------------------------------------------- minimap

const MINI_PAD = 10

// one baked terrain image per map: 1px per tile, scaled up when drawn
const miniCache: Record<string, HTMLCanvasElement> = {}

function miniTileColor(map: GameMap, t: number): string {
  if (t === T_TREE) return '#2e5226'
  if (t === T_ROCK) return '#5a626c'
  switch (map.kindOfTile(t)) {
    case 'water': return '#4a7ec4'
    case 'stone': return '#9aa0aa'
    case 'path': return '#b09a6a'
    case 'ice': return '#bcd8e8'
    case 'wall': return '#3a4048'
    case 'ash': return '#4a3c34'
    default: return '#4d7a3e'
  }
}

function getMiniTerrain(map: GameMap): HTMLCanvasElement {
  let c = miniCache[map.id]
  if (!c) {
    c = document.createElement('canvas')
    c.width = map.w
    c.height = map.h
    const mc = c.getContext('2d')!
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        mc.fillStyle = miniTileColor(map, map.tiles[y * map.w + x])
        mc.fillRect(x, y, 1, 1)
      }
    }
    miniCache[map.id] = c
  }
  return c
}

function drawMinimap(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  map: GameMap,
  canvas: HTMLCanvasElement,
): void {
  const size = Math.min(150, Math.max(110, Math.round(canvas.clientWidth * 0.17)))
  const ox = canvas.clientWidth - size - MINI_PAD
  const oy = MINI_PAD + 6

  ctx.save()
  // frame
  ctx.fillStyle = 'rgba(10,14,22,0.78)'
  ctx.beginPath()
  ctx.roundRect(ox - 5, oy - 5, size + 10, size + 24, 8)
  ctx.fill()
  ctx.strokeStyle = 'rgba(232,200,119,0.45)'
  ctx.lineWidth = 1
  ctx.stroke()

  // terrain
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(getMiniTerrain(map), ox, oy, size, size)
  ctx.imageSmoothingEnabled = true

  const mx = (wx: number) => ox + (wx / map.w) * size
  const my = (wy: number) => oy + (wy / map.h) * size
  const dot = (wx: number, wy: number, r: number, color: string, ring = false) => {
    ctx.beginPath()
    ctx.arc(mx(wx), my(wy), r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    if (ring) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }

  // portals (violet) and NPCs (pale gold)
  for (const p of map.portals) dot(p.x, p.y, 3, '#c07adf')
  ctx.fillStyle = '#ffe08a'
  for (const n of map.npcs) {
    ctx.beginPath()
    ctx.arc(mx(n.x), my(n.y), 2, 0, Math.PI * 2)
    ctx.fill()
  }
  // monsters: hostile packs in red, world bosses as big pulsing dots
  for (const m of g.monsters) {
    if (m.dead) continue
    const t = MONSTER_TYPES[m.kind]
    if (t.boss) dot(m.x, m.y, 4 + Math.sin(g.t * 4) * 0.8, '#ff5c5c')
    else if (t.aggressive || t.mvp) dot(m.x, m.y, 1.8, '#e05c5c')
  }
  // hero
  dot(g.player.x, g.player.y, 4, '#ffd76b', true)

  // label
  ctx.font = 'bold 10px system-ui'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8ecf4'
  ctx.fillText(map.name, ox + size / 2, oy + size + 15)
  ctx.restore()
}

export function render(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  canvas: HTMLCanvasElement,
  textures: ReturnType<typeof getTileTextures>,
  camX: number,
  camY: number,
  classColor: string,
  input: InputController,
) {
  const map = currentMap(g)
  const dpr = window.devicePixelRatio || 1
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#22331f'
  ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight)

  // visible tile range: invert all four viewport corners and take the
  // bounding box (two corners is wrong in isometric space)
  const corners = [
    screenToWorld(camX, camY),
    screenToWorld(camX + canvas.clientWidth, camY),
    screenToWorld(camX, camY + canvas.clientHeight),
    screenToWorld(camX + canvas.clientWidth, camY + canvas.clientHeight),
  ]
  const minX = Math.min(...corners.map((c) => c.x))
  const maxX = Math.max(...corners.map((c) => c.x))
  const minY = Math.min(...corners.map((c) => c.y))
  const maxY = Math.max(...corners.map((c) => c.y))
  const t0x = Math.max(0, Math.floor(minX) - 1)
  const t0y = Math.max(0, Math.floor(minY) - 1)
  const t1x = Math.min(map.w - 1, Math.ceil(maxX) + 1)
  const t1y = Math.min(map.h - 1, Math.ceil(maxY) + 1)

  const time = g.t
  const animFrame = Math.floor(time * 2) % 3

  // 1) ground tiles; dungeon walls render in the depth-sorted pass so
  //    tall walls correctly hide what's behind them
  const wallEntities: { depth: number; draw: () => void }[] = []
  for (let ty = t0y; ty <= t1y; ty++) {
    for (let tx = t0x; tx <= t1x; tx++) {
      const t = map.tiles[ty * map.w + tx]
      const kind = map.kindOfTile(t)
      const variants = textures.get(kind) ?? textures.get('grass')!
      const variant = kind === 'water' ? (animFrame + tx + ty) % 3 : (tx * 7 + ty * 13) % 3
      const s = worldToScreen(tx + 0.5, ty + 0.5)
      if (t === T_WALL) {
        const wx = s.x - TILE_W / 2 - camX
        const wy = s.y - TILE_H / 2 - camY
        wallEntities.push({
          depth: tx + ty,
          draw: () => ctx.drawImage(variants[variant], wx, wy),
        })
        continue
      }
      ctx.drawImage(variants[variant], s.x - TILE_W / 2 - camX, s.y - TILE_H / 2 - camY)
    }
  }

  // 2) depth-sorted entities (walls first at equal depth)
  const entities: { depth: number; draw: () => void }[] = []
  for (const w of wallEntities) entities.push(w)

  for (const d of map.decor) {
    if (d.x < t0x - 1 || d.x > t1x + 1 || d.y < t0y - 1 || d.y > t1y + 1) continue
    entities.push({ depth: d.x + d.y, draw: () => drawDecor(ctx, d, camX, camY, time) })
  }

  for (const portal of map.portals) {
    entities.push({
      depth: portal.x + portal.y + 0.01,
      draw: () => drawPortal(ctx, portal.x, portal.y, portal.label, camX, camY, time),
    })
  }

  for (const npc of map.npcs) {
    entities.push({
      depth: npc.x + npc.y,
      draw: () => drawNpc(ctx, npc, camX, camY, time),
    })
  }

  for (const m of g.monsters) {
    if (m.dead) continue
    entities.push({
      depth: m.x + m.y,
      draw: () => {
        try {
          drawMonster(ctx, g, m, camX, camY, time)
          if (DEBUG_SPRITES) {
            drawDebugBox(ctx, m.x, m.y, 26, '#ff7a6b', `${MONSTER_TYPES[m.kind].name} Lv${m.lv} f=${m.facing}`, camX, camY)
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e)
          console.error('[sprite error]', m.kind, msg)
          drawDebugBox(ctx, m.x, m.y, 26, '#ff0000', `ERR: ${msg.slice(0, 44)}`, camX, camY)
        }
      },
    })
  }

  entities.push({
    depth: g.player.x + g.player.y + 0.02,
    draw: () => {
      try {
        drawPlayer(ctx, g, classColor, camX, camY)
        if (DEBUG_SPRITES) {
          drawDebugBox(ctx, g.player.x, g.player.y, 30, '#4e6ec4', `HERO f=${g.player.facing}`, camX, camY)
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        console.error('[sprite error] hero', msg)
        drawDebugBox(ctx, g.player.x, g.player.y, 30, '#ff0000', `ERR: ${msg.slice(0, 44)}`, camX, camY)
      }
    },
  })

  // ground loot: bobbing item pickups waiting for hero or pet
  for (const l of g.loot ?? []) {
    entities.push({
      depth: l.x + l.y - 0.01,
      draw: () => {
        const s = worldToScreen(l.x, l.y)
        const bob = Math.sin(time * 3 + l.id) * 3
        const x = s.x - camX
        const y = s.y - camY - 14 + bob
        ctx.save()
        ctx.globalAlpha = 0.9
        ctx.font = '18px system-ui'
        ctx.textAlign = 'center'
        ctx.fillText((ITEMS[l.itemId] ?? EQUIPMENT[l.itemId])?.icon ?? '📦', x, y)
        ctx.restore()
      },
    })
  }

  // the pet companion, trailing the hero at heel — a drawn creature, not
  // just an icon: body, legs, tail, and wings for the flyers
  if (g.pet) {
    const pd = PETS[g.pet.id]
    entities.push({
      depth: g.pet.x + g.pet.y,
      draw: () => {
        const s = worldToScreen(g.pet!.x, g.pet!.y)
        const x = s.x - camX
        const y = s.y - camY
        drawPetCreature(ctx, x, y, {
          color: pd?.color ?? '#c9d8f4',
          fly: !!pd?.fly,
          walkT: g.pet!.hop * Math.PI * 2,
          time,
          facing: g.pet!.facing,
        })
        ctx.save()
        ctx.font = '10px system-ui'
        ctx.textAlign = 'center'
        ctx.fillStyle = pd?.color ?? '#c9d8f4'
        ctx.fillText(pd?.name ?? '', x, y - (pd?.fly ? 52 : 36))
        ctx.restore()
      },
    })
  }

  entities.sort((a, b) => a.depth - b.depth)
  for (const e of entities) e.draw()

  // 2.4) ambient atmosphere: themed drifting particles + vignette
  const theme = map.id === 'jotunhold' ? 'snow' : map.id === 'catacombs' || map.id === 'heldepth' ? 'dust' : map.id === 'grove' ? 'leaves' : map.id === 'emberwaste' ? 'embers' : 'pollen'
  for (let i = 0; i < 18; i++) {
    const sp = 6 + (i % 5) * 4
    const span = canvas.clientHeight + 60
    if (theme === 'snow') {
      const sy = ((time * sp * 2 + i * 53) % (span + 40)) - 20
      const sx = (i * 97) % canvas.clientWidth + Math.sin(time + i * 2) * 22
      ctx.globalAlpha = 0.5 + (i % 3) * 0.15
      ctx.fillStyle = '#eef6ff'
      ctx.beginPath()
      ctx.arc(sx, sy, 1.4 + (i % 3) * 0.5, 0, Math.PI * 2)
      ctx.fill()
    } else if (theme === 'dust') {
      const sx = ((time * 4 + i * 61) % (canvas.clientWidth + 40)) - 20
      const sy = (i * 83) % canvas.clientHeight + Math.sin(time * 0.8 + i) * 14
      ctx.globalAlpha = 0.18 + (i % 3) * 0.06
      ctx.fillStyle = '#a8b4c4'
      ctx.beginPath()
      ctx.arc(sx, sy, 1.2, 0, Math.PI * 2)
      ctx.fill()
    } else if (theme === 'leaves') {
      const ly = ((time * 10 + i * 67) % (span + 40)) - 20
      const lx = (i * 89) % canvas.clientWidth + Math.sin(time * 1.4 + i * 3) * 30
      ctx.globalAlpha = 0.4
      ctx.fillStyle = '#7aa84e'
      ctx.save()
      ctx.translate(lx, ly)
      ctx.rotate(time * 2 + i)
      ctx.beginPath()
      ctx.ellipse(0, 0, 3.4, 1.8, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    } else if (theme === 'embers') {
      // rising sparks from the wastes
      const ey = canvas.clientHeight - ((time * 26 + i * 41) % (span + 40)) + 20
      const ex = (i * 79) % canvas.clientWidth + Math.sin(time * 2.2 + i * 1.7) * 16
      ctx.globalAlpha = 0.5 + Math.sin(time * 4 + i) * 0.2
      ctx.fillStyle = i % 3 ? '#e8642c' : '#ffd76b'
      ctx.beginPath()
      ctx.arc(ex, ey, 1.5, 0, Math.PI * 2)
      ctx.fill()
    } else {
      // pollen: slow rising motes
      const py = canvas.clientHeight - ((time * 5 + i * 47) % (span + 40)) + 20
      const px = (i * 71) % canvas.clientWidth + Math.sin(time * 1.1 + i * 2.2) * 24
      ctx.globalAlpha = 0.3 + Math.sin(time * 3 + i) * 0.15
      ctx.fillStyle = '#fff2c2'
      ctx.beginPath()
      ctx.arc(px, py, 1.3, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1

  // vignette for depth
  const vig = ctx.createRadialGradient(
    canvas.clientWidth / 2,
    canvas.clientHeight / 2,
    canvas.clientHeight * 0.45,
    canvas.clientWidth / 2,
    canvas.clientHeight / 2,
    canvas.clientWidth * 0.72,
  )
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(0,0,0,0.22)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight)

  // 2.5) projectiles: arrows orient to flight, orbs glow
  for (const pr of g.projectiles) {
    const target = g.monsters.find((m) => m.id === pr.targetId)
    const s = worldToScreen(pr.x, pr.y)
    const px = s.x - camX
    const py = s.y - camY - 12
    if (pr.kind === 'arrow') {
      // long fading trail from the bow — visible even at low fps
      const so = worldToScreen(pr.sx, pr.sy)
      const sox = so.x - camX
      const soy = so.y - camY - 12
      const grad = ctx.createLinearGradient(sox, soy, px, py)
      grad.addColorStop(0, 'rgba(255,232,180,0)')
      grad.addColorStop(0.75, 'rgba(255,232,180,0.35)')
      grad.addColorStop(1, 'rgba(255,240,210,0.85)')
      ctx.strokeStyle = grad
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(sox, soy)
      ctx.lineTo(px, py)
      ctx.stroke()
      let ang = 0
      if (target) ang = Math.atan2(target.y - pr.y, target.x - pr.x)
      const sang = Math.atan2(Math.sin(ang) * (TILE_H / TILE_W), Math.cos(ang))
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(sang)
      ctx.strokeStyle = '#f4ecdc'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(-9, 0)
      ctx.lineTo(7, 0)
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.moveTo(10, 0)
      ctx.lineTo(4, -3)
      ctx.lineTo(4, 3)
      ctx.closePath()
      ctx.fill()
      // fletching
      ctx.strokeStyle = '#e8a94a'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(-7, -2)
      ctx.lineTo(-4, 0)
      ctx.lineTo(-7, 2)
      ctx.stroke()
      ctx.restore()
    } else {
      const pulse = 1 + Math.sin(time * 12) * 0.15
      const glow = ctx.createRadialGradient(px, py, 1, px, py, 9 * pulse)
      glow.addColorStop(0, '#ffffff')
      glow.addColorStop(0.45, pr.color)
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(px, py, 9 * pulse, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 2.6) elemental blasts — each style has its own particle behavior
  for (const bl of g.blasts) {
    const age = (g.t - bl.t0) / bl.life
    if (age < 0 || age > 1) continue
    const s = worldToScreen(bl.x, bl.y)
    const bx = s.x - camX
    const by = s.y - camY
    const col = `#${bl.color.toString(16).padStart(6, '0')}`
    const style = bl.style ?? 'spark'

    if (style === 'fire') {
      // rising flames
      for (let i = 0; i < 7; i++) {
        const a = rnd(i * 3 + bl.id) * Math.PI * 2
        const fx = bx + Math.cos(a) * bl.r * 8 * (0.4 + age)
        const fy = by - age * 26 - i * 3
        ctx.globalAlpha = (1 - age) * (1 - i * 0.1)
        ctx.fillStyle = i % 2 === 0 ? '#ff8a5c' : '#ffd28a'
        ctx.beginPath()
        ctx.arc(fx, fy, (4 - i * 0.4) * (1 - age * 0.5), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 0.5 * (1 - age)
      ctx.fillStyle = '#ff6b4a'
      ctx.beginPath()
      ctx.arc(bx, by, bl.r * 14 * (0.5 + age * 0.6), 0, Math.PI * 2)
      ctx.fill()
    } else if (style === 'ice') {
      // shattering crystals
      ctx.save()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + bl.id
        const d = bl.r * 16 * age
        const sx = bx + Math.cos(a) * d
        const sy = by + Math.sin(a) * d * 0.6 - 8
        ctx.globalAlpha = 1 - age
        ctx.fillStyle = '#c9ecff'
        ctx.save()
        ctx.translate(sx, sy)
        ctx.rotate(a + age * 3)
        ctx.beginPath()
        ctx.moveTo(0, -6 * (1 - age))
        ctx.lineTo(3 * (1 - age), 0)
        ctx.lineTo(0, 6 * (1 - age))
        ctx.lineTo(-3 * (1 - age), 0)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
      ctx.globalAlpha = 0.4 * (1 - age)
      ctx.fillStyle = '#e6f7ff'
      ctx.beginPath()
      ctx.arc(bx, by, bl.r * 14 * (0.4 + age * 0.7), 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      ctx.globalAlpha = 1
    } else if (style === 'wind') {
      // swirling gusts
      for (let i = 0; i < 4; i++) {
        const a0 = (i / 4) * Math.PI * 2 + age * 6 + bl.id
        ctx.globalAlpha = (1 - age) * 0.7
        ctx.strokeStyle = '#c9f0d8'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(bx, by - 8, bl.r * 16 * (0.3 + age), a0, a0 + 1.4)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    } else if (style === 'holy') {
      // radiant rays + warm flash
      ctx.save()
      ctx.globalAlpha = (1 - age) * 0.85
      ctx.strokeStyle = '#ffe08a'
      ctx.lineWidth = 2.5
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + age * 1.5
        const r1 = bl.r * 6 * age
        const r2 = bl.r * (14 + age * 10)
        ctx.beginPath()
        ctx.moveTo(bx + Math.cos(a) * r1, by - 10 + Math.sin(a) * r1 * 0.6)
        ctx.lineTo(bx + Math.cos(a) * r2, by - 10 + Math.sin(a) * r2 * 0.6)
        ctx.stroke()
      }
      ctx.globalAlpha = (1 - age) * 0.5
      ctx.fillStyle = '#fff7d6'
      ctx.beginPath()
      ctx.arc(bx, by - 10, bl.r * 12 * (0.4 + age), 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      ctx.globalAlpha = 1
    } else if (style === 'shadow') {
      // purple smoke rising
      for (let i = 0; i < 6; i++) {
        const a = rnd(i * 5 + bl.id) * Math.PI * 2
        const fx = bx + Math.sin(a + age * 4) * bl.r * 12 * (0.3 + age)
        const fy = by - age * 30 - i * 4
        ctx.globalAlpha = (1 - age) * 0.6
        ctx.fillStyle = i % 2 === 0 ? '#b08cff' : '#5c3e8c'
        ctx.beginPath()
        ctx.arc(fx, fy, (5 - i * 0.5) * (0.6 + age), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    } else if (style === 'crit') {
      // golden starburst: 8 expanding rays + ring + flash
      ctx.save()
      ctx.globalAlpha = (1 - age) * 0.95
      ctx.strokeStyle = '#ffd76b'
      ctx.lineWidth = 3 * (1 - age) + 0.5
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + bl.id
        const r1 = 6 * age
        const r2 = bl.r * 16 * age
        ctx.beginPath()
        ctx.moveTo(bx + Math.cos(a) * r1, by - 10 + Math.sin(a) * r1 * 0.6)
        ctx.lineTo(bx + Math.cos(a) * r2, by - 10 + Math.sin(a) * r2 * 0.6)
        ctx.stroke()
      }
      ctx.globalAlpha = (1 - age) * 0.8
      ctx.strokeStyle = '#fff2c2'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(bx, by - 10, bl.r * 16 * age, bl.r * 10 * age, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.globalAlpha = (1 - age) * 0.4
      ctx.fillStyle = '#fff7d6'
      ctx.beginPath()
      ctx.arc(bx, by - 10, bl.r * 9 * (0.5 + age), 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      ctx.globalAlpha = 1
    } else if (style === 'heal') {
      // green sparkles rising in a column
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + age * 5
        const fx = bx + Math.cos(a) * bl.r * 10 * (0.4 + age * 0.4)
        const fy = by - age * 40 - i * 2 + Math.sin(age * 8 + i) * 3
        ctx.globalAlpha = (1 - age) * 0.9
        ctx.fillStyle = i % 2 === 0 ? '#8fdc6a' : '#e6ffd9'
        ctx.beginPath()
        ctx.arc(fx, fy, 2.2 * (1 - age * 0.6), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    } else if (style === 'buff') {
      // golden swirl + motes
      ctx.globalAlpha = (1 - age) * 0.9
      ctx.strokeStyle = '#ffd76b'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(bx, by - 10, bl.r * 16 * (0.5 + age), bl.r * 8 * (0.5 + age), 0, age * 8, age * 8 + 4.5)
      ctx.stroke()
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - age * 6
        ctx.fillStyle = '#fff2c2'
        ctx.beginPath()
        ctx.arc(bx + Math.cos(a) * 14 * (0.5 + age), by - 14 + Math.sin(a) * 7 * (0.5 + age), 2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    } else if (style === 'cleave') {
      // quick horizontal slash arc
      ctx.globalAlpha = (1 - age) * 0.85
      ctx.strokeStyle = '#eef6fa'
      ctx.lineWidth = 3.5 * (1 - age) + 1
      ctx.beginPath()
      ctx.arc(bx, by - 12, 18, -0.9 + age, 0.9 + age)
      ctx.stroke()
      ctx.globalAlpha = 1
    } else {
      // spark: bright core + radial sparks
      ctx.globalAlpha = (1 - age) * 0.9
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.arc(bx, by, bl.r * 8 * (0.4 + age * 0.7), 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = col
      ctx.lineWidth = 1.5
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + bl.id
        const d1 = bl.r * 8
        const d2 = d1 + bl.r * 10 * age
        ctx.beginPath()
        ctx.moveTo(bx + Math.cos(a) * d1, by + Math.sin(a) * d1 * 0.6)
        ctx.lineTo(bx + Math.cos(a) * d2, by + Math.sin(a) * d2 * 0.6)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
  }

  // 2.7) cast-gather: energy swirling into the hero while casting
  if (g.casting) {
    const skills = getSkillsFor(g.char)
    const skill = skills.find((sk) => sk.id === g.casting!.skillId)
    const col = skill ? ELEM_COLORS_LOCAL[skill.element] ?? '#b08cff' : '#b08cff'
    const s = worldToScreen(g.player.x, g.player.y)
    const px = s.x - camX
    const py = s.y - camY
    for (let i = 0; i < 6; i++) {
      const a = -time * 5 + (i / 6) * Math.PI * 2
      const d = 20 * (1 - (g.casting.endAt - g.t) / Math.max(0.01, g.casting.dur))
      const fx = px + Math.cos(a) * d
      const fy = py - 14 + Math.sin(a) * d * 0.5
      ctx.globalAlpha = 0.9
      ctx.fillStyle = col
      ctx.beginPath()
      ctx.arc(fx, fy, 2.4, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // 3) floating combat text
  for (const f of g.floats) {
    const age = (g.t - f.t0) / 1.1
    const s = worldToScreen(f.x + 0.5, f.y + 0.5)
    ctx.globalAlpha = Math.max(0, 1 - age)
    ctx.font = 'bold 13px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = f.color
    ctx.strokeStyle = 'rgba(10,14,22,0.8)'
    ctx.lineWidth = 3
    const fx = s.x - camX
    const fy = s.y - camY - 28 - age * 26
    ctx.strokeText(f.text, fx, fy)
    ctx.fillText(f.text, fx, fy)
    ctx.globalAlpha = 1
  }

  // 4) cast bar
  if (g.casting) {
    const prog = Math.max(0, Math.min(1, 1 - (g.casting.endAt - g.t) / g.casting.dur))
    const s = worldToScreen(g.player.x, g.player.y)
    const x = s.x - camX
    const y = s.y - camY - 44
    ctx.fillStyle = 'rgba(10,14,22,0.8)'
    ctx.fillRect(x - 30, y, 60, 8)
    ctx.fillStyle = '#a8c8ff'
    ctx.fillRect(x - 28, y + 2, 56 * prog, 4)
    ctx.strokeStyle = '#2a3550'
    ctx.strokeRect(x - 30, y, 60, 8)
  }

  // 4.4) death banner — drawn on canvas so stale state can never hide it
  if (g.char.dead) {
    ctx.fillStyle = 'rgba(30, 6, 10, 0.75)'
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ff7a6b'
    ctx.font = 'bold 30px system-ui'
    ctx.fillText('☠ YOU HAVE FALLEN', canvas.clientWidth / 2, canvas.clientHeight / 2 - 30)
    ctx.fillStyle = '#c9d8f4'
    ctx.font = '15px system-ui'
    ctx.fillText('Press  R  to return to the fountain (small EXP loss)', canvas.clientWidth / 2, canvas.clientHeight / 2 + 6)
    ctx.fillStyle = '#8a97b8'
    ctx.font = '12px system-ui'
    ctx.fillText('…or tap the fountain button below the game', canvas.clientWidth / 2, canvas.clientHeight / 2 + 30)
  }

  // 4.5) engine diagnostic readout (top-left, temporary) — press G for boxes
  const m0 = g.monsters.find((x) => !x.dead)
  const mScreen = m0 ? worldToScreen(m0.x, m0.y) : null
  ctx.font = 'bold 13px monospace'
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(168,200,255,1)'
  ctx.strokeStyle = 'rgba(5,10,18,0.9)'
  ctx.lineWidth = 4
  const diag = `t=${g.t.toFixed(1)} tick=${g.tick} hero=(${g.player.x.toFixed(0)},${g.player.y.toFixed(0)}) f=${g.player.facing} cam=(${camX.toFixed(0)},${camY.toFixed(0)}) mon=${m0 ? `${mScreen!.x.toFixed(0)},${mScreen!.y.toFixed(0)} f=${m0.facing}` : 'none'} G=debug`
  ctx.strokeText(diag, 10, canvas.clientHeight - 14)
  ctx.fillText(diag, 10, canvas.clientHeight - 14)

  ctx.font = 'bold 14px monospace'
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(168,200,255,1)'
  ctx.strokeStyle = 'rgba(5,10,18,0.9)'
  ctx.lineWidth = 4

  // click ping marker: ring where the last click landed (fades over 1s)
  if (input.lastClick && performance.now() - input.lastClick.t < 1000) {
    const age = (performance.now() - input.lastClick.t) / 1000
    ctx.strokeStyle = `rgba(255,215,107,${1 - age})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(input.lastClick.x, input.lastClick.y, 6 + age * 18, 0, Math.PI * 2)
    ctx.stroke()
  }

  // 5) level-up / info toast
  if (g.toast) {
    ctx.font = 'bold 16px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffd76b'
    ctx.strokeStyle = 'rgba(10,14,22,0.9)'
    ctx.lineWidth = 4
    ctx.strokeText(g.toast.text, canvas.clientWidth / 2, 34)
    ctx.fillText(g.toast.text, canvas.clientWidth / 2, 34)
  }

  // 5b) area title — big banner on map entry, fades in and out
  if (g.areaTitle) {
    const age = g.t - g.areaTitle.t0
    if (age < 4) {
      const alpha = age < 0.4 ? age / 0.4 : age > 3.2 ? Math.max(0, (4 - age) / 0.8) : 1
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.font = 'bold 26px system-ui'
      ctx.textAlign = 'center'
      ctx.strokeStyle = 'rgba(10,14,22,0.85)'
      ctx.lineWidth = 5
      const tx = canvas.clientWidth / 2
      const ty = 88
      ctx.strokeText(g.areaTitle.text, tx, ty)
      ctx.fillStyle = '#f4e8c8'
      ctx.fillText(g.areaTitle.text, tx, ty)
      // decorative rules under the name
      const w = ctx.measureText(g.areaTitle.text).width
      ctx.strokeStyle = 'rgba(232,200,119,0.7)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(tx - w / 2 - 34, ty + 10)
      ctx.lineTo(tx + w / 2 + 34, ty + 10)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(tx, ty + 10, 2.4, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(232,200,119,0.9)'
      ctx.fill()
      ctx.restore()
    }
  }

  // 5c) minimap — terrain, hero, portals, NPCs and threats
  drawMinimap(ctx, g, map, canvas)

  // 6) joystick indicator in CSS pixel space
  if (input.joystick.active) {
    const j = input.joystick
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(j.baseX, j.baseY, 48, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.beginPath()
    ctx.arc(j.x, j.y, 18, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawDecor(
  ctx: CanvasRenderingContext2D,
  d: { x: number; y: number; kind: string; seed: number },
  camX: number,
  camY: number,
  time: number,
) {
  const s = worldToScreen(d.x + 0.5, d.y + 0.5)
  const x = s.x - camX
  const y = s.y - camY
  const r = (n: number) => {
    const v = Math.sin((d.seed + n) * 127.1) * 43758.5453
    return v - Math.floor(v)
  }

  // directional shadow (sun from upper-left)
  ctx.fillStyle = 'rgba(0,0,0,0.25)'
  ctx.beginPath()
  ctx.ellipse(x + 5, y + 2.5, 15, 5.5, 0, 0, Math.PI * 2)
  ctx.fill()

  if (d.kind === 'brazier') {
    // standing brazier with a flickering flame + light glow
    ctx.fillStyle = '#3a424c'
    ctx.beginPath()
    ctx.roundRect(x - 2.4, y - 10, 4.8, 10, 1.5)
    ctx.fill()
    ctx.fillStyle = '#4a5460'
    ctx.beginPath()
    ctx.ellipse(x, y - 10, 6.5, 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
    const flick = Math.sin(time * 11 + d.seed) * 0.3 + Math.sin(time * 17 + d.seed * 2) * 0.2
    paintAura(ctx, x, y - 16, 26 + flick * 8, '#ff9a4a', 0.3 + flick * 0.15)
    for (let i = 0; i < 4; i++) {
      const fAge = ((time * 2.4 + i * 0.25 + d.seed) % 1)
      const fx = x + Math.sin(time * 9 + i * 2.4) * 3 * fAge
      const fy = y - 12 - fAge * 14
      ctx.globalAlpha = (1 - fAge) * 0.9
      ctx.fillStyle = i % 2 === 0 ? '#ff9a4a' : '#ffd76b'
      ctx.beginPath()
      ctx.arc(fx, fy, (3.2 - i * 0.5) * (1 - fAge * 0.5), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    return
  }
  if (d.kind === 'bones') {
    // bone pile: skull + crossed bones
    ctx.fillStyle = '#dfe4d4'
    ctx.beginPath()
    ctx.arc(x, y - 3, 4.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1d2126'
    ctx.beginPath()
    ctx.arc(x - 1.6, y - 4, 1, 0, Math.PI * 2)
    ctx.arc(x + 1.6, y - 4, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#c9cec0'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 9, y - 1)
    ctx.lineTo(x + 2, y + 2)
    ctx.moveTo(x + 9, y - 1)
    ctx.lineTo(x - 2, y + 2)
    ctx.stroke()
    // small bone ends
    ctx.fillStyle = '#c9cec0'
    for (const [bx, by] of [[-9, -2], [2, 1], [9, -2], [-2, 1]]) {
      ctx.beginPath()
      ctx.arc(bx + x, by + y - 1, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
    return
  }
  if (d.kind === 'crystal') {
    // glowing ice crystal cluster
    const h = 14 + (d.seed % 5) * 3
    const glow = 0.3 + Math.sin(time * 2.4 + d.seed) * 0.12
    paintAura(ctx, x, y - h * 0.5, h * 1.6, '#9fd8ff', glow)
    for (let i = 0; i < 3; i++) {
      const cx = x + (i - 1) * 5
      const ch = h * (i === 1 ? 1 : 0.6)
      ctx.fillStyle = i === 1 ? '#c9ecff' : '#9fd8ff'
      ctx.beginPath()
      ctx.moveTo(cx, y - ch)
      ctx.lineTo(cx + 4, y - 2)
      ctx.lineTo(cx, y + 2)
      ctx.lineTo(cx - 4, y - 2)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.6)'
      ctx.beginPath()
      ctx.moveTo(cx, y - ch)
      ctx.lineTo(cx + 4, y - 2)
      ctx.lineTo(cx, y - 2)
      ctx.closePath()
      ctx.fill()
    }
    return
  }
  if (d.kind === 'rubble') {
    // rubble lump cluster
    for (let i = 0; i < 3; i++) {
      const rx = x + (i - 1) * 5 + (r(1) - 0.5) * 4
      const ry = y + (i % 2) * 3 - 2
      const rs = 3.4 - i * 0.6
      ctx.fillStyle = i === 0 ? '#565c66' : '#6b7883'
      ctx.beginPath()
      ctx.arc(rx, ry, rs, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.beginPath()
      ctx.arc(rx - 1, ry - rs * 0.4, rs * 0.5, 0, Math.PI * 2)
      ctx.fill()
    }
    return
  }
  if (d.kind === 'tree') {
    const h = 26 + r(1) * 14
    // trunk shading
    const trunkGrad = ctx.createLinearGradient(x - 3, 0, x + 3, 0)
    trunkGrad.addColorStop(0, '#8a6238')
    trunkGrad.addColorStop(0.5, '#6e4a2a')
    trunkGrad.addColorStop(1, '#4e3424')
    ctx.fillStyle = trunkGrad
    ctx.fillRect(x - 3, y - h * 0.5, 6, h * 0.5)
    const sway = Math.sin(time * 1.2 + d.seed) * 2
    // painterly canopy: two radial-gradient layers
    const c1 = ctx.createRadialGradient(x + sway - 4, y - h * 0.75, 2, x + sway, y - h * 0.62, 17 + r(2) * 4)
    c1.addColorStop(0, '#7bcf6a')
    c1.addColorStop(0.65, '#3e7a34')
    c1.addColorStop(1, '#2a5724')
    ctx.fillStyle = c1
    ctx.beginPath()
    ctx.arc(x + sway, y - h * 0.62, 16 + r(2) * 4, 0, Math.PI * 2)
    ctx.fill()
    const c2 = ctx.createRadialGradient(x + sway * 1.2 - 3, y - h * 0.95, 1, x + sway * 1.2, y - h * 0.85, 12 + r(3) * 3)
    c2.addColorStop(0, '#9ae08a')
    c2.addColorStop(1, '#3e7a34')
    ctx.fillStyle = c2
    ctx.beginPath()
    ctx.arc(x + sway * 1.2, y - h * 0.85, 11 + r(3) * 3, 0, Math.PI * 2)
    ctx.fill()
    // dappled light dots on the canopy
    ctx.fillStyle = 'rgba(220,255,180,0.35)'
    for (let k = 0; k < 3; k++) {
      ctx.beginPath()
      ctx.arc(x + sway + (r(k + 5) - 0.5) * 16, y - h * (0.6 + r(k + 8) * 0.3), 1.6, 0, Math.PI * 2)
      ctx.fill()
    }
  } else {
    const size = 7 + r(1) * 7
    const rockGrad = ctx.createLinearGradient(x - size, y - size, x + size * 0.8, y + size)
    rockGrad.addColorStop(0, '#b0b6c0')
    rockGrad.addColorStop(0.55, '#8a8f98')
    rockGrad.addColorStop(1, '#565c66'
    )
    ctx.fillStyle = rockGrad
    ctx.beginPath()
    ctx.moveTo(x - size, y)
    ctx.lineTo(x - size * 0.5, y - size)
    ctx.lineTo(x + size * 0.6, y - size * 0.9)
    ctx.lineTo(x + size, y)
    ctx.lineTo(x + size * 0.4, y + size * 0.4)
    ctx.lineTo(x - size * 0.5, y + size * 0.35)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.2)'
    ctx.beginPath()
    ctx.moveTo(x - size * 0.5, y - size)
    ctx.lineTo(x + size * 0.6, y - size * 0.9)
    ctx.lineTo(x + size * 0.1, y - size * 0.2)
    ctx.closePath()
    ctx.fill()
  }
}

// elemental eye-glow color per monster element
const EYE_GLOW: Record<string, string> = {
  fire: '#ff9a4a',
  ice: '#9fd8ff',
  wind: '#a8e0d8',
  holy: '#ffe08a',
  shadow: '#b48ce0',
  neutral: '#ffb84a',
}

// a menacing glowing eye: elemental halo, amber sclera, slit pupil
function fierceEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  glow: string,
): void {
  paintAura(ctx, x, y, r * 2.8, glow, 0.55)
  ctx.fillStyle = '#ffe9a8'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1a1a24'
  ctx.beginPath()
  ctx.ellipse(x, y, r * 0.42, r * 0.9, 0, 0, Math.PI * 2)
  ctx.fill()
}

// angry brow slash: slants down toward the facing direction
function angryBrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  dir: number,
  color: string,
): void {
  ctx.strokeStyle = color
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - (len / 2) * dir, y - 2.6)
  ctx.lineTo(x + (len / 2) * dir, y + 1.4)
  ctx.stroke()
}

// global sprite scale — characters render larger than their hitboxes
const CHAR_SCALE = 1.35

export function drawMonster(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  m: import('./monsters').Monster,
  camX: number,
  camY: number,
  time: number,
) {
  const t = MONSTER_TYPES[m.kind]
  const s = worldToScreen(m.x, m.y)
  const x = s.x - camX
  const y = s.y - camY
  const walkT = time * 9 + m.id * 1.7
  const legA = Math.sin(walkT) * 0.5 // walking swing
  const bob = Math.sin(time * 4 + m.id) * 1.5
  const mvp = t.mvp
  const boss = !!t.boss
  const scale = (boss ? 1.35 : mvp ? 1.55 : 1) * (m.radius / 0.55) * CHAR_SCALE

  const flash = time - m.hitAt < 0.15
  const body = flash ? '#ffffff' : t.color
  const dark = shadeHex(body, -0.3)
  const light = shadeHex(body, 0.25)

  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(x, y, 15 * scale, 6 * scale, 0, 0, Math.PI * 2)
  ctx.fill()

  // aggressive monsters carry a faint elemental menace aura
  if (t.aggressive) {
    paintAura(ctx, x, y - 10 * scale, 26 * scale, EYE_GLOW[t.element], 0.09 + Math.sin(time * 2.5 + m.id) * 0.04)
  }

  // world boss: pulsing blood-red aura ring
  if (boss) {
    paintAura(ctx, x, y - 10 * scale, 34 * scale, '#ff5c5c', 0.22 + Math.sin(time * 3) * 0.08)
    ctx.strokeStyle = `rgba(255,92,92,${0.5 + Math.sin(time * 3) * 0.25})`
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(x, y, 22 * scale, 9 * scale, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (boss) {
    ctx.font = 'bold 15px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ff7a6b'
    ctx.fillText('☠ ' + t.name, x, y - (t.shape === 'giant' ? 92 : 62) * scale)
  } else if (mvp) {
    ctx.font = 'bold 14px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffd76b'
    ctx.fillText('👑 ' + t.name, x, y - 60 * scale)
  }

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)

  // attack lunge toward the hero right after striking
  if (m.aggro && m.atkCd > 1.1) {
    const lungeT = 1.4 - m.atkCd
    const ldir = (g.player.x - m.x) * (m.facing || 1) >= 0 ? 1 : -1
    ctx.translate(ldir * lungeT * 6, 0)
  }

  // face the travel/aggro direction — monsters used to render right-facing
  // only because the facing flag was never applied to the render
  ctx.scale(m.facing || 1, 1)

  const leg = (lx: number, lz: number, w: number, h: number) => {
    ctx.save()
    ctx.translate(lx, lz)
    ctx.rotate(Math.sin(walkT + lx) * 0.4)
    ctx.fillStyle = dark
    ctx.beginPath()
    ctx.roundRect(-w / 2, 0, w, h, w / 2)
    ctx.fill()
    ctx.restore()
  }

  switch (t.shape) {
    case 'slug': {
      // body + underside foot
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.ellipse(0, -6, 15, 9.5, 0, 0, Math.PI * 2)
      ctx.fill()
      paintBody(ctx, 0, -8, 13.5, 8, body)
      // painterly spots
      ctx.fillStyle = 'rgba(255,255,255,0.25)'
      ctx.beginPath()
      ctx.arc(-5, -11, 2.2, 0, Math.PI * 2)
      ctx.arc(4, -7, 1.6, 0, Math.PI * 2)
      ctx.fill()
      // back bumps
      ctx.fillStyle = light
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(-6 + i * 6, -14 + i, 3.4 - i * 0.5, 0, Math.PI * 2)
        ctx.fill()
      }
      // antennae with glowing tips
      ctx.strokeStyle = dark
      ctx.lineWidth = 2
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(side * 5, -14)
        ctx.quadraticCurveTo(side * 8, -20, side * 10, -24 + Math.sin(time * 4 + side) * 2)
        ctx.stroke()
        ctx.fillStyle = '#ffe08a'
        ctx.beginPath()
        ctx.arc(side * 10, -24 + Math.sin(time * 4 + side) * 2, 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
      // fierce glowing eyes + angry brows + slavering fangs
      const slugGlow = EYE_GLOW[t.element]
      fierceEye(ctx, 6, -10, 1.6, slugGlow)
      fierceEye(ctx, 11, -9.4, 1.4, slugGlow)
      angryBrow(ctx, 6, -12.5, 5, 1, dark)
      angryBrow(ctx, 11, -12, 4.5, 1, dark)
      ctx.fillStyle = '#f4efe2'
      for (const [fx, fy] of [[6.5, -8], [9.5, -7.6], [12, -7.2]] as const) {
        ctx.beginPath()
        ctx.moveTo(fx, fy)
        ctx.lineTo(fx + 0.8, fy + 2.4)
        ctx.lineTo(fx + 1.6, fy)
        ctx.closePath()
        ctx.fill()
      }
      // species flourishes
      if (m.kind === 'gloomcap') {
        // mushroom cap with rim light
        const capG = ctx.createLinearGradient(0, -27, 0, -14)
        capG.addColorStop(0, '#8a72b8')
        capG.addColorStop(1, '#4c3a70')
        ctx.fillStyle = capG
        ctx.beginPath()
        ctx.ellipse(0, -20, 13, 7, 0, Math.PI, 0)
        ctx.fill()
        ctx.strokeStyle = 'rgba(192,224,255,0.6)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.ellipse(0, -20, 13, 7, 0, Math.PI, 0)
        ctx.stroke()
        ctx.fillStyle = 'rgba(255,255,255,0.5)'
        ctx.beginPath()
        ctx.arc(-4, -23, 1.6, 0, Math.PI * 2)
        ctx.arc(5, -22, 1.2, 0, Math.PI * 2)
        ctx.fill()
      } else if (m.kind === 'gravebloom') {
        // petal crown with center glow
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + time * 0.5
          ctx.fillStyle = i % 2 ? '#8c3e5c' : '#a84e74'
          ctx.beginPath()
          ctx.ellipse(Math.cos(a) * 6, -16 + Math.sin(a) * 3, 4, 2, a, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = 'rgba(255,215,107,0.85)'
        ctx.beginPath()
        ctx.arc(0, -16, 1.6, 0, Math.PI * 2)
        ctx.fill()
      } else if (m.kind === 'venomthorn' || m.kind === 'nidthogg') {
        // venomous thorns bristling along the back
        ctx.fillStyle = '#3e5c2a'
        for (let i = 0; i < 5; i++) {
          const tx = -9 + i * 4.5
          ctx.beginPath()
          ctx.moveTo(tx - 1.8, -14)
          ctx.lineTo(tx, -23 - Math.sin(i * 2.2) * 2)
          ctx.lineTo(tx + 1.8, -14)
          ctx.closePath()
          ctx.fill()
        }
        ctx.fillStyle = '#8fce5a'
        for (let i = 0; i < 5; i++) {
          const tx = -9 + i * 4.5
          ctx.beginPath()
          ctx.arc(tx, -21 - Math.sin(i * 2.2) * 2, 1.2, 0, Math.PI * 2)
          ctx.fill()
        }
      } else {
        // mossling: leaf sprout on the back
        ctx.fillStyle = '#5a9e3e'
        ctx.beginPath()
        ctx.ellipse(-3, -19, 4.5, 2.2, -0.6, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'wolf': {
      const ice = m.kind === 'rimefang'
      const elder = m.kind === 'fenrir-elder'
      const breaker = m.kind === 'fenrisbreaker'
      const maned = ice || elder || breaker

      // -- tail: tapered, wagging
      const wag = Math.sin(time * 6 + m.id) * 4
      ctx.strokeStyle = dark
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-13, -16)
      ctx.quadraticCurveTo(-20, -20 + wag * 0.4, -26, -13 + wag)
      ctx.stroke()
      ctx.strokeStyle = light
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(-13, -16)
      ctx.quadraticCurveTo(-20, -20 + wag * 0.4, -25, -13 + wag)
      ctx.stroke()

      // -- legs: two-segment with haunches and paws, alternating stride
      const drawLeg = (hipX: number, hipY: number, thighW: number, len: number, phase: number, haunch: boolean) => {
        const swing = Math.sin(walkT + phase) * 0.45
        if (haunch) {
          ctx.fillStyle = dark
          ctx.beginPath()
          ctx.ellipse(hipX, hipY, 5.2, 4.2, swing * 0.3, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.save()
        ctx.translate(hipX, hipY)
        ctx.rotate(swing)
        ctx.fillStyle = body
        ctx.beginPath()
        ctx.roundRect(-thighW / 2, 0, thighW, len * 0.62, thighW / 2)
        ctx.fill()
        ctx.translate(0, len * 0.62)
        ctx.rotate(-swing * 0.7)
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.roundRect(-thighW / 2.6, 0, thighW / 1.3, len * 0.45, thighW / 3)
        ctx.fill()
        ctx.fillStyle = '#1d2126'
        ctx.beginPath()
        ctx.ellipse(0, len * 0.45, thighW / 2.1, thighW / 3, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      // far pair first (dimmed for depth)
      ctx.globalAlpha = 0.72
      drawLeg(-10, -8, 4.6, 12, 0, false)
      drawLeg(9, -8, 4.6, 12, Math.PI, false)
      ctx.globalAlpha = 1
      drawLeg(-7, -7, 5, 13, Math.PI, true) // rear haunch
      drawLeg(10, -6, 5, 12, 0, false)

      // -- body: painterly + belly fur
      paintBody(ctx, 0, -14, 16, 9.5, body)
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.ellipse(1, -8.5, 10, 4.2, 0, 0, Math.PI * 2)
      ctx.fill()
      // back fur strokes
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'
      ctx.lineWidth = 1
      for (let i = 0; i < 5; i++) {
        ctx.beginPath()
        ctx.moveTo(-11 + i * 5, -21)
        ctx.lineTo(-9 + i * 5, -24.5)
        ctx.stroke()
      }

      // -- head: skull, brow, muzzle, snarl
      const headX = 15
      const headY = -24
      paintBody(ctx, headX, headY, 8.4, 7.4, body)
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.roundRect(headX + 4, headY + 0.5, 9, 5, 2)
      ctx.fill()
      ctx.fillStyle = '#1d2126'
      ctx.beginPath()
      ctx.arc(headX + 12.4, headY + 2.4, 1.5, 0, Math.PI * 2)
      ctx.fill()
      // bared fangs under the muzzle
      ctx.fillStyle = '#f4efe2'
      for (const [fx, fy] of [[headX + 5, headY + 3.5], [headX + 8, headY + 4], [headX + 11, headY + 4]] as const) {
        ctx.beginPath()
        ctx.moveTo(fx, fy)
        ctx.lineTo(fx + 1, fy + 3)
        ctx.lineTo(fx + 2, fy)
        ctx.closePath()
        ctx.fill()
      }
      // ears with inner fur
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.moveTo(headX - 4, headY - 5)
      ctx.lineTo(headX - 2, headY - 12)
      ctx.lineTo(headX + 2, headY - 6)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#3a2a3c'
      ctx.beginPath()
      ctx.moveTo(headX - 2.6, headY - 6)
      ctx.lineTo(headX - 1.6, headY - 9.5)
      ctx.lineTo(headX + 0.4, headY - 6)
      ctx.closePath()
      ctx.fill()
      // fierce elemental eye + angry brow ridge
      fierceEye(ctx, headX + 2.5, headY - 1.5, 2, EYE_GLOW[t.element])
      ctx.strokeStyle = dark
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(headX - 1, headY - 4)
      ctx.lineTo(headX + 4.4, headY - 3)
      ctx.stroke()
      // jaw + fangs when aggro
      if (m.aggro) {
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.moveTo(headX + 4, headY + 5)
        ctx.quadraticCurveTo(headX + 9, headY + 9, headX + 13, headY + 5.5)
        ctx.quadraticCurveTo(headX + 8, headY + 6.5, headX + 4, headY + 5)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#f4ecdc'
        ctx.beginPath()
        ctx.moveTo(headX + 6, headY + 5)
        ctx.lineTo(headX + 7.4, headY + 8)
        ctx.lineTo(headX + 8.4, headY + 5)
        ctx.closePath()
        ctx.moveTo(headX + 10, headY + 5.5)
        ctx.lineTo(headX + 11.4, headY + 8.2)
        ctx.lineTo(headX + 12.2, headY + 5)
        ctx.closePath()
        ctx.fill()
      }

      // -- element flourishes
      if (maned) {
        ctx.fillStyle = ice ? '#c9ecff' : dark
        for (let i = 0; i < 4; i++) {
          const spike = -10 + i * 6
          if (ice) paintAura(ctx, spike + 3, -24, 7, '#9fd8ff', 0.4)
          ctx.beginPath()
          ctx.moveTo(spike, -20)
          ctx.lineTo(spike + 3, -27)
          ctx.lineTo(spike + 6, -20)
          ctx.closePath()
          ctx.fill()
        }
        if (elder) {
          // battle scar over the eye
          ctx.strokeStyle = '#e8a06a'
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(headX - 2, headY - 6)
          ctx.lineTo(headX + 5, headY - 7)
          ctx.stroke()
        }
        if (ice && m.aggro) {
          // frost breath puffs
          for (let i = 0; i < 3; i++) {
            const bx = headX + 16 + i * 6 + Math.sin(time * 4 + i) * 2
            ctx.globalAlpha = 0.5 - i * 0.13
            ctx.fillStyle = '#c9ecff'
            ctx.beginPath()
            ctx.arc(bx, headY + 1, 2.5 + i, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.globalAlpha = 1
        }
      }
      // the broken fetter Gleipnir, still clasped on the foreleg
      if (elder || breaker) {
        ctx.strokeStyle = '#9aa0ac'
        ctx.lineWidth = 2
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.arc(10, -3 - i * 3.2, 2, 0, Math.PI * 2)
          ctx.stroke()
        }
        // snapped end swinging free
        const sw = Math.sin(time * 3 + m.id) * 2
        ctx.beginPath()
        ctx.moveTo(10, -10)
        ctx.quadraticCurveTo(13, -8 + sw, 12, -4 + sw)
        ctx.stroke()
      }
      break
    }
    case 'orb': {
      if (m.kind === 'glimmermoth') {
        // moth: flapping patterned wings + slim body
        const flap = Math.sin(time * 9 + m.id) * 0.5
        const hover = Math.sin(time * 2.4 + m.id) * 3
        for (const side of [-1, 1]) {
          ctx.save()
          ctx.translate(side * 4, -16 + hover)
          ctx.rotate(side * (0.35 + flap * side * 0.3))
          ctx.fillStyle = '#ffe8a8'
          ctx.beginPath()
          ctx.ellipse(side * 9, 0, 10, 5.5, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#d9b86a'
          ctx.beginPath()
          ctx.ellipse(side * 13, 2, 5, 3, 0.3, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.ellipse(0, -16 + hover, 3.4, 9, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffe8a8'
        ctx.beginPath()
        ctx.arc(0, -24 + hover, 2.6, 0, Math.PI * 2)
        ctx.fill()
        // antennae
        ctx.strokeStyle = dark
        ctx.lineWidth = 1
        for (const side of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(side, -26 + hover)
          ctx.lineTo(side * 4, -32 + hover)
          ctx.stroke()
        }
      } else if (m.kind === 'ravenscar' || m.kind === 'storm-hawk' || m.kind === 'vidofnir') {
        // a real bird of prey — glossy plumage, beak, fanned tail,
        // wings that actually flap (ravenscar / storm-hawk / vidofnir)
        const hover = Math.sin(time * 3 + m.id) * 2.5
        const flap = Math.sin(time * 11 + m.id) * 0.55
        // fanned tail feathers
        ctx.strokeStyle = '#1d2126'
        ctx.lineWidth = 3
        ctx.lineCap = 'round'
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath()
          ctx.moveTo(-8, -17 + hover)
          ctx.quadraticCurveTo(-15, -15 + hover + i * 2.5, -21, -13 + hover + i * 4)
          ctx.stroke()
        }
        // far wing, dimmed for depth
        ctx.globalAlpha = 0.7
        drawRavenWing(ctx, hover, flap)
        ctx.globalAlpha = 1
        // body + head
        paintBody(ctx, 0, -18 + hover, 10.5, 7, body)
        paintBody(ctx, 9, -24 + hover, 5.4, 4.6, body)
        // near wing over the body
        drawRavenWing(ctx, hover, flap)
        // beak
        ctx.fillStyle = '#3a3f4c'
        ctx.beginPath()
        ctx.moveTo(13.5, -24.5 + hover)
        ctx.lineTo(21, -22.5 + hover)
        ctx.lineTo(13.5, -21.5 + hover)
        ctx.closePath()
        ctx.fill()
        // fierce raptor eye — elemental glow, slit pupil, angry brow
        const raptorGlow = EYE_GLOW[t.element]
        fierceEye(ctx, 10.5, -25 + hover, 1.3, raptorGlow)
        angryBrow(ctx, 10, -27.5 + hover, 5, 1, dark)
        // tucked claws
        ctx.strokeStyle = '#3a3f4c'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(2, -11 + hover)
        ctx.lineTo(5, -9 + hover)
        ctx.stroke()
      } else {
        // icewisp: a faceted ice crystal with a cold glow and snow motes
        const hover = Math.sin(time * 2.6 + m.id) * 3
        paintAura(ctx, 0, -20 + hover, 16, '#a8dcf0', 0.3 + Math.sin(time * 2.6) * 0.08)
        const shard = (ox: number, oy: number, w: number, h: number, c1: string, c2: string) => {
          const sg = ctx.createLinearGradient(ox, oy - h, ox, oy)
          sg.addColorStop(0, c1)
          sg.addColorStop(1, c2)
          ctx.fillStyle = sg
          ctx.beginPath()
          ctx.moveTo(ox - w / 2, oy)
          ctx.lineTo(ox - w * 0.22, oy - h)
          ctx.lineTo(ox + w * 0.22, oy - h)
          ctx.lineTo(ox + w / 2, oy)
          ctx.closePath()
          ctx.fill()
        }
        // side shards behind the main spike
        shard(-7, -14 + hover, 5, 14, '#bfe2f2', '#6a94b8')
        shard(7, -14 + hover, 5, 12, '#bfe2f2', '#6a94b8')
        shard(0, -15 + hover, 8, 24, '#eef9ff', '#7aa8cc')
        // frost highlight down the main facet
        ctx.strokeStyle = 'rgba(255,255,255,0.7)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, -36 + hover)
        ctx.lineTo(0, -18 + hover)
        ctx.stroke()
        // drifting snow motes
        ctx.fillStyle = 'rgba(255,255,255,0.9)'
        for (let i = 0; i < 3; i++) {
          const a = time * 2.2 + (i / 3) * Math.PI * 2
          ctx.beginPath()
          ctx.arc(Math.cos(a) * 13, -20 + hover + Math.sin(a) * 8, 1, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      break
    }
    case 'wraith': {
      const hover = Math.sin(time * 2.2 + m.id) * 3
      const isKing = m.kind === 'hauntking'
      const isAcolyte = m.kind === 'acolyte'
      const cloakHue = isKing ? '#2c2144' : isAcolyte ? '#3c2a50' : dark
      const sway = Math.sin(time * 1.6 + m.id)
      // strike animation: atkCd resets to 1.4 on attack — swing right after
      const strike = Math.max(0, Math.min(1, (m.atkCd - 1.05) / 0.35))

      // cold aura + drifting frost motes
      paintAura(ctx, 0, -16 + hover, 26, isKing ? '#8a5cd0' : isAcolyte ? '#5c3e8c' : '#4e8ea8', 0.22 + Math.sin(time * 2.4) * 0.06)
      for (let i = 0; i < 3; i++) {
        const a = time * 1.4 + (i / 3) * Math.PI * 2
        ctx.globalAlpha = 0.35
        ctx.fillStyle = '#c9ecff'
        ctx.beginPath()
        ctx.arc(Math.cos(a) * 16, -14 + hover + Math.sin(a) * 8, 1.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1
      }

      // BACK cloak layer (big, tattered strips swaying independently)
      ctx.fillStyle = shadeHex(cloakHue, -0.25)
      ctx.beginPath()
      ctx.moveTo(-14, -2 + hover)
      ctx.quadraticCurveTo(-16, -26 + hover, 0, -33 + hover)
      ctx.quadraticCurveTo(16, -26 + hover, 14, -2 + hover)
      for (let i = 0; i < 5; i++) {
        const hx = 14 - i * 5.5
        ctx.quadraticCurveTo(hx - 2.7, 3 + hover + Math.sin(time * 3 + i * 1.3) * 3, hx - 5.5, -2 + hover)
      }
      ctx.closePath()
      ctx.fill()

      // skeletal chest: bone plate with ribs showing through the cloak gap
      ctx.fillStyle = '#9aa88c'
      ctx.beginPath()
      ctx.roundRect(-5, -20 + hover, 10, 9, 3)
      ctx.fill()
      ctx.strokeStyle = '#4a5044'
      ctx.lineWidth = 1
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(0, -17 + hover + i * 3, 4.4 - i, 0.3, Math.PI - 0.3)
        ctx.stroke()
      }

      // FRONT cloak panels (two halves, swaying separately)
      ctx.fillStyle = cloakHue
      ctx.beginPath()
      ctx.moveTo(-11, -4 + hover)
      ctx.quadraticCurveTo(-10, -20 + hover, -4, -24 + hover)
      ctx.lineTo(-2, -22 + hover)
      for (let i = 0; i < 2; i++) {
        const hx = -2 - i * 4
        ctx.quadraticCurveTo(hx - 2, 2 + hover + Math.sin(time * 3.4 + i * 2) * 3, hx - 4, -4 + hover)
      }
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(11, -4 + hover)
      ctx.quadraticCurveTo(10, -20 + hover, 4, -24 + hover)
      ctx.lineTo(2, -22 + hover)
      for (let i = 0; i < 2; i++) {
        const hx = 2 + i * 4
        ctx.quadraticCurveTo(hx + 2, 2 + hover + Math.sin(time * 3.4 + i * 2 + 1) * 3, hx + 4, -4 + hover)
      }
      ctx.closePath()
      ctx.fill()

      // belt + hanging chains
      ctx.fillStyle = '#4e3424'
      ctx.beginPath()
      ctx.roundRect(-8, -14 + hover, 16, 3, 1.5)
      ctx.fill()
      ctx.fillStyle = '#8a8f98'
      ctx.beginPath()
      ctx.arc(-4, -10.5 + hover + Math.sin(time * 2.6) * 0.8, 1.4, 0, Math.PI * 2)
      ctx.arc(3, -11 + hover + Math.sin(time * 2.6 + 1) * 0.8, 1.2, 0, Math.PI * 2)
      ctx.fill()

      // skeletal arms: shoulder → elbow → hand
      ctx.strokeStyle = '#9aa88c'
      ctx.lineWidth = 2.6
      const armSway = Math.sin(time * 2 + m.id) * 1.5
      ctx.beginPath()
      ctx.moveTo(-8, -20 + hover)
      ctx.lineTo(-13, -14 + hover + armSway * 0.4)
      ctx.lineTo(-12, -6 + hover)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(8, -20 + hover)
      ctx.lineTo(15, -16 + hover - strike * 7)
      ctx.lineTo(19, -8 + hover - strike * 12)
      ctx.stroke()

      // weapon: rusty sword (draugr/king) or glowing staff (acolyte)
      if (isAcolyte) {
        ctx.strokeStyle = '#4a3a2c'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(17, -4 + hover)
        ctx.lineTo(19, -34 + hover)
        ctx.stroke()
        const orbGlow = 0.6 + Math.sin(time * 4) * 0.3
        paintAura(ctx, 19, -36 + hover, 8, '#c07adf', orbGlow)
        ctx.fillStyle = '#e2c7ff'
        ctx.beginPath()
        ctx.arc(19, -36 + hover, 3, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.save()
        ctx.translate(19, -8 + hover)
        ctx.rotate(-0.6 - strike * 1.1)
        const bladeG = ctx.createLinearGradient(0, -26, 0, 0)
        bladeG.addColorStop(0, '#8a8f98')
        bladeG.addColorStop(1, '#5a5a60')
        ctx.fillStyle = bladeG
        ctx.beginPath()
        ctx.roundRect(-1.6, -26, 3.2, 24, 1.5)
        ctx.fill()
        ctx.fillStyle = '#4e3424'
        ctx.beginPath()
        ctx.roundRect(-4.4, -4, 8.8, 2.6, 1.2)
        ctx.fill()
        // nicks in the rusted blade
        ctx.fillStyle = 'rgba(20,24,30,0.6)'
        ctx.beginPath()
        ctx.arc(0.4, -18, 1.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      // skull face under the hood
      ctx.fillStyle = '#9aa88c'
      ctx.beginPath()
      ctx.roundRect(-5.4, -30 + hover, 10.8, 9, 3.4)
      ctx.fill()
      // eye sockets with pulsing inner glow — brighter, hungrier
      ctx.fillStyle = '#0a0a14'
      ctx.beginPath()
      ctx.arc(-2.6, -27 + hover, 2.2, 0, Math.PI * 2)
      ctx.arc(2.6, -27 + hover, 2.2, 0, Math.PI * 2)
      ctx.fill()
      const socketGlow = isAcolyte ? '#c07adf' : EYE_GLOW[t.element]
      paintAura(ctx, -2.6, -27 + hover, 4.5, socketGlow, 0.5)
      paintAura(ctx, 2.6, -27 + hover, 4.5, socketGlow, 0.5)
      ctx.fillStyle = socketGlow
      ctx.beginPath()
      ctx.arc(-2.6, -27 + hover, 1.4 + Math.sin(time * 5) * 0.3, 0, Math.PI * 2)
      ctx.arc(2.6, -27 + hover, 1.4 + Math.sin(time * 5 + 1) * 0.3, 0, Math.PI * 2)
      ctx.fill()
      // teeth
      ctx.strokeStyle = '#dfe4d4'
      ctx.lineWidth = 1
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(-3.6 + i * 2.4, -23 + hover)
        ctx.lineTo(-3.6 + i * 2.4, -21.4 + hover)
        ctx.stroke()
      }

      // hood over the skull
      ctx.fillStyle = cloakHue
      ctx.beginPath()
      ctx.moveTo(-9, -22 + hover)
      ctx.quadraticCurveTo(-11, -36 + hover, 0, -38 + hover)
      ctx.quadraticCurveTo(11, -36 + hover, 9, -22 + hover)
      ctx.quadraticCurveTo(5, -27 + hover, 0, -27 + hover)
      ctx.quadraticCurveTo(-5, -27 + hover, -9, -22 + hover)
      ctx.closePath()
      ctx.fill()

      // rusted barrow helm — the draugr were buried warriors, not wraiths
      if (!isAcolyte && !isKing) {
        ctx.fillStyle = '#5c5c58'
        ctx.beginPath()
        ctx.moveTo(-8, -33 + hover)
        ctx.quadraticCurveTo(0, -44 + hover, 8, -33 + hover)
        ctx.lineTo(8.6, -31 + hover)
        ctx.lineTo(-8.6, -31 + hover)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#4e4e4a'
        ctx.fillRect(-1, -33 + hover, 2, 6)
        ctx.strokeStyle = 'rgba(190,110,80,0.55)'
        ctx.lineWidth = 0.8
        ctx.beginPath()
        ctx.moveTo(-4, -37 + hover)
        ctx.lineTo(-3.4, -32 + hover)
        ctx.moveTo(4.5, -36 + hover)
        ctx.lineTo(5, -32 + hover)
        ctx.stroke()
      }

      // hauntking crown above the hood
      if (isKing) {
        ctx.fillStyle = '#ffd76b'
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.42
          ctx.beginPath()
          ctx.moveTo(Math.cos(a) * 8 - 2, -34 + hover + Math.sin(a) * 4)
          ctx.lineTo(Math.cos(a) * 12, -44 + hover + Math.sin(a) * 6)
          ctx.lineTo(Math.cos(a) * 8 + 2, -34 + hover + Math.sin(a) * 4)
          ctx.closePath()
          ctx.fill()
        }
      }

      // rusted pauldron with rust streaks
      ctx.fillStyle = isKing ? '#4e4458' : '#5c5c58'
      ctx.beginPath()
      ctx.arc(-8, -20 + hover, 4.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,120,90,0.5)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(-9, -18 + hover)
      ctx.lineTo(-8, -14 + hover)
      ctx.moveTo(-6.5, -17 + hover)
      ctx.lineTo(-6, -13.5 + hover)
      ctx.stroke()
      break
    }
    case 'troll': {
      const isMoss = m.kind === 'mossheart'
      const strike = Math.max(0, Math.min(1, (m.atkCd - 1.05) / 0.35))

      // two-segment legs with big feet
      const drawTrollLeg = (hipX: number, phase: number) => {
        const swing = Math.sin(walkT + phase) * 0.4
        ctx.save()
        ctx.translate(hipX, -10)
        ctx.rotate(swing)
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.roundRect(-5, 0, 10, 7, 3)
        ctx.fill()
        ctx.fillStyle = body
        ctx.beginPath()
        ctx.roundRect(-4, 5, 8, 4, 2)
        ctx.fill()
        // foot
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.ellipse(1, 10, 6, 2.8, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      drawTrollLeg(-10, 0)
      drawTrollLeg(10, Math.PI)

      // belly: lighter with a navel + bog moss patches
      paintBody(ctx, 0, -14, 12, 10, light)
      ctx.fillStyle = 'rgba(70,110,60,0.6)'
      ctx.beginPath()
      ctx.ellipse(-5, -12, 4, 3, 0.4, 0, Math.PI * 2)
      ctx.ellipse(6, -10, 3, 2.4, -0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.arc(0, -10, 1.2, 0, Math.PI * 2)
      ctx.fill()

      // body: painterly hulk
      paintBody(ctx, 0, -19, 17, 14, body)
      // the sun-curse: grey stone creeping across the hide
      ctx.fillStyle = 'rgba(118,122,132,0.55)'
      ctx.beginPath()
      ctx.ellipse(-8, -28, 5, 3.5, -0.4, 0, Math.PI * 2)
      ctx.ellipse(9, -25, 4.2, 3, 0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(70,74,84,0.6)'
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(-10, -30)
      ctx.lineTo(-7, -26)
      ctx.lineTo(-9, -23)
      ctx.moveTo(8, -27)
      ctx.lineTo(11, -24)
      ctx.stroke()

      // hanging moss strands from the arms (bog drapery)
      ctx.strokeStyle = 'rgba(90,140,70,0.7)'
      ctx.lineWidth = 1.4
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const hx = side * (14 + i * 3)
          const sway = Math.sin(time * 2 + i * 2 + side) * 1.5
          ctx.beginPath()
          ctx.moveTo(hx, -18)
          ctx.quadraticCurveTo(hx + sway, -12, hx + sway * 1.5, -7)
          ctx.stroke()
        }
      }

      // long arms with knuckle fists; club slam on strike (bogtroll)
      ctx.strokeStyle = body
      ctx.lineWidth = 8
      ctx.lineCap = 'round'
      const slamRot = strike * 1.1
      // off arm
      ctx.beginPath()
      ctx.moveTo(-14, -26)
      ctx.quadraticCurveTo(-24, -18, -25, -4)
      ctx.stroke()
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.arc(-25, -3, 5, 0, Math.PI * 2)
      ctx.fill()
      // club arm
      ctx.beginPath()
      ctx.moveTo(14, -26)
      ctx.quadraticCurveTo(26, -20, 30, -12 + strike * 14)
      ctx.stroke()
      if (!isMoss) {
        // spiked club, slams on strike
        ctx.save()
        ctx.translate(30, -10 + strike * 14)
        ctx.rotate(-0.5 + slamRot)
        ctx.fillStyle = '#6e4a2a'
        ctx.beginPath()
        ctx.roundRect(-3, -22, 6, 24, 2)
        ctx.fill()
        ctx.fillStyle = '#5c6e42'
        ctx.beginPath()
        ctx.arc(0, -20, 7, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#d9d2c2'
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2
          ctx.beginPath()
          ctx.moveTo(Math.cos(a) * 6, -20 + Math.sin(a) * 6)
          ctx.lineTo(Math.cos(a) * 10, -20 + Math.sin(a) * 10)
          ctx.lineTo(Math.cos(a + 0.4) * 6, -20 + Math.sin(a + 0.4) * 6)
          ctx.closePath()
          ctx.fill()
        }
        ctx.restore()
      } else {
        // Mossheart: big gentle fist + glowing pink heart in the chest
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.arc(29, -3 + strike * 4, 6, 0, Math.PI * 2)
        ctx.fill()
        const heartGlow = 0.35 + Math.sin(time * 3) * 0.15
        paintAura(ctx, 2, -20, 12, '#ff8b9e', heartGlow)
        ctx.fillStyle = '#ff8b9e'
        ctx.beginPath()
        ctx.moveTo(2, -16)
        ctx.bezierCurveTo(-6, -23, -3, -28, 2, -24)
        ctx.bezierCurveTo(7, -28, 10, -23, 2, -16)
        ctx.fill()
      }

      // head: underbite jaw with upward tusks, ears, angry brows
      const headY = -36
      paintBody(ctx, 0, headY, 9.5, 8.5, body)
      // pointed ears
      ctx.fillStyle = dark
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(side * 7, headY - 3)
        ctx.lineTo(side * 13, headY - 7)
        ctx.lineTo(side * 8, headY - 8)
        ctx.closePath()
        ctx.fill()
      }
      // brows
      ctx.strokeStyle = dark
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-6, headY - 6)
      ctx.lineTo(-1, headY - 4.5)
      ctx.moveTo(6, headY - 6)
      ctx.lineTo(1, headY - 4.5)
      ctx.stroke()
      // glowing eyes
      const trollGlow = EYE_GLOW[t.element]
      fierceEye(ctx, -3, headY - 2, 2, trollGlow)
      fierceEye(ctx, 3, headY - 2, 2, trollGlow)
      // underbite jaw with upward tusks
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.roundRect(-6, headY + 3, 12, 5, 2.5)
      ctx.fill()
      ctx.fillStyle = '#f4ecdc'
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(side * 4, headY + 3)
        ctx.lineTo(side * 5.4, headY - 3)
        ctx.lineTo(side * 6.4, headY + 3)
        ctx.closePath()
        ctx.fill()
      }

      // Mossheart flower crown
      if (isMoss) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + time * 0.4
          ctx.fillStyle = i % 2 ? '#c98fd0' : '#ffb6c1'
          ctx.beginPath()
          ctx.ellipse(Math.cos(a) * 8, headY - 9 + Math.sin(a) * 3, 2.2, 1.4, a, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      break
    }
    case 'giant': {
      const strike = Math.max(0, Math.min(1, (m.atkCd - 1.05) / 0.35))
      const breath = Math.sin(time * 1.4 + m.id)

      // elemental aura breathing (frost giants blue, fire giants ember...)
      const gElem = EYE_GLOW[t.element]
      paintAura(ctx, 0, -26, 34, gElem, 0.16 + breath * 0.06)

      // two-segment legs with fur boots
      const drawGLeg = (hipX: number, phase: number) => {
        const swing = Math.sin(walkT + phase) * 0.35
        ctx.save()
        ctx.translate(hipX, -18)
        ctx.rotate(swing)
        ctx.fillStyle = shadeHex(body, -0.2)
        ctx.beginPath()
        ctx.roundRect(-7, 0, 14, 12, 5)
        ctx.fill()
        // fur boot
        ctx.fillStyle = '#d9ecf4'
        ctx.beginPath()
        ctx.roundRect(-8, 9, 16, 8, 4)
        ctx.fill()
        ctx.restore()
      }
      drawGLeg(-13, 0)
      drawGLeg(13, Math.PI)

      // torso: frost pelt with armor plates + glowing runes
      paintBody(ctx, 0, -34, 19, 22, body)
      ctx.fillStyle = '#d9ecf4'
      ctx.beginPath()
      ctx.roundRect(-14, -30, 28, 16, 8) // fur pelt across the chest
      ctx.fill()
      ctx.fillStyle = 'rgba(120,160,200,0.6)'
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.roundRect(-12 + i * 7, -28, 5, 12, 2)
        ctx.fill()
      }
      // glowing runes on the plates
      const runeGlow = 0.5 + Math.sin(time * 2.6) * 0.4
      ctx.globalAlpha = runeGlow
      ctx.strokeStyle = gElem
      ctx.lineWidth = 1.4
      for (let i = 0; i < 3; i++) {
        const rx = -9 + i * 8
        ctx.beginPath()
        ctx.moveTo(rx, -25)
        ctx.lineTo(rx, -17)
        ctx.moveTo(rx - 2, -22)
        ctx.lineTo(rx + 2, -21)
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      // muscular arms + giant ice axe (slams on strike)
      ctx.strokeStyle = body
      ctx.lineWidth = 10
      ctx.lineCap = 'round'
      const armA = -0.3 - strike * 1.2
      ctx.beginPath()
      ctx.moveTo(-17, -40)
      ctx.quadraticCurveTo(-27, -32, -26, -16)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(17, -40)
      ctx.quadraticCurveTo(27, -34 + strike * 8, 28, -18 + strike * 16)
      ctx.stroke()
      // shield on the off arm — Sentinels and Jarls guard as well as smash
      if (m.kind === 'jotun' || m.kind === 'rime-jarl') {
        const ice = m.kind === 'rime-jarl'
        ctx.save()
        ctx.translate(-26, -24 + strike * 3)
        ctx.rotate(-0.15)
        ctx.fillStyle = ice ? '#bcd8e8' : '#5c4a34'
        ctx.beginPath()
        ctx.ellipse(0, 0, 9, 13, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = ice ? '#7aa8cc' : '#4a3a2c'
        ctx.lineWidth = 2.5
        ctx.stroke()
        ctx.fillStyle = ice ? '#e6f7ff' : '#8a8f98'
        ctx.beginPath()
        ctx.arc(0, -2, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      // weapon on the striking arm: axe / greatsword / mace per kind
      const wKind = m.kind === 'surtr' || m.kind === 'jotun-king'
        ? 'sword'
        : m.kind === 'naglfar' || m.kind === 'rime-jarl'
          ? 'mace'
          : 'axe'
      ctx.save()
      ctx.translate(28, -16 + strike * 16)
      ctx.rotate(-0.4 + strike * 1.4)
      if (wKind === 'axe') {
        const fire = m.kind === 'ash-giant'
        ctx.strokeStyle = '#4a3a2c'
        ctx.lineWidth = 3.4
        ctx.beginPath()
        ctx.moveTo(-6, 6)
        ctx.lineTo(4, -8)
        ctx.stroke()
        const axeG = ctx.createLinearGradient(-8, -16, 10, -2)
        if (fire) {
          axeG.addColorStop(0, '#ffd7a0')
          axeG.addColorStop(1, '#e8642c')
        } else {
          axeG.addColorStop(0, '#e6f7ff')
          axeG.addColorStop(1, '#7aa8cc')
        }
        ctx.fillStyle = axeG
        ctx.beginPath()
        ctx.moveTo(2, -14)
        ctx.quadraticCurveTo(12, -12, 12, -2)
        ctx.quadraticCurveTo(6, -6, 2, -6)
        ctx.closePath()
        ctx.fill()
      } else if (wKind === 'sword') {
        // longsword — Surtr's burns with elemental fire
        const flame = m.kind === 'surtr'
        ctx.strokeStyle = '#4a3a2c'
        ctx.lineWidth = 3.4
        ctx.beginPath()
        ctx.moveTo(0, 8)
        ctx.lineTo(0, -2)
        ctx.stroke()
        ctx.fillStyle = flame ? '#8a4a2a' : '#8a8f98'
        ctx.beginPath()
        ctx.roundRect(-7, -4, 14, 3.4, 1.6)
        ctx.fill()
        const bladeG = ctx.createLinearGradient(0, -30, 0, -2)
        if (flame) {
          bladeG.addColorStop(0, '#ffd76b')
          bladeG.addColorStop(0.5, '#ff9a4a')
          bladeG.addColorStop(1, '#e8642c')
        } else {
          bladeG.addColorStop(0, '#e6f7ff')
          bladeG.addColorStop(1, '#7aa8cc')
        }
        ctx.fillStyle = bladeG
        ctx.beginPath()
        ctx.moveTo(-3.4, -4)
        ctx.lineTo(-3.4, -26)
        ctx.quadraticCurveTo(0, -32, 3.4, -26)
        ctx.lineTo(3.4, -4)
        ctx.closePath()
        ctx.fill()
        if (flame) paintAura(ctx, 0, -16, 15, '#ff9a4a', 0.5)
      } else {
        // mace: studded shaft + spiked head (iron nails for the Naglfar)
        ctx.strokeStyle = '#4a3a2c'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(0, 8)
        ctx.lineTo(0, -8)
        ctx.stroke()
        ctx.fillStyle = m.kind === 'naglfar' ? '#3c3444' : '#8cbadc'
        ctx.beginPath()
        ctx.arc(0, -14, 8, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#d9d2c2'
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2
          ctx.beginPath()
          ctx.moveTo(Math.cos(a) * 7, -14 + Math.sin(a) * 7)
          ctx.lineTo(Math.cos(a) * 12, -14 + Math.sin(a) * 12)
          ctx.lineTo(Math.cos(a + 0.5) * 7, -14 + Math.sin(a + 0.5) * 7)
          ctx.closePath()
          ctx.fill()
        }
      }
      ctx.restore()

      // head: deep-set glowing eyes, frost beard, horned helm
      const headY = -62
      paintBody(ctx, 0, headY, 10.5, 9.5, body)
      ctx.fillStyle = '#d9ecf4'
      ctx.beginPath()
      ctx.roundRect(-8, headY - 2, 16, 14, 6) // beard
      ctx.fill()
      // deep-set fierce eyes under the horned helm
      const giantGlow = EYE_GLOW[t.element]
      fierceEye(ctx, -4.4, headY - 3, 2.2, giantGlow)
      fierceEye(ctx, 4.4, headY - 3, 2.2, giantGlow)
      angryBrow(ctx, -4.4, headY - 7, 8, -1, dark)
      angryBrow(ctx, 4.4, headY - 7, 8, 1, dark)
      // horned helm
      ctx.fillStyle = '#4a5460'
      ctx.beginPath()
      ctx.arc(0, headY - 3, 9.5, Math.PI * 1.05, Math.PI * 1.95)
      ctx.fill()
      // crest of upright ice shards — a jötunn wears rime, not bull horns
      ctx.fillStyle = '#c9ecff'
      for (const [ox, h] of [
        [-7, 9],
        [0, 13],
        [7, 9],
      ]) {
        ctx.beginPath()
        ctx.moveTo(ox - 2.4, headY - 10)
        ctx.lineTo(ox, headY - 10 - h)
        ctx.lineTo(ox + 2.4, headY - 10)
        ctx.closePath()
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(0, headY - 23)
      ctx.lineTo(0, headY - 11)
      ctx.stroke()
      // frost breath
      for (let i = 0; i < 3; i++) {
        const bx = 6 + i * 5 + Math.sin(time * 3 + i) * 2
        ctx.globalAlpha = 0.35 - i * 0.1
        ctx.fillStyle = '#e6f7ff'
        ctx.beginPath()
        ctx.arc(bx + 2, headY + 8, 2.6 + i, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      break
    }
    case 'bug': {
      // arachnid: cephalothorax + abdomen, eight jointed legs; the
      // scorpion variant adds a stinger tail and front pincers
      const scorpion = m.kind === 'flame-scorpion'
      const legN = scorpion ? 6 : 8
      const segY = -13 - bob
      const elemColor = scorpion ? '#ff9a4a' : '#b48ce0'
      // elemental miasma rolling off the shell
      paintAura(ctx, 0, segY - 6, 30, elemColor, 0.2 + Math.sin(time * 2.4 + m.id) * 0.07)
      // rising motes: embers off the scorpion, silk-mist off the spider
      for (let i = 0; i < 3; i++) {
        const pAge = ((time * 1.6 + i * 0.33 + m.id * 0.1) % 1)
        const px = -10 + i * 10 + Math.sin(time * 3 + i * 2) * 3
        const py = segY - 10 - pAge * 22
        ctx.globalAlpha = (1 - pAge) * 0.7
        ctx.fillStyle = scorpion ? (i % 2 ? '#ff9a4a' : '#ffd76b') : '#cbb8ea'
        ctx.beginPath()
        ctx.arc(px, py, 2.2 - pAge, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      // legs: far set dimmed, near set full — jointed with knee bend
      const drawBugLeg = (hipX: number, hipY: number, len: number, phase: number, knee: number) => {
        const swing = Math.sin(walkT + phase) * 0.4
        ctx.save()
        ctx.translate(hipX, hipY)
        ctx.rotate(swing)
        ctx.strokeStyle = dark
        ctx.lineWidth = 2.6
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(knee, -len * 0.55)
        ctx.stroke()
        ctx.strokeStyle = body
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(knee, -len * 0.55)
        ctx.lineTo(knee * 1.4, len * 0.42)
        ctx.stroke()
        ctx.restore()
      }
      for (let i = 0; i < legN / 2; i++) {
        ctx.globalAlpha = 0.7
        drawBugLeg(-4 + i * 3, segY - 4, 13 + (i % 2) * 2, i * 1.7, 6 + i)
        drawBugLeg(-4 + i * 3, segY - 4, 13 + (i % 2) * 2, i * 1.7 + Math.PI, -(6 + i))
        ctx.globalAlpha = 1
        drawBugLeg(-3 + i * 3.4, segY - 2, 15 + (i % 2) * 2, i * 1.7 + 0.6, 6 + i)
        drawBugLeg(-3 + i * 3.4, segY - 2, 15 + (i % 2) * 2, i * 1.7 + 0.6 + Math.PI, -(6 + i))
      }
      if (scorpion) {
        // stinger tail: chained segments arcing over the back, venom tip
        const curl = 0.5 + Math.sin(time * 2 + m.id) * 0.3
        let tx = -10
        let ty = segY - 8
        ctx.fillStyle = dark
        for (let i = 0; i < 4; i++) {
          tx -= 4
          ty -= 5 + i * 1.2 * curl
          ctx.beginPath()
          ctx.arc(tx, ty, 4.2 - i * 0.3, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.fillStyle = '#ffd76b'
        ctx.beginPath()
        ctx.moveTo(tx - 2, ty - 3)
        ctx.lineTo(tx - 6, ty - 7)
        ctx.lineTo(tx - 1, ty - 6)
        ctx.closePath()
        ctx.fill()
        // front pincers
        ctx.strokeStyle = body
        ctx.lineWidth = 4.5
        ctx.lineCap = 'round'
        for (const side of [-1, 1]) {
          const pinch = Math.sin(time * 3 + side) * 0.25
          ctx.beginPath()
          ctx.moveTo(12 * side, segY - 2)
          ctx.lineTo(20 * side, segY - 8 + pinch * 6)
          ctx.stroke()
          ctx.fillStyle = dark
          ctx.beginPath()
          ctx.ellipse(21 * side, segY - 10 + pinch * 6, 4.5, 3, side * 0.5 + pinch, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      // abdomen (big, patterned) + cephalothorax
      paintBody(ctx, -8, segY + 2, scorpion ? 12 : 15, scorpion ? 10 : 12, body)
      // armored plate bands across the abdomen
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'
      ctx.lineWidth = 1.6
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(-14 + i * 3, segY + 2, (scorpion ? 9 : 12) - i * 0.6, -1.1, 1.1)
        ctx.stroke()
      }
      ctx.fillStyle = 'rgba(255,255,255,0.22)'
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(-12 + i * 5, segY + (scorpion ? 0 : -2) + i, 2.4 - i * 0.4, 0, Math.PI * 2)
        ctx.fill()
      }
      paintBody(ctx, 6, segY - 2, 9, 7, body)
      // eye cluster: glowing element eyes with halos
      for (const [ex, ey] of [[7, segY - 6], [9, segY - 4], [5, segY - 4.5]] as const) {
        ctx.fillStyle = elemColor
        ctx.beginPath()
        ctx.arc(ex, ey, 2.2, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffd0d0'
        ctx.beginPath()
        ctx.arc(ex, ey, 1.1, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#1d2126'
        ctx.beginPath()
        ctx.arc(ex, ey, 0.6, 0, Math.PI * 2)
        ctx.fill()
      }
      if (!scorpion) {
        ctx.strokeStyle = dark
        ctx.lineWidth = 2
        for (const side of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(11, segY + 3)
          ctx.lineTo(13 + side * 2, segY + 8)
          ctx.stroke()
        }
      }
      break
    }
    case 'wyrm': {
      // serpent dragon: undulating coil segments, bat wings, horned head
      const frost = m.kind === 'frost-wyrm'
      const elemColor = frost ? '#9fd8ff' : '#ff9a4a'
      const wingFlap = Math.sin(time * 4.5 + m.id)
      // elemental core glow breathing through the chest
      paintAura(ctx, -6, -18 - bob, 20, elemColor, 0.22 + wingFlap * 0.06)
      // sparks drifting off the spine
      for (let i = 0; i < 3; i++) {
        const pAge = ((time * 1.4 + i * 0.36 + m.id * 0.13) % 1)
        ctx.globalAlpha = (1 - pAge) * 0.75
        ctx.fillStyle = elemColor
        ctx.beginPath()
        ctx.arc(-i * 9 + Math.sin(time * 2.5 + i) * 3, -30 - bob - pAge * 16, 1.8, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      // bat wings: big, clearly behind the body, membrane gradient + ribs
      ctx.globalAlpha = 0.8
      for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(-4, -26 - bob)
        ctx.rotate(side * (0.25 + wingFlap * 0.28))
        const wg = ctx.createLinearGradient(0, -4, side * 34, -16)
        wg.addColorStop(0, shadeHex(body, -0.15))
        wg.addColorStop(1, shadeHex(body, -0.5))
        ctx.fillStyle = wg
        ctx.beginPath()
        ctx.moveTo(0, 2)
        ctx.quadraticCurveTo(side * 26, -34, side * 44, -14)
        ctx.quadraticCurveTo(side * 30, -8, side * 26, -4)
        ctx.quadraticCurveTo(side * 16, -6, side * 12, 2)
        ctx.quadraticCurveTo(side * 8, -2, 0, 6)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = dark
        ctx.lineWidth = 2
        for (let i = 1; i <= 3; i++) {
          ctx.beginPath()
          ctx.moveTo(0, 2)
          ctx.quadraticCurveTo(side * (12 + i * 10), -20 - i * 3, side * (14 + i * 10), -12 - i * 2)
          ctx.stroke()
        }
        ctx.restore()
      }
      ctx.globalAlpha = 1
      // coiling body: segments receding in a smooth arc behind the head
      const undul = (i: number) => Math.sin(time * 3 + m.id + i * 1.1) * (1.5 + i * 0.8)
      for (let i = 5; i >= 1; i--) {
        const r = 11 - i * 1.05
        const sx = -10 - i * 8.5
        const sy = -18 - bob + i * 2.2 + undul(i)
        ctx.fillStyle = i % 2 ? dark : body
        ctx.beginPath()
        ctx.ellipse(sx, sy, r, r * 0.85, 0, 0, Math.PI * 2)
        ctx.fill()
        // belly scales
        ctx.fillStyle = light
        ctx.beginPath()
        ctx.ellipse(sx, sy + r * 0.4, r * 0.55, r * 0.28, 0, 0, Math.PI * 2)
        ctx.fill()
        // dorsal fin-spike
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.moveTo(sx - 3, sy - r + 1)
        ctx.lineTo(sx, sy - r - 6)
        ctx.lineTo(sx + 3, sy - r + 1)
        ctx.closePath()
        ctx.fill()
      }
      // forelegs with claws
      ctx.strokeStyle = dark
      ctx.lineWidth = 4.5
      ctx.lineCap = 'round'
      for (const [lx, phase] of [[7, 0], [14, Math.PI]] as const) {
        const swing = Math.sin(walkT + phase) * 0.3
        ctx.beginPath()
        ctx.moveTo(lx, -20 - bob)
        ctx.lineTo(lx + swing * 5, -2)
        ctx.stroke()
        ctx.fillStyle = '#e8e4d8'
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.moveTo(lx + swing * 5 - 2.5 + i * 2.2, -2)
          ctx.lineTo(lx + swing * 5 - 3.5 + i * 2.2, 2.5)
          ctx.lineTo(lx + swing * 5 - 1.2 + i * 2.2, -0.8)
          ctx.closePath()
          ctx.fill()
        }
      }
      // horned head with open jaw and glowing maw — raised on a neck
      const neckSway = Math.sin(time * 2.2 + m.id) * 2
      ctx.strokeStyle = body
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(4, -20 - bob)
      ctx.quadraticCurveTo(12, -30 - bob + neckSway * 0.4, 19, -32 - bob + neckSway)
      ctx.stroke()
      const hy = -36 - bob + neckSway
      paintBody(ctx, 21, hy, 11, 8, body)
      // curved horns swept back
      ctx.strokeStyle = shadeHex(body, -0.5)
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      for (const [hx, hyy] of [[18, hy - 5], [23, hy - 6]] as const) {
        ctx.beginPath()
        ctx.moveTo(hx, hyy)
        ctx.quadraticCurveTo(hx - 6, hyy - 8, hx - 10, hyy - 6)
        ctx.stroke()
      }
      // snapping jaw: opens and closes on a hinge, breath glow between
      const jawOpen = 1.5 + Math.sin(time * 3) * 2.5 // 0..4 gap
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.moveTo(22, hy + 1) // hinge
      ctx.lineTo(33, hy + 3 + jawOpen)
      ctx.lineTo(23, hy + 6)
      ctx.closePath()
      ctx.fill()
      // teeth on the upper jaw
      ctx.fillStyle = '#f4efe2'
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.moveTo(24 + i * 3, hy + 1)
        ctx.lineTo(25.5 + i * 3, hy + 4 + jawOpen * 0.4)
        ctx.lineTo(27 + i * 3, hy + 1)
        ctx.closePath()
        ctx.fill()
      }
      // breath glow follows the mouth
      paintAura(ctx, 30, hy + 3 + jawOpen * 0.5, 8 + jawOpen, elemColor, 0.55)
      // glowing element eye with halo
      paintAura(ctx, 25, hy - 3, 5.5, elemColor, 0.55)
      ctx.fillStyle = '#ffe9a8'
      ctx.beginPath()
      ctx.ellipse(25, hy - 3, 2.2, 1.4, -0.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#1a1a24'
      ctx.beginPath()
      ctx.ellipse(25, hy - 3, 0.8, 1.2, 0, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'steed': {
      // winged horse: galloping body, flowing mane and tail, feathered
      // wings beating, golden horn glow (holy)
      const gallop = Math.sin(walkT)
      // wings: far wing behind the body, near wing drawn after
      const drawSteedWing = (side: number, behind: boolean) => {
        const flap = Math.sin(time * 5 + (behind ? 0 : 0.6)) * 0.35
        ctx.save()
        ctx.translate(0, -24 - bob)
        ctx.rotate(-0.2 + flap * side)
        ctx.fillStyle = behind ? shadeHex(body, -0.15) : body
        ctx.beginPath()
        ctx.moveTo(0, 0)
        for (let i = 1; i <= 4; i++) {
          ctx.quadraticCurveTo(4 + i * 5, -14 - i * 2, 8 + i * 5.5, -10 - i * 1.5)
        }
        ctx.quadraticCurveTo(14, -4, 4, 3)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = shadeHex(body, -0.3)
        ctx.lineWidth = 1.2
        for (let i = 1; i <= 3; i++) {
          ctx.beginPath()
          ctx.moveTo(2, -1)
          ctx.quadraticCurveTo(6 + i * 6, -12 - i * 2, 10 + i * 6, -9 - i)
          ctx.stroke()
        }
        ctx.restore()
      }
      drawSteedWing(1, true)
      // legs: four, galloping stride
      const drawHLeg = (hipX: number, phase: number) => {
        const swing = Math.sin(walkT + phase) * 0.5
        ctx.save()
        ctx.translate(hipX, -14 - bob)
        ctx.rotate(swing)
        ctx.fillStyle = dark
        ctx.beginPath()
        ctx.roundRect(-2.4, 0, 4.8, 13, 2.4)
        ctx.fill()
        ctx.fillStyle = '#1d2126'
        ctx.beginPath()
        ctx.ellipse(0, 13, 2.6, 1.6, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      ctx.globalAlpha = 0.72
      drawHLeg(-8, Math.PI)
      drawHLeg(9, 0)
      ctx.globalAlpha = 1
      drawHLeg(-10, 0)
      drawHLeg(11, Math.PI)
      // barrel body
      paintBody(ctx, 0, -18 - bob, 16, 9, body)
      // neck + head
      ctx.strokeStyle = body
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(12, -22 - bob)
      ctx.quadraticCurveTo(19, -30 - bob, 22, -36 - bob)
      ctx.stroke()
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.ellipse(24, -38 - bob, 6.5, 4, 0.35, 0, Math.PI * 2)
      ctx.fill()
      // muzzle + nostril + fierce eye with angry brow
      ctx.fillStyle = light
      ctx.beginPath()
      ctx.ellipse(29, -36 - bob, 3.4, 2.4, 0.3, 0, Math.PI * 2)
      ctx.fill()
      fierceEye(ctx, 23.5, -40 - bob, 1.5, EYE_GLOW[t.element])
      angryBrow(ctx, 23, -43.5 - bob, 5.5, 1, shadeHex(body, -0.5))
      // flowing mane + tail
      ctx.strokeStyle = light
      ctx.lineWidth = 3
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.moveTo(14 - i * 2, -32 - bob - i * 2)
        ctx.quadraticCurveTo(10 - i * 3, -24 - bob, 8 - i * 4, -16 - bob + Math.sin(time * 6 + i) * 2)
        ctx.stroke()
      }
      ctx.strokeStyle = shadeHex(body, -0.2)
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(-14, -20 - bob)
      ctx.quadraticCurveTo(-22, -16 - bob, -26 + Math.sin(time * 5) * 3, -8 - bob)
      ctx.stroke()
      // near wing on top
      drawSteedWing(-1, false)
      // holy glow at the hooves + halo crown + drifting sparkles
      paintAura(ctx, 0, -4, 18, '#ffe08a', 0.2 + Math.sin(time * 3) * 0.06)
      ctx.strokeStyle = 'rgba(255, 224, 138, 0.55)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.ellipse(12, -46 - bob, 8, 2.2, 0, 0, Math.PI * 2)
      ctx.stroke()
      for (let i = 0; i < 4; i++) {
        const pAge = ((time * 1.2 + i * 0.25 + m.id * 0.17) % 1)
        const sx = -14 + i * 9 + Math.sin(time * 2 + i * 2.2) * 4
        const sy = -18 - pAge * 26
        ctx.globalAlpha = (1 - pAge) * 0.85
        ctx.fillStyle = i % 2 ? '#ffe08a' : '#fff6d8'
        // four-point sparkle
        ctx.beginPath()
        ctx.moveTo(sx, sy - 2.2)
        ctx.lineTo(sx + 0.9, sy - 0.9)
        ctx.lineTo(sx + 2.2, sy)
        ctx.lineTo(sx + 0.9, sy + 0.9)
        ctx.lineTo(sx, sy + 2.2)
        ctx.lineTo(sx - 0.9, sy + 0.9)
        ctx.lineTo(sx - 2.2, sy)
        ctx.lineTo(sx - 0.9, sy - 0.9)
        ctx.closePath()
        ctx.fill()
      }
      ctx.globalAlpha = 1
      break
    }
  }

  ctx.restore()

  // hp bar + name
  const frac = Math.max(0, m.hp / m.maxHp)
  const barW = boss ? 72 : mvp ? 46 : 32
  const barTop = boss
    ? t.shape === 'giant'
      ? 84
      : t.shape === 'troll'
        ? 56
        : t.shape === 'wraith'
          ? 50
          : 44
    : t.shape === 'giant'
      ? 74
      : 52
  const barY = y - barTop * scale
  ctx.fillStyle = 'rgba(8,12,20,0.75)'
  ctx.beginPath()
  ctx.roundRect(x - barW / 2, barY, barW, boss ? 6 : 4.5, 2)
  ctx.fill()
  ctx.fillStyle = boss ? '#ff5c5c' : mvp ? '#c07adf' : frac > 0.5 ? '#8fdc6a' : '#ff7a6b'
  ctx.beginPath()
  ctx.roundRect(x - barW / 2, barY, barW * frac, boss ? 6 : 4.5, 2)
  ctx.fill()
  ctx.font = boss ? 'bold 11px system-ui' : mvp ? 'bold 11px system-ui' : '9px system-ui'
  ctx.textAlign = 'center'
  ctx.fillStyle = m.aggro ? '#ff9e94' : '#c9d8f4'
  // bosses/MVPs already wear their full title in the banner right above
  // ("☠ Garmr, Hound of Hel" / "👑 Fenrir Elder") — nameplate shows the
  // level only; normal monsters show their name here
  const plateText = boss || mvp ? `Lv${m.lv}` : `${t.name.split(',')[0].trim()} Lv${m.lv}`
  ctx.fillText(plateText, x, barY - 4)

  if (flashAfter(m, time)) {
    ctx.globalAlpha = 0.35
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(x, y - 12 * scale, 16 * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }
}

// painterly body: radial shading so monsters read as lit, not flat
function paintBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
): void {
  const grad = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.45, ry * 0.2, x, y, Math.max(rx, ry) * 1.2)
  grad.addColorStop(0, shadeHex(color, 0.4))
  grad.addColorStop(0.55, color)
  grad.addColorStop(1, shadeHex(color, -0.35))
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

// artistic glow aura in the monster's element color
function paintAura(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalAlpha = alpha
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 1
}

function drawDebugBox(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  size: number,
  color: string,
  label: string,
  camX: number,
  camY: number,
): void {
  const s = worldToScreen(wx, wy)
  const x = s.x - camX
  const y = s.y - camY
  ctx.fillStyle = color
  ctx.fillRect(x - size / 2, y - size, size, size)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1
  ctx.strokeRect(x - size / 2, y - size, size, size)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 10px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(label, x, y - size - 4)
}

function flashAfter(m: import('./monsters').Monster, time: number): boolean {
  return time - m.hitAt < 0.15
}

function shadeHex(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => {
    const out = f >= 0 ? v + (255 - v) * f : v * (1 + f)
    return Math.max(0, Math.min(255, Math.round(out)))
  }
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`
}

// one raven wing, pivoting at the shoulder; drawn far then near
function drawRavenWing(ctx: CanvasRenderingContext2D, hover: number, flap: number): void {
  ctx.save()
  ctx.translate(-2, -19 + hover)
  ctx.rotate(flap)
  ctx.fillStyle = '#232a38'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-8, -10, 6, -16)
  ctx.quadraticCurveTo(3, -5, 0, 3)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,130,160,0.45)'
  ctx.lineWidth = 0.8
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.moveTo(-1 + i * 2, -1 - i * 2)
    ctx.quadraticCurveTo(-3 + i * 3, -5 - i * 3, 2 + i * 1.5, -12 - i * 1.5)
    ctx.stroke()
  }
  ctx.restore()
}

function drawPortal(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  label: string,
  camX: number,
  camY: number,
  time: number,
) {
  const s = worldToScreen(wx + 0.5, wy + 0.5)
  const x = s.x - camX
  const y = s.y - camY
  const pulse = 0.75 + Math.sin(time * 3) * 0.25

  ctx.save()
  ctx.globalAlpha = 0.5 * pulse
  const grad = ctx.createRadialGradient(x, y - 14, 2, x, y - 14, 26 * pulse)
  grad.addColorStop(0, '#c9e8ff')
  grad.addColorStop(1, 'rgba(90,140,220,0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.ellipse(x, y - 14, 22 * pulse, 30 * pulse, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalAlpha = 0.85
  ctx.strokeStyle = '#a8c8ff'
  ctx.lineWidth = 2.5
  ctx.setLineDash([9, 7])
  ctx.lineDashOffset = -time * 26
  ctx.beginPath()
  ctx.ellipse(x, y, 24, 12, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  // inner swirl arcs rotating opposite
  ctx.globalAlpha = 0.55
  ctx.strokeStyle = '#d9ecff'
  ctx.lineWidth = 1.6
  for (let i = 0; i < 2; i++) {
    const a0 = time * (i === 0 ? 2.2 : -1.6) + i * 2
    ctx.beginPath()
    ctx.ellipse(x, y - 14 - i * 6, 12 - i * 4, 16 - i * 5, 0, a0, a0 + 2.2)
    ctx.stroke()
  }
  // vertical light beam
  const beam = ctx.createLinearGradient(x, y - 46, x, y)
  beam.addColorStop(0, 'rgba(168,200,255,0)')
  beam.addColorStop(1, `rgba(168,200,255,${0.28 * pulse})`)
  ctx.fillStyle = beam
  ctx.beginPath()
  ctx.moveTo(x - 10 * pulse, y - 6)
  ctx.lineTo(x + 10 * pulse, y - 6)
  ctx.lineTo(x + 15 * pulse, y - 48)
  ctx.lineTo(x - 15 * pulse, y - 48)
  ctx.closePath()
  ctx.fill()
  ctx.globalAlpha = 0.9
  ctx.fillStyle = '#e8ecf4'
  ctx.font = 'bold 12px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText(label, x, y - 44)
  ctx.restore()
}

// Per-class Norse dress, loosely grounded in saga-era clothing: the
// vanguard wears mail and a nasal helm, the warden a hooded hunting
// tunic, the seiðr-worker a deep rune-robe, the völva a cat-skin shawl
// and headband amulet, the smith a leather apron and beard, the
// shadewalker a wolf-pelt hood over dark leather.
interface HeroLook {
  legs: string
  boots: string
  sleeves: string
  torso: string
  trim: string
  belt: string
  style: 'mail' | 'tunic' | 'robe'
  head: 'nasal' | 'hood' | 'headband' | 'pelt' | 'topknot'
  hood?: string
  hair: string
  beard?: string
  cloak?: 'fur' | 'mantle' | 'shawl' | 'tattered'
}

const HERO_LOOKS: Record<string, HeroLook> = {
  vanguard: {
    legs: '#3a3f4c', boots: '#4e3424', sleeves: '#5a6474',
    torso: '#6b7488', trim: '#8a92a0', belt: '#4e3424',
    style: 'mail', head: 'nasal', hair: '#b98a4e', beard: '#b98a4e',
    cloak: 'fur',
  },
  warden: {
    legs: '#4a4436', boots: '#4e3424', sleeves: '#7a8a5c',
    torso: '#5a6e42', trim: '#3c4a30', belt: '#3c3428',
    style: 'tunic', head: 'hood', hood: '#4e5e3a', hair: '#6e4a2a',
    cloak: 'mantle',
  },
  seidr: {
    legs: '#2e2a40', boots: '#332e48', sleeves: '#4a4266',
    torso: '#3c3456', trim: '#8a72c8', belt: '#2a2440',
    style: 'robe', head: 'hood', hood: '#2e2a48', hair: '#9aa0ac', beard: '#9aa0ac',
  },
  volva: {
    legs: '#4e3c2c', boots: '#4e3424', sleeves: '#a8783c',
    torso: '#8a5c34', trim: '#c9a45c', belt: '#4e4034',
    style: 'robe', head: 'headband', hair: '#d9d2c2',
    cloak: 'shawl',
  },
  smith: {
    legs: '#4a3a2c', boots: '#5c4630', sleeves: '#e8cba0',
    torso: '#7a5636', trim: '#5c4630', belt: '#3e3226',
    style: 'tunic', head: 'topknot', hair: '#7a4a2c', beard: '#7a4a2c',
  },
  shadewalker: {
    legs: '#262e3c', boots: '#1e242e', sleeves: '#3e4a5e',
    torso: '#333e4e', trim: '#8ab8ff', belt: '#1e242e',
    style: 'tunic', head: 'pelt', hair: '#2a2620',
    cloak: 'tattered',
  },
}

export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  classColor: string,
  camX: number,
  camY: number,
) {
  const p = g.player
  const s = worldToScreen(p.x, p.y)
  const x = s.x - camX
  const y = s.y - camY
  const walking = p.moving
  const walkT = g.t * 9
  const legSwing = walking ? Math.sin(walkT) * 3.2 : 0
  const armSwing = walking ? Math.sin(walkT + Math.PI) * 2.5 : 0
  const bob = walking ? Math.abs(Math.sin(walkT)) * 1.6 : Math.sin(g.t * 2) * 0.8
  const breathe = walking ? 0 : Math.sin(g.t * 2.4) * 0.5
  // mirror around the hero's vertical axis so they face travel direction
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(CHAR_SCALE * (p.facing || 1), CHAR_SCALE)

  const equip = g.char.equipment
  const armorDef = equip.armor ? EQUIPMENT[equip.armor.defId] : null
  const headDef = equip.headgear ? EQUIPMENT[equip.headgear.defId] : null
  const accDef = equip.accessory ? EQUIPMENT[equip.accessory.defId] : null
  const bootsDef = equip.boots ? EQUIPMENT[equip.boots.defId] : null
  const tier = g.char.jobTier

  // weapon-based aura: relic weapons project their skill's element
  // (embers, frost motes, wind streaks, shadow wisps, holy sparkles);
  // legendary/mythic non-relics glow with their rare-metal color
  const weaponDef = equip.weapon ? EQUIPMENT[equip.weapon.defId] : null
  const relicElem = weaponDef?.skill ? GEAR_SKILLS[weaponDef.skill]?.element : null
  const auraColor = relicElem
    ? EYE_GLOW[relicElem]
    : weaponDef?.rarity === 'mythic'
      ? '#7df0d8'
      : weaponDef?.rarity === 'legendary'
        ? '#ffd76b'
        : null
  const auraAlpha = relicElem ? 0.26 : 0.19
  if (auraColor) {
    // NOTE: we're inside the hero's translate+scale context — all coords
    // here are LOCAL to the hero. Absolute coords would render at double
    // position (off-screen), which hid the whole aura before.
    paintAura(ctx, 0, -16, 30, auraColor, auraAlpha + Math.sin(g.t * 2.6) * 0.05)
    // pulsing ring at the feet — the clearest tell of an enchanted weapon
    ctx.globalAlpha = 0.45 + Math.sin(g.t * 3) * 0.18
    ctx.strokeStyle = auraColor
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 5; i++) {
      const pAge = ((g.t * 1.5 + i * 0.22) % 1)
      const px = Math.sin(g.t * 2.2 + i * 2.1) * (9 + i * 2.5)
      const py = -4 - pAge * 32
      ctx.globalAlpha = (1 - pAge) * 0.85
      ctx.fillStyle = auraColor
      ctx.beginPath()
      ctx.arc(px, py, 2.2 - pAge, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // Tier-2 aura; Tier-3: golden-glow ascendance (behind everything)
  if (tier >= 2) {
    ctx.fillStyle = 'rgba(232,200,119,0.16)'
    ctx.beginPath()
    ctx.arc(x, y - 14 + bob, 24 + Math.sin(g.t * 3) * 2, 0, Math.PI * 2)
    ctx.fill()
  }
  if (tier >= 3) {
    ctx.fillStyle = 'rgba(255,240,200,0.14)'
    ctx.beginPath()
    ctx.arc(x, y - 14 + bob, 32 + Math.sin(g.t * 2.4 + 1) * 3, 0, Math.PI * 2)
    ctx.fill()
  }

  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath()
  ctx.ellipse(x, y, 12, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // walking dust puffs at the feet
  if (walking) {
    for (let i = 0; i < 2; i++) {
      const puffAge = ((g.t * 3 + i * 0.5) % 1)
      const pdx = (i === 0 ? -1 : 1) * (5 + puffAge * 8)
      ctx.globalAlpha = 0.25 * (1 - puffAge)
      ctx.fillStyle = '#c9c0a8'
      ctx.beginPath()
      ctx.arc(x + pdx, y - 1, 2.5 + puffAge * 3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // fate ring
  ctx.strokeStyle = 'rgba(232,200,119,0.7)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(x, y, 13, 6, 0, 0, Math.PI * 2)
  ctx.stroke()

  const look = HERO_LOOKS[g.char.classId] ?? HERO_LOOKS.vanguard

  // legs (animated) — wrapped cloth, tinted per class
  ctx.fillStyle = look.legs
  ctx.beginPath()
  ctx.roundRect(-5.5 + legSwing, -9 + bob, 4.6, 10, 2)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(1 - legSwing, -9 + bob, 4.6, 10, 2)
  ctx.fill()
  // boots with a fur cuff
  ctx.fillStyle = look.boots
  ctx.beginPath()
  ctx.roundRect(-6 + legSwing, -2 + bob, 5.4, 3.4, 1.4)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(0.6 - legSwing, -2 + bob, 5.4, 3.4, 1.4)
  ctx.fill()
  // fur cuffs — tinted by equipped boots when present
  ctx.fillStyle = bootsDef ? RARITY_COLORS[bootsDef.rarity] : 'rgba(233,226,206,0.5)'
  ctx.fillRect(-6 + legSwing, -2.6 + bob, 5.4, 1.2)
  ctx.fillRect(0.6 - legSwing, -2.6 + bob, 5.4, 1.2)

  // vanguard: painted round shield slung across the back
  if (g.char.classId === 'vanguard') {
    ctx.fillStyle = '#5a4632'
    ctx.beginPath()
    ctx.arc(-9, -17 + bob, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#8a92a0'
    ctx.lineWidth = 1.6
    ctx.stroke()
    // sun-wheel facing outward
    ctx.fillStyle = '#c9d8f4'
    ctx.beginPath()
    ctx.arc(-9, -17 + bob, 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#c9d8f4'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-9, -21.5 + bob)
    ctx.lineTo(-9, -12.5 + bob)
    ctx.moveTo(-13.5, -17 + bob)
    ctx.lineTo(-4.5, -17 + bob)
    ctx.stroke()
  }
  // warden: quiver with a few arrows behind the shoulder
  if (g.char.classId === 'warden') {
    ctx.fillStyle = '#5c4630'
    ctx.beginPath()
    ctx.roundRect(-15, -23 + bob, 4.5, 13, 2)
    ctx.fill()
    ctx.strokeStyle = '#8a6d3c'
    ctx.lineWidth = 1.2
    for (let i = 0; i < 3; i++) {
      const ax = -14 + i * 1.6
      ctx.beginPath()
      ctx.moveTo(ax, -23 + bob)
      ctx.lineTo(ax + 1, -29 + bob)
      ctx.stroke()
      ctx.fillStyle = '#d9d2c2'
      ctx.beginPath()
      ctx.arc(ax + 1, -29.6 + bob, 1.1, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // class cloak, draped behind the torso (fur, shawl, mantle...)
  if (look.cloak === 'fur') {
    ctx.fillStyle = '#7d3c3c'
    ctx.beginPath()
    ctx.roundRect(-10, -27 + bob, 20, 16, 7)
    ctx.fill()
    // fur fringe along the collar
    ctx.fillStyle = '#e8dcc0'
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      ctx.arc(-8 + i * 3.2, -27 + bob, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (look.cloak === 'mantle') {
    ctx.fillStyle = '#8a6d4a'
    ctx.beginPath()
    ctx.roundRect(-9, -26 + bob, 18, 8, 4)
    ctx.fill()
    ctx.strokeStyle = 'rgba(233,226,206,0.6)'
    ctx.lineWidth = 1
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.moveTo(-7 + i * 3.6, -21 + bob)
      ctx.lineTo(-6.4 + i * 3.6, -18.5 + bob)
      ctx.stroke()
    }
  } else if (look.cloak === 'shawl') {
    // völva's cat-skin shawl falling on both sides, striped
    ctx.fillStyle = '#4e4034'
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(side * 8, -24 + bob)
      ctx.quadraticCurveTo(side * 12, -14 + bob, side * 10, -4 + bob)
      ctx.lineTo(side * 4.5, -4 + bob)
      ctx.quadraticCurveTo(side * 6.5, -14 + bob, side * 5.5, -22 + bob)
      ctx.closePath()
      ctx.fill()
    }
    ctx.strokeStyle = 'rgba(38,30,22,0.8)'
    ctx.lineWidth = 1.1
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const sy = -20 + i * 4 + bob
        ctx.beginPath()
        ctx.moveTo(side * (7 + (1 - i) * 0.6), sy)
        ctx.lineTo(side * (10.5 - i * 0.6), sy)
        ctx.stroke()
      }
    }
  } else if (look.cloak === 'tattered') {
    ctx.fillStyle = 'rgba(38,46,60,0.92)'
    ctx.beginPath()
    ctx.moveTo(-9, -25 + bob)
    ctx.lineTo(9, -25 + bob)
    ctx.lineTo(9, -16 + bob)
    ctx.lineTo(6, -10 + bob)
    ctx.lineTo(3, -15 + bob)
    ctx.lineTo(0, -9 + bob)
    ctx.lineTo(-3, -15 + bob)
    ctx.lineTo(-6, -10 + bob)
    ctx.lineTo(-9, -16 + bob)
    ctx.closePath()
    ctx.fill()
  }

  // back arm (behind torso)
  ctx.fillStyle = shadeHex(look.sleeves, -0.25)
  ctx.beginPath()
  ctx.roundRect(-9.5 + armSwing * 0.6, -22 + bob, 4, 12, 2)
  ctx.fill()

  // torso: mail shirt, leather tunic, or flaring robe
  const torsoColor = armorDef ? shadeHex(look.torso, -0.15) : look.torso
  if (look.style === 'robe') {
    ctx.fillStyle = torsoColor
    ctx.beginPath()
    ctx.moveTo(-6.5, -25 + bob)
    ctx.lineTo(6.5, -25 + bob)
    ctx.quadraticCurveTo(8.5, -13 + bob, 9.5, -2 + bob)
    ctx.lineTo(-9.5, -2 + bob)
    ctx.quadraticCurveTo(-8.5, -13 + bob, -6.5, -25 + bob)
    ctx.closePath()
    ctx.fill()
    // hem band + woven trim down the chest with rune ticks
    ctx.fillStyle = look.trim
    ctx.beginPath()
    ctx.moveTo(-9.5, -5.5 + bob)
    ctx.lineTo(9.5, -5.5 + bob)
    ctx.lineTo(9.1, -3 + bob)
    ctx.lineTo(-9.1, -3 + bob)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = look.trim
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, -23 + bob)
    ctx.lineTo(0, -7 + bob)
    ctx.stroke()
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(-1.8, -20 + i * 4 + bob)
      ctx.lineTo(1.8, -19 + i * 4 + bob)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(12,18,30,0.55)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-6.5, -25 + bob)
    ctx.lineTo(6.5, -25 + bob)
    ctx.quadraticCurveTo(8.5, -13 + bob, 9.5, -2 + bob)
    ctx.lineTo(-9.5, -2 + bob)
    ctx.quadraticCurveTo(-8.5, -13 + bob, -6.5, -25 + bob)
    ctx.closePath()
    ctx.stroke()
    if (armorDef) {
      ctx.strokeStyle = RARITY_COLORS[armorDef.rarity]
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(-6.5, -25 + bob)
      ctx.lineTo(6.5, -25 + bob)
      ctx.quadraticCurveTo(8.5, -13 + bob, 9.5, -2 + bob)
      ctx.lineTo(-9.5, -2 + bob)
      ctx.quadraticCurveTo(-8.5, -13 + bob, -6.5, -25 + bob)
      ctx.closePath()
      ctx.stroke()
    }
  } else {
    ctx.fillStyle = torsoColor
    ctx.beginPath()
    ctx.roundRect(-7.5, -25 + bob + breathe * 0.4, 15, 17, 5)
    ctx.fill()
    if (look.style === 'mail') {
      // mail shimmer: faint horizontal rings
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'
      ctx.lineWidth = 0.8
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(-6.5, -21 + i * 4 + bob)
        ctx.lineTo(6.5, -21.5 + i * 4 + bob)
        ctx.stroke()
      }
    } else {
      // tunic: crossed lacing on the chest
      ctx.strokeStyle = look.trim
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(-1.5, -24 + bob)
      ctx.lineTo(1.5, -12 + bob)
      ctx.moveTo(1.5, -24 + bob)
      ctx.lineTo(-1.5, -12 + bob)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(12,18,30,0.55)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(-7.5, -25 + bob, 15, 17, 5)
    ctx.stroke()
    if (armorDef) {
      ctx.strokeStyle = RARITY_COLORS[armorDef.rarity]
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.roundRect(-7.5, -25 + bob, 15, 17, 5)
      ctx.stroke()
    }
  }
  // smith: heavy leather apron over the tunic
  if (g.char.classId === 'smith') {
    ctx.fillStyle = '#3e3226'
    ctx.beginPath()
    ctx.moveTo(-5.5, -22 + bob)
    ctx.lineTo(5.5, -22 + bob)
    ctx.lineTo(6.5, -8 + bob)
    ctx.lineTo(-6.5, -8 + bob)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#5c4630'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(-5, -22 + bob)
    ctx.lineTo(-3.5, -26.5 + bob)
    ctx.moveTo(5, -22 + bob)
    ctx.lineTo(3.5, -26.5 + bob)
    ctx.stroke()
    ctx.fillStyle = '#8a8f98'
    ctx.fillRect(-1.6, -20.5 + bob, 3.2, 2.4)
  }
  ctx.fillStyle = 'rgba(255,255,255,0.14)'
  ctx.beginPath()
  ctx.roundRect(-6, -24 + bob, 5.5, 14, 4)
  ctx.fill()
  // belt with a gold buckle
  ctx.fillStyle = look.belt
  ctx.beginPath()
  ctx.roundRect(-7.5, -12 + bob, 15, 3.4, 1.5)
  ctx.fill()
  ctx.fillStyle = '#ffd76b'
  ctx.beginPath()
  ctx.arc(0, -10.4 + bob, 1.6, 0, Math.PI * 2)
  ctx.fill()

  // accessory glint on the chest
  if (accDef) {
    ctx.fillStyle = 'rgba(255,215,107,0.9)'
    ctx.beginPath()
    ctx.arc(-3, -20 + bob, 1.6, 0, Math.PI * 2)
    ctx.fill()
  }

  // front arm (swings, reaches for the weapon)
  ctx.fillStyle = look.sleeves
  ctx.beginPath()
  ctx.roundRect(4.5 - armSwing * 0.6, -22 + bob, 4.2, 12, 2)
  ctx.fill()

  // Tier 1: a gold brooch clasping the class cloak — classes without a
  // cloak keep the classic cape so progression still reads
  if (tier >= 1) {
    if (look.cloak) {
      ctx.fillStyle = '#ffd76b'
      ctx.beginPath()
      ctx.arc(6.5, -25 + bob, 1.9, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(120,80,20,0.8)'
      ctx.lineWidth = 0.8
      ctx.stroke()
    } else {
      ctx.fillStyle = 'rgba(140,62,92,0.85)'
      ctx.beginPath()
      ctx.roundRect(-8, -24 + bob - legSwing * 0.3, 16, 12, 4)
      ctx.fill()
    }
  }

  // head: skin, shading, per-class headwear, face
  const hy = -31 + bob
  // the völva's long hair falls behind the head
  if (look.head === 'headband') {
    ctx.fillStyle = look.hair
    ctx.beginPath()
    ctx.roundRect(-8, hy - 4, 16, 14, 6)
    ctx.fill()
  }
  ctx.fillStyle = '#e8cba0'
  ctx.beginPath()
  ctx.arc(0, hy, 6.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = 'rgba(12,18,30,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(0, hy, 6.4, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(180,140,100,0.55)'
  ctx.beginPath()
  ctx.arc(1.6, hy + 1.4, 4.6, 0, Math.PI * 2)
  ctx.fill()

  switch (look.head) {
    case 'nasal': {
      // hair fringe peeking out under the helm
      ctx.fillStyle = look.hair
      ctx.beginPath()
      ctx.roundRect(-6.4, hy - 3.4, 12.8, 2.6, 1.2)
      ctx.fill()
      // saga-era nasal helm: dome, brow rim, nose guard, rivets
      ctx.fillStyle = '#7a828e'
      ctx.beginPath()
      ctx.arc(0, hy - 1.4, 6.8, Math.PI * 1.02, Math.PI * 1.98)
      ctx.fill()
      ctx.fillRect(-6.8, hy - 1.8, 13.6, 2)
      ctx.fillRect(0.4, hy - 1.8, 2, 5.6)
      ctx.fillStyle = '#4e545e'
      ctx.beginPath()
      ctx.arc(-4.6, hy - 4.6, 0.8, 0, Math.PI * 2)
      ctx.arc(4.6, hy - 4.6, 0.8, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'hood': {
      // deep hood; the face inside falls into shadow
      ctx.fillStyle = look.hood ?? look.torso
      ctx.beginPath()
      ctx.moveTo(-9, hy + 6)
      ctx.quadraticCurveTo(-10.5, hy - 9, 0, hy - 9.5)
      ctx.quadraticCurveTo(10.5, hy - 9, 9, hy + 6)
      ctx.quadraticCurveTo(5, hy + 8.5, 0, hy + 8)
      ctx.quadraticCurveTo(-5, hy + 8.5, -9, hy + 6)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#d6b48c'
      ctx.beginPath()
      ctx.ellipse(0.6, hy + 1.4, 4.8, 5, 0, 0, Math.PI * 2)
      ctx.fill()
      // hood rim highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(-8, hy + 4)
      ctx.quadraticCurveTo(-9, hy - 7.5, 0, hy - 8)
      ctx.stroke()
      break
    }
    case 'headband': {
      // swept-back hair + woven headband with a hanging amulet
      ctx.fillStyle = look.hair
      ctx.beginPath()
      ctx.arc(0, hy - 1.4, 6.6, Math.PI * 1.0, Math.PI * 2.0)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(-7.4, hy - 4, 5, 9, 2)
      ctx.fill()
      ctx.fillStyle = '#4e4034'
      ctx.fillRect(-6.4, hy - 4.4, 12.8, 2)
      ctx.strokeStyle = '#c9a45c'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(0, hy - 2.4)
      ctx.lineTo(0, hy + 0.6)
      ctx.stroke()
      ctx.fillStyle = '#ffd76b'
      ctx.beginPath()
      ctx.arc(0, hy + 1.4, 1.3, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'pelt': {
      // wolf-pelt hood: ears on top, fur tips along the rim
      ctx.fillStyle = '#4e4452'
      ctx.beginPath()
      ctx.moveTo(-8.5, hy + 5)
      ctx.quadraticCurveTo(-9.5, hy - 8, 0, hy - 9)
      ctx.quadraticCurveTo(9.5, hy - 8, 8.5, hy + 5)
      ctx.quadraticCurveTo(4, hy + 8, 0, hy + 7.5)
      ctx.quadraticCurveTo(-4, hy + 8, -8.5, hy + 5)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#5d5464'
      ctx.beginPath()
      ctx.moveTo(-6.5, hy - 6.5)
      ctx.lineTo(-9, hy - 12.5)
      ctx.lineTo(-3, hy - 8)
      ctx.closePath()
      ctx.moveTo(6.5, hy - 6.5)
      ctx.lineTo(9, hy - 12.5)
      ctx.lineTo(3, hy - 8)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(210,205,220,0.5)'
      ctx.lineWidth = 1
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(-7.5 + i * 5, hy + 4.5)
        ctx.lineTo(-7 + i * 5, hy + 6.8)
        ctx.stroke()
      }
      break
    }
    case 'topknot': {
      // swept hair + topknot tied above
      ctx.fillStyle = look.hair
      ctx.beginPath()
      ctx.arc(0, hy - 1.6, 6.4, Math.PI * 1.02, Math.PI * 1.98)
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(-6.4, hy - 3.4, 5.4, 3.2, 1.6)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(-1, hy - 9, 2.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(30,20,14,0.7)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(-3, hy - 7.6)
      ctx.lineTo(1.4, hy - 7.9)
      ctx.stroke()
      break
    }
  }

  // eye
  ctx.fillStyle = '#1d2126'
  ctx.beginPath()
  ctx.arc(2.6, hy + 0.4, 0.9, 0, Math.PI * 2)
  ctx.fill()

  // beards: braided chin beard, or a full beard across the jaw
  if (look.beard) {
    ctx.fillStyle = look.beard
    if (look.head === 'nasal' || look.head === 'hood') {
      ctx.beginPath()
      ctx.moveTo(-1, hy + 4)
      ctx.quadraticCurveTo(1, hy + 9.5, 4.5, hy + 8)
      ctx.quadraticCurveTo(3, hy + 5.5, 4, hy + 3.5)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#ffd76b'
      ctx.beginPath()
      ctx.arc(2.4, hy + 7.2, 0.9, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.roundRect(-3.5, hy + 2.5, 10, 6.5, 3)
      ctx.fill()
      ctx.strokeStyle = 'rgba(30,20,14,0.5)'
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(0.5, hy + 3.5)
      ctx.lineTo(0.5, hy + 8)
      ctx.moveTo(3.5, hy + 3.5)
      ctx.lineTo(3.5, hy + 7.5)
      ctx.stroke()
    }
  }

  // headgear: dome + brim in the item's rarity color
  if (headDef) {
    ctx.fillStyle = RARITY_COLORS[headDef.rarity]
    ctx.beginPath()
    ctx.arc(0, hy - 1.8, 6.6, Math.PI, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(-8.6, hy - 2.4, 17.2, 2.6, 1.3)
    ctx.fill()
  }

  // Tier-2 circlet over the hair/headgear
  if (tier >= 2) {
    ctx.strokeStyle = '#ffd76b'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.arc(0, hy - 2.4, 6.6, Math.PI * 1.08, Math.PI * 1.92)
    ctx.stroke()
  }

  // class pip (identity without changing the uniform style)
  ctx.fillStyle = classColor
  ctx.beginPath()
  ctx.arc(0, hy - 10, 2.4, 0, Math.PI * 2)
  ctx.fill()

  // front veil of the weapon aura — a faint enchantment glow over the hero
  if (auraColor) paintAura(ctx, 0, -14, 26, auraColor, 0.15 + Math.sin(g.t * 3) * 0.04)

  ctx.restore() // end hero mirror

  drawHeroWeapon(ctx, g, x, y, bob, classColor, CHAR_SCALE, p.facing || 1)
}

function drawHeroWeapon(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  x: number,
  y: number,
  bob: number,
  _classColor: string,
  scale = 1,
  facing = 1,
) {
  const cls = g.char.classId
  // clamp! attackCd decrements forever, so an unclamped swing drew the
  // weapon blades with effectively unlimited length after a few minutes
  const swing = Math.max(0, Math.min(1, 1 - g.attackCd * 3)) // 1 right after firing
  const weaponDefId = g.char.equipment.weapon?.defId
  const wdef = weaponDefId ? EQUIPMENT[weaponDefId] : null
  const tint = wdef ? RARITY_COLORS[wdef.rarity] : null
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale * facing, scale)
  ctx.translate(-x, -y)

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(swing * 0.35 * facing) // weapon arc on attack

  if (cls === 'warden') {
    // bow: arc + string that draws back + nocked arrow
    const bowX = 13
    const bowY = -16 + bob
    ctx.strokeStyle = tint ?? '#6e4a2a'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(bowX, bowY, 10, -Math.PI / 2.6, Math.PI / 2.6)
    ctx.stroke()
    const draw = Math.min(1, Math.max(0, g.attackCd * 1.6))
    const pull = draw * 6
    ctx.strokeStyle = '#d9d2c2'
    ctx.lineWidth = 1
    const tipY1 = bowY + Math.sin(-Math.PI / 2.6) * 10
    const tipY2 = bowY + Math.sin(Math.PI / 2.6) * 10
    ctx.beginPath()
    ctx.moveTo(bowX + Math.cos(-Math.PI / 2.6) * 10, bowY + tipY1)
    ctx.lineTo(bowX - 4 - pull, bowY)
    ctx.lineTo(bowX + Math.cos(Math.PI / 2.6) * 10, bowY + tipY2)
    ctx.stroke()
    // nocked arrow, flies forward on release
    ctx.strokeStyle = '#8a6d3c'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(bowX - 4 - pull, bowY)
    ctx.lineTo(bowX + 12 - pull, bowY)
    ctx.stroke()
    ctx.fillStyle = '#d9d2c2'
    ctx.beginPath()
    ctx.moveTo(bowX + 12 - pull, bowY)
    ctx.lineTo(bowX + 15 - pull, bowY - 2)
    ctx.lineTo(bowX + 15 - pull, bowY + 2)
    ctx.closePath()
    ctx.fill()
  } else if (cls === 'volva') {
    // the völva's seiðr-staff: iron-black shaft crowned with brass knobs
    const staffX = 9
    ctx.strokeStyle = '#332e2a'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(staffX, 4)
    ctx.lineTo(staffX, -26 + bob)
    ctx.stroke()
    ctx.fillStyle = '#c9a45c'
    ctx.beginPath()
    ctx.arc(staffX, -28 + bob, 3.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8c877'
    ctx.beginPath()
    ctx.arc(staffX, -28 + bob, 1.6, 0, Math.PI * 2)
    ctx.fill()
    // small charm disks hung under the crown
    ctx.lineWidth = 0.8
    for (let i = -1; i <= 1; i++) {
      const sway = Math.sin(g.t * 3 + i) * 0.8
      ctx.beginPath()
      ctx.moveTo(staffX + i * 2.2, -25 + bob)
      ctx.lineTo(staffX + i * 2.2 + sway, -21 + bob)
      ctx.stroke()
      ctx.fillStyle = '#c9a45c'
      ctx.beginPath()
      ctx.arc(staffX + i * 2.2 + sway, -20.4 + bob, 1.1, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (cls === 'seidr') {
    // carved gandr: rune marks down the shaft + glowing orb
    const staffX = 9
    ctx.strokeStyle = '#4a3a2c'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(staffX, 4)
    ctx.lineTo(staffX, -26 + bob)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(176,140,255,0.8)'
    ctx.lineWidth = 0.9
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(staffX - 1.4, -8 + i * 6 + bob)
      ctx.lineTo(staffX + 1.4, -7 + i * 6 + bob)
      ctx.stroke()
    }
    const glow = g.attackCd > 0 ? 1.6 : 1
    ctx.fillStyle = '#b08cff'
    ctx.beginPath()
    ctx.arc(staffX, -29 + bob, 3.2 * glow, 0, Math.PI * 2)
    ctx.fill()
  } else if (cls === 'smith') {
    // hammer
    ctx.strokeStyle = '#4a3a2c'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(10, -4 + bob)
    ctx.lineTo(16, -24 + bob)
    ctx.stroke()
    ctx.fillStyle = tint ?? '#6b7883'
    ctx.fillRect(11, -30 + bob, 11, 8)
  } else if (cls === 'shadewalker') {
    // seax: single-edged broken-back knives
    const seax = (mx: number, my: number, dir: number) => {
      ctx.fillStyle = '#4e3424'
      ctx.fillRect(mx - 1.2, my + 2, 2.4, 4)
      ctx.fillStyle = tint ?? '#cfd8e2'
      ctx.beginPath()
      ctx.moveTo(mx, my + 3)
      ctx.lineTo(mx + dir * 9, my - 7 - swing * 4)
      ctx.lineTo(mx + dir * 6.5, my - 5.5 - swing * 4)
      ctx.lineTo(mx - dir * 1.5, my + 2)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(mx + dir * 1.5, my + 1)
      ctx.lineTo(mx + dir * 8, my - 6 - swing * 4)
      ctx.stroke()
    }
    seax(9, -16 + bob, 1)
    seax(-9, -14 + bob, -1)
  } else {
    // vanguard + default: sword and guard
    ctx.fillStyle = tint ?? '#cfd8e2'
    ctx.beginPath()
    ctx.roundRect(9, -32 + bob - swing * 3, 3.4, 18, 1.5)
    ctx.fill()
    ctx.fillStyle = '#e8c877'
    ctx.fillRect(7, -15 + bob, 8, 2.6)
  }

  ctx.restore()
  ctx.restore()
}


function drawNpc(
  ctx: CanvasRenderingContext2D,
  npc: { x: number; y: number; name: string; kind: string; color: string },
  camX: number,
  camY: number,
  time: number,
) {
  const s = worldToScreen(npc.x, npc.y)
  const x = s.x - camX
  const y = s.y - camY
  const bob = Math.sin(time * 1.6 + npc.x) * 1.2
  const breathe = Math.sin(time * 2.2 + npc.y) * 0.8
  const dark = shadeHex(npc.color, -0.35)
  const light = shadeHex(npc.color, 0.3)
  const skin = '#e8cba0'

  // ---- role props: a little scene beside each villager
  if (npc.kind === 'shop') {
    // market stall: awning, table, goods
    const sx = x - 34
    ctx.fillStyle = '#5c4a34'
    ctx.fillRect(sx - 2, y - 22, 4, 22)
    ctx.fillRect(sx + 30, y - 22, 4, 22)
    ctx.fillStyle = '#7a5c3c'
    ctx.fillRect(sx - 6, y - 14, 44, 5)
    // awning stripes
    const awn = ctx.createLinearGradient(sx - 8, 0, sx + 40, 0)
    awn.addColorStop(0, '#a8423c'); awn.addColorStop(0.5, '#e8e2d2'); awn.addColorStop(1, '#a8423c')
    ctx.fillStyle = awn
    ctx.beginPath()
    ctx.moveTo(sx - 10, y - 30)
    ctx.lineTo(sx + 42, y - 30)
    ctx.lineTo(sx + 38, y - 38)
    ctx.lineTo(sx - 6, y - 38)
    ctx.closePath()
    ctx.fill()
    // goods on the table
    ctx.fillStyle = '#c9a86a'
    ctx.beginPath(); ctx.arc(sx + 6, y - 18, 3.2, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#8fdc6a'
    ctx.beginPath(); ctx.arc(sx + 16, y - 18, 3, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#6ab8f0'
    ctx.beginPath(); ctx.arc(sx + 26, y - 18, 3, 0, Math.PI * 2); ctx.fill()
  } else if (npc.kind === 'smith') {
    // anvil + forge glow
    const ax = x + 30
    ctx.fillStyle = '#4a3a2c'
    ctx.fillRect(ax - 4, y - 10, 8, 10)
    ctx.fillStyle = '#5a5a64'
    ctx.beginPath()
    ctx.roundRect(ax - 12, y - 18, 24, 8, 3)
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(ax - 8, y - 22, 16, 5, 2)
    ctx.fill()
    paintAura(ctx, ax, y - 26, 12, '#ff9a4a', 0.25 + Math.sin(time * 5) * 0.12)
  } else if (npc.kind === 'healer') {
    // small stone shrine with rippling water
    const fx = x - 26
    ctx.fillStyle = '#8a929e'
    ctx.beginPath()
    ctx.ellipse(fx, y - 4, 14, 6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#5aa8d8'
    ctx.beginPath()
    ctx.ellipse(fx, y - 5, 11, 4.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.5 + Math.sin(time * 3) * 0.2
    ctx.strokeStyle = '#bfe4ff'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.ellipse(fx, y - 5, 6 + Math.sin(time * 2) * 2, 2.5, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#9aa4ae'
    ctx.beginPath()
    ctx.roundRect(fx - 2.5, y - 20, 5, 16, 2)
    ctx.fill()
  } else if (npc.kind === 'trainer') {
    // glowing rune monolith
    const mx = x + 28
    ctx.fillStyle = '#6a707c'
    ctx.beginPath()
    ctx.moveTo(mx - 7, y)
    ctx.lineTo(mx - 5, y - 34)
    ctx.lineTo(mx + 5, y - 34)
    ctx.lineTo(mx + 7, y)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#a8c8ff'
    ctx.globalAlpha = 0.6 + Math.sin(time * 2.8) * 0.3
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(mx - 2, y - 26)
    ctx.lineTo(mx + 2, y - 20)
    ctx.moveTo(mx + 1, y - 27)
    ctx.lineTo(mx - 1, y - 16)
    ctx.stroke()
    ctx.globalAlpha = 1
  } else if (npc.kind === 'board') {
    // standing quest board with hanging notices
    const bx = x
    ctx.fillStyle = '#5c4a34'
    ctx.fillRect(bx - 10, y - 26, 3.4, 26)
    ctx.fillRect(bx + 7, y - 26, 3.4, 26)
    ctx.fillStyle = '#7a5c3c'
    ctx.beginPath()
    ctx.roundRect(bx - 16, y - 40, 32, 20, 3)
    ctx.fill()
    ctx.strokeStyle = '#4a3a2c'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.fillStyle = '#e8e2d2'
    for (let i = 0; i < 3; i++) {
      const pn = Math.sin(time * 1.5 + i * 2) * 0.06
      ctx.save()
      ctx.translate(bx - 9 + i * 9, y - 30)
      ctx.rotate(pn)
      ctx.fillRect(-2.6, -5, 5.2, 9)
      ctx.restore()
    }
    // the board has no villager — name only
    ctx.font = 'bold 10px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#e8ecf4'
    ctx.strokeStyle = 'rgba(10,14,22,0.8)'
    ctx.lineWidth = 3
    ctx.strokeText(npc.name, x, y - 48)
    ctx.fillText(npc.name, x, y - 48)
    return
  }

  // ---- the villager: legs, tunic, belt, arms, head with hair/hat
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath()
  ctx.ellipse(x, y, 11, 5, 0, 0, Math.PI * 2)
  ctx.fill()
  // legs
  ctx.fillStyle = '#3a342c'
  ctx.beginPath()
  ctx.roundRect(x - 5.5, y - 8, 4.4, 8, 2)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(x + 1.2, y - 8, 4.4, 8, 2)
  ctx.fill()
  // tunic (role color) with breathing sway + belt
  ctx.fillStyle = npc.color
  ctx.beginPath()
  ctx.roundRect(x - 7.5, y - 24 + bob, 15, 17, [5, 5, 3, 3])
  ctx.fill()
  ctx.fillStyle = light
  ctx.beginPath()
  ctx.roundRect(x - 7.5, y - 24 + bob, 15, 4.5, [5, 5, 0, 0])
  ctx.fill()
  ctx.fillStyle = dark
  ctx.fillRect(x - 7, y - 12 + bob, 14, 2.2)
  ctx.fillStyle = '#c9a86a'
  ctx.beginPath()
  ctx.arc(x, y - 11 + bob, 1.6, 0, Math.PI * 2)
  ctx.fill()
  // arms
  ctx.strokeStyle = npc.color
  ctx.lineWidth = 3.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - 7, y - 20 + bob)
  ctx.lineTo(x - 9.5, y - 12 + bob + Math.sin(time * 1.6 + npc.x) * 0.8)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + 7, y - 20 + bob)
  ctx.lineTo(x + 9.5, y - 12 + bob - Math.sin(time * 1.6 + npc.x) * 0.8)
  ctx.stroke()
  // head + hair/hat per role + face
  ctx.fillStyle = skin
  ctx.beginPath()
  ctx.arc(x, y - 29 + bob + breathe, 6, 0, Math.PI * 2)
  ctx.fill()
  if (npc.kind === 'shop') {
    // shawl hood
    ctx.fillStyle = dark
    ctx.beginPath()
    ctx.arc(x, y - 30 + bob + breathe, 6.4, Math.PI * 1.05, Math.PI * 1.95)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x - 6.4, y - 30 + bob + breathe)
    ctx.lineTo(x - 4, y - 20 + bob + breathe)
    ctx.lineTo(x + 4, y - 20 + bob + breathe)
    ctx.lineTo(x + 6.4, y - 30 + bob + breathe)
    ctx.closePath()
    ctx.globalAlpha = 0.85
    ctx.fill()
    ctx.globalAlpha = 1
  } else if (npc.kind === 'smith') {
    // bald + big beard
    ctx.strokeStyle = '#6b4a2c'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x, y - 27 + bob + breathe, 5, Math.PI * 0.15, Math.PI * 0.85)
    ctx.stroke()
    ctx.fillStyle = '#6b4a2c'
    ctx.beginPath()
    ctx.roundRect(x - 4.5, y - 26.5 + bob + breathe, 9, 5, 2)
    ctx.fill()
  } else if (npc.kind === 'healer') {
    // elder white veil
    ctx.fillStyle = '#e8e8ee'
    ctx.beginPath()
    ctx.arc(x, y - 30 + bob + breathe, 6.6, Math.PI, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x - 6.6, y - 30 + bob + breathe)
    ctx.lineTo(x - 5, y - 21 + bob + breathe)
    ctx.lineTo(x + 5, y - 21 + bob + breathe)
    ctx.lineTo(x + 6.6, y - 30 + bob + breathe)
    ctx.closePath()
    ctx.fill()
  } else if (npc.kind === 'trainer') {
    // wide-brim rune hat
    ctx.fillStyle = '#3a4050'
    ctx.beginPath()
    ctx.ellipse(x, y - 32 + bob + breathe, 9.5, 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(x - 5, y - 40 + bob + breathe, 10, 9, 3)
    ctx.fill()
    ctx.fillStyle = '#a8c8ff'
    ctx.globalAlpha = 0.5 + Math.sin(time * 3) * 0.3
    ctx.beginPath()
    ctx.arc(x, y - 36 + bob + breathe, 1.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  } else {
    ctx.fillStyle = dark
    ctx.beginPath()
    ctx.arc(x, y - 31 + bob + breathe, 5.4, Math.PI, Math.PI * 2)
    ctx.fill()
  }
  // eyes
  ctx.fillStyle = '#1d2126'
  ctx.beginPath()
  ctx.arc(x - 2, y - 29.5 + bob + breathe, 0.9, 0, Math.PI * 2)
  ctx.arc(x + 2, y - 29.5 + bob + breathe, 0.9, 0, Math.PI * 2)
  ctx.fill()

  // name plate
  ctx.font = 'bold 10px system-ui'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8ecf4'
  ctx.strokeStyle = 'rgba(10,14,22,0.8)'
  ctx.lineWidth = 3
  ctx.strokeText(npc.name, x, y - 46)
  ctx.fillText(npc.name, x, y - 46)
}

