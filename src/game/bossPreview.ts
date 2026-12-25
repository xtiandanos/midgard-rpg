// bossPreview.ts — dev-only: renders every boss shape on canvases so the
// art can be reviewed without waiting for world-boss spawn windows.
import { drawMonster } from './GameCanvas'
import { MONSTER_TYPES, monsterStats, type Monster } from './monsters'

const kinds = ['pegasus-of-vigrid', 'tomb-tarantula', 'flame-scorpion', 'emberwyrm', 'frost-wyrm', 'nidthogg', 'hel', 'mossling', 'gloomcap', 'fenrir', 'jotun', 'ravenscar', 'grave-shambler', 'bone-archer', 'wight-hound', 'crypt-wisp', 'barrow-king', 'surtr', 'jotun-king', 'naglfar', 'rime-jarl', 'ash-giant', 'draugr', 'mossheart']
const g = {
  player: { x: 0, y: 0 },
  bossFlags: {},
} as never

for (const kind of kinds) {
  const st = monsterStats(kind, 30)
  const m: Monster = {
    id: 1, kind, lv: 30, radius: MONSTER_TYPES[kind].radius, speed: 1, facing: 1,
    zoneR: 4, hp: st.maxHp, maxHp: st.maxHp, x: 0, y: 0, homeX: 0, homeY: 0,
    tx: 0, ty: 0, roamAt: 0, aggro: true, atkCd: 2, hitAt: -99, dead: false,
    respawnAt: 0, exp: st.exp, jobExp: st.jobExp, silver: st.silver, atk: st.atk, def: st.def,
  }
  const fig = document.createElement('figure')
  const cv = document.createElement('canvas')
  cv.width = 240
  cv.height = 240
  const label = document.createElement('figcaption')
  label.textContent = MONSTER_TYPES[kind].name
  fig.append(cv, label)
  document.body.append(fig)
  const ctx = cv.getContext('2d')!
  // drawMonster maps world -> screen via worldToScreen(m.x, m.y) - cam;
  // pick world coords whose iso projection lands at the canvas center,
  // and zoom out for the big builds so weapons/shields stay in frame
  m.x = 7.5
  m.y = 3.75
  const zoom = m.radius > 1.2 ? 0.45 : 1
  const draw = (tms: number) => {
    const time = tms / 1000
    ctx.clearRect(0, 0, cv.width, cv.height)
    ctx.save()
    ctx.translate(cv.width / 2, cv.height / 2 + 30)
    ctx.scale(zoom, zoom)
    ctx.translate(-120, -180)
    drawMonster(ctx, g, m, 0, 0, time)
    ctx.restore()
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
}
