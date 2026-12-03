// input.ts — one input API for mouse + touch. Touches that start in the
// lower-left zone drive a virtual joystick; everything else is tap/drag.

export interface Vec2 {
  x: number
  y: number
}

export interface LogicalSize {
  w: number
  h: number
}

export interface InputEvents {
  onTap?: (p: Vec2) => void
  onDrag?: (p: Vec2) => void
  onDragEnd?: (p: Vec2) => void
}

const JOYSTICK_ZONE = 0.45 // fraction of canvas width (left side)
const JOYSTICK_RADIUS = 48 // px, at CSS scale

export class InputController {
  joystick = { active: false, dx: 0, dy: 0, baseX: 0, baseY: 0, x: 0, y: 0 }
  logical: Vec2 = { x: 800, y: 520 } // kept current by GameCanvas resize
  lastClick: { x: number; y: number; t: number } | null = null
  onTap: ((p: Vec2) => void) | null = null
  onDrag: ((p: Vec2) => void) | null = null
  onDragEnd: ((p: Vec2) => void) | null = null

  private canvas: HTMLCanvasElement | null = null
  private dragId: number | null = null
  private joyId: number | null = null
  private dragMoved = 0
  private last: Vec2 | null = null

  attach(canvas: HTMLCanvasElement): () => void {
    this.canvas = canvas
    const toLocal = (e: PointerEvent): Vec2 => {
      const rect = canvas.getBoundingClientRect()
      // canvas is CSS-scaled — never map 1:1; report in logical board coords
      return {
        x: ((e.clientX - rect.left) / rect.width) * this.logical.x,
        y: ((e.clientY - rect.top) / rect.height) * this.logical.y,
      }
    }
    this.toLocal = toLocal

    const down = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const p = toLocal(e)
      const isTouch = e.pointerType !== 'mouse'
      if (isTouch && e.clientX - rect.left < rect.width * JOYSTICK_ZONE && this.joyId === null) {
        // virtual joystick
        this.joyId = e.pointerId
        this.joystick.active = true
        this.joystick.dx = 0
        this.joystick.dy = 0
        this.joystick.baseX = e.clientX - rect.left
        this.joystick.baseY = e.clientY - rect.top
        this.joystick.x = this.joystick.baseX
        this.joystick.y = this.joystick.baseY
        canvas.setPointerCapture(e.pointerId)
        return
      }
      if (this.dragId === null) {
        this.dragId = e.pointerId
        this.dragMoved = 0
        this.last = p
        this.lastClick = { x: p.x, y: p.y, t: performance.now() }
        canvas.setPointerCapture(e.pointerId)
      }
    }

    const move = (e: PointerEvent) => {
      const p = toLocal(e)
      if (e.pointerId === this.joyId) {
        const rect = canvas.getBoundingClientRect()
        const dx = e.clientX - rect.left - this.joystick.baseX
        const dy = e.clientY - rect.top - this.joystick.baseY
        const len = Math.hypot(dx, dy)
        const clamped = Math.min(len, JOYSTICK_RADIUS)
        const nx = len === 0 ? 0 : (dx / len) * clamped
        const ny = len === 0 ? 0 : (dy / len) * clamped
        this.joystick.dx = nx / JOYSTICK_RADIUS
        this.joystick.dy = ny / JOYSTICK_RADIUS
        this.joystick.x = this.joystick.baseX + nx
        this.joystick.y = this.joystick.baseY + ny
        return
      }
      if (e.pointerId === this.dragId && this.last) {
        this.dragMoved += Math.hypot(p.x - this.last.x, p.y - this.last.y)
        this.last = p
        if (this.dragMoved > 8) this.onDrag?.(p)
      }
    }

    const up = (e: PointerEvent) => {
      if (e.pointerId === this.joyId) {
        this.joyId = null
        this.joystick.active = false
        this.joystick.dx = 0
        this.joystick.dy = 0
        return
      }
      if (e.pointerId === this.dragId) {
        const p = toLocal(e)
        if (this.dragMoved <= 8) this.onTap?.(p)
        else this.onDragEnd?.(p)
        this.dragId = null
        this.last = null
      }
    }

    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      this.canvas = null
    }
  }

  toLocal(_e: PointerEvent): Vec2 {
    // replaced in attach(); kept for typing
    return { x: 0, y: 0 }
  }
}
