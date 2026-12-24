import { MONSTER_TYPES, monsterStats } from '../game/monsters'
import type { Character } from '../game/character'

// Bestiary — every species: seen/killed tracking, element, personality,
// flavor. Unseen species show as silhouettes.
export default function Bestiary({
  hero,
  onClose,
}: {
  hero: Character
  onClose: () => void
}) {
  const kinds = Object.values(MONSTER_TYPES)
  const known = kinds.filter((t) => hero.bestiary[t.id]).length

  return (
    <div className="mc-sheet">
      <div className="mc-sheet-head">
        <h2>📖 Bestiary</h2>
        <span className="mc-sheet-class">
          {known}/{kinds.length} discovered
        </span>
        <button className="mc-btn mc-sheet-close" onClick={onClose}>
          ✕
        </button>
      </div>
      <div className="mc-bestiary">
        {kinds.map((t) => {
          const e = hero.bestiary[t.id]
          const seen = !!e
          return (
            <div key={t.id} className={`mc-bestiary-row${seen ? '' : ' unseen'}`}>
              <span className="mc-bestiary-icon">{seen ? t.mvp ? '👑' : '👻' : '❓'}</span>
              <div className="mc-bestiary-info">
                <strong>{seen ? t.name : '???'}</strong>
                {seen && <small>{t.desc}</small>}
                {!seen && <small>Not yet encountered.</small>}
              </div>
              <div className="mc-bestiary-meta">
                <span className="mc-bestiary-elem">{t.element}</span>
                <span className="mc-bestiary-pers">{t.personality}</span>
                {seen && (
                  <span className="mc-bestiary-kills">
                    seen {e.seen} · slain {e.kills}
                  </span>
                )}
                {seen && (
                  <span className="mc-bestiary-pers" title="AGI: attack speed + dodge · DEX: accuracy + crit">
                    AGI {monsterStats(t.id, 10).agi} · DEX {monsterStats(t.id, 10).dex}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
