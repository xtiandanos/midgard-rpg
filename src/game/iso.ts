// iso.ts — isometric coordinate transforms + cached tile textures.
// World units are tile coordinates (floats). Screen: x=(wx-wy)*TW/2.

export const TILE_W = 64
export const TILE_H = 32

export function worldToScreen(wx: number, wy: number): { x: number; y: number } {
  return { x: (wx - wy) * (TILE_W / 2), y: (wx + wy) * (TILE_H / 2) }
}

export function screenToWorld(sx: number, sy: number): { x: number; y: number } {
  return { x: sx / TILE_W + sy / TILE_H, y: sy / TILE_H - sx / TILE_W }
}

// tile textures are pre-rendered once to offscreen canvases (no assets)
export type TileTexCache = Map<string, HTMLCanvasElement[]>

function diamond(ctx: CanvasRenderingContext2D, w: number, h: number, top: string, left: string, right: string): void {
  ctx.beginPath()
  ctx.moveTo(w / 2, 0)
  ctx.lineTo(w, h / 2)
  ctx.lineTo(w / 2, h)
  ctx.lineTo(0, h / 2)
  ctx.closePath()
  ctx.fillStyle = top
  ctx.fill()
  // front-left and front-right faces (thin prisms)
  ctx.fillStyle = left
  ctx.beginPath()
  ctx.moveTo(0, h / 2)
  ctx.lineTo(w / 2, h)
  ctx.lineTo(w / 2, h + 6)
  ctx.lineTo(0, h / 2 + 6)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = right
  ctx.beginPath()
  ctx.moveTo(w, h / 2)
  ctx.lineTo(w / 2, h)
  ctx.lineTo(w / 2, h + 6)
  ctx.lineTo(w, h / 2 + 6)
  ctx.closePath()
  ctx.fill()
}

function makeVariant(kind: string, i: number): HTMLCanvasElement {
  const w = TILE_W
  const h = TILE_H
  const c = document.createElement('canvas')
  c.width = w
  c.height = h + 8
  const ctx = c.getContext('2d')!
  const v = (i * 37) % 7 // subtle variation seed

  switch (kind) {
    case 'grass': {
      const tops = ['#4e8f4e', '#549a54', '#478a47']
      diamond(ctx, w, h, tops[v % 3], '#3a6e3a', '#40793f')
      // grass tufts
      ctx.fillStyle = 'rgba(255,255,255,0.14)'
      for (let k = 0; k < 3; k++) {
        const rx = 10 + ((v * 13 + k * 17) % (w - 20))
        const ry = 8 + ((v * 7 + k * 11) % (h - 14))
        ctx.fillRect(rx, ry, 3, 1.5)
      }
      break
    }
    case 'path': {
      diamond(ctx, w, h, '#b09a6a', '#8a7448', '#99835a')
      ctx.fillStyle = 'rgba(90,72,48,0.5)'
      for (let k = 0; k < 4; k++) {
        const rx = 12 + ((v * 11 + k * 19) % (w - 24))
        const ry = 8 + ((v * 5 + k * 13) % (h - 14))
        ctx.beginPath()
        ctx.arc(rx, ry, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'water': {
      diamond(ctx, w, h, '#3a6ea8', '#2a5288', '#31609a')
      ctx.strokeStyle = 'rgba(200,230,255,0.35)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      const wy = h / 2 - 3 + (v % 5)
      ctx.moveTo(14, wy)
      ctx.quadraticCurveTo(w / 2, wy + 4, w - 14, wy)
      ctx.stroke()
      break
    }
    case 'stone': {
      diamond(ctx, w, h, '#7d8a94', '#5c676f', '#6b7883')
      ctx.strokeStyle = 'rgba(20,30,40,0.4)'
      ctx.lineWidth = 1
      ctx.strokeRect(w * 0.3, h * 0.3, w * 0.4, h * 0.3)
      break
    }
    case 'ice': {
      diamond(ctx, w, h, '#9cc8e8', '#7aa8cc', '#8ab8da')
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(12, h / 2 - 2)
      ctx.lineTo(w - 16, h / 2 - 4)
      ctx.stroke()
      break
    }
    case 'wall': {
      diamond(ctx, w, h, '#2a3038', '#1a2028', '#20262e')
      ctx.strokeStyle = 'rgba(10,14,18,0.8)'
      ctx.lineWidth = 1
      ctx.strokeRect(w * 0.22, h * 0.2, w * 0.26, h * 0.26)
      ctx.strokeRect(w * 0.52, h * 0.48, w * 0.26, h * 0.26)
      break
    }
    case 'tree-base':
    case 'rock-base': {
      // ground under decorations is grass
      diamond(ctx, w, h, '#478a47', '#3a6e3a', '#40793f')
      break
    }
  }
  return c
}

export function getTileTextures(): TileTexCache {
  const cache: TileTexCache = new Map()
  for (const kind of ['grass', 'path', 'water', 'stone', 'ice', 'wall', 'tree-base', 'rock-base']) {
    cache.set(kind, [makeVariant(kind, 0), makeVariant(kind, 1), makeVariant(kind, 2)])
  }
  return cache
}
