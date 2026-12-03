import { useEffect, useRef } from 'react'
import { advance, castSkill, createGame, currentMap, respawnPlayer, setTarget, addFloat, type GameState } from './engine'
import { InputController } from './input'
import { audio } from './audio'
import { getMap } from './maps'
import { EQUIPMENT, RARITY_COLORS } from './items'
import { MONSTER_TYPES } from './monsters'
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
        advance(gg, 0.2)
        if (gg.sfx.length) {
          for (const name of gg.sfx) audio.play(name)
          gg.sfx.length = 0
        }
        render(ctx, gg, canvas, textures, camX, camY, classColor, input)
      }
      lastTickSeen = gg.tick
    }, 250)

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
      camX = pScreen.x - viewW / 2
      camY = pScreen.y - viewH / 2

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

  // 1) ground tiles
  for (let ty = t0y; ty <= t1y; ty++) {
    for (let tx = t0x; tx <= t1x; tx++) {
      const t = map.tiles[ty * map.w + tx]
      const kind = map.kindOfTile(t)
      const variants = textures.get(kind) ?? textures.get('grass')!
      const variant = kind === 'water' ? (animFrame + tx + ty) % 3 : (tx * 7 + ty * 13) % 3
      const s = worldToScreen(tx + 0.5, ty + 0.5)
      ctx.drawImage(
        variants[variant],
        Math.round(s.x - TILE_W / 2 - camX),
        Math.round(s.y - TILE_H / 2 - camY),
      )
    }
  }

  // 2) depth-sorted entities
  const entities: { depth: number; draw: () => void }[] = []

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
      draw: () => drawMonster(ctx, g, m, camX, camY, time),
    })
  }

  entities.push({
    depth: g.player.x + g.player.y + 0.02,
    draw: () => drawPlayer(ctx, g, classColor, camX, camY),
  })

  entities.sort((a, b) => a.depth - b.depth)
  for (const e of entities) e.draw()

  // 2.5) projectiles: arrows orient to flight, orbs glow
  for (const pr of g.projectiles) {
    const target = g.monsters.find((m) => m.id === pr.targetId)
    const s = worldToScreen(pr.x, pr.y)
    const px = s.x - camX
    const py = s.y - camY - 12
    if (pr.kind === 'arrow') {
      let ang = 0
      if (target) ang = Math.atan2(target.y - pr.y, target.x - pr.x)
      // iso angle → screen angle approximation
      const sang = Math.atan2(Math.sin(ang) * (TILE_H / TILE_W), Math.cos(ang))
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(sang)
      ctx.strokeStyle = '#d9d2c2'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-8, 0)
      ctx.lineTo(6, 0)
      ctx.stroke()
      ctx.fillStyle = '#e8e2d4'
      ctx.beginPath()
      ctx.moveTo(6, 0)
      ctx.lineTo(2, -2.4)
      ctx.lineTo(2, 2.4)
      ctx.closePath()
      ctx.fill()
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

  // 4.5) engine diagnostic readout (top-left, temporary)
  ctx.font = 'bold 14px monospace'
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(168,200,255,1)'
  ctx.strokeStyle = 'rgba(5,10,18,0.9)'
  ctx.lineWidth = 4
  let over = '?'
  try {
    const r = canvas.getBoundingClientRect()
    const el = document.elementFromPoint(r.left + canvas.clientWidth / 2, r.top + canvas.clientHeight / 2)
    over = el ? el.tagName + (el.className ? '.' + String(el.className).split(' ')[0] : '') : 'none'
  } catch {
    over = 'n/a'
  }
  const clickAge = input.lastClick ? ((performance.now() - input.lastClick.t) / 1000).toFixed(1) : '-'
  ctx.fillText(
    `t=${g.t.toFixed(1)} tick=${g.tick} x=${g.player.x.toFixed(1)} y=${g.player.y.toFixed(1)} moving=${g.player.moving} target=${g.targetMonster ?? '-'} dead=${g.char.dead} over=${over}`,
    10,
    canvas.clientHeight - 12,
  )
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

  ctx.fillStyle = 'rgba(0,0,0,0.25)'
  ctx.beginPath()
  ctx.ellipse(x, y + 2, 14, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  if (d.kind === 'tree') {
    const h = 26 + r(1) * 14
    ctx.fillStyle = '#6e4a2a'
    ctx.fillRect(x - 3, y - h * 0.5, 6, h * 0.5)
    const sway = Math.sin(time * 1.2 + d.seed) * 2
    ctx.fillStyle = '#3e7a34'
    ctx.beginPath()
    ctx.arc(x + sway, y - h * 0.62, 16 + r(2) * 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#4e8f3e'
    ctx.beginPath()
    ctx.arc(x + sway * 1.2, y - h * 0.85, 11 + r(3) * 3, 0, Math.PI * 2)
    ctx.fill()
  } else {
    const size = 7 + r(1) * 7
    ctx.fillStyle = '#8a8f98'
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

function drawMonster(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  m: import('./monsters').Monster,
  camX: number,
  camY: number,
  time: number,
) {
  const t = MONSTER_TYPES[m.kind]
  const s = worldToScreen(m.x + 0.5, m.y + 0.5)
  const x = s.x - camX
  const y = s.y - camY
  const bob = Math.sin(time * 5 + m.id) * 2

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.ellipse(x, y, 14, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  const flash = time - m.hitAt < 0.15
  const body = flash ? '#ffffff' : t.color

  // MVP scale + crown
  const mvp = MONSTER_TYPES[m.kind].mvp
  const scale = mvp ? 1.6 + Math.sin(time * 2 + m.id) * 0.04 : 1
  if (mvp) {
    ctx.font = 'bold 14px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffd76b'
    ctx.fillText('👑 ' + t.name, x, y - 52)
  }

  if (m.aggro) {
    ctx.font = 'bold 13px system-ui'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ff7a6b'
    ctx.fillText('!', x, y - 46)
  }

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.translate(-x, -y)

  switch (t.shape) {
    case 'slug': {
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.ellipse(x, y - 6 + bob * 0.4, 13, 8, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#22331f'
      ctx.beginPath()
      ctx.arc(x + 8, y - 10 + bob * 0.4, 1.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = body
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x + 5, y - 12)
      ctx.lineTo(x + 7, y - 18 + bob * 0.4)
      ctx.moveTo(x + 10, y - 11)
      ctx.lineTo(x + 12, y - 16 + bob * 0.4)
      ctx.stroke()
      break
    }
    case 'wolf': {
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.ellipse(x, y - 9 + bob * 0.3, 14, 8, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x + 11, y - 15 + bob * 0.3, 6, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(x + 8, y - 20)
      ctx.lineTo(x + 10, y - 25)
      ctx.lineTo(x + 12, y - 19)
      ctx.moveTo(x + 13, y - 20)
      ctx.lineTo(x + 15, y - 25)
      ctx.lineTo(x + 17, y - 19)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = body
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x - 13, y - 10)
      ctx.quadraticCurveTo(x - 20, y - 14 + bob, x - 22, y - 8 + bob)
      ctx.stroke()
      ctx.fillStyle = '#ffd76b'
      ctx.beginPath()
      ctx.arc(x + 14, y - 16, 1.5, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'orb': {
      const hover = Math.sin(time * 3 + m.id) * 3
      ctx.fillStyle = 'rgba(0,0,0,0.2)'
      ctx.beginPath()
      ctx.ellipse(x, y, 8, 3.5, 0, 0, Math.PI * 2)
      ctx.fill()
      const glow = ctx.createRadialGradient(x, y - 22 + hover, 2, x, y - 22 + hover, 16)
      glow.addColorStop(0, '#ffffff')
      glow.addColorStop(0.4, body)
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(x, y - 22 + hover, 16, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'wraith': {
      const hover = Math.sin(time * 2.4 + m.id) * 3
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.moveTo(x - 10, y - 4 + hover)
      ctx.quadraticCurveTo(x - 12, y - 26 + hover, x, y - 30 + hover)
      ctx.quadraticCurveTo(x + 12, y - 26 + hover, x + 10, y - 4 + hover)
      for (let i = 0; i < 4; i++) {
        const hx = x + 10 - i * 5
        ctx.quadraticCurveTo(hx - 2.5, y - 1 + hover + Math.sin(time * 4 + i) * 2, hx - 5, y - 4 + hover)
      }
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#c07adf'
      ctx.beginPath()
      ctx.arc(x - 3.5, y - 22 + hover, 1.8, 0, Math.PI * 2)
      ctx.arc(x + 3.5, y - 22 + hover, 1.8, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'giant': {
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.ellipse(x, y - 20 + bob * 0.3, 18, 20, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x, y - 44 + bob * 0.3, 9, 0, Math.PI * 2)
      ctx.fill()
      // ice shoulders
      ctx.fillStyle = '#c9e8ff'
      ctx.beginPath()
      ctx.arc(x - 16, y - 34, 5, 0, Math.PI * 2)
      ctx.arc(x + 16, y - 34, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = body
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(x - 15, y - 26)
      ctx.lineTo(x - 24, y - 6)
      ctx.moveTo(x + 15, y - 26)
      ctx.lineTo(x + 24, y - 6)
      ctx.stroke()
      ctx.fillStyle = '#ffd76b'
      ctx.beginPath()
      ctx.arc(x - 4, y - 46, 2, 0, Math.PI * 2)
      ctx.arc(x + 4, y - 46, 2, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'troll': {
      ctx.fillStyle = body
      ctx.beginPath()
      ctx.ellipse(x, y - 14 + bob * 0.3, 16, 15, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x, y - 30 + bob * 0.3, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = body
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(x - 13, y - 18)
      ctx.lineTo(x - 20, y - 4)
      ctx.moveTo(x + 13, y - 18)
      ctx.lineTo(x + 20, y - 4)
      ctx.stroke()
      ctx.fillStyle = '#ffd76b'
      ctx.beginPath()
      ctx.arc(x - 3, y - 32, 1.8, 0, Math.PI * 2)
      ctx.arc(x + 3, y - 32, 1.8, 0, Math.PI * 2)
      ctx.fill()
      break
    }
  }

  ctx.restore()

  // hp bar + name
  const frac = Math.max(0, m.hp / m.maxHp)
  ctx.fillStyle = 'rgba(8,12,20,0.75)'
  ctx.fillRect(x - 16, y - 40, 32, 4.5)
  ctx.fillStyle = frac > 0.5 ? '#8fdc6a' : '#ff7a6b'
  ctx.fillRect(x - 16, y - 40, 32 * frac, 4.5)
  ctx.font = '9px system-ui'
  ctx.textAlign = 'center'
  ctx.fillStyle = m.aggro ? '#ff9e94' : '#c9d8f4'
  ctx.fillText(`${t.name} Lv${m.lv}`, x, y - 43)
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
  ctx.globalAlpha = 0.8
  ctx.strokeStyle = '#a8c8ff'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(x, y, 24, 12, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = 0.9
  ctx.fillStyle = '#e8ecf4'
  ctx.font = 'bold 12px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText(label, x, y - 44)
  ctx.restore()
}

function drawPlayer(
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

  const equip = g.char.equipment
  const armorDef = equip.armor ? EQUIPMENT[equip.armor.defId] : null
  const headDef = equip.headgear ? EQUIPMENT[equip.headgear.defId] : null
  const accDef = equip.accessory ? EQUIPMENT[equip.accessory.defId] : null
  const tier = g.char.jobTier

  // Tier-2 aura (behind everything)
  if (tier >= 2) {
    ctx.fillStyle = 'rgba(232,200,119,0.16)'
    ctx.beginPath()
    ctx.arc(x, y - 14 + bob, 24 + Math.sin(g.t * 3) * 2, 0, Math.PI * 2)
    ctx.fill()
  }

  // ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath()
  ctx.ellipse(x, y, 12, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // fate ring
  ctx.strokeStyle = 'rgba(232,200,119,0.7)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(x, y, 13, 6, 0, 0, Math.PI * 2)
  ctx.stroke()

  ctx.save()
  ctx.translate(x, y)

  // legs (animated)
  ctx.fillStyle = '#2c3648'
  ctx.beginPath()
  ctx.roundRect(-5.5 + legSwing, -9 + bob, 4.6, 10, 2)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(1 - legSwing, -9 + bob, 4.6, 10, 2)
  ctx.fill()
  // boots
  ctx.fillStyle = '#4e3424'
  ctx.beginPath()
  ctx.roundRect(-6 + legSwing, -2 + bob, 5.4, 3.4, 1.4)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(0.6 - legSwing, -2 + bob, 5.4, 3.4, 1.4)
  ctx.fill()

  // back arm (behind torso)
  ctx.fillStyle = '#33456e'
  ctx.beginPath()
  ctx.roundRect(-9.5 + armSwing * 0.6, -22 + bob, 4, 12, 2)
  ctx.fill()

  // torso: base + chest shading + belt
  const body = armorDef ? '#3c507e' : '#4e6ec4'
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.roundRect(-7.5, -25 + bob, 15, 17, 5)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.beginPath()
  ctx.roundRect(-6, -24 + bob, 5.5, 14, 4)
  ctx.fill()
  if (armorDef) {
    ctx.strokeStyle = RARITY_COLORS[armorDef.rarity]
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.roundRect(-7.5, -25 + bob, 15, 17, 5)
    ctx.stroke()
  }
  // belt
  ctx.fillStyle = '#6e4a2a'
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
  ctx.fillStyle = '#5d78b8'
  ctx.beginPath()
  ctx.roundRect(4.5 - armSwing * 0.6, -22 + bob, 4.2, 12, 2)
  ctx.fill()

  // cape for Tier 1+ (behind head)
  if (tier >= 1) {
    ctx.fillStyle = 'rgba(140,62,92,0.85)'
    ctx.beginPath()
    ctx.roundRect(-8, -24 + bob - legSwing * 0.3, 16, 12, 4)
    ctx.fill()
  }

  // head: skin, shading, hair, face
  const hy = -31 + bob
  ctx.fillStyle = '#e8cba0'
  ctx.beginPath()
  ctx.arc(0, hy, 6.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(180,140,100,0.55)'
  ctx.beginPath()
  ctx.arc(1.6, hy + 1.4, 4.6, 0, Math.PI * 2)
  ctx.fill()
  // hair: swept top + fringe
  ctx.fillStyle = '#3a2a1c'
  ctx.beginPath()
  ctx.arc(0, hy - 1.6, 6.4, Math.PI * 1.02, Math.PI * 1.98)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(-6.4, hy - 3.4, 5.4, 3.2, 1.6)
  ctx.fill()
  // eye
  ctx.fillStyle = '#1d2126'
  ctx.beginPath()
  ctx.arc(2.6, hy + 0.2, 0.9, 0, Math.PI * 2)
  ctx.fill()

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

  ctx.restore()

  drawHeroWeapon(ctx, g, x, y, bob, classColor)
}
function drawHeroWeapon(
  ctx: CanvasRenderingContext2D,
  g: GameState,
  x: number,
  y: number,
  bob: number,
  _classColor: string,
) {
  const cls = g.char.classId
  const swing = Math.max(0, 1 - g.attackCd * 3) // 1 right after firing
  const weaponDefId = g.char.equipment.weapon?.defId
  const wdef = weaponDefId ? EQUIPMENT[weaponDefId] : null
  const tint = wdef ? RARITY_COLORS[wdef.rarity] : null

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(swing * 0.35) // weapon arc on attack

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
  } else if (cls === 'seidr' || cls === 'volva') {
    // staff with a glowing orb (class-colored)
    const staffX = 9
    ctx.strokeStyle = '#4a3a2c'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(staffX, 4)
    ctx.lineTo(staffX, -26 + bob)
    ctx.stroke()
    const orbColor = cls === 'seidr' ? '#b08cff' : '#ffe08a'
    const glow = g.attackCd > 0 ? 1.6 : 1
    ctx.fillStyle = orbColor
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
    // twin daggers
    ctx.fillStyle = tint ?? '#cfd8e2'
    ctx.beginPath()
    ctx.moveTo(9, -14 + bob)
    ctx.lineTo(17, -22 + bob - swing * 4)
    ctx.lineTo(11, -10 + bob)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(-9, -12 + bob)
    ctx.lineTo(-16, -20 + bob - swing * 4)
    ctx.lineTo(-11, -8 + bob)
    ctx.closePath()
    ctx.fill()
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
  const bob = Math.sin(time * 2 + npc.x) * 1.5

  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath()
  ctx.ellipse(x, y, 11, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = npc.color
  ctx.beginPath()
  ctx.roundRect(x - 7, y - 24 + bob, 14, 20, 6)
  ctx.fill()
  ctx.fillStyle = '#e8cba0'
  ctx.beginPath()
  ctx.arc(x, y - 28 + bob, 6, 0, Math.PI * 2)
  ctx.fill()

  ctx.font = 'bold 10px system-ui'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8ecf4'
  ctx.strokeStyle = 'rgba(10,14,22,0.8)'
  ctx.lineWidth = 3
  ctx.strokeText(npc.name, x, y - 40)
  ctx.fillText(npc.name, x, y - 40)

  const icon = npc.kind === 'shop' ? '🛒' : npc.kind === 'smith' ? '🔨' : npc.kind === 'trainer' ? 'ᚱ' : '⛲'
  ctx.font = '12px system-ui'
  ctx.fillText(icon, x + 14, y - 36 + Math.sin(time * 3) * 2)
}
