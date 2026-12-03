import { useEffect, useRef } from 'react'
import { advance, createGame, currentMap, setTarget, type GameState } from './engine'
import { InputController } from './input'
import { getMap } from './maps'
import { getTileTextures, TILE_W, TILE_H, worldToScreen, screenToWorld } from './iso'

// GameCanvas — mounts the board canvas, runs the fixed-timestep engine on
// rAF, and renders the isometric world: depth-sorted tiles, decorations,
// portals and the player, with a camera that follows and clamps to the map.
export default function GameCanvas({
  gameRef,
  classColor,
  onTravel,
  onTravelDone,
}: {
  gameRef: React.MutableRefObject<GameState | null>
  classColor: string
  onTravel: (mapName: string) => void
  onTravelDone: () => void
}) {
  const mountRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const mount = mountRef.current!
    const ctx = canvas.getContext('2d')!
    const g = createGame()
    gameRef.current = g
    const textures = getTileTextures()

    const input = new InputController()
    const disposeInput = input.attach(canvas)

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

    // taps walk; the joystick steers continuously (handled in frame)
    input.onTap = (p) => {
      const world = screenToWorld(p.x + camX, p.y + camY)
      setTarget(g, world.x + 0.5, world.y + 0.5)
    }
    input.onDrag = (p) => {
      const world = screenToWorld(p.x + camX, p.y + camY)
      setTarget(g, world.x + 0.5, world.y + 0.5)
    }

    let camX = 0
    let camY = 0
    let announcedPortal = false

    let raf: number
    let last = performance.now()

    const frame = (now: number) => {
      const raw = (now - last) / 1000
      last = now

      // joystick steers continuously in screen space → world space
      if (input.joystick.active && (input.joystick.dx !== 0 || input.joystick.dy !== 0)) {
        const wx = input.joystick.dx / TILE_W + input.joystick.dy / TILE_H
        const wy = input.joystick.dy / TILE_H - input.joystick.dx / TILE_W
        const len = Math.hypot(wx, wy) || 1
        setTarget(g, g.player.x + (wx / len) * 1.8, g.player.y + (wy / len) * 1.8)
      }

      advance(g, raw)

      // portal lifecycle → travel overlay in React
      if (g.portalTo && !announcedPortal) {
        announcedPortal = true
        onTravel(getMap(g.portalTo.to).name)
      } else if (!g.portalTo && announcedPortal) {
        announcedPortal = false
        onTravelDone()
      }

      // camera: follow player, clamp to map pixel bounds
      const map = currentMap(g)
      const viewW = canvas.clientWidth
      const viewH = canvas.clientHeight
      const pScreen = worldToScreen(g.player.x, g.player.y)
      const mapPxW = (map.w + map.h) * (TILE_W / 2)
      const mapPxH = (map.w + map.h) * (TILE_H / 2)
      camX = pScreen.x - viewW / 2
      camY = pScreen.y - viewH / 2
      camX = Math.max(-TILE_W, Math.min(mapPxW - viewW + TILE_W, camX))
      camY = Math.max(-TILE_H, Math.min(mapPxH - viewH + TILE_H, camY))

      render(ctx, g, canvas, textures, camX, camY, classColor, input)

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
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

function render(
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

  // visible tile range from the viewport corners (inverse transform)
  const corner1 = screenToWorld(camX, camY)
  const corner2 = screenToWorld(camX + canvas.clientWidth, camY + canvas.clientHeight)
  const t0x = Math.max(0, Math.floor(corner1.x) - 1)
  const t0y = Math.max(0, Math.floor(corner2.y) - 1)
  const t1x = Math.min(map.w - 1, Math.ceil(corner2.x) + 1)
  const t1y = Math.min(map.h - 1, Math.ceil(corner1.y) + 1)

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

  // 2) depth-sorted entities: decorations, portals, player
  const p = g.player
  const entities: { depth: number; draw: () => void }[] = []

  for (const d of map.decor) {
    if (d.x < t0x - 1 || d.x > t1x + 1 || d.y < t0y - 1 || d.y > t1y + 1) continue
    entities.push({
      depth: d.x + d.y,
      draw: () => drawDecor(ctx, d, camX, camY, time),
    })
  }

  for (const portal of map.portals) {
    entities.push({
      depth: portal.x + portal.y + 0.01,
      draw: () => drawPortal(ctx, portal.x, portal.y, portal.label, camX, camY, time),
    })
  }

  entities.push({
    depth: p.x + p.y + 0.02,
    draw: () => drawPlayer(ctx, p.x, p.y, classColor, camX, camY, p.moving ? time : 0),
  })

  entities.sort((a, b) => a.depth - b.depth)
  for (const e of entities) e.draw()

  // 3) joystick indicator in CSS pixel space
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

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)'
  ctx.beginPath()
  ctx.ellipse(x, y + 2, 14, 6, 0, 0, Math.PI * 2)
  ctx.fill()

  if (d.kind === 'tree') {
    const h = 26 + r(1) * 14
    // trunk
    ctx.fillStyle = '#6e4a2a'
    ctx.fillRect(x - 3, y - h * 0.5, 6, h * 0.5)
    // layered foliage with a gentle sway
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
    // rock: faceted polygon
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
  // ring on the ground
  ctx.globalAlpha = 0.8
  ctx.strokeStyle = '#a8c8ff'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(x, y, 24, 12, 0, 0, Math.PI * 2)
  ctx.stroke()
  // label
  ctx.globalAlpha = 0.9
  ctx.fillStyle = '#e8ecf4'
  ctx.font = 'bold 12px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText(label, x, y - 44)
  ctx.restore()
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  classColor: string,
  camX: number,
  camY: number,
  walkT: number,
) {
  const s = worldToScreen(wx, wy)
  const x = s.x - camX
  const y = s.y - camY
  const step = walkT > 0 ? Math.sin(walkT * 12) : 0

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)'
  ctx.beginPath()
  ctx.ellipse(x, y, 12, 5, 0, 0, Math.PI * 2)
  ctx.fill()

  // gold standing ring
  ctx.strokeStyle = 'rgba(232,200,119,0.7)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(x, y, 13, 6, 0, 0, Math.PI * 2)
  ctx.stroke()

  // body capsule + bobbing head
  const bob = step * 2
  ctx.fillStyle = classColor
  ctx.beginPath()
  ctx.roundRect(x - 7, y - 26 + bob, 14, 20, 6)
  ctx.fill()
  ctx.fillStyle = '#e8cba0'
  ctx.beginPath()
  ctx.arc(x, y - 30 + bob, 6.5, 0, Math.PI * 2)
  ctx.fill()
  // hair cap
  ctx.fillStyle = 'rgba(20,26,38,0.85)'
  ctx.beginPath()
  ctx.arc(x, y - 32 + bob, 6.5, Math.PI, Math.PI * 2)
  ctx.fill()
}
