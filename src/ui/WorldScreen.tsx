import { useRef, useState } from 'react'
import GameCanvas from '../game/GameCanvas'
import type { GameState } from '../game/engine'
import { CLASSES } from '../game/classes'

// WorldScreen — responsive HUD shell (top status bar + bottom hotbar) over
// the canvas. Portrait shows a compact HUD; landscape spreads it.
export default function WorldScreen({
  name,
  classId,
  onExit,
}: {
  name: string
  classId: string
  onExit: () => void
}) {
  const gameRef = useRef<GameState | null>(null)
  const [travel, setTravel] = useState<string | null>(null)
  const cls = CLASSES.find((c) => c.id === classId) ?? CLASSES[0]

  return (
    <div className="mc-world">
      <div className="mc-hud-top">
        <button className="mc-btn mc-menu-btn" onClick={onExit} title="Back to title">
          ☰
        </button>
        <span className="mc-hud-name">
          <span className="mc-hud-glyph">{cls.glyph}</span> {name}
        </span>
        <span className="mc-hud-class" style={{ color: cls.color }}>
          {cls.name}
        </span>
        <div className="mc-bars">
          <div className="mc-bar hp">
            <div className="mc-bar-fill" style={{ width: '100%' }} />
            <span>HP</span>
          </div>
          <div className="mc-bar sp">
            <div className="mc-bar-fill" style={{ width: '100%' }} />
            <span>SP</span>
          </div>
        </div>
      </div>

      <GameCanvas
        gameRef={gameRef}
        classColor={cls.color}
        onTravel={(mapName) => setTravel(mapName)}
        onTravelDone={() => setTravel(null)}
      />
      {travel && (
        <div className="mc-travel">
          <div className="mc-title-glyph">ᛘ</div>
          <p>
            Travelling to <strong>{travel}</strong>…
          </p>
        </div>
      )}

      <div className="mc-hud-bottom">
        <div className="mc-skills">
          {['⚔', '✦', '🛡', '➹', '🌙', '⚡'].map((s, i) => (
            <button key={i} className="mc-skill" title={`Skill ${i + 1} (Phase 4)`}>
              {s}
              <span className="mc-key">{i + 1}</span>
            </button>
          ))}
        </div>
        <div className="mc-potions">
          {['🧪', '🧪', '🍖', '📜'].map((p, i) => (
            <button key={i} className="mc-potion" title={`Consumable ${i + 1} (Phase 6)`}>
              {p}
            </button>
          ))}
        </div>
      </div>
      <p className="mc-world-hint">
        Tap / click to move · left-side touch is a joystick · skills bind in Phase 4
      </p>
    </div>
  )
}
