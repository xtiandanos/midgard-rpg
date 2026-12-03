import { useRef, useState } from 'react'
import GameCanvas from '../game/GameCanvas'
import type { GameState } from '../game/engine'
import { derived, respawn, type Character } from '../game/character'
import { CLASSES } from '../game/classes'
import StatsPanel from './StatsPanel'

// WorldScreen — responsive HUD shell (status bar + hotbar) over the canvas,
// driven by the real character: HP/SP/EXP from stats, character sheet.
export default function WorldScreen({
  hero,
  onUpdate,
  onExit,
}: {
  hero: Character
  onUpdate: (c: Character) => void
  onExit: () => void
}) {
  const gameRef = useRef<GameState | null>(null)
  const [travel, setTravel] = useState<string | null>(null)
  const [showSheet, setShowSheet] = useState(false)
  const cls = CLASSES.find((c) => c.id === hero.classId) ?? CLASSES[0]
  const d = derived(hero)
  const hpPct = Math.max(0, Math.min(100, (hero.hp / d.maxHp) * 100))
  const spPct = Math.max(0, Math.min(100, (hero.sp / d.maxSp) * 100))

  return (
    <div className="mc-world">
      <div className="mc-hud-top">
        <button className="mc-btn mc-menu-btn" onClick={onExit} title="Back to title">
          ☰
        </button>
        <button
          className="mc-hud-name"
          onClick={() => setShowSheet(true)}
          title="Open character sheet"
        >
          <span className="mc-hud-glyph">{cls.glyph}</span> {hero.name}
          <span className="mc-lv">Lv {hero.baseLv}</span>
        </button>
        <span className="mc-hud-class" style={{ color: cls.color }}>
          {cls.name} · J{hero.jobLv}
        </span>
        <div className="mc-bars">
          <div className="mc-bar hp">
            <div className="mc-bar-fill" style={{ width: `${hpPct}%` }} />
            <span>
              {Math.ceil(hero.hp)}/{d.maxHp}
            </span>
          </div>
          <div className="mc-bar sp">
            <div className="mc-bar-fill" style={{ width: `${spPct}%` }} />
            <span>
              {Math.ceil(hero.sp)}/{d.maxSp}
            </span>
          </div>
        </div>
        {hero.statPoints > 0 && (
          <button className="mc-btn mc-points" onClick={() => setShowSheet(true)}>
            +{hero.statPoints} points
          </button>
        )}
      </div>

      <div className="mc-canvas-wrap">
        <GameCanvas
          gameRef={gameRef}
          classColor={cls.color}
          onTravel={(mapName) => setTravel(mapName)}
          onTravelDone={() => setTravel(null)}
        />
        {hero.dead && (
          <div className="mc-death">
            <h2>You have fallen…</h2>
            <p>The Norns cut your thread — but the fountain brings you back.</p>
            <button
              className="mc-btn mc-start"
              onClick={() => {
                respawn(hero)
                onUpdate({ ...hero })
              }}
            >
              Return to the Fountain
            </button>
          </div>
        )}
        {travel && (
          <div className="mc-travel">
            <div className="mc-title-glyph">ᛘ</div>
            <p>
              Travelling to <strong>{travel}</strong>…
            </p>
          </div>
        )}
        {showSheet && (
          <StatsPanel hero={hero} onUpdate={onUpdate} onClose={() => setShowSheet(false)} />
        )}
      </div>

      <div className="mc-hud-bottom">
        <div className="mc-skills">
          {['⚔', '✦', '🛡', '➹', '🌙', '⚡'].map((s, i) => (
            <button key={i} className="mc-skill" title={`Skill ${i + 1} (Phase 4)`}>
              {s}
              <span className="mc-key">{i + 1}</span>
              {i < hero.skillPoints && <span className="mc-skill-point" />}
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
        Tap to move · left-side touch is a joystick · open your name to spend stat points
      </p>
    </div>
  )
}
