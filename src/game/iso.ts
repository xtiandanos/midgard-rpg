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
  c.height = h + 16
  const ctx = c.getContext('2d')!
  const v = (i * 37) % 7 // subtle variation seed
  const seed = (n: number) => {
    const x = Math.sin((v + 1) * n * 127.1) * 43758.5453
    return x - Math.floor(x)
  }

  const diamond = (top: string, left: string, right: string, depth = 6) => {
    ctx.beginPath()
    ctx.moveTo(w / 2, 0)
    ctx.lineTo(w, h / 2)
    ctx.lineTo(w / 2, h)
    ctx.lineTo(0, h / 2)
    ctx.closePath()
    ctx.fillStyle = top
    ctx.fill()
    ctx.fillStyle = left
    ctx.beginPath()
    ctx.moveTo(0, h / 2)
    ctx.lineTo(w / 2, h)
    ctx.lineTo(w / 2, h + depth)
    ctx.lineTo(0, h / 2 + depth)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = right
    ctx.beginPath()
    ctx.moveTo(w, h / 2)
    ctx.lineTo(w / 2, h)
    ctx.lineTo(w / 2, h + depth)
    ctx.lineTo(w, h / 2 + depth)
    ctx.closePath()
    ctx.fill()
  }

  switch (kind) {
    case 'grass': {
      const tops = ['#529852', '#4a8c4a', '#57a057']
      diamond(tops[v % 3], '#3a6e3a', '#40793f')
      // organic two-tone patches
      ctx.fillStyle = 'rgba(70,130,70,0.5)'
      for (let k = 0; k < 2; k++) {
        ctx.beginPath()
        ctx.ellipse(10 + seed(k * 7) * (w - 20), 8 + seed(k * 11) * (h - 14), 9 + seed(k) * 6, 5 + seed(k + 2) * 3, seed(k * 3) * 3, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = 'rgba(120,190,110,0.35)'
      ctx.beginPath()
      ctx.ellipse(w * 0.7, h * 0.4, 8, 4.5, seed(9) * 3, 0, Math.PI * 2)
      ctx.fill()
      // grass blades, bent
      ctx.strokeStyle = 'rgba(150,225,130,0.55)'
      ctx.lineWidth = 1
      for (let k = 0; k < 8; k++) {
        const rx = 8 + seed(k * 3) * (w - 16)
        const ry = 6 + seed(k * 5) * (h - 12)
        const bend = (seed(k) - 0.5) * 4
        ctx.beginPath()
        ctx.moveTo(rx, ry)
        ctx.quadraticCurveTo(rx + bend * 0.5, ry - 2.5, rx + bend, ry - 4.5)
        ctx.stroke()
      }
      // occasional flowers (variant 2)
      if (i === 2) {
        ctx.fillStyle = '#ffb6c1'
        ctx.beginPath()
        ctx.arc(18 + seed(1) * 20, 10 + seed(2) * 12, 1.8, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffe08a'
        ctx.beginPath()
        ctx.arc(34 + seed(3) * 16, 14 + seed(4) * 10, 1.6, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'path': {
      diamond('#b3a078', '#8a7448', '#9c865e')
      // pebbles
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = k % 2 ? 'rgba(90,72,48,0.55)' : 'rgba(220,200,160,0.5)'
        ctx.beginPath()
        ctx.ellipse(10 + seed(k * 3) * (w - 20), 8 + seed(k * 7) * (h - 14), 2 + seed(k) * 1.5, 1.4, seed(k * 2) * 3, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'water': {
      diamond('#3a7ab8', '#2a5e90', '#31699e', 8)
      // shallow center glow
      ctx.fillStyle = 'rgba(120,190,230,0.3)'
      ctx.beginPath()
      ctx.ellipse(w / 2, h / 2, w * 0.3, h * 0.3, 0, 0, Math.PI * 2)
      ctx.fill()
      // wave lines
      ctx.strokeStyle = 'rgba(200,235,255,0.45)'
      ctx.lineWidth = 1.4
      for (let k = 0; k < 3; k++) {
        const wy = 8 + k * 7 + (v % 3)
        ctx.beginPath()
        ctx.moveTo(10 + k * 4, wy)
        ctx.quadraticCurveTo(w / 2, wy + 3, w - 12 - k * 3, wy)
        ctx.stroke()
      }
      // foam dots
      ctx.fillStyle = 'rgba(230,250,255,0.5)'
      ctx.beginPath()
      ctx.arc(16 + seed(1) * (w - 32), 10 + seed(2) * (h - 18), 1.3, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'stone': {
      diamond('#8894a0', '#5c676f', '#6b7883')
      // cracks
      ctx.strokeStyle = 'rgba(20,30,40,0.5)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(12, h * 0.3)
      ctx.lineTo(20 + seed(1) * 8, h * 0.45)
      ctx.lineTo(14 + seed(2) * 10, h * 0.7)
      ctx.stroke()
      // moss
      ctx.fillStyle = 'rgba(78,143,78,0.4)'
      ctx.beginPath()
      ctx.arc(38 + seed(3) * 8, h * 0.55, 3, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'ice': {
      diamond('#a8d0ec', '#7aa8cc', '#8cbadc')
      // cracks
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(10, h / 2)
      ctx.lineTo(w / 2, h * 0.32)
      ctx.lineTo(w - 14, h * 0.55)
      ctx.stroke()
      // sparkles
      ctx.fillStyle = 'rgba(255,255,255,0.85)'
      for (let k = 0; k < 2; k++) {
        ctx.beginPath()
        ctx.arc(14 + seed(k) * (w - 28), 10 + seed(k + 4) * (h - 18), 1.1, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'ash': {
      // scorched cinder floor of Muspelheim, with a faint ember glow
      diamond('#5a4a42', '#3c302c', '#4a3c34')
      ctx.fillStyle = 'rgba(232,110,44,0.35)'
      for (let k = 0; k < 2; k++) {
        ctx.beginPath()
        ctx.arc(12 + seed(k) * (w - 24), 12 + seed(k + 5) * (h - 22), 1.4, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.strokeStyle = 'rgba(20,14,10,0.6)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(14, h * 0.4)
      ctx.lineTo(24 + seed(2) * 10, h * 0.6)
      ctx.stroke()
      break
    }
    case 'wall': {
      // 3D raised block: tall front face + lighter top
      const depth = 14
      ctx.fillStyle = '#39424e'
      ctx.beginPath()
      ctx.moveTo(0, h / 2)
      ctx.lineTo(w / 2, h)
      ctx.lineTo(w / 2, h + depth)
      ctx.lineTo(0, h / 2 + depth)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#2c343e'
      ctx.beginPath()
      ctx.moveTo(w, h / 2)
      ctx.lineTo(w / 2, h)
      ctx.lineTo(w / 2, h + depth)
      ctx.lineTo(w, h / 2 + depth)
      ctx.closePath()
      ctx.fill()
      // top face
      ctx.fillStyle = '#4a5460'
      ctx.beginPath()
      ctx.moveTo(w / 2, 0)
      ctx.lineTo(w, h / 2)
      ctx.lineTo(w / 2, h)
      ctx.lineTo(0, h / 2)
      ctx.closePath()
      ctx.fill()
      // brick seams on the front faces
      ctx.strokeStyle = 'rgba(12,16,20,0.7)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(4, h / 2 + 4)
      ctx.lineTo(w / 2 - 3, h / 2 + 4 + depth / 2)
      ctx.moveTo(w / 2 + 3, h / 2 + 4 + depth / 2)
      ctx.lineTo(w - 4, h / 2 + 4)
      ctx.stroke()
      break
    }
    case 'tree-base':
    case 'rock-base': {
      diamond('#4a8c4a', '#3a6e3a', '#40793f')
      break
    }
  }
  return c
}

export function getTileTextures(): TileTexCache {
  const cache: TileTexCache = new Map()
  for (const kind of ['grass', 'path', 'water', 'stone', 'ice', 'wall', 'ash', 'tree-base', 'rock-base']) {
    cache.set(kind, [makeVariant(kind, 0), makeVariant(kind, 1), makeVariant(kind, 2)])
  }
  return cache
}
