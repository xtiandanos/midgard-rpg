import { useEffect, useRef } from 'react'
import { BOARD, advance, createGame, setTarget, type GameState } from './engine'
import { InputController } from './input'

// GameCanvas — mounts the board canvas, runs the fixed-timestep engine on
// rAF, renders the placeholder tile plain + player, and routes unified
// input (tap/drag/joystick) into the engine.
export default function GameCanvas({ gameRef }: { gameRef: React.MutableRefObject<GameState | null> }) {
  const mountRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const inputRef = useRef<InputController | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current!
    const mount = mountRef.current!
    const ctx = canvas.getContext('2d')!
    const g = createGame()
    gameRef.current = g

    // DPR-aware sizing
    const resize = () => {
      const w = mount.clientWidth
      const h = Math.round((w * BOARD.h) / BOARD.w)
      const dpr = window.devicePixelRatio || 1
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // input: tap sets a move target; joystick drags the player continuously
    const input = new InputController()
    inputRef.current = input
    const disposeInput = input.attach(canvas, BOARD)
    input.onTap = (p) => setTarget(g, p.x, p.y)
    input.onDrag = (p) => setTarget(g, p.x, p.y)

    let raf: number
    let last = performance.now()

    const frame = (now: number) => {
      const raw = (now - last) / 1000
      last = now

      // joystick steers the player toward the stick direction
      if (input.joystick.active && (input.joystick.dx !== 0 || input.joystick.dy !== 0)) {
        const p = g.player
        setTarget(g, p.x + input.joystick.dx * 60, p.y + input.joystick.dy * 60)
      }

      advance(g, raw)
      render(ctx, g, canvas, input)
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

// placeholder renderer — Phase 2 replaces this with the isometric world
function render(ctx: CanvasRenderingContext2D, g: GameState, canvas: HTMLCanvasElement, input: InputController) {
  const W = BOARD.w
  const H = BOARD.h
  const dpr = window.devicePixelRatio || 1
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  // board is CSS-scaled: draw in logical coords
  const cssW = canvas.clientWidth
  const sx = cssW / W
  ctx.save()
  ctx.scale(sx, sx)

  // meadow backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, '#3e7a52')
  grad.addColorStop(1, '#2e5e40')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)

  // diamond tile grid
  const tw = 64
  const th = 32
  ctx.strokeStyle = 'rgba(255,255,255,0.07)'
  ctx.lineWidth = 1
  for (let row = -1; row * th < H + th; row++) {
    for (let col = -1; col * (tw / 2) < W + tw / 2; col++) {
      const cx = col * (tw / 2)
      const cy = row * th + (col % 2 === 0 ? 0 : th / 2)
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + tw / 2, cy + th / 2)
      ctx.lineTo(cx + tw, cy)
      ctx.lineTo(cx + tw / 2, cy - th / 2)
      ctx.closePath()
      ctx.stroke()
    }
  }

  // move target marker
  if (g.target && g.player.moving) {
    ctx.strokeStyle = 'rgba(232,200,119,0.9)'
    ctx.lineWidth = 2
    ctx.beginPath()
    const { x, y } = g.target
    ctx.moveTo(x, y - 8)
    ctx.lineTo(x + 8, y)
    ctx.lineTo(x, y + 8)
    ctx.lineTo(x - 8, y)
    ctx.closePath()
    ctx.stroke()
  }

  // player rune marker
  const p = g.player
  ctx.fillStyle = '#a8c8ff'
  ctx.beginPath()
  ctx.arc(p.x, p.y, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#e8c877'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2)
  ctx.stroke()
  // rune slash
  ctx.beginPath()
  ctx.moveTo(p.x - 3, p.y - 5)
  ctx.lineTo(p.x + 3, p.y)
  ctx.moveTo(p.x + 3, p.y)
  ctx.lineTo(p.x - 3, p.y + 5)
  ctx.stroke()

  ctx.restore()

  // joystick indicator (drawn in CSS pixel space, not DOM — no per-frame React)
  if (input.joystick.active) {
    const j = input.joystick
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(j.baseX, j.baseY, 48, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.beginPath()
    ctx.arc(j.x, j.y, 18, 0, Math.PI * 2)
    ctx.fill()
  }
}
